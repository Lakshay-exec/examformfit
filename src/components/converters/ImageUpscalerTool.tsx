import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { loadImageFromBlob, normalizeInputImageFile } from '../../utils/imageProcessor';
import { runAiUpscale } from '../../utils/aiUpscaler';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

/**
 * Multi-scale detail & edge reconstruction:
 * 1) Mild bilateral-style edge-preserving smoothing to suppress JPEG blockiness
 * 2) Dual-radius (3x3 + 5x5) unsharp mask + local contrast boost for crisp visible edges
 */
function enhanceUpscaledDetail(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sharpness: number,
  denoise: boolean
) {
  const src = ctx.getImageData(0, 0, w, h);
  const s = src.data;
  const work = new Uint8ClampedArray(s);

  if (denoise) {
    // Edge-preserving 3x3 smoothing (only blends pixels within color threshold to kill JPEG blocks)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const center = s[idx + c];
          let sum = center * 2;
          let weight = 2;
          const neighbors = [
            s[((y - 1) * w + x) * 4 + c],
            s[((y + 1) * w + x) * 4 + c],
            s[(y * w + (x - 1)) * 4 + c],
            s[(y * w + (x + 1)) * 4 + c],
          ];
          for (const nv of neighbors) {
            if (Math.abs(nv - center) < 22) {
              sum += nv;
              weight += 1;
            }
          }
          work[idx + c] = Math.round(sum / weight);
        }
      }
    }
  }

  if (sharpness > 0) {
    const out = ctx.createImageData(w, h);
    const d = out.data;
    const fineStrength = (sharpness / 100) * 1.45;
    const wideStrength = (sharpness / 100) * 0.65;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) {
          d[idx] = work[idx];
          d[idx + 1] = work[idx + 1];
          d[idx + 2] = work[idx + 2];
          d[idx + 3] = work[idx + 3];
          continue;
        }

        const up = ((y - 1) * w + x) * 4;
        const dn = ((y + 1) * w + x) * 4;
        const lt = (y * w + (x - 1)) * 4;
        const rt = (y * w + (x + 1)) * 4;

        const up2 = ((y - 2) * w + x) * 4;
        const dn2 = ((y + 2) * w + x) * 4;
        const lt2 = (y * w + (x - 2)) * 4;
        const rt2 = (y * w + (x + 2)) * 4;

        for (let c = 0; c < 3; c++) {
          const cur = work[idx + c];
          const fineBlur = (work[up + c] + work[dn + c] + work[lt + c] + work[rt + c]) / 4;
          const wideBlur =
            (work[up2 + c] + work[dn2 + c] + work[lt2 + c] + work[rt2 + c] + fineBlur * 2) / 6;

          const sharpened =
            cur + (cur - fineBlur) * fineStrength + (cur - wideBlur) * wideStrength;
          d[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
        }
        d[idx + 3] = work[idx + 3];
      }
    }
    ctx.putImageData(out, 0, 0);
  } else if (denoise) {
    const out = ctx.createImageData(w, h);
    out.data.set(work);
    ctx.putImageData(out, 0, 0);
  }
}

