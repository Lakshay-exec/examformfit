import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Download,
  FolderArchive,
  Image as ImageIcon,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  convertAnyImageFile,
  type UniversalImageConvertedItem,
  type UniversalImageOutputFormat,
} from '../../utils/converterEngine';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

const OUTPUT_FORMATS: { id: UniversalImageOutputFormat; label: string }[] = [
  { id: 'JPG', label: 'JPG' },
  { id: 'PNG', label: 'PNG' },
  { id: 'WEBP', label: 'WEBP' },
  { id: 'BMP', label: 'BMP' },
  { id: 'ICO', label: 'ICO' },
  { id: 'AVIF', label: 'AVIF' },
];

export const UniversalImageConverter: React.FC = () => {
  const [outputFormat, setOutputFormat] = useState<UniversalImageOutputFormat>('PNG');
  const [quality, setQuality] = useState<number>(92);
  const [scalePercent, setScalePercent] = useState<number>(100);
  const [maxWidth, setMaxWidth] = useState<string>('');
  const [flattenWhite, setFlattenWhite] = useState<boolean>(false);
  const [maxKb, setMaxKb] = useState<string>('');

  const [items, setItems] = useState<UniversalImageConvertedItem[]>([]);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      items.forEach((it) => URL.revokeObjectURL(it.objectUrl));
    };
  }, [items]);

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setError(null);
    setIsConverting(true);
    try {
      const mw = Number(maxWidth) > 0 ? Number(maxWidth) : null;
      const kb = Number(maxKb) > 0 ? Number(maxKb) : null;
      const next: UniversalImageConvertedItem[] = [];
      for (const f of files) {
        const converted = await convertAnyImageFile(f, {
          outputFormat,
          quality: quality / 100,
          flattenWhite,
          scalePercent,
          maxWidth: mw,
          maxKb: outputFormat === 'JPG' ? kb : null,
        });
        next.push(converted);
      }
      setItems((prev) => [...prev, ...next]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not convert one of the images. Try JPG, PNG, WEBP, BMP, SVG, or HEIC.'
      );
    } finally {
      setIsConverting(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (items.length === 0) return;
    if (items.length === 1) {
      const a = document.createElement('a');
      a.href = items[0].objectUrl;
      a.download = items[0].outputName;
      a.click();
      setLastDownloaded(items[0].outputName);
      return;
    }
    setIsZipping(true);
    try {
      const zip = new JSZip();
      items.forEach((it) => zip.file(it.outputName, it.bytes));
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `examformfit_images_${outputFormat.toLowerCase()}.zip`;
      a.click();
      setLastDownloaded(a.download);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Universal Image Converter
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Convert PNG, JPG, WEBP, HEIC, BMP, SVG, GIF, AVIF, or ICO to any format locally.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Unlimited · No Login
          </span>
        </div>

        {/* Output Format Selector */}
        <div className="space-y-2">
          <span className="block text-[12px] font-semibold text-[#0B0B0F]">Convert To</span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {OUTPUT_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setOutputFormat(fmt.id)}
                className={`rounded-lg py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                  outputFormat === fmt.id
                    ? 'bg-[#1B48E8] text-white'
                    : 'border border-[#E2E6EE] bg-[#F7F8FA] text-[#0B0B0F] hover:border-[#1B48E8]'
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Settings Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
          <label className="block text-[11.5px] font-medium text-[#474B57]">
            Scale
            <select
              value={scalePercent}
              onChange={(e) => setScalePercent(Number(e.target.value))}
              className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-white px-2 py-1.5 text-[12.5px] text-[#0B0B0F]"
            >
              <option value={100}>100% (Original)</option>
              <option value={75}>75%</option>
              <option value={50}>50%</option>
              <option value={25}>25%</option>
            </select>
          </label>

          <label className="block text-[11.5px] font-medium text-[#474B57]">
            Max Width (px)
            <input
              type="number"
              min={16}
              max={8000}
              placeholder="Auto"
              value={maxWidth}
              onChange={(e) => setMaxWidth(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-white px-2 py-1.5 text-[12.5px] text-[#0B0B0F]"
            />
          </label>

          {(outputFormat === 'JPG' || outputFormat === 'WEBP' || outputFormat === 'AVIF') && (
            <label className="block text-[11.5px] font-medium text-[#474B57]">
              Quality ({quality}%)
              <input
                type="range"
                min={20}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#1B48E8] cursor-pointer"
              />
            </label>
          )}

          {outputFormat === 'JPG' && (
            <label className="block text-[11.5px] font-medium text-[#474B57]">
              Max Size (KB)
              <input
                type="number"
                min={10}
                max={5000}
                placeholder="Optional"
                value={maxKb}
                onChange={(e) => setMaxKb(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-white px-2 py-1.5 text-[12.5px] text-[#0B0B0F]"
              />
            </label>
          )}

          {(outputFormat === 'PNG' || outputFormat === 'WEBP' || outputFormat === 'AVIF') && (
            <label className="flex items-center gap-2 pt-4 text-[12px] font-medium text-[#0B0B0F] cursor-pointer">
              <input
                type="checkbox"
                checked={flattenWhite}
                onChange={(e) => setFlattenWhite(e.target.checked)}
                className="h-4 w-4 rounded accent-[#1B48E8]"
              />
              White BG
            </label>
          )}
        </div>

        {/* Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFiles(Array.from(e.dataTransfer.files || []));
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-6 text-center hover:border-[#1B48E8] transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,.heic,.heif,.bmp,.ico,.svg,.avif,.webp,.png,.jpg,.jpeg,.gif"
            className="hidden"
            onChange={(e) => {
              void handleFiles(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
          {isConverting ? (
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1B48E8]" aria-hidden="true" />
          ) : (
            <Upload className="mx-auto h-7 w-7 text-[#1B48E8]" aria-hidden="true" />
          )}
          <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
            {isConverting
              ? `Converting to ${outputFormat}…`
              : `Click or drop images to convert to ${outputFormat}`}
          </p>
          <p className="mt-1 text-[12px] text-[#474B57]">
            Batch upload supported · PNG, JPG, WEBP, HEIC, BMP, SVG, GIF, AVIF, ICO
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {/* Converted List */}
        {items.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#0B0B0F]">
                Converted ({items.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isZipping}
                  onClick={() => void handleDownloadAllZip()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-3.5 py-2 text-[12.5px] font-medium text-white cursor-pointer"
                >
                  <FolderArchive className="h-3.5 w-3.5" aria-hidden="true" />
                  {items.length > 1 ? 'Download All (ZIP)' : 'Download'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    items.forEach((it) => URL.revokeObjectURL(it.objectUrl));
                    setItems([]);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6EE] px-3 py-2 text-[12.5px] text-[#474B57] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#E2E6EE] rounded-xl border border-[#E2E6EE]">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.objectUrl}
                      alt={item.outputName}
                      className="h-11 w-11 rounded-lg border border-[#E2E6EE] object-contain bg-[#F7F8FA] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#0B0B0F]">
                        {item.outputName}
                      </div>
                      <div className="text-[11.5px] text-[#474B57] tabular-nums">
                        {item.widthPx}×{item.heightPx}px · {item.sizeKb} KB ({item.format})
                      </div>
                    </div>
                  </div>
                  <a
                    href={item.objectUrl}
                    download={item.outputName}
                    onClick={() => setLastDownloaded(item.outputName)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#0B0B0F] hover:border-[#1B48E8] shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Save
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName={`Image to ${outputFormat}`}
            shareUrl="https://img.examformfit.tech/"
            onDismiss={() => setLastDownloaded(null)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <div className="flex items-center gap-1.5 font-semibold text-[#0B0B0F]">
            <ImageIcon className="h-4 w-4 text-[#1B48E8]" aria-hidden="true" />
            Supported Conversions
          </div>
          <p>
            PNG ↔ JPG, PNG → BMP, WEBP → PNG/JPG, HEIC → JPG/PNG, SVG → PNG, and any image → ICO favicon—100% locally in your browser.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
