import {
  inspectBinary,
  padJpegToMinBytes,
  patchJpegDpi,
  validateCompliance,
  type BinaryInspection,
  type ComplianceReport,
  type ComplianceRuleSpec,
} from './binaryInspector';

export interface ImageProcessOptions {
  targetWidth: number;
  targetHeight: number;
  minKb: number;
  maxKb: number;
  targetDpi: number;
  requireExactDpi?: boolean;
  outputFormat: 'JPG' | 'JPEG';
  zoom: number; // 1.0 to 2.5
  panX: number; // -100 to 100
  panY: number; // -100 to 100
  rotationDeg: number; // 0, 90, 180, 270
  enableDopStrip: boolean;
  dopName: string;
  dopDate: string;
  enableShadowCleaner: boolean;
  shadowStrength: number; // 0 to 100
  inkBoost: number; // 0 to 100
  enableBgReplace?: boolean;
  bgColor?: string; // e.g. '#FFFFFF', '#F8FAFC', '#E8F1FF'
  bgTolerance?: number; // 15 to 80
  bgMaskCanvas?: HTMLCanvasElement | null; // alpha mask in sourceImg coordinates (opaque = person, transparent = bg)
}

export interface ProcessedImageResult {
  bytes: Uint8Array;
  blob: Blob;
  objectUrl: string;
  qualityUsed: number;
  inspection: BinaryInspection;
  compliance: ComplianceReport;
  fileName: string;
}

/**
 * Lazy-loads heic2any only when an iPhone HEIC/HEIF file is actually uploaded.
 */
export async function normalizeInputImageFile(file: File): Promise<Blob> {
  const nameLower = file.name.toLowerCase();
  const isHeic =
    nameLower.endsWith('.heic') ||
    nameLower.endsWith('.heif') ||
    file.type === 'image/heic' ||
    file.type === 'image/heif';

  if (!isHeic) {
    return file;
  }

  const heic2anyModule = await import('heic2any');
  const heic2any = heic2anyModule.default ?? heic2anyModule;
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.95,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Adaptive Local-Threshold Shadow Cleaner using a fast 2D Summed-Area Table (Integral Image).
 * Removes uneven room-light shadows, yellow phone-camera tints, and faint ruled notebook lines
 * while keeping dark blue/black ink crisp and legible.
 */
export function applyAdaptiveShadowCleaner(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: number,
  inkBoost: number
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  // Grayscale luminance array + integral image
  const lum = new Float32Array(totalPixels);
  const integral = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = y * width;
    const intRowOff = (y + 1) * (width + 1);
    const prevIntRowOff = y * (width + 1);
    for (let x = 0; x < width; x++) {
      const i = (rowOff + x) * 4;
      const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      lum[rowOff + x] = l;
      rowSum += l;
      integral[intRowOff + x + 1] = integral[prevIntRowOff + x + 1] + rowSum;
    }
  }

  const radius = Math.max(8, Math.min(32, Math.round(Math.min(width, height) / 14)));
  // Higher strength => more aggressive background whitening (smaller delta threshold)
  const thresholdDelta = 26 - (strength / 100) * 16; // ranges ~26 down to ~10
  const boostFactor = 1 + (inkBoost / 100) * 0.85;

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);

      const area = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];
      const localMean = sum / area;

      const idx = y * width + x;
      const pIdx = idx * 4;
      const pixelLum = lum[idx];
      const diff = localMean - pixelLum;

      // Remove faint cyan/grey notebook lines and uneven shadows
      const r = data[pIdx];
      const g = data[pIdx + 1];
      const b = data[pIdx + 2];

      if (diff < thresholdDelta || pixelLum > 228) {
        // Pure white paper background
        data[pIdx] = 255;
        data[pIdx + 1] = 255;
        data[pIdx + 2] = 255;
      } else {
        // Ink pixel: darken cleanly while preserving blue/black ink hue
        const norm = Math.min(1, (diff - thresholdDelta) / 45);
        const darken = Math.max(0.05, 1 - norm * 0.85 * boostFactor);
        // Preserve natural blue vs black ink ratio
        const isBlueInk = b > r + 14 && b > g + 6;
        if (isBlueInk) {
          data[pIdx] = Math.round(Math.max(8, r * darken * 0.65));
          data[pIdx + 1] = Math.round(Math.max(18, g * darken * 0.78));
          data[pIdx + 2] = Math.round(Math.max(48, b * darken * 1.05));
        } else {
          const inkVal = Math.round(Math.max(10, pixelLum * darken * 0.65));
          data[pIdx] = inkVal;
          data[pIdx + 1] = inkVal;
          data[pIdx + 2] = inkVal;
        }
      }
      data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [255, 255, 255];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

