import React from 'react';
import { AlertTriangle, CheckCircle2, Download, Eye, ShieldCheck, XCircle } from 'lucide-react';
import type { ProcessedImageResult } from '../utils/imageProcessor';
import type { DocumentType } from '../data/presets';
import { PostDownloadCard } from './PostDownloadCard';

interface CompliancePanelProps {
  result: ProcessedImageResult | null;
  isProcessing: boolean;
  docType: DocumentType;
  targetWidth: number;
  targetHeight: number;
  targetDpi: number;
  minKb: number;
  maxKb: number;
  outputFormat: string;
  showBiometricGuide: boolean;
  onToggleBiometricGuide: () => void;
  onDownload: () => void;
  lastDownloadedFile: string | null;
  presetName: string;
  shareUrl: string;
  onDismissPostDownload: () => void;
  mobileControls?: React.ReactNode;
}

export const CompliancePanel: React.FC<CompliancePanelProps> = ({
  result,
  isProcessing,
  docType,
  targetWidth,
  targetHeight,
  targetDpi,
  minKb,
  maxKb,
  outputFormat,
  showBiometricGuide,
  onToggleBiometricGuide,
  onDownload,
  lastDownloadedFile,
  presetName,
  shareUrl,
  onDismissPostDownload,
  mobileControls,
}) => {
  const isPhoto = docType === 'Passport Photo';
  const compliance = result?.compliance;
  const inspection = result?.inspection;

  return (
    <div className="space-y-4">
      {/* Live Preview & Compliance Header Card */}
      <div className="rounded-xl border border-slate-200/80 bg-[#FFFFFF] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
          <div>
            <h2 className="text-[20px] font-normal text-[#0B0B0F] leading-tight">
              Pre-Flight Compliance Validator
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#474B57] tabular-nums">
              Target: {targetWidth}×{targetHeight} px · {minKb}–{maxKb} KB · {targetDpi} DPI · {outputFormat}
            </p>
          </div>

          {compliance ? (
            <span
              key={compliance.overallStatus}
              data-testid="overall-compliance-badge"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-semibold tabular-nums whitespace-nowrap ${
                compliance.overallStatus === 'PASS'
                  ? 'bg-[#ECFDF3] text-[#067647] animate-pass-enter'
                  : 'bg-[#FEF3F2] text-[#B42318]'
              }`}
            >
              {compliance.overallStatus === 'PASS' ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {compliance.overallStatus} ({compliance.passedCount}/{compliance.totalCount})
            </span>
          ) : (
            <span className="text-[12px] font-medium text-[#474B57]">Awaiting file</span>
          )}
        </div>

        {/* Live Rendered Output Preview */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-medium text-[#474B57]">
              Live Processed Output Preview
            </span>
            {isPhoto && (
              <button
                type="button"
                onClick={onToggleBiometricGuide}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showBiometricGuide
                    ? 'bg-[#1B48E8]/10 text-[#1B48E8]'
                    : 'bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {showBiometricGuide ? 'Biometric Guide: ON' : 'Biometric Guide: OFF'}
              </button>
            )}
          </div>

          <div
            data-testid="live-preview-stage"
            className="relative flex min-h-[230px] items-center justify-center overflow-hidden rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-4"
          >
            {result ? (
              <div className="relative inline-block max-w-full shadow-sm border border-[#D5DBE7] bg-white">
                <img
                  src={result.objectUrl}
                  alt={`Processed ${presetName} preview`}
                  className="block max-h-[290px] w-auto object-contain"
                />

                {/* Biometric 70-80% Face-Coverage + Eye Line Overlay */}
                {isPhoto && showBiometricGuide && (
                  <svg
                    viewBox="0 0 200 250"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {/* Subtle mask outside oval */}
                    <defs>
                      <mask id="biometric-oval-mask">
                        <rect width="200" height="250" fill="white" />
                        <ellipse cx="100" cy="108" rx="56" ry="74" fill="black" />
                      </mask>
                    </defs>
                    <rect
                      width="200"
                      height="250"
                      fill="rgba(27, 72, 232, 0.14)"
                      mask="url(#biometric-oval-mask)"
                    />
                    {/* Top crown clearance line (~8%) */}
                    <line
                      x1="0"
                      y1="22"
                      x2="200"
                      y2="22"
                      stroke="#1B48E8"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                    />
                    {/* Eye level alignment band (40% - 45%) */}
                    <rect
                      x="0"
                      y="94"
                      width="200"
                      height="18"
                      fill="rgba(6, 118, 71, 0.14)"
                    />
                    <line
                      x1="0"
                      y1="103"
                      x2="200"
                      y2="103"
                      stroke="#067647"
                      strokeWidth="1.2"
                      strokeDasharray="5 3"
                    />
                    {/* 70-80% Face oval boundary */}
                    <ellipse
                      cx="100"
                      cy="108"
                      rx="56"
                      ry="74"
                      fill="none"
                      stroke="#1B48E8"
                      strokeWidth="1.5"
                      strokeDasharray="5 3"
                    />
                    {/* Center axis */}
                    <line
                      x1="100"
                      y1="10"
                      x2="100"
                      y2="235"
                      stroke="#1B48E8"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                    />
                    {/* Label annotations */}
                    <text x="6" y="18" fontSize="8" fill="#1B48E8" fontWeight="600">
                      HEAD CROWN
                    </text>
                    <text x="6" y="100" fontSize="8" fill="#067647" fontWeight="600">
                      EYE LINE
                    </text>
                    <text x="100" y="196" textAnchor="middle" fontSize="8" fill="#1B48E8" fontWeight="600">
                      70–80% FACE ZONE
                    </text>
                  </svg>
                )}

                {isProcessing && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/75 text-[12.5px] font-medium text-[#1B48E8]">
                    Re-encoding &amp; patching DPI...
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 px-4 max-w-xs">
                <ShieldCheck className="mx-auto h-8 w-8 text-[#9CA3AF]" aria-hidden="true" />
                <p className="mt-2.5 text-[13.5px] font-medium text-[#0B0B0F]">
                  No document loaded yet
                </p>
                <p className="mt-1 text-[12.5px] text-[#474B57]">
                  Drop a photo/signature on the left or click &ldquo;Load Sample&rdquo; to inspect real bytes, DPI headers, and compliance checks.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Mobile-only: Editing Tools placed directly below the image preview */}
        {mobileControls && <div className="mt-4 lg:hidden">{mobileControls}</div>}

        {/* Binary Audit Matrix */}
        {compliance && inspection && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-[12px] text-[#474B57] mb-2">
              <span className="font-medium text-[#0B0B0F]">Binary Header &amp; Rule Audit</span>
              <span className="tabular-nums">
                JPEG Quality: {result.qualityUsed}% · {inspection.byteSize.toLocaleString()} bytes
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#E2E6EE]">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-[#F7F8FA] text-[#474B57] border-b border-[#E2E6EE]">
                  <tr>
                    <th className="px-3 py-2 font-medium">Check</th>
                    <th className="px-3 py-2 font-medium">Required</th>
                    <th className="px-3 py-2 font-medium">Actual Output</th>
                    <th className="px-3 py-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EE] tabular-nums">
                  {compliance.checks.map((check) => (
                    <tr key={check.id} className="bg-[#FFFFFF]">
                      <td className="px-3 py-2 font-medium text-[#0B0B0F] whitespace-nowrap">
                        {check.label}
                      </td>
                      <td className="px-3 py-2 text-[#474B57] whitespace-nowrap">
                        {check.expected}
                      </td>
                      <td className="px-3 py-2 text-[#0B0B0F] font-medium whitespace-nowrap">
                        {check.actual}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                            check.status === 'PASS'
                              ? 'bg-[#ECFDF3] text-[#067647]'
                              : check.status === 'WARN'
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-[#FEF3F2] text-[#B42318]'
                          }`}
                        >
                          {check.status === 'PASS' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : check.status === 'WARN' ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                          )}
                          {check.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Primary Download CTA */}
        <div className="mt-4 pt-3 border-t border-slate-200/80">
          <button
            type="button"
            disabled={!result || isProcessing}
            onClick={onDownload}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white shadow-xs transition-all duration-150 hover:-translate-y-[1px] hover:bg-[#1438BA] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            {result ? (
              <span className="truncate tabular-nums">
                Download Compliant File ({result.inspection.sizeKb.toFixed(1)} KB · {result.inspection.dpiX ?? targetDpi} DPI)
              </span>
            ) : (
              <span>Upload a File to Download</span>
            )}
          </button>
        </div>
      </div>

      {/* Post-Download Viral Growth Card */}
      {lastDownloadedFile && (
        <PostDownloadCard
          fileName={lastDownloadedFile}
          presetName={presetName}
          shareUrl={shareUrl}
          onDismiss={onDismissPostDownload}
        />
      )}
    </div>
  );
};
