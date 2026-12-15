import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react';
import {
  extractPagesFromFiles,
  mergeAndCompressPdf,
  type CompressedPdfResult,
  type PdfPageItem,
} from '../utils/pdfProcessor';
import { generateSampleDocumentPages } from '../utils/sampleGenerator';
import { PostDownloadCard } from './PostDownloadCard';
import { AdSlot } from './AdSlot';

interface PdfCompressorWorkspaceProps {
  defaultCapKb?: number;
  handoffFile?: File | null;
  onHandoffConsumed?: () => void;
}

const CAP_OPTIONS = [100, 200, 300, 500];

export const PdfCompressorWorkspace: React.FC<PdfCompressorWorkspaceProps> = ({
  defaultCapKb = 100,
  handoffFile,
  onHandoffConsumed,
}) => {
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [targetCapKb, setTargetCapKb] = useState<number>(defaultCapKb);
  const [grayscaleScan, setGrayscaleScan] = useState<boolean>(true);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [result, setResult] = useState<CompressedPdfResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [handoffBanner, setHandoffBanner] = useState<string | null>(null);
  const [lastDownloadedFile, setLastDownloadedFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastConsumedHandoffRef = useRef<File | null>(null);

  const handleAddFiles = useCallback(async (fileList: File[]) => {
    if (fileList.length === 0) return;
    setErrorMsg(null);
    setIsLoadingFiles(true);
    try {
      const extracted = await extractPagesFromFiles(fileList);
      setPages((prev) => [...prev, ...extracted]);
      setResult(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not extract pages from selected files.'
      );
    } finally {
      setIsLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    if (!handoffFile || lastConsumedHandoffRef.current === handoffFile) return;
    lastConsumedHandoffRef.current = handoffFile;
    setHandoffBanner(handoffFile.name);
    void handleAddFiles([handoffFile]);
    onHandoffConsumed?.();
  }, [handoffFile, handleAddFiles, onHandoffConsumed]);

  const handleLoadSample = async () => {
    const sampleFiles = await generateSampleDocumentPages();
    await handleAddFiles(sampleFiles);
  };

  const movePage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setResult(null);
  };

  const deletePage = (index: number) => {
    setPages((prev) => prev.filter((_, i) => i !== index));
    setResult(null);
  };

  const handleCompress = async () => {
    if (pages.length === 0) return;
    setErrorMsg(null);
    setIsCompressing(true);
    try {
      if (result?.objectUrl) URL.revokeObjectURL(result.objectUrl);
      const compressed = await mergeAndCompressPdf(
        pages,
        targetCapKb,
        grayscaleScan,
        'examformfit_merged'
      );
      setResult(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF compression failed.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.objectUrl;
    a.download = result.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloadedFile(result.fileName);
  };

  const shareUrl = 'https://examformfit.tech/pdf-compressor-under-100kb';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Multi-File Upload, Page Reorder List & Compression Settings */}
      <div className="lg:col-span-7 space-y-4">
        {handoffBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-2.5 text-[12.5px] font-medium text-[#067647]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Loaded <strong>{handoffBanner}</strong> from Local Converter — choose a KB ceiling and click Merge &amp; Compress.
              </span>
            </span>
            <button
              type="button"
              onClick={() => setHandoffBanner(null)}
              className="text-[12px] font-semibold text-[#067647] hover:underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          {/* Upload Dropzone */}
          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,image/*,.heic,.heif"
              aria-label="Upload images or PDF files to merge and compress"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                handleAddFiles(files);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <FileText className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              Add Images (JPG, PNG, HEIC) or Existing PDFs to Merge &amp; Compress
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Pages are rasterized, enhanced, and compressed locally inside your browser using pdf-lib &amp; pdf.js
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isLoadingFiles}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isLoadingFiles ? 'Extracting Pages...' : 'Add Images / PDFs'}
              </button>
              <button
                type="button"
                disabled={isLoadingFiles}
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Load Sample 2-Page Document
              </button>
            </div>
          </div>

          {/* Target KB Limit & Grayscale Scan Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <label htmlFor="pdf-custom-cap" className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Target PDF Size Ceiling (KB)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CAP_OPTIONS.map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => {
                      setTargetCapKb(cap);
                      setResult(null);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium tabular-nums cursor-pointer ${
                      targetCapKb === cap
                        ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                    }`}
                  >
                    ≤ {cap} KB
                  </button>
                ))}
              </div>
              <input
                id="pdf-custom-cap"
                type="number"
                min={30}
                max={2000}
                value={targetCapKb}
                onChange={(e) => {
                  setTargetCapKb(Math.max(30, Number(e.target.value) || 100));
                  setResult(null);
                }}
                className="w-32 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
              />
            </div>

            <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0B0B0F]">
                    <Sparkles className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                    Crisp Grayscale Scan Mode
                  </span>
                  <p className="mt-0.5 text-[11.5px] text-[#474B57]">
                    Whitens dull camera paper &amp; boosts text legibility to fit multi-page scans under 100 KB.
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable Crisp Grayscale Scan Mode"
                  checked={grayscaleScan}
                  onChange={(e) => {
                    setGrayscaleScan(e.target.checked);
                    setResult(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded accent-[#1B48E8] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}

          {/* Page Queue (Reorder / Delete) */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E6EE]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#0B0B0F] tabular-nums">
                Document Pages ({pages.length})
              </span>
              {pages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPages([]);
                    setResult(null);
                  }}
                  className="text-[12px] font-medium text-[#B42318] hover:underline cursor-pointer"
                >
                  Clear All Pages
                </button>
              )}
            </div>

            {pages.length === 0 ? (
              <p className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-6 text-center text-[13px] text-[#474B57]">
                No pages added yet. Upload certificates, ID cards, or load the 2-page sample document above.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EE] rounded-lg border border-[#E2E6EE] bg-[#FFFFFF]">
                {pages.map((page, idx) => (
                  <li key={page.id} className="flex items-center justify-between gap-3 p-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#F7F8FA] text-[12px] font-semibold text-[#474B57] tabular-nums">
                        {idx + 1}
                      </span>
                      <img
                        src={page.previewDataUrl}
                        alt={`Page ${idx + 1} thumbnail`}
                        className="h-12 w-9 shrink-0 rounded border border-[#E2E6EE] object-cover bg-white"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#0B0B0F]">
                          {page.label}
                        </p>
                        <p className="text-[11.5px] text-[#474B57] tabular-nums">
                          {page.width}×{page.height} px · {page.sourceType.toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePage(idx, -1)}
                        aria-label={`Move page ${idx + 1} up`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] hover:text-[#0B0B0F] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={() => movePage(idx, 1)}
                        aria-label={`Move page ${idx + 1} down`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] hover:text-[#0B0B0F] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePage(idx)}
                        aria-label={`Delete page ${idx + 1}`}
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
              disabled={pages.length === 0 || isCompressing}
              onClick={handleCompress}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {isCompressing
                ? `Compressing ${pages.length} page(s) under ${targetCapKb} KB...`
                : `Merge & Compress Under ${targetCapKb} KB`}
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Pre-Flight PDF Audit & Download */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                PDF Compliance Audit
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57] tabular-nums">
                Target Ceiling: ≤ {targetCapKb} KB · {grayscaleScan ? 'Crisp Grayscale Scan' : 'Original Color'}
              </p>
            </div>
            {result && (
              <span
                data-testid="pdf-compliance-badge"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
                  result.compliance.overallStatus === 'PASS'
                    ? 'bg-[#ECFDF3] text-[#067647]'
                    : 'bg-[#FEF3F2] text-[#B42318]'
                }`}
              >
                {result.compliance.overallStatus === 'PASS' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {result.compliance.overallStatus}
              </span>
            )}
          </div>

          {result ? (
            <>
              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">Output Size</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#0B0B0F]">
                    {result.inspection.sizeKb.toFixed(1)} KB
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">Merged Pages</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#0B0B0F]">
                    {result.pageCount}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2.5">
                  <div className="text-[11px] text-[#474B57]">Scale / Qual</div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#0B0B0F]">
                    {result.scaleUsed}% / {result.qualityUsed}%
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#E2E6EE]">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="bg-[#F7F8FA] text-[#474B57] border-b border-[#E2E6EE]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Check</th>
                      <th className="px-3 py-2 font-medium">Actual</th>
                      <th className="px-3 py-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EE] tabular-nums">
                    {result.compliance.checks.map((c) => (
                      <tr key={c.id}>
                        <td className="px-3 py-2 font-medium text-[#0B0B0F]">{c.label}</td>
                        <td className="px-3 py-2 text-[#474B57]">{c.actual}</td>
                        <td className="px-3 py-2 text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                              c.status === 'PASS'
                                ? 'bg-[#ECFDF3] text-[#067647]'
                                : 'bg-[#FEF3F2] text-[#B42318]'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#067647] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#05603A] cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  Download Compliant PDF ({result.inspection.sizeKb.toFixed(1)} KB)
                </span>
              </button>
            </>
          ) : (
            <div className="py-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                No compressed PDF generated yet
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Add one or more pages on the left and click &ldquo;Merge &amp; Compress&rdquo; to build a portal-ready PDF under {targetCapKb} KB.
              </p>
            </div>
          )}
        </div>

        {lastDownloadedFile && (
          <PostDownloadCard
            fileName={lastDownloadedFile}
            presetName={`Under-${targetCapKb}KB Merged PDF`}
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloadedFile(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
