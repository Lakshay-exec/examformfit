import { PDFDocument } from 'pdf-lib';
import {
  inspectBinary,
  patchJpegDpi,
  type BinaryInspection,
} from './binaryInspector';
import { loadImageFromBlob, normalizeInputImageFile } from './imageProcessor';

export type PdfPageMode = 'a4' | 'fitted';
export type PdfExtractDpi = 150 | 200 | 300;
export type PdfExtractFormat = 'JPG' | 'PNG';

export interface BatchImageConvertedItem {
  id: string;
  originalName: string;
  originalSizeKb: number;
  originalHadAlpha: boolean;
  outputName: string;
  outputFile: File;
  bytes: Uint8Array;
  objectUrl: string;
  inspection: BinaryInspection;
  qualityUsed: number;
}

export interface ImageToPdfSourceItem {
  id: string;
  fileName: string;
  width: number;
  height: number;
  previewDataUrl: string;
  canvas: HTMLCanvasElement;
}

export interface BuiltPdfOutput {
  bytes: Uint8Array;
  blob: Blob;
  file: File;
  objectUrl: string;
  fileName: string;
  pageCount: number;
  sizeKb: number;
  qualityUsed?: number;
  scaleUsed?: number;
}

export interface ExtractedPdfPageImage {
  pageNumber: number;
  fileName: string;
  file: File;
  bytes: Uint8Array;
  objectUrl: string;
  widthPx: number;
  heightPx: number;
  sizeKb: number;
  dpi: number;
  format: PdfExtractFormat;
}

export interface MergeablePdfSource {
  sourceId: string;
  fileName: string;
  bytes: Uint8Array;
}

export interface MergeablePdfPageItem {
  id: string;
  sourceId: string;
  sourceFileName: string;
  pageIndex: number; // 0-based
  pageLabel: string;
  previewDataUrl: string;
}

// ==================== PURE TESTABLE MATH & PDF HELPERS ====================

/**
 * Computes PDF page & image draw box in points (72 pt = 1 inch) for either
 * standard A4 (595.28 × 841.89 pt with clean margins) or Fitted-to-Image mode.
 */
export function computePageFitDimensions(
  imgWidth: number,
  imgHeight: number,
  pageMode: PdfPageMode
): {
  pageWidth: number;
  pageHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
} {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);

  if (pageMode === 'fitted') {
    const pageWidth = 595.28;
    const pageHeight = Math.round(((safeH / safeW) * pageWidth) * 100) / 100;
    return {
      pageWidth,
      pageHeight,
      drawX: 0,
      drawY: 0,
      drawWidth: pageWidth,
      drawHeight: pageHeight,
    };
  }

  // Standard A4 portrait (or landscape if image is wide)
  const isLandscape = safeW > safeH * 1.15;
  const pageWidth = isLandscape ? 841.89 : 595.28;
  const pageHeight = isLandscape ? 595.28 : 841.89;
  const margin = 28;
  const availW = pageWidth - margin * 2;
  const availH = pageHeight - margin * 2;

  const scale = Math.min(availW / safeW, availH / safeH);
  const drawWidth = Math.round(safeW * scale * 100) / 100;
  const drawHeight = Math.round(safeH * scale * 100) / 100;
  const drawX = Math.round(((pageWidth - drawWidth) / 2) * 100) / 100;
  const drawY = Math.round(((pageHeight - drawHeight) / 2) * 100) / 100;

  return { pageWidth, pageHeight, drawX, drawY, drawWidth, drawHeight };
}

export function dpiToPdfJsScale(dpi: PdfExtractDpi): number {
  return Math.round((dpi / 72) * 1000) / 1000;
}

export function replaceFileExtension(fileName: string, newExt: string): string {
  const cleanExt = newExt.replace(/^\./, '').toLowerCase();
  const base = fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'converted';
  return `${base}.${cleanExt}`;
}

/**
 * Pure pdf-lib multi-PDF merger & page remover (works identically in Node tests and browsers).
 * Preserves native vector text & fonts cleanly using PDFDocument.copyPages.
 */