/**
 * Border-seeded flood-fill + soft edge feathering to replace uneven/colored
 * photo backgrounds with pure white (#FFFFFF) or a studio solid color.
 */
export function applyPhotoBackgroundReplacement(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  targetHex: string,
  tolerance: number
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;
  if (total === 0) return;

  const [targetR, targetG, targetB] = parseHexColor(targetHex);

  // Sample top, upper-left, and upper-right border pixels to estimate the backdrop color
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let samples = 0;
  const sideLimit = Math.max(1, Math.floor(height * 0.45));

  for (let x = 0; x < width; x++) {
    const idx = x * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
    samples++;
  }
  for (let y = 1; y < sideLimit; y++) {
    const leftIdx = y * width * 4;
    const rightIdx = (y * width + (width - 1)) * 4;
    sumR += data[leftIdx] + data[rightIdx];
    sumG += data[leftIdx + 1] + data[rightIdx + 1];
    sumB += data[leftIdx + 2] + data[rightIdx + 2];
    samples += 2;
  }

  const seedR = sumR / samples;
  const seedG = sumG / samples;
  const seedB = sumB / samples;

  // Color distance threshold (scaled from tolerance 15..80)
  const maxDist = tolerance * 1.45;
  const maxDistSq = maxDist * maxDist;
  const neighborStepSq = (tolerance * 0.65) * (tolerance * 0.65);

  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (pIdx: number) => {
    if (visited[pIdx]) return;
    const i = pIdx * 4;
    const dr = data[i] - seedR;
    const dg = data[i + 1] - seedG;
    const db = data[i + 2] - seedB;
    if (dr * dr + dg * dg + db * db <= maxDistSq * 1.35) {
      visited[pIdx] = 1;
      bgMask[pIdx] = 1;
      queue[tail++] = pIdx;
    }
  };

  // Seed along top, left, and right edges
  for (let x = 0; x < width; x++) {
    trySeed(x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  // BFS flood-fill through connected backdrop pixels
  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;
    const ci = curr * 4;
    const cr = data[ci];
    const cg = data[ci + 1];
    const cb = data[ci + 2];

    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < width - 1 ? curr + 1 : -1,
      cy > 0 ? curr - width : -1,
      cy < height - 1 ? curr + width : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const next = neighbors[n];
      if (next < 0 || visited[next]) continue;
      visited[next] = 1;

      const ni = next * 4;
      const nr = data[ni];
      const ng = data[ni + 1];
      const nb = data[ni + 2];

      // Must stay reasonably close to both the global backdrop and adjacent pixel
      const sdr = nr - seedR;
      const sdg = ng - seedG;
      const sdb = nb - seedB;
      const seedDistSq = sdr * sdr + sdg * sdg + sdb * sdb;

      const ndr = nr - cr;
      const ndg = ng - cg;
      const ndb = nb - cb;
      const stepDistSq = ndr * ndr + ndg * ndg + ndb * ndb;

      if (seedDistSq <= maxDistSq && stepDistSq <= neighborStepSq) {
        bgMask[next] = 1;
        queue[tail++] = next;
      }
    }
  }

  // Soften 1px boundary around foreground for natural hair/shoulder edges
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!bgMask[idx]) continue;

      let fgNeighbors = 0;
      if (x > 0 && !bgMask[idx - 1]) fgNeighbors++;
      if (x < width - 1 && !bgMask[idx + 1]) fgNeighbors++;
      if (y > 0 && !bgMask[idx - width]) fgNeighbors++;
      if (y < height - 1 && !bgMask[idx + width]) fgNeighbors++;

      const alpha = fgNeighbors === 0 ? 1 : fgNeighbors === 1 ? 0.72 : 0.45;
      const pIdx = idx * 4;
      data[pIdx] = Math.round(data[pIdx] * (1 - alpha) + targetR * alpha);
      data[pIdx + 1] = Math.round(data[pIdx + 1] * (1 - alpha) + targetG * alpha);
      data[pIdx + 2] = Math.round(data[pIdx + 2] * (1 - alpha) + targetB * alpha);
      data[pIdx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Computes an initial alpha mask canvas (opaque = person, transparent = background)
 * in source-image space using border-seeded flood-fill + 1px soft edge feathering.
 */
export function createAutoBgMaskCanvas(
  sourceImg: HTMLImageElement,
  tolerance: number,
  maxDim = 720
): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(sourceImg.naturalWidth, sourceImg.naturalHeight));
  const w = Math.max(32, Math.round(sourceImg.naturalWidth * scale));
  const h = Math.max(32, Math.round(sourceImg.naturalHeight * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return workCanvas;

  wCtx.drawImage(sourceImg, 0, 0, w, h);
  const imageData = wCtx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let samples = 0;
  const sideLimit = Math.max(1, Math.floor(h * 0.45));

  for (let x = 0; x < w; x++) {
    const i = x * 4;
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
    samples++;
  }
  for (let y = 1; y < sideLimit; y++) {
    const li = y * w * 4;
    const ri = (y * w + (w - 1)) * 4;
    sumR += data[li] + data[ri];
    sumG += data[li + 1] + data[ri + 1];
    sumB += data[li + 2] + data[ri + 2];
    samples += 2;
  }

  const seedR = sumR / samples;
  const seedG = sumG / samples;
  const seedB = sumB / samples;
  const maxDist = tolerance * 1.45;
  const maxDistSq = maxDist * maxDist;
  const neighborStepSq = (tolerance * 0.65) * (tolerance * 0.65);

  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (pIdx: number) => {
    if (visited[pIdx]) return;
    const i = pIdx * 4;
    const dr = data[i] - seedR;
    const dg = data[i + 1] - seedG;
    const db = data[i + 2] - seedB;
    if (dr * dr + dg * dg + db * db <= maxDistSq * 1.35) {
      visited[pIdx] = 1;
      bgMask[pIdx] = 1;
      queue[tail++] = pIdx;
    }
  };

  for (let x = 0; x < w; x++) trySeed(x);
  for (let y = 1; y < h - 1; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = (curr - cx) / w;
    const ci = curr * 4;
    const cr = data[ci];
    const cg = data[ci + 1];
    const cb = data[ci + 2];

    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < w - 1 ? curr + 1 : -1,
      cy > 0 ? curr - w : -1,
      cy < h - 1 ? curr + w : -1,
    ];
    for (let n = 0; n < 4; n++) {
      const next = neighbors[n];
      if (next < 0 || visited[next]) continue;
      visited[next] = 1;
      const ni = next * 4;
      const nr = data[ni];
      const ng = data[ni + 1];
      const nb = data[ni + 2];
      const sdr = nr - seedR;
      const sdg = ng - seedG;
      const sdb = nb - seedB;
      const ndr = nr - cr;
      const ndg = ng - cg;
      const ndb = nb - cb;
      if (
        sdr * sdr + sdg * sdg + sdb * sdb <= maxDistSq &&
        ndr * ndr + ndg * ndg + ndb * ndb <= neighborStepSq
      ) {
        bgMask[next] = 1;
        queue[tail++] = next;
      }
    }
  }

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) return maskCanvas;

  const maskImg = mCtx.createImageData(w, h);
  const mData = maskImg.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const pIdx = idx * 4;
      mData[pIdx] = 255;
      mData[pIdx + 1] = 255;
      mData[pIdx + 2] = 255;
      if (!bgMask[idx]) {
        mData[pIdx + 3] = 255;
      } else {
        let fgNeighbors = 0;
        if (x > 0 && !bgMask[idx - 1]) fgNeighbors++;
        if (x < w - 1 && !bgMask[idx + 1]) fgNeighbors++;
        if (y > 0 && !bgMask[idx - w]) fgNeighbors++;
        if (y < h - 1 && !bgMask[idx + w]) fgNeighbors++;
        mData[pIdx + 3] = fgNeighbors === 0 ? 0 : fgNeighbors === 1 ? 72 : 140;
      }
    }
  }
  mCtx.putImageData(maskImg, 0, 0);
  return maskCanvas;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Canvas failed to encode JPEG.'));
          return;
        }
        const buf = await blob.arrayBuffer();
        resolve(new Uint8Array(buf));
      },
      'image/jpeg',
      quality
    );
  });
}

