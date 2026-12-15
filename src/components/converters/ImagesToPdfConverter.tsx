import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileText,
  GripVertical,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  buildPdfFromImages,
  loadImageItemsForPdf,
  type BuiltPdfOutput,
  type ImageToPdfSourceItem,
  type PdfPageMode,
} from '../../utils/converterEngine';
import { generateSampleDocumentPages } from '../../utils/sampleGenerator';
import { PostDownloadCard } from '../PostDownloadCard';
import { AdSlot } from '../AdSlot';

interface ImagesToPdfConverterProps {
  onSendPdfToValidator: (file: File) => void;
}

const CAP_CHOICES: { label: string; value: number | null }[] = [
  { label: 'No Cap (Best Clarity)', value: null },
  { label: '≤ 100 KB', value: 100 },
  { label: '≤ 200 KB', value: 200 },
  { label: '≤ 300 KB', value: 300 },
];

export const ImagesToPdfConverter: React.FC<ImagesToPdfConverterProps> = ({
  onSendPdfToValidator,
}) => {
  const [items, setItems] = useState<ImageToPdfSourceItem[]>([]);
  const [pageMode, setPageMode] = useState<PdfPageMode>('a4');
  const [targetMaxKb, setTargetMaxKb] = useState<number | null>(300);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [output, setOutput] = useState<BuiltPdfOutput | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const loaded = await loadImageItemsForPdf(files);
      setItems((prev) => [...prev, ...loaded]);
      setOutput(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load images.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async () => {
    const samples = await generateSampleDocumentPages();
    await handleAddFiles(samples);
  };

  const reorder = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const handleBuild = async () => {
    if (items.length === 0) return;
    setErrorMsg(null);
    setIsBuilding(true);
    try {
      if (output?.objectUrl) URL.revokeObjectURL(output.objectUrl);
      const built = await buildPdfFromImages(items, pageMode, targetMaxKb);
      setOutput(built);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to build PDF.');
    } finally {
      setIsBuilding(false);
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const a = document.createElement('a');
    a.href = output.objectUrl;
    a.download = output.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloaded(output.fileName);
  };

  const shareUrl = 'https://examformfit.tech/jpg-to-pdf';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Image Queue with Drag-to-Reorder + Page Layout Controls */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.heic,.heif"
              aria-label="Select JPG, PNG, WEBP, or HEIC images to convert into PDF"
              onChange={(e) => {
                handleAddFiles(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
              className="sr-only"
            />
            <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              Add JPG, PNG, WEBP, or iPhone HEIC Images to Combine into One PDF
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Drag pages to reorder, choose A4 or Fitted sizing, and optionally compress under 100 KB / 300 KB
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isLoading ? 'Loading Images...' : 'Select Images'}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Load Sample 2 Images
              </button>
            </div>
          </div>

          {/* Layout & Compression Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                PDF Page Sizing
              </span>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPageMode('a4');
                    setOutput(null);
                  }}
                  className={`rounded-lg border px-3 py-2 text-[12px] font-medium cursor-pointer transition-colors ${
                    pageMode === 'a4'
                      ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                      : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                  }`}
                >
                  Standard A4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPageMode('fitted');
                    setOutput(null);
                  }}
                  className={`rounded-lg border px-3 py-2 text-[12px] font-medium cursor-pointer transition-colors ${
                    pageMode === 'fitted'
                      ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                      : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                  }`}
                >
                  Fitted to Image
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Optional PDF Size Limit
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CAP_CHOICES.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setTargetMaxKb(opt.value);
                      setOutput(null);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium tabular-nums cursor-pointer ${
                      targetMaxKb === opt.value
                        ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}

          {/* Drag-to-Reorder Page Queue */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E6EE]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#0B0B0F] tabular-nums">
                Image Pages ({items.length}) · Drag rows to reorder
              </span>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setItems([]);
                    setOutput(null);
                  }}
                  className="text-[12px] font-medium text-[#B42318] hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <p className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-6 text-center text-[13px] text-[#474B57]">
                No images queued yet. Select photos of your marksheets, Aadhaar, or ID cards above.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EE] rounded-lg border border-[#E2E6EE] bg-[#FFFFFF]">
                {items.map((item, idx) => (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) reorder(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`flex items-center justify-between gap-3 p-2.5 cursor-grab active:cursor-grabbing ${
                      dragIndex === idx ? 'bg-[#1B48E8]/5' : 'bg-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#F7F8FA] text-[12px] font-semibold text-[#474B57] tabular-nums">
                        {idx + 1}
                      </span>
                      <img
                        src={item.previewDataUrl}
                        alt={item.fileName}
                        className="h-12 w-9 shrink-0 rounded border border-[#E2E6EE] object-cover bg-white"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#0B0B0F]">
                          {item.fileName}
                        </p>
                        <p className="text-[11.5px] text-[#474B57] tabular-nums">
                          {item.width}×{item.height} px
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => reorder(idx, idx - 1)}
                        aria-label={`Move ${item.fileName} up`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => reorder(idx, idx + 1)}
                        aria-label={`Move ${item.fileName} down`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setItems((prev) => prev.filter((_, i) => i !== idx));
                          setOutput(null);
                        }}
                        aria-label={`Remove ${item.fileName}`}
                        className="rounded p-1.5 text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              disabled={items.length === 0 || isBuilding}
              onClick={handleBuild}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {isBuilding
                ? 'Building PDF Locally...'
                : `Create ${pageMode === 'a4' ? 'A4' : 'Fitted'} PDF${targetMaxKb ? ` (≤ ${targetMaxKb} KB)` : ''}`}
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Output PDF Summary & Validator Handoff */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Generated PDF Output
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57]">
                {pageMode === 'a4' ? 'Standard A4 Layout' : 'Fitted Exact Aspect Layout'}
                {targetMaxKb ? ` · Cap ≤ ${targetMaxKb} KB` : ' · Full Quality'}
              </p>
            </div>
            {output && (
              <span
                data-testid="jpg-to-pdf-status"
                className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-2.5 py-1 text-[12px] font-semibold text-[#067647]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                READY
              </span>
            )}
          </div>

          {output ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">PDF Size</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#0B0B0F]">
                    {output.sizeKb.toFixed(1)} KB
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">Total Pages</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#0B0B0F]">
                    {output.pageCount}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">Format</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#067647]">PDF</div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#067647] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#05603A] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span className="tabular-nums">Download PDF ({output.sizeKb.toFixed(1)} KB)</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSendPdfToValidator(output.file)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1B48E8] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-medium text-[#1B48E8] hover:bg-[#1B48E8]/6 cursor-pointer"
                >
                  Send to Portal Validator (Grayscale / Under-100KB Tuning)
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                Ready to assemble your PDF
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Queue images on the left, drag to order pages, and generate a portal-compliant PDF locally.
              </p>
            </div>
          )}
        </div>

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName="Images to PDF Converter"
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloaded(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
