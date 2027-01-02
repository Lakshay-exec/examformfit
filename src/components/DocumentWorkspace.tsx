import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  CheckCircle2,
  FolderArchive,
  Layers,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  APPLICATION_KITS,
  PRESETS,
  getKitById,
  getPresetById,
  type OutputFormat,
  type PresetSpec,
} from '../data/presets';
import {
  loadImageFromBlob,
  normalizeInputImageFile,
  processImageToCompliance,
  type ProcessedImageResult,
} from '../utils/imageProcessor';
import {
  generateSampleDeclaration,
  generateSamplePassportPhoto,
  generateSampleShadowySignature,
  generateSampleThumbImpression,
} from '../utils/sampleGenerator';
import { CompliancePanel } from './CompliancePanel';
import { AdSlot } from './AdSlot';
import { ManualBgEditor } from './ManualBgEditor';

interface SlotDraft {
  sourceFileName: string;
  sourceImg: HTMLImageElement | null;
  zoom: number;
  panX: number;
  panY: number;
  rotationDeg: number;
  enableDopStrip: boolean;
  dopName: string;
  dopDate: string;
  enableShadowCleaner: boolean;
  shadowStrength: number;
  inkBoost: number;
  enableBgReplace: boolean;
  bgColor: string;
  bgTolerance: number;
  bgMaskCanvas: HTMLCanvasElement | null;
  result: ProcessedImageResult | null;
}

function createEmptyDraft(preset: PresetSpec): SlotDraft {
  const isSignatureLike =
    preset.docType === 'Signature' ||
    preset.docType === 'Handwritten Declaration' ||
    preset.docType === 'Thumb Impression';

  return {
    sourceFileName: '',
    sourceImg: null,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotationDeg: 0,
    enableDopStrip: false,
    dopName: 'AARAV SHARMA',
    dopDate: '15-12-2026',
    enableShadowCleaner: isSignatureLike,
    shadowStrength: 62,
    inkBoost: 45,
    enableBgReplace: false,
    bgColor: '#FFFFFF',
    bgTolerance: 38,
    bgMaskCanvas: null,
    result: null,
  };
}

interface DocumentWorkspaceProps {
  mode: 'validator' | 'kit';
  initialPresetId?: string;
  initialKitId?: string;
  handoffFile?: File | null;
  onHandoffConsumed?: () => void;
  onNavigate: (path: string) => void;
}

