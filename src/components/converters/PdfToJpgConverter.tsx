import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileImage,
  FolderArchive,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  extractPdfPagesToImages,
  generateSamplePdfFile,
  type ExtractedPdfPageImage,
  type PdfExtractDpi,
  type PdfExtractFormat,
} from '../../utils/converterEngine';
import { PostDownloadCard } from '../PostDownloadCard';
import { AdSlot } from '../AdSlot';

interface PdfToJpgConverterProps {
  onSendImageToValidator: (file: File) => void;
}

const DPI_OPTIONS: PdfExtractDpi[] = [150, 200, 300];

export const PdfToJpgConverter: React.FC<PdfToJpgConverterProps> = ({
  onSendImageToValidator,
}) => {
  const [sourcePdf, setSourcePdf] = useState<File | null>(null);
  const [dpi, setDpi] = useState<PdfExtractDpi>(200);
  const [format, setFormat] = useState<PdfExtractFormat>('JPG');
  const [pages, setPages] = useState<ExtractedPdfPageImage[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runExtraction = async (file: File, nextDpi: PdfExtractDpi, nextFmt: PdfExtractFormat) => {
    setErrorMsg(null);
    setIsExtracting(true);
    try {
      pages.forEach((p) => URL.revokeObjectURL(p.objectUrl));
      const extracted = await extractPdfPagesToImages(file, nextDpi, nextFmt);
      setSourcePdf(file);
      setPages(extracted);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not render this PDF. If it is password-protected, unlock it first via /unlock-pdf.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleLoadSample = async () => {
    const samplePdf = await generateSamplePdfFile('PORTAL ADMIT CARD & SCORE SHEET', 2);
    await runExtraction(samplePdf, dpi, format);
  };

  const handleDownloadOne = (p: ExtractedPdfPageImage) => {
    const a = document.createElement('a');
    a.href = p.objectUrl;
    a.download = p.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloaded(p.fileName);
  };

  const handleDownloadAllZip = async () => {
    if (pages.length === 0) return;
    if (pages.length === 1) {
      handleDownloadOne(pages[0]);
      return;
    }
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const p of pages) {
        zip.file(p.fileName, p.bytes);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const zipName = `extracted_pdf_pages_${dpi}dpi.zip`;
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

  const shareUrl = 'https://examformfit.tech/pdf-to-jpg';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: PDF Upload & DPI / Format Controls */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="space-y-3">
            <div>
              <span className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Render Resolution (DPI)
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {DPI_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setDpi(opt);
                      if (sourcePdf) runExtraction(sourcePdf, opt, format);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-[12.5px] font-medium tabular-nums cursor-pointer ${
                      dpi === opt
                        ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                    }`}
                  >
                    {opt} DPI
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Output Image Format
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {(['JPG', 'PNG'] as PdfExtractFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      setFormat(fmt);
                      if (sourcePdf) runExtraction(sourcePdf, dpi, fmt);
                    }}
                    className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium cursor-pointer ${
                      format === fmt
                        ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                    }`}
                  >
                    {fmt === 'JPG' ? 'JPG (JFIF DPI Patched)' : 'PNG (Lossless)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Upload PDF file to extract pages as JPG or PNG"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) runExtraction(file, dpi, format);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <FileImage className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              {sourcePdf ? `Loaded: ${sourcePdf.name}` : 'Select a PDF to Extract Pages'}
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Renders every page locally via pdfjs-dist at exact {dpi} DPI
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={isExtracting}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {isExtracting ? 'Rendering Pages...' : sourcePdf ? 'Replace PDF' : 'Select PDF File'}
              </button>
              <button
                type="button"
                disabled={isExtracting}
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Load Sample 2-Page PDF
              </button>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}
        </div>

        <AdSlot variant="sidebar-300x250" />
      </div>

      {/* RIGHT COLUMN: Rendered Pages Grid + Download Individual / All + Validator Handoff */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Extracted Pages ({pages.length})
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57] tabular-nums">
                {dpi} DPI · {format} Output · Ready for portal upload or cropping
              </p>
            </div>

            {pages.length > 0 && (
              <button
                type="button"
                disabled={isZipping}
                onClick={handleDownloadAllZip}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B0B0F] px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-[#1E2028] disabled:opacity-45 cursor-pointer"
              >
                <FolderArchive className="h-3.5 w-3.5" aria-hidden="true" />
                {isZipping ? 'Zipping...' : `Download All (${pages.length})`}
              </button>
            )}
          </div>

          {pages.length === 0 ? (
            <div className="py-12 text-center">
              <FileImage className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                No PDF pages rendered yet
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Select any PDF on the left or load the sample PDF to extract crisp 150, 200, or 300 DPI images.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {pages.map((p) => (
                <div
                  key={p.pageNumber}
                  data-testid="extracted-pdf-page"
                  className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center justify-center rounded border border-[#E2E6EE] bg-white p-2">
                    <img
                      src={p.objectUrl}
                      alt={`Extracted page ${p.pageNumber}`}
                      className="max-h-52 w-auto object-contain"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#0B0B0F] tabular-nums">
                        Page {p.pageNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF3] px-1.5 py-0.5 text-[11px] font-semibold text-[#067647] tabular-nums">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {p.sizeKb.toFixed(1)} KB
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#474B57] tabular-nums">
                      {p.widthPx}×{p.heightPx} px · {p.dpi} DPI · {p.format}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadOne(p)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1B48E8] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download {p.format}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendImageToValidator(p.file)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#1B48E8] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] font-medium text-[#1B48E8] hover:bg-[#1B48E8]/6 cursor-pointer"
                      >
                        Send to Portal Validator
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName={`PDF to ${format} (${dpi} DPI) Extractor`}
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloaded(null)}
          />
        )}
      </div>
    </div>
  );
};
