import { loadImageFromBlob } from './imageProcessor';

/**
 * Runs real client-side ESRGAN neural super-resolution (2x / 3x / 4x)
 * via lazy-loaded UpscalerJS + @upscalerjs/esrgan-slim with tiled patches
 * so mobile browsers never run out of WebGL memory.
 */
export async function runAiUpscale(
  sourceImg: HTMLImageElement,
  scaleFactor: 2 | 3 | 4,
  onProgress?: (pct: number) => void
): Promise<HTMLCanvasElement> {
  const [{ default: Upscaler }, modelMod] = await Promise.all([
    import('upscaler'),
    scaleFactor === 4
      ? import('@upscalerjs/esrgan-slim/4x')
      : scaleFactor === 3
        ? import('@upscalerjs/esrgan-slim/3x')
        : import('@upscalerjs/esrgan-slim/2x'),
  ]);

  // Cap input max dimension on mobile/desktop so ESRGAN runs in ~1-3s without freezing WebGL
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const maxInputDim = isMobile
    ? scaleFactor === 4
      ? 420
      : 540
    : scaleFactor === 4
      ? 680
      : scaleFactor === 3
        ? 840
        : 1024;
  const scale = Math.min(
    1,
    maxInputDim / Math.max(sourceImg.naturalWidth, sourceImg.naturalHeight)
  );
  const inW = Math.max(16, Math.round(sourceImg.naturalWidth * scale));
  const inH = Math.max(16, Math.round(sourceImg.naturalHeight * scale));

  const inCanvas = document.createElement('canvas');
  inCanvas.width = inW;
  inCanvas.height = inH;
  const inCtx = inCanvas.getContext('2d');
  if (!inCtx) throw new Error('2D canvas unavailable for AI upscaling.');
  inCtx.drawImage(sourceImg, 0, 0, inW, inH);

  const model = modelMod.default ?? modelMod;
  const upscaler = new Upscaler({ model });

  try {
    const dataUrl = await upscaler.upscale(inCanvas, {
      patchSize: 64,
      padding: 2,
      output: 'base64',
      progress: (amount: number) => {
        if (onProgress) {
          onProgress(Math.min(99, Math.max(1, Math.round(amount * 100))));
        }
      },
    });

    const resp = await fetch(dataUrl);
    const blob = await resp.blob();
    const outImg = await loadImageFromBlob(blob);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outImg.naturalWidth;
    outCanvas.height = outImg.naturalHeight;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('Output canvas unavailable.');
    outCtx.drawImage(outImg, 0, 0);
    onProgress?.(100);
    return outCanvas;
  } finally {
    await upscaler.dispose().catch(() => undefined);
  }
}