export async function mergePdfBuffersBySelection(
  sources: Map<string, Uint8Array>,
  selectedPages: { sourceId: string; pageIndex: number }[]
): Promise<Uint8Array> {
  if (selectedPages.length === 0) {
    throw new Error('Select at least one page to merge.');
  }

  const outPdf = await PDFDocument.create();
  outPdf.setProducer('ExamFormFit Local PDF Merger');
  outPdf.setCreator('ExamFormFit');

  const loadedCache = new Map<string, PDFDocument>();
  for (const [id, bytes] of sources.entries()) {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    loadedCache.set(id, doc);
  }

  for (const sel of selectedPages) {
    const srcDoc = loadedCache.get(sel.sourceId);
    if (!srcDoc) continue;
    if (sel.pageIndex < 0 || sel.pageIndex >= srcDoc.getPageCount()) continue;
    const [copiedPage] = await outPdf.copyPages(srcDoc, [sel.pageIndex]);
    outPdf.addPage(copiedPage);
  }

  return outPdf.save();
}

// ==================== PDF.JS LOADER ====================

let pdfJsCache: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfJsCache) {
    const mod = await import('pdfjs-dist');
    mod.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    pdfJsCache = mod;
  }
  return pdfJsCache;
}

function canvasToBlobBytes(
  canvas: HTMLCanvasElement,
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif',
  quality?: number
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error(`Failed to encode ${mime}`));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      mime,
      quality
    );
  });
}

// ==================== 1 & 2. HEIC / WEBP / PNG -> JPG BATCH CONVERTER ====================

