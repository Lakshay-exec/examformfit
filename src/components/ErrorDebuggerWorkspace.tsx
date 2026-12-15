import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSearch,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import { PRESETS, getPresetById } from '../data/presets';
import {
  COMMON_PORTAL_ERRORS,
  diagnosePortalError,
  inspectBinary,
  validateCompliance,
  type BinaryInspection,
  type ComplianceReport,
} from '../utils/binaryInspector';
import {
  loadImageFromBlob,
  normalizeInputImageFile,
  processImageToCompliance,
  type ProcessedImageResult,
} from '../utils/imageProcessor';
import { generateSampleBrokenPng } from '../utils/sampleGenerator';
import { PostDownloadCard } from './PostDownloadCard';
import { AdSlot } from './AdSlot';

export const ErrorDebuggerWorkspace: React.FC = () => {
  const [errorQuery, setErrorQuery] = useState(COMMON_PORTAL_ERRORS[0].query);
  const diagnosis = useMemo(() => diagnosePortalError(errorQuery), [errorQuery]);

  const [targetPresetId, setTargetPresetId] = useState<string>(
    diagnosis.recommendedPresetId ?? 'nsdl-pan-photo'
  );
  const targetPreset = useMemo(() => getPresetById(targetPresetId), [targetPresetId]);

  const [rawFile, setRawFile] = useState<File | null>(null);
  const [rawInspection, setRawInspection] = useState<BinaryInspection | null>(null);
  const [fixedResult, setFixedResult] = useState<ProcessedImageResult | null>(null);
  const [isFixing, setIsFixing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastDownloadedFile, setLastDownloadedFile] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rawCompliance: ComplianceReport | null = useMemo(() => {
    if (!rawInspection) return null;
    return validateCompliance(rawInspection, {
      widthPx: targetPreset.widthPx,
      heightPx: targetPreset.heightPx,
      minWidthPx: targetPreset.minWidthPx,
      maxWidthPx: targetPreset.maxWidthPx,
      minHeightPx: targetPreset.minHeightPx,
      maxHeightPx: targetPreset.maxHeightPx,
      minKb: targetPreset.minKb,
      maxKb: targetPreset.maxKb,
      targetDpi: targetPreset.targetDpi,
      requireExactDpi: true,
      outputFormat: targetPreset.outputFormat === 'PDF' ? 'JPG' : targetPreset.outputFormat,
    });
  }, [rawInspection, targetPreset]);

  const handleInspectFile = async (file: File) => {
    setErrorMsg(null);
    setFixedResult(null);
    setLastDownloadedFile(null);
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const inspected = inspectBinary(bytes, file.name);
    setRawFile(file);
    setRawInspection(inspected);
  };

  const handleLoadSampleBroken = async () => {
    const brokenPng = await generateSampleBrokenPng();
    await handleInspectFile(brokenPng);
  };

  const handleAutoFix = async () => {
    if (!rawFile) return;
    setIsFixing(true);
    setErrorMsg(null);
    try {
      const normalized = await normalizeInputImageFile(rawFile);
      const img = await loadImageFromBlob(normalized);
      const isSig =
        targetPreset.docType === 'Signature' ||
        targetPreset.docType === 'Handwritten Declaration';
      const result = await processImageToCompliance(
        img,
        {
          targetWidth: targetPreset.widthPx,
          targetHeight: targetPreset.heightPx,
          minKb: targetPreset.minKb,
          maxKb: targetPreset.maxKb,
          targetDpi: targetPreset.targetDpi,
          requireExactDpi: true,
          outputFormat: targetPreset.outputFormat === 'JPEG' ? 'JPEG' : 'JPG',
          zoom: 1,
          panX: 0,
          panY: 0,
          rotationDeg: 0,
          enableDopStrip: false,
          dopName: '',
          dopDate: '',
          enableShadowCleaner: isSig,
          shadowStrength: 60,
          inkBoost: 45,
        },
        rawFile.name
      );
      setFixedResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to auto-fix this file.');
    } finally {
      setIsFixing(false);
    }
  };

  const handleDownloadFixed = () => {
    if (!fixedResult) return;
    const a = document.createElement('a');
    a.href = fixedResult.objectUrl;
    a.download = fixedResult.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloadedFile(fixedResult.fileName);
  };

  const shareUrl = `https://examformfit.tech/portal-upload-error-fixer?preset=${encodeURIComponent(targetPreset.id)}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Portal Error Diagnostic & Rejected File Dropzone */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div>
            <label
              htmlFor="portal-error-input"
              className="block text-[13.5px] font-semibold text-[#0B0B0F]"
            >
              1. Paste or Select Your Portal Rejection Error
            </label>
            <input
              id="portal-error-input"
              type="text"
              value={errorQuery}
              onChange={(e) => {
                const val = e.target.value;
                setErrorQuery(val);
                const nextDiag = diagnosePortalError(val);
                if (nextDiag.recommendedPresetId && getPresetById(nextDiag.recommendedPresetId).outputFormat !== 'PDF') {
                  setTargetPresetId(nextDiag.recommendedPresetId);
                }
              }}
              placeholder='e.g. "Invalid DPI: must be 200 DPI" or "Alpha channel not allowed"'
              className="mt-1.5 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3.5 py-2.5 text-[13.5px] text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {COMMON_PORTAL_ERRORS.map((errItem) => (
              <button
                key={errItem.label}
                type="button"
                onClick={() => {
                  setErrorQuery(errItem.query);
                  const nextDiag = diagnosePortalError(errItem.query);
                  if (nextDiag.recommendedPresetId && getPresetById(nextDiag.recommendedPresetId).outputFormat !== 'PDF') {
                    setTargetPresetId(nextDiag.recommendedPresetId);
                  }
                }}
                className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                  errorQuery === errItem.query
                    ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                    : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                }`}
              >
                {errItem.label}
              </button>
            ))}
          </div>

          {/* Root Cause Analysis */}
          <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-4 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#1B48E8]" aria-hidden="true" />
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">
                  {diagnosis.errorTitle}
                </h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#474B57]">
                  {diagnosis.rootCause}
                </p>
              </div>
            </div>
            <ul className="pl-6 list-disc space-y-1 text-[12.5px] text-[#0B0B0F]">
              {diagnosis.autoFixSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>

          {/* Target Compliance Rule */}
          <div>
            <label
              htmlFor="debugger-target-preset"
              className="block text-[13px] font-semibold text-[#0B0B0F]"
            >
              2. Target Portal Ruleset to Validate &amp; Repair Against
            </label>
            <select
              id="debugger-target-preset"
              value={targetPresetId}
              onChange={(e) => {
                setTargetPresetId(e.target.value);
                setFixedResult(null);
              }}
              className="mt-1.5 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2 text-[13.5px] font-medium text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none cursor-pointer"
            >
              {PRESETS.filter((p) => p.outputFormat !== 'PDF').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.widthPx}×{p.heightPx} px · {p.minKb}–{p.maxKb} KB · {p.targetDpi} DPI
                </option>
              ))}
            </select>
          </div>

          {/* Upload Rejected File */}
          <div className="rounded-xl border-2 border-dashed border-[#D5DBE7] bg-[#F7F8FA]/70 p-5 text-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif,.pdf"
              aria-label="Upload rejected file for binary inspection"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleInspectFile(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <FileSearch className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              {rawFile ? `Inspecting: ${rawFile.name}` : '3. Upload Your Rejected File to Inspect Raw Bytes'}
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Reads raw ArrayBuffer magic bytes, RGB/RGBA channels, SOF0/IHDR dimensions, and JFIF/EXIF DPI headers locally
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {rawFile ? 'Inspect Another File' : 'Select Rejected File'}
              </button>
              <button
                type="button"
                onClick={handleLoadSampleBroken}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5 text-[#B42318]" aria-hidden="true" />
                Load Sample Broken File (RGBA PNG · 96 DPI)
              </button>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
              {errorMsg}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Binary Audit Before vs After Auto-Fix */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E6EE]">
            <div>
              <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
                Binary File Inspector
              </h2>
              <p className="mt-0.5 text-[12px] text-[#474B57]">
                {fixedResult
                  ? 'All failing binary headers repaired'
                  : rawInspection
                    ? `Raw audit vs ${targetPreset.shortLabel}`
                    : 'Upload a file to inspect raw bytes'}
              </p>
            </div>

            {fixedResult ? (
              <span
                data-testid="debugger-status-badge"
                className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] px-2.5 py-1 text-[12px] font-semibold text-[#067647] tabular-nums"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                FIXED · PASS ({fixedResult.compliance.passedCount}/{fixedResult.compliance.totalCount})
              </span>
            ) : rawCompliance ? (
              <span
                data-testid="debugger-status-badge"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-semibold tabular-nums ${
                  rawCompliance.overallStatus === 'PASS'
                    ? 'bg-[#ECFDF3] text-[#067647]'
                    : 'bg-[#FEF3F2] text-[#B42318]'
                }`}
              >
                {rawCompliance.overallStatus === 'PASS' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {rawCompliance.overallStatus} ({rawCompliance.passedCount}/{rawCompliance.totalCount})
              </span>
            ) : null}
          </div>

          {rawCompliance && rawInspection ? (
            <>
              {/* Active Checks Table (shows fixed output once Auto-Fix runs) */}
              <div className="overflow-x-auto rounded-lg border border-[#E2E6EE]">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-[#F7F8FA] text-[#474B57] border-b border-[#E2E6EE]">
                    <tr>
                      <th className="px-2.5 py-2 font-medium">Property</th>
                      <th className="px-2 py-2 font-medium">Original</th>
                      {fixedResult && <th className="px-2 py-2 font-medium">Fixed</th>}
                      <th className="px-2.5 py-2 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6EE] tabular-nums">
                    {(fixedResult ? fixedResult.compliance.checks : rawCompliance.checks).map(
                      (check, idx) => {
                        const origCheck = rawCompliance.checks[idx];
                        const formatCompact = (val: string) =>
                          val
                            .replace('Missing (Defaults 96 DPI)', 'None (96 DPI)')
                            .replace('RGBA (Alpha Channel)', 'RGBA Alpha')
                            .replace('RGB (24-bit)', 'RGB 24-bit')
                            .replace(' (JFIF APP0)', ' JFIF');
                        return (
                          <tr key={check.id} className="bg-[#FFFFFF]">
                            <td className="px-2.5 py-2 font-medium text-[#0B0B0F]">
                              {check.label}
                            </td>
                            <td className="px-2 py-2 text-[#474B57]">
                              {formatCompact(origCheck?.actual ?? '—')}
                            </td>
                            {fixedResult && (
                              <td className="px-2 py-2 font-medium text-[#067647]">
                                {formatCompact(check.actual)}
                              </td>
                            )}
                            <td className="px-2.5 py-2 text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                  check.status === 'PASS'
                                    ? 'bg-[#ECFDF3] text-[#067647]'
                                    : 'bg-[#FEF3F2] text-[#B42318]'
                                }`}
                              >
                                {check.status === 'PASS' ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                )}
                                {check.status}
                              </span>
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>

              {fixedResult && (
                <div className="flex items-center justify-center rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3">
                  <img
                    src={fixedResult.objectUrl}
                    alt="Auto-fixed compliant preview"
                    className="max-h-44 w-auto border border-[#D5DBE7] bg-white"
                  />
                </div>
              )}

              {/* 1-Click Auto-Fix or Download CTA */}
              {!fixedResult ? (
                <button
                  type="button"
                  disabled={isFixing || rawInspection.detectedFormat === 'PDF'}
                  onClick={handleAutoFix}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-45 cursor-pointer"
                >
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  {isFixing
                    ? 'Patching JFIF DPI & Flattening RGB...'
                    : `Auto-Fix All Failing Issues for ${targetPreset.shortLabel}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadFixed}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#067647] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#05603A] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    Download Repaired File ({fixedResult.inspection.sizeKb.toFixed(1)} KB ·{' '}
                    {fixedResult.inspection.dpiX} DPI)
                  </span>
                </button>
              )}
            </>
          ) : (
            <div className="py-10 text-center">
              <FileSearch className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
              <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                Ready to inspect binary headers
              </p>
              <p className="mt-1 text-[12.5px] text-[#474B57]">
                Upload your rejected image or click &ldquo;Load Sample Broken File&rdquo; to see exact RGBA, DPI, and byte size failures repaired in one click.
              </p>
            </div>
          )}
        </div>

        {lastDownloadedFile && (
          <PostDownloadCard
            fileName={lastDownloadedFile}
            presetName={`${targetPreset.name} (Auto-Fixed)`}
            shareUrl={shareUrl}
            onDismiss={() => setLastDownloadedFile(null)}
          />
        )}

        <AdSlot variant="sidebar-300x250" />
      </div>
    </div>
  );
};
