import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  LockOpen,
  ShieldCheck,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  generateSamplePdfFile,
  unlockPasswordProtectedPdf,
  type BuiltPdfOutput,
} from '../../utils/converterEngine';
import { PostDownloadCard } from '../PostDownloadCard';
import { AdSlot } from '../AdSlot';

interface UnlockPdfConverterProps {
  onSendPdfToValidator: (file: File) => void;
}

export const UnlockPdfConverter: React.FC<UnlockPdfConverterProps> = ({
  onSendPdfToValidator,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [renderDpi, setRenderDpi] = useState<200 | 300>(200);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [output, setOutput] = useState<BuiltPdfOutput | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = (file: File) => {
    setSelectedFile(file);
    setOutput(null);
    setErrorMsg(null);
  };

  const handleLoadSample = async () => {
    const sample = await generateSamplePdfFile('E-AADHAAR / BANK STATEMENT COPY', 1);
    handleFileSelected(sample);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setErrorMsg(null);
    setIsUnlocking(true);
    try {
      if (output?.objectUrl) URL.revokeObjectURL(output.objectUrl);
      const unlocked = await unlockPasswordProtectedPdf(selectedFile, password, renderDpi);
      setOutput(unlocked);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to unlock PDF with the provided password.'
      );
    } finally {
      setIsUnlocking(false);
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

  const shareUrl = 'https://examformfit.tech/unlock-pdf';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Local Password Removal Form */}
      <div className="lg:col-span-7 space-y-4">
        <form
          onSubmit={handleUnlock}
          className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start gap-2.5 rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] p-3.5 text-[#067647]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="text-[12.5px] leading-relaxed">
              <strong>Zero-Trust Local Decryption:</strong> Neither your PDF nor its password ever leaves your browser memory. Safe for e-Aadhaar, e-PAN, ITR acknowledgements, and bank statements.
            </p>
          </div>

          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Select password-protected PDF to unlock locally"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <LockOpen className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              {selectedFile
                ? `Loaded: ${selectedFile.name}`
                : 'Select Your Password-Protected PDF (e-Aadhaar, e-PAN, Statement)'}
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Supports RC4, AES-128 &amp; AES-256 encrypted PDFs decrypted locally via pdfjs-dist
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {selectedFile ? 'Replace PDF' : 'Select Protected PDF'}
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Load Sample Statement PDF
              </button>
            </div>
          </div>

          {/* Password Input + Output Resolution */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="pdf-password-input" className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                PDF Password (leave blank if only print/copy locked)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="pdf-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter PDF password (e.g. AARA1998)"
                  autoComplete="off"
                  className="w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-2 pl-3 pr-10 text-[13.5px] text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#474B57] hover:text-[#0B0B0F] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="unlock-dpi-select" className="block text-[12.5px] font-semibold text-[#0B0B0F]">
                Export Clarity
              </label>
              <select
                id="unlock-dpi-select"
                value={renderDpi}
                onChange={(e) => setRenderDpi(Number(e.target.value) as 200 | 300)}
                className="mt-1.5 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2 text-[13px] font-medium text-[#0B0B0F] cursor-pointer"
              >
                <option value={200}>200 DPI (Compact)</option>
                <option value={300}>300 DPI (High Clarity)</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3 text-[12px] text-[#474B57] space-y-1">
            <p className="font-semibold text-[#0B0B0F]">Common Indian Document Password Formats:</p>
            <p>• <strong>e-Aadhaar (UIDAI):</strong> First 4 letters of name in CAPITALS + Year of Birth (e.g. <code className="text-[#0B0B0F]">AARA1998</code>)</p>
            <p>• <strong>e-PAN (NSDL / UTIITSL):</strong> Date of Birth in <code className="text-[#0B0B0F]">DDMMYYYY</code> format (e.g. <code className="text-[#0B0B0F]">15081998</code>)</p>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] font-medium text-[#B42318]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedFile || isUnlocking}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <LockOpen className="h-4 w-4" aria-hidden="true" />
            {isUnlocking ? 'Decrypting & Exporting Locally...' : 'Unlock & Export Unprotected PDF'}
          </button>
        </form>
      </div>

      {/* RIGHT COLUMN: Unlocked PDF Output & Validator Handoff */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Unlocked PDF Output
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57]">
                Password stripped · Ready for government &amp; bank portals
              </p>
            </div>
            {output && (
              <span
                data-testid="unlock-pdf-status"
                className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-2.5 py-1 text-[12px] font-semibold text-[#067647]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                UNLOCKED
              </span>
            )}
          </div>

          {output ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-center tabular-nums">
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3">
                  <div className="text-[11px] text-[#474B57]">Unlocked Size</div>
                  <div className="mt-0.5 text-[16px] font-semibold text-[#0B0B0F]">
                    {output.sizeKb.toFixed(1)} KB
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3">
                  <div className="text-[11px] text-[#474B57]">Pages Exported</div>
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
                  <span className="tabular-nums">Download Unlocked PDF ({output.sizeKb.toFixed(1)} KB)</span>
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
              <LockOpen className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                Awaiting PDF to unlock
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Select a protected PDF, enter its password, and export an unprotected copy ready for UPSC, PAN, or DigiLocker portals.
              </p>
            </div>
          )}
        </div>

        {lastDownloaded && (
          <PostDownloadCard
            fileName={lastDownloaded}
            presetName="Local PDF Password Remover"
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloaded(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