export async function convertImageFileToJpg(
  file: File,
  options: {
    maxKb?: number | null;
    targetDpi?: number;
    quality?: number;
  } = {}
): Promise<BatchImageConvertedItem> {
  const rawBuf = new Uint8Array(await file.arrayBuffer());
  const rawInspect = inspectBinary(rawBuf, file.name);

  const normalizedBlob = await normalizeInputImageFile(file);
  const img = await loadImageFromBlob(normalizedBlob);

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  // Flatten any transparent PNG/WEBP onto solid pure white (#FFFFFF) RGB
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const targetDpi = options.targetDpi ?? 200;
  let finalBytes: Uint8Array;
  let qualityUsed = options.quality ?? 0.92;

  if (options.maxKb && options.maxKb > 0) {
    const maxBytes = Math.floor(options.maxKb * 1024);
    const highTry = patchJpegDpi(await canvasToBlobBytes(canvas, 'image/jpeg', 0.94), targetDpi);
    if (highTry.length <= maxBytes) {
      finalBytes = highTry;
      qualityUsed = 0.94;
    } else {
      let lo = 0.12;
      let hi = 0.94;
      let best: Uint8Array | null = null;
      let bestQ = 0.12;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const attempt = patchJpegDpi(await canvasToBlobBytes(canvas, 'image/jpeg', mid), targetDpi);
        if (attempt.length <= maxBytes) {
          best = attempt;
          bestQ = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      finalBytes =
        best ?? patchJpegDpi(await canvasToBlobBytes(canvas, 'image/jpeg', 0.12), targetDpi);
      qualityUsed = bestQ;
    }
  } else {
    finalBytes = patchJpegDpi(
      await canvasToBlobBytes(canvas, 'image/jpeg', qualityUsed),
      targetDpi
    );
  }

  const outputName = replaceFileExtension(file.name, 'jpg');
  const inspection = inspectBinary(finalBytes, outputName);
  const blob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'image/jpeg' });
  const outputFile = new File([blob], outputName, { type: 'image/jpeg' });
  const objectUrl = URL.createObjectURL(blob);

  return {
    id: `${outputName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    originalName: file.name,
    originalSizeKb: rawInspect.sizeKb,
    originalHadAlpha: rawInspect.hasAlphaChannel,
    outputName,
    outputFile,
    bytes: finalBytes,
    objectUrl,
    inspection,
    qualityUsed: Math.round(qualityUsed * 100),
  };
}

// ==================== 3. IMAGES TO PDF CONVERTER ====================

export async function loadImageItemsForPdf(files: File[]): Promise<ImageToPdfSourceItem[]> {
  const out: ImageToPdfSourceItem[] = [];
  for (const file of files) {
    const blob = await normalizeInputImageFile(file);
    const img = await loadImageFromBlob(blob);
    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(80, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(80, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    out.push({
      id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fileName: file.name,
      width: canvas.width,
      height: canvas.height,
      previewDataUrl: canvas.toDataURL('image/jpeg', 0.65),
      canvas,
    });
  }
  return out;
}

async function encodeImagesIntoPdf(
  items: ImageToPdfSourceItem[],
  pageMode: PdfPageMode,
  scale: number,
  quality: number
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setProducer('ExamFormFit Images-to-PDF Converter');
  pdfDoc.setCreator('ExamFormFit');

  for (const item of items) {
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(200, Math.round(item.canvas.width * scale));
    scaled.height = Math.max(200, Math.round(item.canvas.height * scale));
    const ctx = scaled.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, scaled.width, scaled.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(item.canvas, 0, 0, scaled.width, scaled.height);

    const jpgBytes = await canvasToBlobBytes(scaled, 'image/jpeg', quality);
    const embedded = await pdfDoc.embedJpg(jpgBytes);
    const box = computePageFitDimensions(scaled.width, scaled.height, pageMode);
    const page = pdfDoc.addPage([box.pageWidth, box.pageHeight]);
    page.drawImage(embedded, {
      x: box.drawX,
      y: box.drawY,
      width: box.drawWidth,
      height: box.drawHeight,
    });
  }

  return pdfDoc.save();
}

export async function buildPdfFromImages(
  items: ImageToPdfSourceItem[],
  pageMode: PdfPageMode,
  targetMaxKb: number | null
): Promise<BuiltPdfOutput> {
  if (items.length === 0) {
    throw new Error('Add at least one image to create a PDF.');
  }

  let bestBytes: Uint8Array | null = null;
  let bestScale = 1.0;
  let bestQuality = 0.9;

  if (!targetMaxKb) {
    bestBytes = await encodeImagesIntoPdf(items, pageMode, 1.0, 0.9);
  } else {
    const maxBytes = Math.floor(targetMaxKb * 1024);
    const scales = [1.0, 0.78, 0.6, 0.45, 0.34];
    for (const scale of scales) {
      const hiTry = await encodeImagesIntoPdf(items, pageMode, scale, 0.85);
      if (hiTry.length <= maxBytes) {
        bestBytes = hiTry;
        bestScale = scale;
        bestQuality = 0.85;
        break;
      }
      const loTry = await encodeImagesIntoPdf(items, pageMode, scale, 0.18);
      if (loTry.length > maxBytes) {
        bestBytes = loTry;
        bestScale = scale;
        bestQuality = 0.18;
        continue;
      }
      let lo = 0.18;
      let hi = 0.85;
      bestBytes = loTry;
      bestScale = scale;
      bestQuality = 0.18;
      for (let i = 0; i < 5; i++) {
        const mid = (lo + hi) / 2;
        const attempt = await encodeImagesIntoPdf(items, pageMode, scale, mid);
        if (attempt.length <= maxBytes) {
          bestBytes = attempt;
          bestQuality = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      break;
    }
  }

  const finalBytes = bestBytes ?? (await encodeImagesIntoPdf(items, pageMode, 0.4, 0.25));
  const suffix = targetMaxKb ? `under_${targetMaxKb}kb` : pageMode;
  const fileName = `examformfit_images_${suffix}.pdf`;
  const blob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const file = new File([blob], fileName, { type: 'application/pdf' });

  return {
    bytes: finalBytes,
    blob,
    file,
    objectUrl: URL.createObjectURL(blob),
    fileName,
    pageCount: items.length,
    sizeKb: Math.round((finalBytes.length / 1024) * 100) / 100,
    qualityUsed: Math.round(bestQuality * 100),
    scaleUsed: Math.round(bestScale * 100),
  };
}

// ==================== 4. PDF TO JPG / PNG EXTRACTOR ====================

export async function extractPdfPagesToImages(
  pdfFile: File,
  dpi: PdfExtractDpi,
  format: PdfExtractFormat
): Promise<ExtractedPdfPageImage[]> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await pdfFile.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const scale = dpiToPdfJsScale(dpi);
  const baseName = pdfFile.name.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'document';
  const results: ExtractedPdfPageImage[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    let bytes: Uint8Array;
    let mime: 'image/jpeg' | 'image/png';
    let ext: string;

    if (format === 'PNG') {
      bytes = await canvasToBlobBytes(canvas, 'image/png');
      mime = 'image/png';
      ext = 'png';
    } else {
      const rawJpg = await canvasToBlobBytes(canvas, 'image/jpeg', 0.92);
      bytes = patchJpegDpi(rawJpg, dpi);
      mime = 'image/jpeg';
      ext = 'jpg';
    }

    const fileName = `${baseName}_page_${p}_${dpi}dpi.${ext}`;
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
    const file = new File([blob], fileName, { type: mime });

    results.push({
      pageNumber: p,
      fileName,
      file,
      bytes,
      objectUrl: URL.createObjectURL(blob),
      widthPx: canvas.width,
      heightPx: canvas.height,
      sizeKb: Math.round((bytes.length / 1024) * 100) / 100,
      dpi,
      format,
    });
  }

  return results;
}

// ==================== 5. LOCAL PDF MERGER & PAGE REMOVER ====================

export async function inspectPdfFilesForMerge(files: File[]): Promise<{
  sources: MergeablePdfSource[];
  pages: MergeablePdfPageItem[];
}> {
  const pdfjs = await getPdfJs();
  const sources: MergeablePdfSource[] = [];
  const pages: MergeablePdfPageItem[] = [];

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sourceId = `src-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sources.push({ sourceId, fileName: file.name, bytes });

    // Copy bytes for pdfjs because worker may transfer the buffer
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 0.45 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(80, Math.round(viewport.width));
      canvas.height = Math.max(100, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }

      pages.push({
        id: `${sourceId}-p${p}`,
        sourceId,
        sourceFileName: file.name,
        pageIndex: p - 1,
        pageLabel: `Page ${p} of ${pdf.numPages}`,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.65),
      });
    }
  }

  return { sources, pages };
}

