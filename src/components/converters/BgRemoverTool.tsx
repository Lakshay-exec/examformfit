import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, ShieldCheck, Upload } from 'lucide-react';
import { loadImageFromBlob, normalizeInputImageFile } from '../../utils/imageProcessor';
import { ManualBgEditor } from '../ManualBgEditor';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

export const BgRemoverTool: React.FC = () => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [maskCanvas, setMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [bgMode, setBgMode] = useState<'transparent' | 'solid'>('transparent');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');
  const [tolerance, setTolerance] = useState<number>(38);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMaskCanvas(null);
  }, [sourceImg]);

  const handleFile = async (file: File) => {
    setError(null);
    setIsLoading(true);
    try {
      const normalized = await normalizeInputImageFile(file);
      const img = await loadImageFromBlob(normalized);
      setSourceFile(file);
      setSourceImg(img);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!sourceImg || !maskCanvas || !sourceFile) return;
    const w = sourceImg.naturalWidth;
    const h = sourceImg.naturalHeight;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(maskCanvas, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(sourceImg, 0, 0, w, h);

    if (bgMode === 'solid') {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
    }

    const mime = bgMode === 'transparent' ? 'image/png' : 'image/jpeg';
    const ext = bgMode === 'transparent' ? 'png' : 'jpg';
    const blob = await new Promise<Blob | null>((res) =>
      out.toBlob((b) => res(b), mime, bgMode === 'solid' ? 0.94 : undefined)
    );
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const outName = sourceFile.name.replace(/\.[^/.]+$/, '') + `_nobg.${ext}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    setLastDownloaded(outName);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Free Full-Resolution AI Background Remover
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Full HD export with no paywalls, no watermarks, manual brush control, and 100% privacy.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Full HD · Zero Uploads
          </span>
        </div>

        {/* Dropzone */}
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
          {isLoading ? (
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#1B48E8]" aria-hidden="true" />
          ) : (
            <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
          )}
          <p className="mt-1.5 text-[13.5px] font-medium text-[#0B0B0F]">
            {sourceFile ? `Loaded: ${sourceFile.name}` : 'Click or drop an image to remove background'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {sourceImg && (
          <div className="space-y-4">
            {/* Output Background Options */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
              <button
                type="button"
                onClick={() => setBgMode('transparent')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium cursor-pointer ${
                  bgMode === 'transparent'
                    ? 'bg-[#1B48E8] text-white'
                    : 'border border-[#E2E6EE] bg-white text-[#0B0B0F]'
                }`}
              >
                Transparent PNG
              </button>
              <button
                type="button"
                onClick={() => setBgMode('solid')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium cursor-pointer ${
                  bgMode === 'solid'
                    ? 'bg-[#1B48E8] text-white'
                    : 'border border-[#E2E6EE] bg-white text-[#0B0B0F]'
                }`}
              >
                Solid Color JPG
              </button>

              {bgMode === 'solid' && (
                <div className="flex items-center gap-1.5 ml-1">
                  {['#FFFFFF', '#0B0B0F', '#E8F1FF', '#FEF3C7'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      aria-label={`Background ${hex}`}
                      className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                        bgColor === hex ? 'border-[#1B48E8] scale-110' : 'border-[#CBD5E1]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="Custom background color"
                    className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </div>
              )}
            </div>

            <ManualBgEditor
              sourceImg={sourceImg}
              bgColor={bgMode === 'transparent' ? '#F3F4F6' : bgColor}
              tolerance={tolerance}
              maskCanvas={maskCanvas}
              onMaskChange={setMaskCanvas}
            />

            <div>
              <label className="flex justify-between text-[11.5px] text-[#474B57]">
                <span>Wand / Auto Sensitivity</span>
                <span className="tabular-nums font-medium text-[#0B0B0F]">{tolerance}</span>
              </label>
              <input
                type="range"
                min={15}
                max={80}
                step={2}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="mt-1 h-6 w-full accent-[#1B48E8] cursor-pointer"
              />
            </div>

            <button
              type="button"
              disabled={!maskCanvas}
              onClick={() => void handleDownload()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download {bgMode === 'transparent' ? 'Transparent PNG' : 'JPG'}
            </button>
          </div>
        )}

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName="AI Background Remover"
            shareUrl="https://img.examformfit.tech/bg-remover"
            onDismiss={() => setLastDownloaded(null)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">HD AI + Manual Refinement</h3>
          <p>
            Use <strong>AI Remove Background</strong> for automatic cutouts, then tap with <strong>Wand</strong> or refine edges with <strong>Erase / Restore</strong>.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
