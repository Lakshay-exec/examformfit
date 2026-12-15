import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FilePlus2,
  FileText,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  generateSamplePdfFile,
  inspectPdfFilesForMerge,
  mergePdfBuffersBySelection,
  type BuiltPdfOutput,
  type MergeablePdfPageItem,
} from '../../utils/converterEngine';
import { PostDownloadCard } from '../PostDownloadCard';
import { AdSlot } from '../AdSlot';

interface MergePdfConverterProps {
  onSendPdfToValidator: (file: File) => void;
}

export const MergePdfConverter: React.FC<MergePdfConverterProps> = ({
  onSendPdfToValidator,
}) => {
  const sourcesRef = useRef<Map<string, Uint8Array>>(new Map());
  const [pages, setPages] = useState<MergeablePdfPageItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [output, setOutput] = useState<BuiltPdfOutput | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddPdfs = async (files: File[]) => {
    const pdfs = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length === 0) return;
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const { sources, pages: extractedPages } = await inspectPdfFilesForMerge(pdfs);
      for (const s of sources) {
        sourcesRef.current.set(s.sourceId, s.bytes);
      }
      setPages((prev) => [...prev, ...extractedPages]);
      setOutput(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not read one of the PDFs. If encrypted, unlock it first via /unlock-pdf.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSamples = async () => {
    const [pdf1, pdf2] = await Promise.all([
      generateSamplePdfFile('MATRICULATION CERTIFICATE', 2),
      generateSamplePdfFile('CASTE & DOMICILE PROOF', 2),
    ]);
    await handleAddPdfs([pdf1, pdf2]);
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
    setOutput(null);
  };

  const deletePage = (idx: number) => {
    setPages((prev) => prev.filter((_, i) => i !== idx));
    setOutput(null);
  };

  const handleMerge = async () => {
    if (pages.length === 0) return;
    setErrorMsg(null);
    setIsMerging(true);
    try {
      if (output?.objectUrl) URL.revokeObjectURL(output.objectUrl);
      const mergedBytes = await mergePdfBuffersBySelection(
        sourcesRef.current,
        pages.map((p) => ({ sourceId: p.sourceId, pageIndex: p.pageIndex }))
      );
      const fileName = `examformfit_merged_${pages.length}_pages.pdf`;
      const blob = new Blob([mergedBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const file = new File([blob], fileName, { type: 'application/pdf' });
      setOutput({
        bytes: mergedBytes,
        blob,
        file,
        objectUrl: URL.createObjectURL(blob),
        fileName,
        pageCount: pages.length,
        sizeKb: Math.round((mergedBytes.length / 1024) * 100) / 100,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF merge failed.');
    } finally {
      setIsMerging(false);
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

  const shareUrl = 'https://examformfit.tech/merge-pdf';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Multi-PDF Upload + Page Remover List */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              aria-label="Upload multiple PDF files to merge or remove pages"
              onChange={(e) => {
                handleAddPdfs(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
              className="sr-only"
            />
            <FilePlus2 className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              Combine Multiple PDFs &amp; Delete Unwanted Pages Locally
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Uses lossless pdf-lib vector page copying — preserves original selectable text &amp; sharpness
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isLoading ? 'Reading PDFs...' : 'Add PDF Files'}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSamples}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Load Sample 2 PDFs (4 Pages)
              </button>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}

          {/* Page Reorder & Delete List */}
          <div className="space-y-2.5 pt-2 border-t border-[#E2E6EE]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#0B0B0F] tabular-nums">
                Pages to Keep ({pages.length})
              </span>
              {pages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sourcesRef.current.clear();
                    setPages([]);
                    setOutput(null);
                  }}
                  className="text-[12px] font-medium text-[#B42318] hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {pages.length === 0 ? (
              <p className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-6 text-center text-[13px] text-[#474B57]">
                No PDFs loaded yet. Upload two or more PDFs above to combine them and drop extra pages.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E6EE] rounded-lg border border-[#E2E6EE] bg-[#FFFFFF]">
                {pages.map((p, idx) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 p-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#F7F8FA] text-[12px] font-semibold text-[#474B57] tabular-nums">
                        {idx + 1}
                      </span>
                      <img
                        src={p.previewDataUrl}
                        alt={`${p.sourceFileName} ${p.pageLabel}`}
                        className="h-12 w-9 shrink-0 rounded border border-[#E2E6EE] object-cover bg-white"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#0B0B0F]">
                          {p.sourceFileName}
                        </p>
                        <p className="text-[11.5px] text-[#474B57] tabular-nums">
                          {p.pageLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePage(idx, -1)}
                        aria-label={`Move merged page ${idx + 1} up`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={() => movePage(idx, 1)}
                        aria-label={`Move merged page ${idx + 1} down`}
                        className="rounded p-1.5 text-[#474B57] hover:bg-[#F7F8FA] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePage(idx)}
                        aria-label={`Delete page ${idx + 1} from merged PDF`}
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
              disabled={pages.length === 0 || isMerging}
              onClick={handleMerge}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              {isMerging ? 'Merging Selected Pages...' : `Merge ${pages.length} Kept Page(s) Losslessly`}
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Merged PDF Output & Validator Handoff */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Merged PDF Output
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57]">
                Lossless vector copy via pdf-lib · Zero re-compression artifacts
              </p>
            </div>
            {output && (
              <span
                data-testid="merge-pdf-status"
                className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-2.5 py-1 text-[12px] font-semibold text-[#067647]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                MERGED
              </span>
            )}
          </div>

          {output ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-center tabular-nums">
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3">
                  <div className="text-[11px] text-[#474B57]">Merged Size</div>
                  <div className="mt-0.5 text-[16px] font-semibold text-[#0B0B0F]">
                    {output.sizeKb.toFixed(1)} KB
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3">
                  <div className="text-[11px] text-[#474B57]">Final Page Count</div>
                  <div className="mt-0.5 text-[16px] font-semibold text-[#0B0B0F]">
                    {output.pageCount} page(s)
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#067647] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#05603A] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span className="tabular-nums">Download Merged PDF ({output.sizeKb.toFixed(1)} KB)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendPdfToValidator(output.file)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1B48E8] bg-[#FFFFFF] px-4 py-2 text-[13.5px] font-medium text-[#1B48E8] hover:bg-[#1B48E8]/6 cursor-pointer"
                >
                  Send to Portal Validator (Compress Under 100KB / 300KB)
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                No merged PDF created yet
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Add PDFs on the left, remove any extra pages, and click Merge to combine cleanly.
              </p>
            </div>
          )}
        </div>

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName="Local PDF Merger & Page Remover"
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloaded(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
