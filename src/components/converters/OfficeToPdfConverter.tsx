import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Download, FileText, Loader2, Send, ShieldCheck, Upload } from 'lucide-react';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

interface OfficeToPdfConverterProps {
  onSendPdfToValidator: (file: File) => void;
}

const OFFICE_EXTS = ['.docx', '.doc', '.pptx', '.ppt', '.xlsx', '.xls', '.odt', '.odp', '.ods'];

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  for (const line of rawLines) {
    if (line.length <= maxCharsPerLine) {
      out.push(line);
      continue;
    }
    const words = line.split(/\s+/);
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > maxCharsPerLine) {
        if (current) out.push(current);
        current = w;
      } else {
        current = current ? `${current} ${w}` : w;
      }
    }
    if (current) out.push(current);
  }
  return out;
}

export const OfficeToPdfConverter: React.FC<OfficeToPdfConverterProps> = ({
  onSendPdfToValidator,
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [showPostDownload, setShowPostDownload] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const workerEndpoint = (import.meta.env.VITE_OFFICE_CONVERTER_URL as string | undefined)?.trim();

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const handleConvert = async () => {
    if (files.length === 0) return;
    setError(null);
    setIsConverting(true);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }
    setPdfFile(null);

    try {
      const mergedPdf = await PDFDocument.create();
      mergedPdf.setProducer('ExamFormFit Document to PDF');
      mergedPdf.setCreator('ExamFormFit');
      const font = await mergedPdf.embedFont(StandardFonts.Helvetica);

      for (const file of files) {
        const lower = file.name.toLowerCase();
        const isOffice = OFFICE_EXTS.some((ext) => lower.endsWith(ext));

        if (isOffice) {
          if (!workerEndpoint) {
            throw new Error(
              `${file.name} is an Office file (.docx/.pptx/.xlsx). Local browser conversion supports .txt, .md, .csv, and .html directly; set VITE_OFFICE_CONVERTER_URL to your LibreOffice Cloud Run / Cloudflare Container endpoint for Office files.`
            );
          }
          const form = new FormData();
          form.append('file', file);
          const resp = await fetch(workerEndpoint, { method: 'POST', body: form });
          if (!resp.ok) {
            throw new Error(`Office worker returned ${resp.status} for ${file.name}.`);
          }
          const convertedBytes = new Uint8Array(await resp.arrayBuffer());
          const srcDoc = await PDFDocument.load(convertedBytes);
          const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
          copied.forEach((p) => mergedPdf.addPage(p));
          continue;
        }

        // Pure client-side conversion for TXT / MD / CSV / HTML
        let rawText = await file.text();
        if (lower.endsWith('.html') || lower.endsWith('.htm')) {
          const doc = new DOMParser().parseFromString(rawText, 'text/html');
          rawText = doc.body?.innerText || rawText;
        }

        const lines = wrapTextLines(rawText, 84);
        const pageW = 595.28; // A4
        const pageH = 841.89;
        const margin = 48;
        const lineHeight = 15;
        const linesPerPage = Math.floor((pageH - margin * 2) / lineHeight);

        for (let i = 0; i < Math.max(1, lines.length); i += linesPerPage) {
          const page = mergedPdf.addPage([pageW, pageH]);
          const slice = lines.slice(i, i + linesPerPage);
          let y = pageH - margin;
          for (const ln of slice) {
            // Strip non-WinAnsi characters safely for StandardFonts.Helvetica
            const safeLine = ln.replace(/[^\x20-\x7E]/g, ' ');
            page.drawText(safeLine, {
              x: margin,
              y,
              size: 10.5,
              font,
              color: rgb(0.06, 0.07, 0.09),
            });
            y -= lineHeight;
          }
        }
      }

      const outBytes = await mergedPdf.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const outName =
        files.length === 1
          ? files[0].name.replace(/\.[^/.]+$/, '') + '.pdf'
          : 'examformfit_combined_docs.pdf';
      const outFile = new File([blob], outName, { type: 'application/pdf' });

      setPdfUrl(URL.createObjectURL(blob));
      setPdfFile(outFile);
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Multi-File &amp; Document to PDF Converter
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Convert TXT, Markdown, CSV, and HTML to A4 PDF locally (plus DOCX/PPTX/XLSX when your LibreOffice worker is linked).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Zero Uploads (Text/HTML)
          </span>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = Array.from(e.dataTransfer.files || []);
            if (dropped.length > 0) setFiles((prev) => [...prev, ...dropped]);
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-6 text-center hover:border-[#1B48E8] transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.csv,.html,.htm,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.odt,.odp,.ods"
            className="hidden"
            onChange={(e) => {
              const selected = Array.from(e.target.files || []);
              if (selected.length > 0) setFiles((prev) => [...prev, ...selected]);
              e.target.value = '';
            }}
          />
          <Upload className="mx-auto h-7 w-7 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
            {files.length > 0
              ? `${files.length} file(s) selected`
              : 'Click or drop TXT, MD, CSV, HTML, or Office files'}
          </p>
          <p className="mt-1 text-[12px] text-[#474B57]">
            Combine multiple files into a single A4 PDF
          </p>
        </div>

        {files.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {files.map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] px-2.5 py-1 text-[12px]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                  {f.name}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isConverting}
                onClick={() => void handleConvert()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-50 cursor-pointer"
              >
                {isConverting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4" aria-hidden="true" />
                )}
                {isConverting ? 'Converting…' : 'Convert to PDF'}
              </button>
              <button
                type="button"
                onClick={() => setFiles([])}
                className="rounded-lg border border-[#E2E6EE] px-3 py-2 text-[12.5px] text-[#474B57] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {pdfUrl && pdfFile && (
          <div className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[14px] font-semibold text-[#067647]">{pdfFile.name}</span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={pdfUrl}
                download={pdfFile.name}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#067647] px-3.5 py-2 text-[12.5px] font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </a>
              <button
                type="button"
                onClick={() => onSendPdfToValidator(pdfFile)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B48E8] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1B48E8] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Compress &lt;100KB
              </button>
            </div>
          </div>
        )}

        {showPostDownload && pdfFile && (
          <PostDownloadCard
            fileName={pdfFile.name}
            presetName="Document to PDF Converter"
            shareUrl="https://pdf.examformfit.tech/office-to-pdf"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">DOCX / PPTX LibreOffice Worker</h3>
          <p>
            Text, Markdown, CSV, and HTML convert 100% locally. For pixel-perfect Word/PowerPoint/Excel files, point{' '}
            <code className="text-[11.5px] bg-[#F7F8FA] px-1 py-0.5 rounded">VITE_OFFICE_CONVERTER_URL</code>{' '}
            in Vercel to a LibreOffice Cloud Run / Cloudflare Container service.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
