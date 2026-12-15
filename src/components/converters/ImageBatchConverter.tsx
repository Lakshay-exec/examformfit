import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FolderArchive,
  Image as ImageIcon,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  convertImageFileToJpg,
  generateSampleTransparentPngBatch,
  type BatchImageConvertedItem,
} from '../../utils/converterEngine';
import { generateSamplePassportPhoto } from '../../utils/sampleGenerator';
import { PostDownloadCard } from '../PostDownloadCard';
import { AdSlot } from '../AdSlot';

interface ImageBatchConverterProps {
  variant: 'heic' | 'webp';
  onSendToValidator: (file: File) => void;
}

const MAX_KB_PRESETS: { label: string; value: number | null }[] = [
  { label: 'Max Clarity', value: null },
  { label: '≤ 50 KB', value: 50 },
  { label: '≤ 100 KB', value: 100 },
  { label: '≤ 200 KB', value: 200 },
];

export const ImageBatchConverter: React.FC<ImageBatchConverterProps> = ({
  variant,
  onSendToValidator,
}) => {
  const isHeic = variant === 'heic';
  const [items, setItems] = useState<BatchImageConvertedItem[]>([]);
  const [maxKb, setMaxKb] = useState<number | null>(null);
  const [targetDpi, setTargetDpi] = useState<200 | 300>(200);
  const [isConverting, setIsConverting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setErrorMsg(null);
    setIsConverting(true);
    try {
      const converted: BatchImageConvertedItem[] = [];
      for (const file of files) {
        const res = await convertImageFileToJpg(file, {
          maxKb,
          targetDpi,
          quality: 0.93,
        });
        converted.push(res);
      }
      setItems((prev) => [...prev, ...converted]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not decode one of the selected files. Please check the image format.'
      );
    } finally {
      setIsConverting(false);
    }
  };

  const handleLoadSample = async () => {
    if (isHeic) {
      const photo = await generateSamplePassportPhoto();
      const sampleBatch = [
        photo,
        new File([await photo.arrayBuffer()], 'IMG_4082_iphone_portrait.jpg', { type: 'image/jpeg' }),
      ];
      await handleFiles(sampleBatch);
    } else {
      const pngBatch = await generateSampleTransparentPngBatch();
      await handleFiles(pngBatch);
    }
  };

  const handleDownloadOne = (item: BatchImageConvertedItem) => {
    const a = document.createElement('a');
    a.href = item.objectUrl;
    a.download = item.outputName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloaded(item.outputName);
  };

  const handleDownloadAllZip = async () => {
    if (items.length === 0) return;
    if (items.length === 1) {
      handleDownloadOne(items[0]);
      return;
    }
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const item of items) {
        zip.file(item.outputName, item.bytes);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const zipName = isHeic ? 'examformfit_heic_to_jpg_batch.zip' : 'examformfit_webp_png_to_jpg_batch.zip';
      const a = document.createElement('a');
      a.href = url;
      a.download = zipName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setLastDownloaded(zipName);
    } finally {
      setIsZipping(false);
    }
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.objectUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const shareUrl = `https://examformfit.tech/${isHeic ? 'heic-to-jpg' : 'webp-to-jpg'}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Batch Upload & Conversion Controls */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Optional Max-KB Ceiling
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MAX_KB_PRESETS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setMaxKb(opt.value)}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium tabular-nums cursor-pointer transition-colors ${
                      maxKb === opt.value
                        ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="conv-dpi-select" className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Embedded JFIF DPI Header
              </label>
              <select
                id="conv-dpi-select"
                value={targetDpi}
                onChange={(e) => setTargetDpi(Number(e.target.value) as 200 | 300)}
                className="mt-2 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-1.5 text-[13px] font-medium text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none cursor-pointer"
              >
                <option value={200}>200 DPI (PAN / IBPS / SSC Default)</option>
                <option value={300}>300 DPI (UPSC / Visa / Print)</option>
              </select>
            </div>
          </div>

          <p className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2 text-[12.5px] text-[#474B57]">
            {isHeic ? (
              <>
                <strong className="text-[#0B0B0F]">iPhone HEIC/HEIF Decoder:</strong> Lazy-loads{' '}
                <code className="text-[12px]">heic2any</code> locally in-browser and writes authentic 24-bit RGB JPEGs with valid <code className="text-[12px]">FF D8 FF E0</code> JFIF headers.
              </>
            ) : (
              <>
                <strong className="text-[#0B0B0F]">Alpha Channel Flattening:</strong> Composites transparent PNG &amp; WEBP pixels onto pure opaque white (<code className="text-[12px]">#FFFFFF</code>) so exam &amp; PAN portals never throw &ldquo;Alpha channel not allowed&rdquo;.
              </>
            )}
          </p>

          {/* Batch Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(Array.from(e.dataTransfer.files ?? []));
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#1B48E8] bg-[#1B48E8]/5'
                : 'border-[#D5DBE7] bg-[#F7F8FA]/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={isHeic ? '.heic,.heif,image/heic,image/heif,image/*' : 'image/webp,image/png,image/*'}
              aria-label={isHeic ? 'Upload HEIC or HEIF files to convert to JPG' : 'Upload WEBP or PNG files to convert to JPG'}
              onChange={(e) => {
                handleFiles(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
              className="sr-only"
            />
            <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              {isHeic
                ? 'Drop one or more iPhone HEIC / HEIF photos here'
                : 'Drop one or more WEBP or transparent PNG images here'}
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Batch conversion runs 100% inside your browser · Zero file uploads
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isConverting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isConverting ? 'Converting Locally...' : isHeic ? 'Select HEIC / Image Files' : 'Select WEBP / PNG Files'}
              </button>
              <button
                type="button"
                disabled={isConverting}
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                {isHeic ? 'Load Sample Photo Batch' : 'Load Sample Transparent PNGs (Batch)'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Converted Output Queue + Send to Portal Validator */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Converted RGB JPG Outputs
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57] tabular-nums">
                {items.length} file(s) ready · Pure white #FFFFFF background · {targetDpi} DPI JFIF
              </p>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  items.forEach((i) => URL.revokeObjectURL(i.objectUrl));
                  setItems([]);
                }}
                className="text-[12px] font-medium text-[#B42318] hover:underline cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="py-10 text-center">
              <ImageIcon className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                No converted JPGs yet
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Drop files on the left or click Load Sample to convert locally and send straight to the Portal Validator.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <ul className="space-y-2.5 max-h-[380px] overflow-y-auto pr-0.5">
                {items.map((item) => (
                  <li
                    key={item.id}
                    data-testid="converted-jpg-item"
                    className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3 space-y-2.5"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={item.objectUrl}
                        alt={item.outputName}
                        className="h-14 w-14 shrink-0 rounded border border-[#D5DBE7] bg-white object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[13px] font-semibold text-[#0B0B0F]">
                            {item.outputName}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.outputName}`}
                            className="rounded p-1 text-[#6B7280] hover:bg-[#FFFFFF] hover:text-[#B42318] cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[#474B57] tabular-nums">
                          {item.inspection.widthPx}×{item.inspection.heightPx} px · {item.inspection.sizeKb.toFixed(1)} KB · {item.inspection.dpiX} DPI · Q{item.qualityUsed}%
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#067647]">
                          <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF3] px-1.5 py-0.5">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            24-bit RGB JPG
                          </span>
                          {item.originalHadAlpha && (
                            <span className="inline-flex items-center rounded bg-[#ECFDF3] px-1.5 py-0.5">
                              Alpha Flattened → #FFFFFF
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadOne(item)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0B0B0F] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#22242C] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download JPG
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendToValidator(item.outputFile)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#1B48E8] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#1B48E8] hover:bg-[#1B48E8]/6 cursor-pointer"
                      >
                        Send to Portal Validator
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {items.length >= 2 && (
                <button
                  type="button"
                  disabled={isZipping}
                  onClick={handleDownloadAllZip}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
                >
                  <FolderArchive className="h-4 w-4" aria-hidden="true" />
                  {isZipping ? 'Creating ZIP Archive...' : `Download All ${items.length} Converted JPGs (.ZIP)`}
                </button>
              )}
            </div>
          )}
        </div>

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName={isHeic ? 'HEIC to JPG Local Converter' : 'WEBP & PNG to JPG Local Converter'}
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloaded(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