export const DocumentWorkspace: React.FC<DocumentWorkspaceProps> = ({
  mode,
  initialPresetId,
  initialKitId,
  handoffFile,
  onHandoffConsumed,
  onNavigate,
}) => {
  const [activeKitId, setActiveKitId] = useState<string>(initialKitId ?? 'ibps-sbi-kit');
  const activeKit = useMemo(() => getKitById(activeKitId) ?? APPLICATION_KITS[0], [activeKitId]);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    if (mode === 'kit') {
      const k = getKitById(initialKitId ?? 'ibps-sbi-kit') ?? APPLICATION_KITS[0];
      return initialPresetId && k.presetIds.includes(initialPresetId)
        ? initialPresetId
        : k.presetIds[0];
    }
    return initialPresetId ?? 'ssc-photo';
  });

  // Sync preset when route changes
  useEffect(() => {
    if (mode === 'kit') {
      const k = getKitById(initialKitId ?? activeKitId) ?? APPLICATION_KITS[0];
      setActiveKitId(k.id);
      if (initialPresetId && k.presetIds.includes(initialPresetId)) {
        setSelectedPresetId(initialPresetId);
      } else {
        setSelectedPresetId(k.presetIds[0]);
      }
    } else if (initialPresetId) {
      setSelectedPresetId(initialPresetId);
    }
  }, [mode, initialKitId, initialPresetId]);

  const activePreset = useMemo(() => getPresetById(selectedPresetId), [selectedPresetId]);

  // Custom override state synced to activePreset
  const [customOpen, setCustomOpen] = useState(false);
  const [widthPx, setWidthPx] = useState(activePreset.widthPx);
  const [heightPx, setHeightPx] = useState(activePreset.heightPx);
  const [minKb, setMinKb] = useState(activePreset.minKb);
  const [maxKb, setMaxKb] = useState(activePreset.maxKb);
  const [targetDpi, setTargetDpi] = useState<number>(activePreset.targetDpi);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>(activePreset.outputFormat);

  useEffect(() => {
    setWidthPx(activePreset.widthPx);
    setHeightPx(activePreset.heightPx);
    setMinKb(activePreset.minKb);
    setMaxKb(activePreset.maxKb);
    setTargetDpi(activePreset.targetDpi);
    setOutputFormat(activePreset.outputFormat);
  }, [activePreset]);

  // Searchable preset dropdown
  const [presetSearch, setPresetSearch] = useState('');
  const [presetDropdownOpen, setPresetDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPresetDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return PRESETS.filter((p) => {
      if (p.outputFormat === 'PDF') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.portal.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.docType.toLowerCase().includes(q)
      );
    });
  }, [presetSearch]);

  const popularPresets = useMemo(
    () => PRESETS.filter((p) => p.popular && p.outputFormat !== 'PDF'),
    []
  );

  // Per-preset slot drafts (preserves all 4 files independently in Application Kit Mode!)
  const [drafts, setDrafts] = useState<Record<string, SlotDraft>>({});
  const currentDraft: SlotDraft = drafts[selectedPresetId] ?? createEmptyDraft(activePreset);

  const [showBiometricGuide, setShowBiometricGuide] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isBundlingZip, setIsBundlingZip] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [handoffBanner, setHandoffBanner] = useState<string | null>(null);
  const [lastDownloadedFile, setLastDownloadedFile] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastConsumedHandoffRef = useRef<File | null>(null);

  const updateCurrentDraft = useCallback(
    (updater: (prev: SlotDraft) => SlotDraft) => {
      setDrafts((prev) => {
        const base = prev[selectedPresetId] ?? createEmptyDraft(activePreset);
        return { ...prev, [selectedPresetId]: updater(base) };
      });
    },
    [selectedPresetId, activePreset]
  );

  // Re-process whenever active slot's source image or settings change
  useEffect(() => {
    if (!currentDraft.sourceImg) return;
    if (outputFormat === 'PDF') return;

    let cancelled = false;
    setIsProcessing(true);
    setErrorMsg(null);

    const timer = window.setTimeout(async () => {
      try {
        const processed = await processImageToCompliance(
          currentDraft.sourceImg!,
          {
            targetWidth: widthPx,
            targetHeight: heightPx,
            minKb,
            maxKb,
            targetDpi,
            requireExactDpi: activePreset.requireExactDpi,
            outputFormat: outputFormat === 'JPEG' ? 'JPEG' : 'JPG',
            zoom: currentDraft.zoom,
            panX: currentDraft.panX,
            panY: currentDraft.panY,
            rotationDeg: currentDraft.rotationDeg,
            enableDopStrip: currentDraft.enableDopStrip,
            dopName: currentDraft.dopName,
            dopDate: currentDraft.dopDate,
            enableShadowCleaner: currentDraft.enableShadowCleaner,
            shadowStrength: currentDraft.shadowStrength,
            inkBoost: currentDraft.inkBoost,
            enableBgReplace: currentDraft.enableBgReplace,
            bgColor: currentDraft.bgColor,
            bgTolerance: currentDraft.bgTolerance,
            bgMaskCanvas: currentDraft.bgMaskCanvas,
          },
          currentDraft.sourceFileName || activePreset.id
        );

        if (cancelled) {
          URL.revokeObjectURL(processed.objectUrl);
          return;
        }

        setDrafts((prev) => {
          const existing = prev[selectedPresetId] ?? createEmptyDraft(activePreset);
          if (existing.result?.objectUrl) {
            URL.revokeObjectURL(existing.result.objectUrl);
          }
          return {
            ...prev,
            [selectedPresetId]: { ...existing, result: processed },
          };
        });
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to process image locally.');
        }
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    selectedPresetId,
    activePreset,
    currentDraft.sourceImg,
    currentDraft.sourceFileName,
    currentDraft.zoom,
    currentDraft.panX,
    currentDraft.panY,
    currentDraft.rotationDeg,
    currentDraft.enableDopStrip,
    currentDraft.dopName,
    currentDraft.dopDate,
    currentDraft.enableShadowCleaner,
    currentDraft.shadowStrength,
    currentDraft.inkBoost,
    currentDraft.enableBgReplace,
    currentDraft.bgColor,
    currentDraft.bgTolerance,
    currentDraft.bgMaskCanvas,
    widthPx,
    heightPx,
    minKb,
    maxKb,
    targetDpi,
    outputFormat,
  ]);

  const handleFileLoad = useCallback(async (file: File) => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const normalizedBlob = await normalizeInputImageFile(file);
      const img = await loadImageFromBlob(normalizedBlob);
      updateCurrentDraft((prev) => ({
        ...prev,
        sourceFileName: file.name,
        sourceImg: img,
        zoom: 1,
        panX: 0,
        panY: 0,
        rotationDeg: 0,
        bgMaskCanvas: null,
      }));
    } catch (err) {
      setIsProcessing(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not read image file. Please try a JPG, PNG, WEBP, or HEIC photo.'
      );
    }
  }, [updateCurrentDraft]);

  useEffect(() => {
    if (!handoffFile || lastConsumedHandoffRef.current === handoffFile) return;
    lastConsumedHandoffRef.current = handoffFile;
    setHandoffBanner(handoffFile.name);
    void handleFileLoad(handoffFile);
    onHandoffConsumed?.();
  }, [handoffFile, handleFileLoad, onHandoffConsumed]);

  const handleLoadSampleForActive = async () => {
    setErrorMsg(null);
    let sampleFile: File;
    if (activePreset.docType === 'Signature') {
      sampleFile = await generateSampleShadowySignature();
    } else if (activePreset.docType === 'Thumb Impression') {
      sampleFile = await generateSampleThumbImpression();
    } else if (activePreset.docType === 'Handwritten Declaration') {
      sampleFile = await generateSampleDeclaration();
    } else {
      sampleFile = await generateSamplePassportPhoto();
    }
    await handleFileLoad(sampleFile);
  };

  const handleDownloadSingle = () => {
    const res = currentDraft.result;
    if (!res) return;
    const a = document.createElement('a');
    a.href = res.objectUrl;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setLastDownloadedFile(res.fileName);
  };

  const readyKitResults = useMemo(() => {
    if (mode !== 'kit') return [];
    return activeKit.presetIds
      .map((pid) => ({
        preset: getPresetById(pid),
        result: drafts[pid]?.result ?? null,
      }))
      .filter((item): item is { preset: PresetSpec; result: ProcessedImageResult } => item.result !== null);
  }, [mode, activeKit, drafts]);

  const handleDownloadAllKitFiles = async () => {
    if (readyKitResults.length === 0) return;
    setIsBundlingZip(true);
    try {
      if (readyKitResults.length === 1) {
        const only = readyKitResults[0].result;
        const a = document.createElement('a');
        a.href = only.objectUrl;
        a.download = only.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setLastDownloadedFile(only.fileName);
        return;
      }

      const zip = new JSZip();
      for (const item of readyKitResults) {
        zip.file(item.result.fileName, item.result.bytes);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const zipName = `${activeKit.id}_compliant_files.zip`;
      const a = document.createElement('a');
      a.href = url;
      a.download = zipName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setLastDownloadedFile(zipName);
    } finally {
      setIsBundlingZip(false);
    }
  };

  const currentPath =
    typeof window !== 'undefined' && window.location.pathname
      ? window.location.pathname
      : '/';
  const shareUrl = `https://examformfit.tech${currentPath}?preset=${encodeURIComponent(activePreset.id)}`;

  const isPhoto = activePreset.docType === 'Passport Photo';
  const isSignatureLike =
    activePreset.docType === 'Signature' ||
    activePreset.docType === 'Thumb Impression' ||
    activePreset.docType === 'Handwritten Declaration';

  const sampleButtonLabel =
    activePreset.docType === 'Signature'
      ? 'Load Sample Shadowy Signature'
      : activePreset.docType === 'Thumb Impression'
        ? 'Load Sample Thumb Impression'
        : activePreset.docType === 'Handwritten Declaration'
          ? 'Load Sample Declaration'
          : 'Load Sample Passport Photo';

  const handleFitEntireImage = () => {
    const img = currentDraft.sourceImg;
    if (!img) return;
    const rotated90 = Math.abs(currentDraft.rotationDeg % 180) === 90;
    const srcW = rotated90 ? img.naturalHeight : img.naturalWidth;
    const srcH = rotated90 ? img.naturalWidth : img.naturalHeight;
    const photoAreaH = currentDraft.enableDopStrip
      ? heightPx - Math.max(28, Math.round(heightPx * 0.165))
      : heightPx;
    const coverScale = Math.max(widthPx / srcW, photoAreaH / srcH);
    const containScale = Math.min(widthPx / srcW, photoAreaH / srcH);
    const fitZoom = Math.max(0.4, Math.min(1, Number((containScale / coverScale).toFixed(2))));
    updateCurrentDraft((prev) => ({ ...prev, zoom: fitZoom, panX: 0, panY: 0 }));
  };

  const renderAdjustmentControls = (idPrefix: string) => {
    if (!currentDraft.sourceImg) return null;
    return (
      <div className="space-y-3.5">
        {/* Crop, Zoom, Pan & Rotation */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#0B0B0F]">
              Crop &amp; Frame
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleFitEntireImage}
                className="rounded-md border border-[#E2E6EE] bg-[#F7F8FA] px-2.5 py-1 text-[12px] font-medium text-[#0B0B0F] hover:bg-[#FFFFFF] cursor-pointer"
              >
                Fit All
              </button>
              <button
                type="button"
                onClick={() =>
                  updateCurrentDraft((prev) => ({
                    ...prev,
                    rotationDeg: (prev.rotationDeg + 90) % 360,
                  }))
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] px-2.5 py-1 text-[12px] font-medium text-[#0B0B0F] hover:bg-[#FFFFFF] cursor-pointer"
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                90°
              </button>
              <button
                type="button"
                onClick={() =>
                  updateCurrentDraft((prev) => ({
                    ...prev,
                    zoom: 1,
                    panX: 0,
                    panY: 0,
                    rotationDeg: 0,
                  }))
                }
                className="px-1.5 py-1 text-[12px] font-medium text-[#474B57] hover:text-[#0B0B0F] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor={`${idPrefix}-zoom-slider`} className="flex justify-between text-[12px] text-[#474B57]">
                <span>Zoom</span>
                <span className="tabular-nums font-medium text-[#0B0B0F]">
                  {Math.round(currentDraft.zoom * 100)}%
                </span>
              </label>
              <input
                id={`${idPrefix}-zoom-slider`}
                type="range"
                min={0.4}
                max={4}
                step={0.05}
                value={currentDraft.zoom}
                onChange={(e) =>
                  updateCurrentDraft((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                }
                className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-pan-x-slider`} className="flex justify-between text-[12px] text-[#474B57]">
                <span>Move X</span>
                <span className="tabular-nums font-medium text-[#0B0B0F]">
                  {currentDraft.panX}%
                </span>
              </label>
              <input
                id={`${idPrefix}-pan-x-slider`}
                type="range"
                min={-150}
                max={150}
                step={2}
                value={currentDraft.panX}
                onChange={(e) =>
                  updateCurrentDraft((prev) => ({ ...prev, panX: Number(e.target.value) }))
                }
                className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-pan-y-slider`} className="flex justify-between text-[12px] text-[#474B57]">
                <span>Move Y</span>
                <span className="tabular-nums font-medium text-[#0B0B0F]">
                  {currentDraft.panY}%
                </span>
              </label>
              <input
                id={`${idPrefix}-pan-y-slider`}
                type="range"
                min={-150}
                max={150}
                step={2}
                value={currentDraft.panY}
                onChange={(e) =>
                  updateCurrentDraft((prev) => ({ ...prev, panY: Number(e.target.value) }))
                }
                className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Photo Mode: White / Solid Background Changer */}
        {isPhoto && (
          <div className="rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#0B0B0F]">
                Background
              </span>
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#0B0B0F] cursor-pointer shrink-0 min-h-[32px]">
                <input
                  type="checkbox"
                  checked={currentDraft.enableBgReplace}
                  onChange={(e) =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      enableBgReplace: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[#D5DBE7] text-[#1B48E8] focus:ring-[#1B48E8]"
                />
                White BG
              </label>
            </div>

            {currentDraft.enableBgReplace && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { hex: '#FFFFFF', label: 'White' },
                    { hex: '#F8FAFC', label: 'Off-White' },
                    { hex: '#E8F1FF', label: 'Light Blue' },
                  ].map((opt) => (
                    <button
                      key={opt.hex}
                      type="button"
                      onClick={() =>
                        updateCurrentDraft((prev) => ({ ...prev, bgColor: opt.hex }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                        currentDraft.bgColor === opt.hex
                          ? 'border-[#1B48E8] bg-[#EEF2FF] text-[#1B48E8]'
                          : 'border-[#E2E6EE] bg-[#FFFFFF] text-[#474B57]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-[#CBD5E1]"
                        style={{ backgroundColor: opt.hex }}
                      />
                      {opt.label}
                    </button>
                  ))}
                </div>

                {currentDraft.sourceImg && (
                  <ManualBgEditor
                    sourceImg={currentDraft.sourceImg}
                    bgColor={currentDraft.bgColor}
                    tolerance={currentDraft.bgTolerance}
                    maskCanvas={currentDraft.bgMaskCanvas}
                    onMaskChange={(nextMask) =>
                      updateCurrentDraft((prev) => ({ ...prev, bgMaskCanvas: nextMask }))
                    }
                  />
                )}

                <div>
                  <label
                    htmlFor={`${idPrefix}-bg-tolerance-slider`}
                    className="flex justify-between text-[11.5px] text-[#474B57]"
                  >
                    <span>Wand / Auto Sensitivity</span>
                    <span className="tabular-nums font-medium text-[#0B0B0F]">
                      {currentDraft.bgTolerance}
                    </span>
                  </label>
                  <input
                    id={`${idPrefix}-bg-tolerance-slider`}
                    type="range"
                    min={15}
                    max={80}
                    step={2}
                    value={currentDraft.bgTolerance}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        bgTolerance: Number(e.target.value),
                      }))
                    }
                    className="mt-1 h-6 w-full accent-[#1B48E8] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Photo Mode: Optional Name & Date of Photo (DOP) Strip */}
        {isPhoto && (
          <div className="rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#0B0B0F]">
                Name &amp; Date Strip (DOP)
              </span>
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#0B0B0F] cursor-pointer shrink-0 min-h-[32px]">
                <input
                  type="checkbox"
                  checked={currentDraft.enableDopStrip}
                  onChange={(e) =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      enableDopStrip: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded accent-[#1B48E8] cursor-pointer"
                />
                Enable
              </label>
            </div>

            {currentDraft.enableDopStrip && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor={`${idPrefix}-dop-name-input`} className="block text-[11.5px] font-medium text-[#474B57]">
                    Full Name
                  </label>
                  <input
                    id={`${idPrefix}-dop-name-input`}
                    type="text"
                    value={currentDraft.dopName}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({ ...prev, dopName: e.target.value }))
                    }
                    placeholder="AARAV SHARMA"
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] text-[#0B0B0F]"
                  />
                </div>
                <div>
                  <label htmlFor={`${idPrefix}-dop-date-input`} className="block text-[11.5px] font-medium text-[#474B57]">
                    Date (DD-MM-YYYY)
                  </label>
                  <input
                    id={`${idPrefix}-dop-date-input`}
                    type="text"
                    value={currentDraft.dopDate}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({ ...prev, dopDate: e.target.value }))
                    }
                    placeholder="15-12-2026"
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Signature / Declaration Mode: Adaptive Local-Threshold Shadow Cleaner */}
        {isSignatureLike && (
          <div className="rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0B0B0F]">
                <Sparkles className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Shadow &amp; Paper Cleaner
              </span>
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#0B0B0F] cursor-pointer shrink-0 min-h-[32px]">
                <input
                  type="checkbox"
                  checked={currentDraft.enableShadowCleaner}
                  onChange={(e) =>
                    updateCurrentDraft((prev) => ({
                      ...prev,
                      enableShadowCleaner: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded accent-[#1B48E8] cursor-pointer"
                />
                Clean Paper
              </label>
            </div>

            {currentDraft.enableShadowCleaner && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor={`${idPrefix}-shadow-strength-slider`}
                    className="flex justify-between text-[12px] text-[#474B57]"
                  >
                    <span>Whitening</span>
                    <span className="tabular-nums font-medium text-[#0B0B0F]">
                      {currentDraft.shadowStrength}%
                    </span>
                  </label>
                  <input
                    id={`${idPrefix}-shadow-strength-slider`}
                    type="range"
                    min={20}
                    max={95}
                    step={5}
                    value={currentDraft.shadowStrength}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        shadowStrength: Number(e.target.value),
                      }))
                    }
                    className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${idPrefix}-ink-boost-slider`}
                    className="flex justify-between text-[12px] text-[#474B57]"
                  >
                    <span>Ink Sharpness</span>
                    <span className="tabular-nums font-medium text-[#0B0B0F]">
                      {currentDraft.inkBoost}%
                    </span>
                  </label>
                  <input
                    id={`${idPrefix}-ink-boost-slider`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={currentDraft.inkBoost}
                    onChange={(e) =>
                      updateCurrentDraft((prev) => ({
                        ...prev,
                        inkBoost: Number(e.target.value),
                      }))
                    }
                    className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT COLUMN: Controls, Preset Selector, Kit Tabs & Upload Dropzone */}
      <div className="lg:col-span-7 space-y-4">
        {handoffBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#ABEFC6] bg-[#ECFDF3] px-4 py-2.5 text-[12.5px] font-medium text-[#067647]">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Loaded <strong>{handoffBanner}</strong> from Local Converter — pick your exam/ID preset and download below.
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

        {/* 4-in-1 Application Kit Mode Selector & Tabs */}
        {mode === 'kit' && (
          <div className="rounded-xl border border-slate-200/80 bg-[#FFFFFF] p-5 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E6EE]">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#1B48E8]" aria-hidden="true" />
                <span className="text-[14px] font-semibold text-[#0B0B0F]">
                  Application Kit Builder
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="kit-selector" className="sr-only">
                  Select Application Kit
                </label>
                <select
                  id="kit-selector"
                  value={activeKit.id}
                  onChange={(e) => {
                    const nextKit = getKitById(e.target.value) ?? APPLICATION_KITS[0];
                    setActiveKitId(nextKit.id);
                    setSelectedPresetId(nextKit.presetIds[0]);
                  }}
                  className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-1.5 text-[13px] font-medium text-[#0B0B0F] focus:border-[#1B48E8] focus:outline-none cursor-pointer"
                >
                  {APPLICATION_KITS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="mt-2.5 text-[12.5px] text-[#474B57]">{activeKit.summary}</p>

            {/* Kit Document Tabs */}
            <div
              role="tablist"
              aria-label="Application kit document slots"
              className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              {activeKit.presetIds.map((pid) => {
                const slotPreset = getPresetById(pid);
                const isSelected = selectedPresetId === pid;
                const slotReady = Boolean(drafts[pid]?.result);
                const isPdfSlot = slotPreset.outputFormat === 'PDF';

                return (
                  <button
                    key={pid}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      if (isPdfSlot) {
                        onNavigate('/pdf-compressor-under-100kb');
                        return;
                      }
                      setSelectedPresetId(pid);
                    }}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1B48E8] bg-[#1B48E8]/6 text-[#0B0B0F]'
                        : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:bg-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="text-[12.5px] font-semibold truncate">
                        {slotPreset.docType === 'Passport Photo'
                          ? slotPreset.id.includes('postcard')
                            ? '4×6 Postcard'
                            : 'Photo'
                          : slotPreset.docType === 'Thumb Impression'
                            ? 'Left Thumb'
                            : slotPreset.docType === 'Handwritten Declaration'
                              ? 'Declaration'
                              : slotPreset.docType === 'PDF Document'
                                ? 'ID PDF ↗'
                                : 'Signature'}
                      </span>
                      {slotReady && (
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-[#067647]"
                          aria-label="Ready"
                        />
                      )}
                    </div>
                    <span className="mt-0.5 text-[11px] text-[#474B57] tabular-nums truncate w-full">
                      {isPdfSlot
                        ? `≤${slotPreset.maxKb} KB PDF`
                        : `${slotPreset.widthPx}×${slotPreset.heightPx} · ${slotPreset.minKb}–${slotPreset.maxKb}KB`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Download All Compliant Files Action */}
            <div className="mt-3 pt-3 border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] text-[#474B57] tabular-nums">
                Kit Progress: <strong className="text-[#0B0B0F]">{readyKitResults.length}</strong> of{' '}
                {activeKit.presetIds.filter((id) => getPresetById(id).outputFormat !== 'PDF').length} image slots ready
              </span>
              <button
                type="button"
                disabled={readyKitResults.length === 0 || isBundlingZip}
                onClick={handleDownloadAllKitFiles}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B0B0F] px-3.5 py-2 text-[12.5px] font-medium text-white shadow-xs hover:-translate-y-[1px] hover:bg-[#1E2028] disabled:translate-y-0 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <FolderArchive className="h-3.5 w-3.5" aria-hidden="true" />
                {isBundlingZip
                  ? 'Bundling ZIP...'
                  : `Download All Compliant Files (${readyKitResults.length})`}
              </button>
            </div>
          </div>
        )}

        {/* Preset Selector & Quick Chips */}
        <div className="rounded-xl border border-slate-200/80 bg-[#FFFFFF] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <label
                htmlFor="preset-search-input"
                className="block text-[13.5px] font-semibold text-[#0B0B0F]"
              >
                {mode === 'kit'
                  ? `Active Kit Slot: ${activePreset.name}`
                  : `Portal / Exam Preset (${PRESETS.length} Verified Specs)`}
              </label>
              <p className="text-[12px] text-[#474B57]">
                {activePreset.portal} · {activePreset.region} · {activePreset.docType}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomOpen((v) => !v)}
              aria-expanded={customOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                customOpen
                  ? 'border-[#1B48E8] bg-[#1B48E8]/8 text-[#1B48E8]'
                  : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#0B0B0F] hover:bg-[#FFFFFF]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Custom Override
            </button>
          </div>

          {mode === 'validator' && (
            <>
              {/* Searchable Preset Combobox */}
              <div ref={dropdownRef} className="relative">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
                    aria-hidden="true"
                  />
                  <input
                    id="preset-search-input"
                    type="text"
                    value={presetDropdownOpen ? presetSearch : activePreset.name}
                    onFocus={() => {
                      setPresetSearch('');
                      setPresetDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setPresetSearch(e.target.value);
                      setPresetDropdownOpen(true);
                    }}
                    placeholder="Search UPSC, SSC, IBPS, PAN 200 DPI, NEET, UPPSC, US Visa DS-160..."
                    className="w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-2.5 pl-9 pr-4 text-[13.5px] font-medium text-[#0B0B0F] placeholder:text-[#6B7280] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
                  />
                </div>

                {presetDropdownOpen && (
                  <div
                    role="listbox"
                    aria-label="Exam and portal presets"
                    className="absolute left-0 right-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-1.5 shadow-lg"
                  >
                    {filteredPresets.length === 0 ? (
                      <p className="px-3 py-4 text-center text-[13px] text-[#474B57]">
                        No presets match &ldquo;{presetSearch}&rdquo;. Use Custom Override to enter exact dimensions.
                      </p>
                    ) : (
                      filteredPresets.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          role="option"
                          aria-selected={p.id === selectedPresetId}
                          onClick={() => {
                            setSelectedPresetId(p.id);
                            setPresetDropdownOpen(false);
                            setPresetSearch('');
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                            p.id === selectedPresetId
                              ? 'bg-[#1B48E8]/8 text-[#1B48E8] font-semibold'
                              : 'text-[#0B0B0F] hover:bg-[#F7F8FA]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{p.name}</div>
                            <div className="text-[11.5px] text-[#474B57] truncate">
                              {p.region} · {p.subCategory} · {p.docType}
                            </div>
                          </div>
                          <span className="shrink-0 text-[11.5px] font-medium text-[#474B57] tabular-nums">
                            {p.widthPx}×{p.heightPx} · {p.minKb}–{p.maxKb}KB · {p.targetDpi} DPI
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Quick Popular Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {popularPresets.map((p) => {
                  const active = p.id === selectedPresetId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPresetId(p.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-all duration-150 hover:-translate-y-[1px] cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#1B48E8] bg-[#1B48E8] text-white shadow-xs'
                          : 'border-slate-200/80 bg-[#F7F8FA] text-[#474B57] hover:border-[#C5CCD8] hover:text-[#0B0B0F]'
                      }`}
                    >
                      {p.shortLabel}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Preset Rule Note */}
          <p className="text-[12.5px] text-[#474B57] bg-[#F7F8FA] rounded-lg px-3 py-2 border border-[#E2E6EE]">
            <strong className="text-[#0B0B0F]">Portal Rule:</strong> {activePreset.notes}
          </p>

          {/* Custom Override Panel */}
          {customOpen && (
            <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#0B0B0F]">
                  Custom Override Controls
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setWidthPx(activePreset.widthPx);
                    setHeightPx(activePreset.heightPx);
                    setMinKb(activePreset.minKb);
                    setMaxKb(activePreset.maxKb);
                    setTargetDpi(activePreset.targetDpi);
                    setOutputFormat(activePreset.outputFormat);
                  }}
                  className="text-[12px] font-medium text-[#1B48E8] hover:underline cursor-pointer"
                >
                  Reset to Preset
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="override-width" className="block text-[11.5px] font-medium text-[#474B57]">
                    Width (px)
                  </label>
                  <input
                    id="override-width"
                    type="number"
                    min={50}
                    max={3000}
                    value={widthPx}
                    onChange={(e) => setWidthPx(Math.max(50, Number(e.target.value) || 200))}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  />
                </div>
                <div>
                  <label htmlFor="override-height" className="block text-[11.5px] font-medium text-[#474B57]">
                    Height (px)
                  </label>
                  <input
                    id="override-height"
                    type="number"
                    min={50}
                    max={3000}
                    value={heightPx}
                    onChange={(e) => setHeightPx(Math.max(50, Number(e.target.value) || 200))}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  />
                </div>
                <div>
                  <label htmlFor="override-minkb" className="block text-[11.5px] font-medium text-[#474B57]">
                    Min Size (KB)
                  </label>
                  <input
                    id="override-minkb"
                    type="number"
                    min={1}
                    max={2000}
                    value={minKb}
                    onChange={(e) => setMinKb(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  />
                </div>
                <div>
                  <label htmlFor="override-maxkb" className="block text-[11.5px] font-medium text-[#474B57]">
                    Max Size (KB)
                  </label>
                  <input
                    id="override-maxkb"
                    type="number"
                    min={5}
                    max={5000}
                    value={maxKb}
                    onChange={(e) => setMaxKb(Math.max(5, Number(e.target.value) || 50))}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  />
                </div>
                <div>
                  <label htmlFor="override-dpi" className="block text-[11.5px] font-medium text-[#474B57]">
                    Target JFIF DPI
                  </label>
                  <select
                    id="override-dpi"
                    value={targetDpi}
                    onChange={(e) => setTargetDpi(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] tabular-nums text-[#0B0B0F]"
                  >
                    <option value={96}>96 DPI</option>
                    <option value={200}>200 DPI (PAN / IBPS)</option>
                    <option value={300}>300 DPI (UPSC / Visa)</option>
                    <option value={600}>600 DPI</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="override-format" className="block text-[11.5px] font-medium text-[#474B57]">
                    Output Format
                  </label>
                  <select
                    id="override-format"
                    value={outputFormat}
                    onChange={(e) => {
                      const val = e.target.value as OutputFormat;
                      if (val === 'PDF') {
                        onNavigate('/pdf-compressor-under-100kb');
                        return;
                      }
                      setOutputFormat(val);
                    }}
                    className="mt-1 w-full rounded-md border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[13px] text-[#0B0B0F]"
                  >
                    <option value="JPG">JPG (.jpg)</option>
                    <option value="JPEG">JPEG (.jpeg)</option>
                    <option value="PDF">PDF (Open PDF Tool ↗)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileLoad(file);
            }}
            className={`rounded-xl border-2 border-dashed p-5 sm:p-6 text-center transition-all duration-150 ${
              isDragging
                ? 'border-[#1B48E8] bg-[#1B48E8]/6 ring-2 ring-[#1B48E8]/20 animate-dropzone-pulse'
                : 'border-[#D5DBE7] bg-[#F7F8FA]/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              aria-label={`Upload ${activePreset.docType}`}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileLoad(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
            <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
              {currentDraft.sourceFileName
                ? `Loaded: ${currentDraft.sourceFileName}`
                : `Drop your ${activePreset.docType} here`}
            </p>
            <p className="mt-0.5 text-[12px] text-[#474B57]">
              Supports JPG, PNG, WEBP &amp; iPhone HEIC/HEIF · Processed strictly on your device
            </p>
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13px] font-medium text-white shadow-xs hover:-translate-y-[1px] hover:bg-[#1438BA] transition-all duration-150 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {currentDraft.sourceFileName ? 'Replace File' : 'Select Image File'}
              </button>
              <button
                type="button"
                onClick={handleLoadSampleForActive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] shadow-xs hover:-translate-y-[1px] hover:bg-[#F7F8FA] transition-all duration-150 cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                {sampleButtonLabel}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] font-medium text-[#B42318]"
            >
              {errorMsg}
            </div>
          )}

        </div>
      </div>

      {/* RIGHT COLUMN: Pre-Flight Compliance Validator + Live Preview (with mobile controls directly below image preview) + Sidebar AdSlot */}
      <div className="lg:col-span-5 lg:row-span-2 space-y-4">
        <CompliancePanel
          result={currentDraft.result}
          isProcessing={isProcessing}
          docType={activePreset.docType}
          targetWidth={widthPx}
          targetHeight={heightPx}
          targetDpi={targetDpi}
          minKb={minKb}
          maxKb={maxKb}
          outputFormat={outputFormat}
          showBiometricGuide={showBiometricGuide}
          onToggleBiometricGuide={() => setShowBiometricGuide((v) => !v)}
          onDownload={handleDownloadSingle}
          lastDownloadedFile={lastDownloadedFile}
          presetName={activePreset.name}
          shareUrl={shareUrl}
          onDismissPostDownload={() => setLastDownloadedFile(null)}
          mobileControls={renderAdjustmentControls('mobile')}
        />
        <AdSlot variant="sidebar-300x250" />
      </div>

      {/* LEFT BOTTOM (Desktop only — mobile renders controls directly below the image preview inside CompliancePanel) */}
      {currentDraft.sourceImg && (
        <div className="hidden lg:block lg:col-span-7 rounded-xl border border-slate-200/80 bg-[#FFFFFF] p-5 sm:p-6 shadow-xs">
          {renderAdjustmentControls('desktop')}
        </div>
      )}
    </div>
  );
};