export const ImageUpscalerTool: React.FC = () => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [scaleFactor, setScaleFactor] = useState<2 | 3 | 4>(2);
  const [engineMode, setEngineMode] = useState<'fast' | 'ai'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'fast' : 'ai'
  );
  const [sharpness, setSharpness] = useState<number>(65);
  const [denoise, setDenoise] = useState<boolean>(true);
  const [format, setFormat] = useState<'PNG' | 'JPG'>('PNG');
  const [viewMode, setViewMode] = useState<'upscaled' | 'original'>('upscaled');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [aiProgress, setAiProgress] = useState<number | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultInfo, setResultInfo] = useState<{
    name: string;
    width: number;
    height: number;
    sizeKb: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPostDownload, setShowPostDownload] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [resultUrl, sourceUrl]);

  const handleFile = async (file: File) => {
    setError(null);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    if (sourceUrl) {
      URL.revokeObjectURL(sourceUrl);
    }
    setResultInfo(null);
    try {
      const normalized = await normalizeInputImageFile(file);
      const img = await loadImageFromBlob(normalized);
      setSourceFile(file);
      setSourceUrl(URL.createObjectURL(normalized));
      setSourceImg(img);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open image.');
    }
  };

  const handleUpscale = async () => {
    if (!sourceImg || !sourceFile) return;
    setError(null);
    setIsProcessing(true);
    setAiProgress(2);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }

    try {
      let curCanvas: HTMLCanvasElement;
      const runFastCrisp = () => {
        const maxOut = 4800;
        const targetW = Math.min(maxOut, sourceImg.naturalWidth * scaleFactor);
        const targetH = Math.min(
          maxOut,
          Math.round((targetW / sourceImg.naturalWidth) * sourceImg.naturalHeight)
        );
        const c = document.createElement('canvas');
        c.width = sourceImg.naturalWidth;
        c.height = sourceImg.naturalHeight;
        const startCtx = c.getContext('2d');
        if (!startCtx) throw new Error('Canvas unavailable.');
        startCtx.drawImage(sourceImg, 0, 0);

        let cur = c;
        while (cur.width < targetW || cur.height < targetH) {
          const nextW = Math.min(targetW, Math.round(cur.width * 1.5));
          const nextH = Math.min(targetH, Math.round(cur.height * 1.5));
          const stepCanvas = document.createElement('canvas');
          stepCanvas.width = nextW;
          stepCanvas.height = nextH;
          const sCtx = stepCanvas.getContext('2d');
          if (!sCtx) throw new Error('Canvas step failed.');
          sCtx.imageSmoothingEnabled = true;
          sCtx.imageSmoothingQuality = 'high';
          sCtx.drawImage(cur, 0, 0, nextW, nextH);
          cur = stepCanvas;
          if (nextW === targetW && nextH === targetH) break;
        }
        return cur;
      };

      if (engineMode === 'ai') {
        try {
          curCanvas = await runAiUpscale(sourceImg, scaleFactor, (pct) => setAiProgress(pct));
        } catch {
          curCanvas = runFastCrisp();
        }
      } else {
        curCanvas = runFastCrisp();
      }

      const finalCtx = curCanvas.getContext('2d', { willReadFrequently: true });
      if (finalCtx && (sharpness > 0 || denoise)) {
        enhanceUpscaledDetail(finalCtx, curCanvas.width, curCanvas.height, sharpness, denoise);
      }

      if (format === 'JPG') {
        const jpgCanvas = document.createElement('canvas');
        jpgCanvas.width = curCanvas.width;
        jpgCanvas.height = curCanvas.height;
        const jCtx = jpgCanvas.getContext('2d');
        if (jCtx) {
          jCtx.fillStyle = '#FFFFFF';
          jCtx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
          jCtx.drawImage(curCanvas, 0, 0);
          curCanvas = jpgCanvas;
        }
      }

      const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((res) =>
        curCanvas.toBlob((b) => res(b), mime, format === 'JPG' ? 0.94 : undefined)
      );
      if (!blob) throw new Error('Failed to encode upscaled image.');

      const outName =
        sourceFile.name.replace(/\.[^/.]+$/, '') + `_${scaleFactor}x.${format.toLowerCase()}`;
      setResultUrl(URL.createObjectURL(blob));
      setResultInfo({
        name: outName,
        width: curCanvas.width,
        height: curCanvas.height,
        sizeKb: Math.round((blob.size / 1024) * 10) / 10,
      });
      setViewMode('upscaled');
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upscaling failed.');
    } finally {
      setIsProcessing(false);
      setAiProgress(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              AI Image Upscaler (2× / 3× / 4× ESRGAN)
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Real neural super-resolution in your browser—no login, no watermarks, zero uploads.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Unlimited · No Login
          </span>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFile(f);
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-5 text-center hover:border-[#1B48E8] transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif,.webp,.png,.jpg,.jpeg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
          <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-1.5 text-[13.5px] font-medium text-[#0B0B0F]">
            {sourceFile && sourceImg
              ? `${sourceFile.name} (${sourceImg.naturalWidth}×${sourceImg.naturalHeight}px)`
              : 'Click or drop a small image to upscale'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
          <div>
            <span className="block text-[11.5px] font-medium text-[#474B57] mb-1">Mode</span>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setEngineMode('fast')}
                className={`rounded-md py-1.5 text-[12px] font-semibold cursor-pointer ${
                  engineMode === 'fast'
                    ? 'bg-[#1B48E8] text-white'
                    : 'border border-[#E2E6EE] bg-white text-[#0B0B0F]'
                }`}
              >
                Fast (Zero Lag)
              </button>
              <button
                type="button"
                onClick={() => setEngineMode('ai')}
                className={`rounded-md py-1.5 text-[12px] font-semibold cursor-pointer ${
                  engineMode === 'ai'
                    ? 'bg-[#0B0B0F] text-white'
                    : 'border border-[#E2E6EE] bg-white text-[#0B0B0F]'
                }`}
              >
                AI (ESRGAN)
              </button>
            </div>
          </div>

          <div>
            <span className="block text-[11.5px] font-medium text-[#474B57] mb-1">Scale</span>
            <div className="grid grid-cols-3 gap-1">
              {([2, 3, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScaleFactor(s)}
                  className={`rounded-md py-1.5 text-[12.5px] font-semibold cursor-pointer ${
                    scaleFactor === s
                      ? 'bg-[#1B48E8] text-white'
                      : 'border border-[#E2E6EE] bg-white text-[#0B0B0F]'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>

          <label className="block text-[11.5px] font-medium text-[#474B57]">
            Clarity / Sharpness ({sharpness}%)
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={sharpness}
              onChange={(e) => setSharpness(Number(e.target.value))}
              className="mt-2.5 w-full accent-[#1B48E8] cursor-pointer"
            />
          </label>

          <label className="flex items-center gap-2 pt-4 text-[12px] font-medium text-[#0B0B0F] cursor-pointer">
            <input
              type="checkbox"
              checked={denoise}
              onChange={(e) => setDenoise(e.target.checked)}
              className="h-4 w-4 rounded accent-[#1B48E8]"
            />
            De-JPEG Smooth
          </label>

          <label className="block text-[11.5px] font-medium text-[#474B57]">
            Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'PNG' | 'JPG')}
              className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1.5 text-[12.5px] text-[#0B0B0F]"
            >
              <option value="PNG">PNG (Lossless)</option>
              <option value="JPG">JPG (Compact)</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          disabled={!sourceImg || isProcessing}
          onClick={() => void handleUpscale()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-50 cursor-pointer"
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          {isProcessing
            ? engineMode === 'ai'
              ? `AI Upscaling… ${aiProgress ?? 0}%`
              : 'Upscaling…'
            : engineMode === 'ai'
              ? `AI Upscale ${scaleFactor}×`
              : `Fast Upscale ${scaleFactor}×`}
        </button>

        {isProcessing && engineMode === 'ai' && aiProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11.5px] text-[#474B57]">
              <span>Running ESRGAN AI super-resolution locally…</span>
              <span className="tabular-nums font-medium">{aiProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EE]">
              <div
                className="h-full bg-[#1B48E8] transition-all duration-200"
                style={{ width: `${aiProgress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {resultUrl && resultInfo && (
          <div className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13.5px] font-semibold text-[#067647]">{resultInfo.name}</div>
                <div className="text-[12px] text-[#474B57] tabular-nums">
                  {sourceImg ? `${sourceImg.naturalWidth}×${sourceImg.naturalHeight} → ` : ''}
                  {resultInfo.width}×{resultInfo.height}px · {resultInfo.sizeKb} KB
                </div>
              </div>
              <div className="flex items-center gap-2">
                {sourceUrl && (
                  <div className="inline-flex rounded-lg border border-[#E2E6EE] bg-white p-0.5 text-[11.5px] font-medium">
                    <button
                      type="button"
                      onClick={() => setViewMode('upscaled')}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        viewMode === 'upscaled' ? 'bg-[#1B48E8] text-white' : 'text-[#474B57]'
                      }`}
                    >
                      Upscaled
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('original')}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        viewMode === 'original' ? 'bg-[#0B0B0F] text-white' : 'text-[#474B57]'
                      }`}
                    >
                      Original
                    </button>
                  </div>
                )}
                <a
                  href={resultUrl}
                  download={resultInfo.name}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#067647] px-4 py-2 text-[13px] font-medium text-white"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download
                </a>
              </div>
            </div>
            <div className="overflow-auto max-h-[340px] rounded-lg border border-[#D5DBE7] bg-white p-2 text-center">
              <img
                src={viewMode === 'original' && sourceUrl ? sourceUrl : resultUrl}
                alt={resultInfo.name}
                className="mx-auto max-w-full rounded"
              />
            </div>
          </div>
        )}

        {showPostDownload && resultInfo && (
          <PostDownloadCard
            fileName={resultInfo.name}
            presetName={`Image Upscaler (${scaleFactor}×)`}
            shareUrl="https://img.examformfit.tech/image-upscaler"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">Detail &amp; Edge Enhancement</h3>
          <p>
            Smooths JPEG block artifacts before multi-pass progressive upscaling and dual-radius edge sharpening—no server uploads, unlimited.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