// ==================== 6. LOCAL PDF PASSWORD REMOVER (UNLOCK PDF) ====================

export async function unlockPasswordProtectedPdf(
  file: File,
  password: string,
  renderDpi: 200 | 300 = 200
): Promise<BuiltPdfOutput> {
  const pdfjs = await getPdfJs();
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: new Uint8Array(rawBytes), password }).promise;
  } catch (err: unknown) {
    const e = err as { name?: string; code?: number; message?: string };
    if (e?.name === 'PasswordException') {
      if (e.code === 2) {
        throw new Error('Incorrect password. Please check the PDF password and try again.');
      }
      throw new Error('This PDF is password-protected. Enter the password above to unlock it locally.');
    }
    throw new Error(e?.message || 'Unable to read PDF file.');
  }

  // Reconstruct a brand-new unencrypted PDF locally via pdf-lib
  const outDoc = await PDFDocument.create();
  outDoc.setProducer('ExamFormFit Local PDF Unlocker');
  outDoc.setCreator('ExamFormFit');

  const scale = dpiToPdfJsScale(renderDpi);
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const origViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(renderViewport.width);
    canvas.height = Math.round(renderViewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

    const jpgBytes = await canvasToBlobBytes(canvas, 'image/jpeg', 0.92);
    const embedded = await outDoc.embedJpg(jpgBytes);
    const outPage = outDoc.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  const unlockedBytes = await outDoc.save();
  const baseName = file.name.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'document';
  const fileName = `${baseName}_unlocked.pdf`;
  const blob = new Blob([unlockedBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const outFile = new File([blob], fileName, { type: 'application/pdf' });

  return {
    bytes: unlockedBytes,
    blob,
    file: outFile,
    objectUrl: URL.createObjectURL(blob),
    fileName,
    pageCount: pdf.numPages,
    sizeKb: Math.round((unlockedBytes.length / 1024) * 100) / 100,
  };
}

// ==================== SAMPLE GENERATORS FOR CONVERTERS ====================

export type UniversalImageOutputFormat = 'JPG' | 'PNG' | 'WEBP' | 'BMP' | 'ICO' | 'AVIF';

export interface UniversalImageConvertedItem {
  id: string;
  originalName: string;
  originalSizeKb: number;
  outputName: string;
  outputFile: File;
  bytes: Uint8Array;
  objectUrl: string;
  widthPx: number;
  heightPx: number;
  sizeKb: number;
  format: UniversalImageOutputFormat;
}

function encodeCanvasToBmp24(canvas: HTMLCanvasElement): Uint8Array {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable for BMP encoding.');
  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h).data;
  const rowSize = Math.floor((24 * w + 31) / 32) * 4;
  const pixelArraySize = rowSize * h;
  const fileSize = 54 + pixelArraySize;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, w, true);
  view.setInt32(22, h, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelArraySize, true);

  // BMP stores rows bottom-to-top in BGR order
  for (let y = 0; y < h; y++) {
    const srcRow = (h - 1 - y) * w * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < w; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      out[di] = imgData[si + 2];     // B
      out[di + 1] = imgData[si + 1]; // G
      out[di + 2] = imgData[si];     // R
    }
  }
  return out;
}