export async function processImageToCompliance(
  sourceImg: HTMLImageElement,
  options: ImageProcessOptions,
  baseFileName: string
): Promise<ProcessedImageResult> {
  const w = Math.max(32, Math.round(options.targetWidth));
  const h = Math.max(32, Math.round(options.targetHeight));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D Canvas context unavailable.');

  // Always flatten onto opaque pure white (#FFFFFF) or chosen background color so alpha channel is eliminated
  ctx.fillStyle = options.enableBgReplace ? (options.bgColor || '#FFFFFF') : '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Reserve bottom strip height for DOP without distorting facial aspect ratio
  const dopStripHeight = options.enableDopStrip ? Math.max(28, Math.round(h * 0.165)) : 0;
  const photoAreaH = h - dopStripHeight;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, photoAreaH);
  ctx.clip();

  const rotRad = ((options.rotationDeg % 360) * Math.PI) / 180;
  const rotated90 = Math.abs(options.rotationDeg % 180) === 90;
  const srcW = rotated90 ? sourceImg.naturalHeight : sourceImg.naturalWidth;
  const srcH = rotated90 ? sourceImg.naturalWidth : sourceImg.naturalHeight;

  // Cover-fit into photoAreaH with full zoom-out / zoom-in & pan freedom
  const coverScale = Math.max(w / srcW, photoAreaH / srcH);
  const effectiveScale = coverScale * Math.max(0.25, options.zoom);

  const centerX = w / 2 + (options.panX / 100) * (w * 0.5);
  const centerY = photoAreaH / 2 + (options.panY / 100) * (photoAreaH * 0.5);

  let drawSource: CanvasImageSource = sourceImg;
  if (options.enableBgReplace && options.bgMaskCanvas) {
    const cutout = document.createElement('canvas');
    cutout.width = sourceImg.naturalWidth;
    cutout.height = sourceImg.naturalHeight;
    const cCtx = cutout.getContext('2d');
    if (cCtx) {
      cCtx.drawImage(options.bgMaskCanvas, 0, 0, cutout.width, cutout.height);
      cCtx.globalCompositeOperation = 'source-in';
      cCtx.drawImage(sourceImg, 0, 0, cutout.width, cutout.height);
      drawSource = cutout;
    }
  }

  ctx.translate(centerX, centerY);
  ctx.rotate(rotRad);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    drawSource,
    (-sourceImg.naturalWidth * effectiveScale) / 2,
    (-sourceImg.naturalHeight * effectiveScale) / 2,
    sourceImg.naturalWidth * effectiveScale,
    sourceImg.naturalHeight * effectiveScale
  );
  ctx.restore();

  // Fallback: if White BG is enabled without a manual/auto mask canvas, run pixel flood-fill
  if (options.enableBgReplace && !options.bgMaskCanvas) {
    applyPhotoBackgroundReplacement(
      ctx,
      w,
      photoAreaH,
      options.bgColor || '#FFFFFF',
      options.bgTolerance ?? 38
    );
  }

  // Signature / Declaration adaptive shadow cleaner
  if (options.enableShadowCleaner) {
    applyAdaptiveShadowCleaner(ctx, w, photoAreaH, options.shadowStrength, options.inkBoost);
  }

  // Render crisp white DOP strip cleanly at bottom
  if (options.enableDopStrip && dopStripHeight > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, photoAreaH, w, dopStripHeight);

    // Subtle hairline top separator
    ctx.strokeStyle = '#D0D5DD';
    ctx.lineWidth = Math.max(1, Math.round(h / 400));
    ctx.beginPath();
    ctx.moveTo(0, photoAreaH + 0.5);
    ctx.lineTo(w, photoAreaH + 0.5);
    ctx.stroke();

    const nameLine = (options.dopName || 'CANDIDATE NAME').trim().toUpperCase();
    const dateLine = options.dopDate ? `DOP: ${options.dopDate}` : 'DOP: 15-12-2026';

    ctx.fillStyle = '#0B0B0F';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = w - Math.max(12, Math.round(w * 0.08));
    const nameFontSize = Math.max(9, Math.min(Math.round(dopStripHeight * 0.34), Math.round(w / 14)));
    const dateFontSize = Math.max(8, Math.round(nameFontSize * 0.88));

    ctx.font = `600 ${nameFontSize}px "Geist", Arial, sans-serif`;
    ctx.fillText(nameLine, w / 2, photoAreaH + dopStripHeight * 0.33, maxTextW);

    ctx.font = `500 ${dateFontSize}px "Geist", Arial, sans-serif`;
    ctx.fillText(dateLine, w / 2, photoAreaH + dopStripHeight * 0.72, maxTextW);
  }

  // Binary search JPEG quality so output lands cleanly <= maxKb without unnecessary blur
  const maxBytes = Math.floor(options.maxKb * 1024);
  const minBytes = Math.ceil(options.minKb * 1024);

  let low = 0.12;
  let high = 0.98;
  let bestBytes: Uint8Array | null = null;
  let bestQuality = 0.88;

  // Quick check at 0.95 first
  const highAttempt = patchJpegDpi(await canvasToJpegBytes(canvas, 0.95), options.targetDpi);
  if (highAttempt.length <= maxBytes) {
    bestBytes = highAttempt;
    bestQuality = 0.95;
  } else {
    for (let iter = 0; iter < 9; iter++) {
      const mid = (low + high) / 2;
      const raw = await canvasToJpegBytes(canvas, mid);
      const patched = patchJpegDpi(raw, options.targetDpi);
      if (patched.length <= maxBytes) {
        bestBytes = patched;
        bestQuality = mid;
        low = mid;
      } else {
        high = mid;
      }
    }
    if (!bestBytes) {
      const fallback = await canvasToJpegBytes(canvas, 0.12);
      bestBytes = patchJpegDpi(fallback, options.targetDpi);
      bestQuality = 0.12;
    }
  }

  // Enforce strict minimum KB floor (e.g. SSC/IBPS 10 KB minimum) when safe under maxBytes
  if (bestBytes.length < minBytes && minBytes < maxBytes) {
    const targetFloorBytes = Math.min(maxBytes - 256, minBytes + 512);
    if (targetFloorBytes > bestBytes.length) {
      bestBytes = padJpegToMinBytes(bestBytes, targetFloorBytes);
    }
  }

  const ext = options.outputFormat === 'JPEG' ? 'jpeg' : 'jpg';
  const cleanBase = baseFileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const fileName = `${cleanBase || 'examformfit'}_${w}x${h}_${options.targetDpi}dpi.${ext}`;

  const inspection = inspectBinary(bestBytes, fileName);
  const ruleSpec: ComplianceRuleSpec = {
    widthPx: w,
    heightPx: h,
    minKb: options.minKb,
    maxKb: options.maxKb,
    targetDpi: options.targetDpi,
    requireExactDpi: options.requireExactDpi,
    outputFormat: options.outputFormat,
  };
  const compliance = validateCompliance(inspection, ruleSpec);
  const blob = new Blob([bestBytes.buffer as ArrayBuffer], { type: 'image/jpeg' });
  const objectUrl = URL.createObjectURL(blob);

  return {
    bytes: bestBytes,
    blob,
    objectUrl,
    qualityUsed: Math.round(bestQuality * 100),
    inspection,
    compliance,
    fileName,
  };
}
