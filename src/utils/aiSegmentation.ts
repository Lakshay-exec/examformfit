import { loadImageFromBlob } from './imageProcessor';

export interface AiProgressInfo {
  label: string;
  percent: number;
}

/**
 * Lazy-loads @imgly/background-removal (IS-Net ONNX WebGPU/WASM) strictly on demand,
 * keeping all image processing 100% on-device with zero server uploads.
 * Returns an alpha-mask canvas (white RGB + alpha) in source-image coordinates.
 */
export async function createAiPersonMaskCanvas(
  sourceImg: HTMLImageElement,
  onProgress?: (info: AiProgressInfo) => void,
  maxDim = 900
): Promise<HTMLCanvasElement> {
  const { removeBackground } = await import('@imgly/background-removal');

  const scale = Math.min(1, maxDim / Math.max(sourceImg.naturalWidth, sourceImg.naturalHeight));
  const w = Math.max(32, Math.round(sourceImg.naturalWidth * scale));
  const h = Math.max(32, Math.round(sourceImg.naturalHeight * scale));

  // Pre-scale huge mobile photos so inference stays fast and low-memory
  const inputCanvas = document.createElement('canvas');
  inputCanvas.width = w;
  inputCanvas.height = h;
  const inCtx = inputCanvas.getContext('2d');
  if (!inCtx) throw new Error('2D canvas unavailable for AI cutout.');
  inCtx.drawImage(sourceImg, 0, 0, w, h);

  const inputBlob = await new Promise<Blob>((resolve, reject) => {
    inputCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to prepare image for AI cutout.'))),
      'image/png'
    );
  });

  const handleProgress = (key: string, current: number, total: number) => {
    if (!onProgress || total <= 0) return;
    const pct = Math.min(99, Math.max(1, Math.round((current / total) * 100)));
    const label = key.startsWith('fetch:')
      ? 'Downloading AI model (cached after 1st use)…'
      : 'Removing background locally…';
    onProgress({ label, percent: pct });
  };

  let cutoutBlob: Blob;
  try {
    cutoutBlob = await removeBackground(inputBlob, {
      model: 'isnet_fp16',
      device: 'gpu',
      output: { format: 'image/png' },
      progress: handleProgress,
    });
  } catch {
    // Fallback to CPU WASM if WebGPU is unavailable
    cutoutBlob = await removeBackground(inputBlob, {
      model: 'isnet_fp16',
      device: 'cpu',
      output: { format: 'image/png' },
      progress: handleProgress,
    });
  }

  onProgress?.({ label: 'Finalizing cutout…', percent: 100 });

  const cutoutImg = await loadImageFromBlob(cutoutBlob);
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!mCtx) throw new Error('Mask canvas unavailable.');

  mCtx.drawImage(cutoutImg, 0, 0, w, h);
  const imgData = mCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Convert RGBA cutout into a pure-white alpha mask and clean faint background haze
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    if (a < 36) {
      data[i + 3] = 0;
    } else if (a > 224) {
      data[i + 3] = 255;
    } else {
      data[i + 3] = Math.round(((a - 36) / 188) * 255);
    }
  }
  mCtx.putImageData(imgData, 0, 0);

  return maskCanvas;
}