function wrapPngAsIco(pngBytes: Uint8Array, width: number, height: number): Uint8Array {
  const wByte = width >= 256 ? 0 : width;
  const hByte = height >= 256 ? 0 : height;
  const out = new Uint8Array(22 + pngBytes.length);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // 1 = ICO
  view.setUint16(4, 1, true); // 1 image
  view.setUint8(6, wByte);
  view.setUint8(7, hByte);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, 22, true);
  out.set(pngBytes, 22);
  return out;
}

export async function convertAnyImageFile(
  file: File,
  options: {
    outputFormat: UniversalImageOutputFormat;
    quality: number; // 0.1 .. 1.0
    flattenWhite: boolean;
    scalePercent: number; // 25 .. 100
    maxWidth?: number | null;
    maxHeight?: number | null;
    maxKb?: number | null;
  }
): Promise<UniversalImageConvertedItem> {
  const normalizedBlob = await normalizeInputImageFile(file);
  const img = await loadImageFromBlob(normalizedBlob);

  let outW = Math.max(1, Math.round((img.naturalWidth * options.scalePercent) / 100));
  let outH = Math.max(1, Math.round((img.naturalHeight * options.scalePercent) / 100));

  if (options.maxWidth && outW > options.maxWidth) {
    const ratio = options.maxWidth / outW;
    outW = options.maxWidth;
    outH = Math.max(1, Math.round(outH * ratio));
  }
  if (options.maxHeight && outH > options.maxHeight) {
    const ratio = options.maxHeight / outH;
    outH = options.maxHeight;
    outW = Math.max(1, Math.round(outW * ratio));
  }

  // ICO icons must be <= 256x256
  if (options.outputFormat === 'ICO') {
    const icoMax = 256;
    if (outW > icoMax || outH > icoMax) {
      const s = icoMax / Math.max(outW, outH);
      outW = Math.max(16, Math.round(outW * s));
      outH = Math.max(16, Math.round(outH * s));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable.');

  if (options.flattenWhite || options.outputFormat === 'JPG' || options.outputFormat === 'BMP') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  let outBytes: Uint8Array;
  let mime: string;
  let ext = options.outputFormat.toLowerCase();

  if (options.outputFormat === 'BMP') {
    outBytes = encodeCanvasToBmp24(canvas);
    mime = 'image/bmp';
  } else if (options.outputFormat === 'ICO') {
    const pngBytes = await canvasToBlobBytes(canvas, 'image/png', 1);
    outBytes = wrapPngAsIco(pngBytes, outW, outH);
    mime = 'image/x-icon';
  } else if (options.outputFormat === 'PNG') {
    outBytes = await canvasToBlobBytes(canvas, 'image/png', 1);
    mime = 'image/png';
  } else if (options.outputFormat === 'AVIF') {
    outBytes = await canvasToBlobBytes(canvas, 'image/avif', options.quality);
    mime = 'image/avif';
  } else if (options.outputFormat === 'WEBP') {
    outBytes = await canvasToBlobBytes(canvas, 'image/webp', options.quality);
    mime = 'image/webp';
  } else {
    // JPG with optional max-KB binary search
    mime = 'image/jpeg';
    if (options.maxKb && options.maxKb > 0) {
      const cap = options.maxKb * 1024;
      let lo = 0.15;
      let hi = options.quality;
      let best = await canvasToBlobBytes(canvas, 'image/jpeg', lo);
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        const attempt = await canvasToBlobBytes(canvas, 'image/jpeg', mid);
        if (attempt.length <= cap) {
          best = attempt;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      outBytes = patchJpegDpi(best, 96);
    } else {
      outBytes = patchJpegDpi(await canvasToBlobBytes(canvas, 'image/jpeg', options.quality), 96);
    }
  }

  const outputName = replaceFileExtension(file.name, ext);
  const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: mime });
  const outputFile = new File([blob], outputName, { type: mime });

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    originalName: file.name,
    originalSizeKb: Math.round((file.size / 1024) * 10) / 10,
    outputName,
    outputFile,
    bytes: outBytes,
    objectUrl: URL.createObjectURL(blob),
    widthPx: outW,
    heightPx: outH,
    sizeKb: Math.round((outBytes.length / 1024) * 10) / 10,
    format: options.outputFormat,
  };
}

