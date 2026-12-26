import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { loadImageFromBlob, normalizeInputImageFile } from '../../utils/imageProcessor';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

function applyUnsharpMask(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  if (amount <= 0) return;
  const src = ctx.getImageData(0, 0, w, h);
  const s = src.data;
  const out = ctx.createImageData(w, h);
  const d = out.data;
  const strength = (amount / 100) * 1.1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }

      const up = ((y - 1) * w + x) * 4;
      const dn = ((y + 1) * w + x) * 4;
      const lt = (y * w + (x - 1)) * 4;
      const rt = (y * w + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const blur = (s[up + c] + s[dn + c] + s[lt + c] + s[rt + c] + s[idx + c] * 2) / 6;
        const sharp = s[idx + c] + (s[idx + c] - blur) * strength;
        d[idx + c] = Math.max(0, Math.min(255, Math.round(sharp)));
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

export const ImageUpscalerTool: React.FC = () => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [scaleFactor, setScaleFactor] = useState<2 | 3 | 4>(2);
  const [sharpness, setSharpness] = useState<number>(45);
  const [format, setFormat] = useState<'PNG' | 'JPG'>('PNG');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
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
    };
  }, [resultUrl]);

  const handleFile = async (file: File) => {
    setError(null);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    setResultInfo(null);
    try {
      const normalized = await normalizeInputImageFile(file);
      const img = await loadImageFromBlob(normalized);
      setSourceFile(file);
      setSourceImg(img);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open image.');
    }
  };

  const handleUpscale = async () => {
    if (!sourceImg || !sourceFile) return;
    setError(null);
    setIsProcessing(true);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }

    try {
      // Cap output max dimension at 4800px so mobile browsers never run out of canvas RAM
      const maxOut = 4800;
      const targetW = Math.min(maxOut, sourceImg.naturalWidth * scaleFactor);
      const targetH = Math.min(
        maxOut,
        Math.round((targetW / sourceImg.naturalWidth) * sourceImg.naturalHeight)
      );

      // Multi-step progressive upscaling produces noticeably smoother edges than 1-shot scaling
      let curCanvas = document.createElement('canvas');
      curCanvas.width = sourceImg.naturalWidth;
      curCanvas.height = sourceImg.naturalHeight;
      const startCtx = curCanvas.getContext('2d');
      if (!startCtx) throw new Error('Canvas unavailable.');
      startCtx.drawImage(sourceImg, 0, 0);

      while (curCanvas.width < targetW || curCanvas.height < targetH) {
        const nextW = Math.min(targetW, Math.round(curCanvas.width * 1.6));
        const nextH = Math.min(targetH, Math.round(curCanvas.height * 1.6));
        const stepCanvas = document.createElement('canvas');
        stepCanvas.width = nextW;
        stepCanvas.height = nextH;
        const sCtx = stepCanvas.getContext('2d');
        if (!sCtx) throw new Error('Canvas step failed.');
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';
        sCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
        curCanvas = stepCanvas;
        if (nextW === targetW && nextH === targetH) break;
      }

      const finalCtx = curCanvas.getContext('2d', { willReadFrequently: true });
      if (finalCtx && sharpness > 0) {
        applyUnsharpMask(finalCtx, curCanvas.width, curCanvas.height, sharpness);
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
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upscaling failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Image Upscaler (2× / 3× / 4×)
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Enlarge low-res photos with progressive smoothing &amp; edge sharpening—100% locally.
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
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
            Edge Sharpness ({sharpness}%)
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

          <label className="block text-[11.5px] font-medium text-[#474B57]">
            Output Format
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
          {isProcessing ? 'Upscaling…' : `Upscale ${scaleFactor}× Now`}
        </button>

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
                  {resultInfo.width}×{resultInfo.height}px · {resultInfo.sizeKb} KB
                </div>
              </div>
              <a
                href={resultUrl}
                download={resultInfo.name}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#067647] px-4 py-2 text-[13px] font-medium text-white"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download
              </a>
            </div>
            <img
              src={resultUrl}
              alt={resultInfo.name}
              className="max-h-[300px] w-auto mx-auto rounded-lg border border-[#D5DBE7] bg-white"
            />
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
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">Crisp Progressive Enlargement</h3>
          <p>
            Uses multi-pass progressive bicubic upscaling followed by an edge-preserving unsharp mask—great for enlarging small logos, portraits, and screenshots offline.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