export async function generateSamplePdfFile(title: string, pageCount = 2): Promise<File> {
  const pdfDoc = await PDFDocument.create();
  for (let i = 1; i <= pageCount; i++) {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1272;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#1B48E8';
    ctx.lineWidth = 5;
    ctx.strokeRect(48, 48, c.width - 96, c.height - 96);

    ctx.fillStyle = '#0B0B0F';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(title, 90, 140);
    ctx.fillStyle = '#474B57';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Sample Document · Page ${i} of ${pageCount}`, 90, 190);

    for (let r = 0; r < 10; r++) {
      const y = 270 + r * 78;
      ctx.fillStyle = r % 2 === 0 ? '#F7F8FA' : '#FFFFFF';
      ctx.fillRect(90, y - 28, 720, 56);
      ctx.fillStyle = '#1F2937';
      ctx.font = '20px monospace';
      ctx.fillText(`RECORD ${i}.${r + 1} — VERIFIED PORTAL ATTACHMENT`, 112, y + 8);
    }

    const jpg = await canvasToBlobBytes(c, 'image/jpeg', 0.88);
    const img = await pdfDoc.embedJpg(jpg);
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  const bytes = await pdfDoc.save();
  const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '.pdf';
  return new File([bytes.buffer as ArrayBuffer], safeName, { type: 'application/pdf' });
}

export async function generateSampleTransparentPngBatch(): Promise<File[]> {
  const makePng = (name: string, accent: string, label: string) =>
    new Promise<File>((resolve, reject) => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 640;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, 640, 640); // Genuine transparent alpha background!
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(70, 70, 500, 500, 48);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(320, 250, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(320, 480, 145, 95, 0, Math.PI, 0);
      ctx.fill();
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, 320, 535);
      c.toBlob((blob) => {
        if (!blob) return reject(new Error('PNG blob error'));
        resolve(new File([blob], name, { type: 'image/png' }));
      }, 'image/png');
    });

  return Promise.all([
    makePng('transparent_id_photo.png', '#1B48E8', 'RGBA PNG SAMPLE 1'),
    makePng('transparent_stamp_scan.png', '#067647', 'RGBA PNG SAMPLE 2'),
  ]);
}
