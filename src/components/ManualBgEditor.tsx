import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Loader2, Paintbrush, Pipette, RotateCcw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { createAutoBgMaskCanvas } from '../utils/imageProcessor';
import { createAiPersonMaskCanvas, type AiProgressInfo } from '../utils/aiSegmentation';

interface ManualBgEditorProps {
  sourceImg: HTMLImageElement;
  bgColor: string;
  tolerance: number;
  maskCanvas: HTMLCanvasElement | null;
  onMaskChange: (nextMask: HTMLCanvasElement) => void;
}

export const ManualBgEditor: React.FC<ManualBgEditorProps> = ({
  sourceImg,
  bgColor,
  tolerance,
  maskCanvas,
  onMaskChange,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const workingMaskRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [brushMode, setBrushMode] = useState<'wand' | 'erase' | 'restore'>('wand');
  const [brushSize, setBrushSize] = useState<number>(24);
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [isAiRunning, setIsAiRunning] = useState<boolean>(false);
  const [aiProgress, setAiProgress] = useState<AiProgressInfo | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const cloneMask = useCallback((src: HTMLCanvasElement): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d');
    if (ctx) ctx.drawImage(src, 0, 0);
    return c;
  }, []);

  const renderComposite = useCallback(() => {
    const canvas = displayCanvasRef.current;
    const mask = workingMaskRef.current;
    if (!canvas || !mask) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = mask.width;
    const h = mask.height;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    // Draw cutout person first, then fill behind with bgColor
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(mask, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(sourceImg, 0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = bgColor || '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }, [bgColor, sourceImg]);

  useEffect(() => {
    if (maskCanvas) {
      workingMaskRef.current = maskCanvas;
    } else {
      const initial = createAutoBgMaskCanvas(sourceImg, tolerance);
      workingMaskRef.current = initial;
      onMaskChange(initial);
    }
    renderComposite();
  }, [maskCanvas, sourceImg, tolerance, onMaskChange, renderComposite]);

  useEffect(() => {
    renderComposite();
  }, [bgColor, renderComposite]);

  const getMaskPoint = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = displayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const paintStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = workingMaskRef.current;
    if (!mask) return;
    const mCtx = mask.getContext('2d');
    if (!mCtx) return;

    mCtx.save();
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    mCtx.lineWidth = brushSize;

    if (brushMode === 'erase') {
      mCtx.globalCompositeOperation = 'destination-out';
      mCtx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      mCtx.globalCompositeOperation = 'source-over';
      mCtx.strokeStyle = 'rgba(255,255,255,1)';
    }

    mCtx.beginPath();
    mCtx.moveTo(from.x, from.y);
    mCtx.lineTo(to.x, to.y);
    mCtx.stroke();
    mCtx.restore();

    renderComposite();
  };

  const magicWandEraseAt = (startX: number, startY: number) => {
    const mask = workingMaskRef.current;
    if (!mask) return;
    const w = mask.width;
    const h = mask.height;
    const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
    const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const mCtx = mask.getContext('2d', { willReadFrequently: true });
    if (!sCtx || !mCtx) return;

    sCtx.drawImage(sourceImg, 0, 0, w, h);
    const srcData = sCtx.getImageData(0, 0, w, h).data;
    const maskImg = mCtx.getImageData(0, 0, w, h);
    const mData = maskImg.data;

    const seedIdx = (sy * w + sx) * 4;
    const seedR = srcData[seedIdx];
    const seedG = srcData[seedIdx + 1];
    const seedB = srcData[seedIdx + 2];

    const maxDistSq = (tolerance * 1.35) * (tolerance * 1.35);
    const total = w * h;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const startP = sy * w + sx;
    visited[startP] = 1;
    queue[tail++] = startP;

    while (head < tail) {
      const curr = queue[head++];
      mData[curr * 4 + 3] = 0;

      const cx = curr % w;
      const cy = (curr - cx) / w;
      const neighbors = [
        cx > 0 ? curr - 1 : -1,
        cx < w - 1 ? curr + 1 : -1,
        cy > 0 ? curr - w : -1,
        cy < h - 1 ? curr + w : -1,
      ];

      for (let n = 0; n < 4; n++) {
        const next = neighbors[n];
        if (next < 0 || visited[next]) continue;
        visited[next] = 1;
        const ni = next * 4;
        if (mData[ni + 3] === 0) continue;
        const dr = srcData[ni] - seedR;
        const dg = srcData[ni + 1] - seedG;
        const db = srcData[ni + 2] - seedB;
        if (dr * dr + dg * dg + db * db <= maxDistSq) {
          queue[tail++] = next;
        }
      }
    }

    mCtx.putImageData(maskImg, 0, 0);
    renderComposite();
    onMaskChange(cloneMask(mask));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mask = workingMaskRef.current;
    if (!mask) return;
    const mCtx = mask.getContext('2d', { willReadFrequently: true });
    if (mCtx) {
      historyRef.current.push(mCtx.getImageData(0, 0, mask.width, mask.height));
      if (historyRef.current.length > 15) historyRef.current.shift();
      setCanUndo(true);
    }

    const pt = getMaskPoint(e);
    if (brushMode === 'wand') {
      magicWandEraseAt(pt.x, pt.y);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPtRef.current = pt;
    paintStroke(pt, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPtRef.current) return;
    const pt = getMaskPoint(e);
    paintStroke(lastPtRef.current, pt);
    lastPtRef.current = pt;
  };

  const commitMask = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    if (workingMaskRef.current) {
      onMaskChange(cloneMask(workingMaskRef.current));
    }
  };

  const handleUndo = () => {
    const mask = workingMaskRef.current;
    const prev = historyRef.current.pop();
    if (!mask || !prev) return;
    const mCtx = mask.getContext('2d');
    if (mCtx) {
      mCtx.putImageData(prev, 0, 0);
      renderComposite();
      onMaskChange(cloneMask(mask));
    }
    setCanUndo(historyRef.current.length > 0);
  };

  const handleAutoDetect = () => {
    setAiError(null);
    const next = createAutoBgMaskCanvas(sourceImg, tolerance);
    workingMaskRef.current = next;
    historyRef.current = [];
    setCanUndo(false);
    renderComposite();
    onMaskChange(cloneMask(next));
  };

  const handleAiCutout = async () => {
    setAiError(null);
    setIsAiRunning(true);
    setAiProgress({ label: 'Loading HD AI model…', percent: 5 });
    try {
      const mask = workingMaskRef.current;
      if (mask) {
        const mCtx = mask.getContext('2d', { willReadFrequently: true });
        if (mCtx) {
          historyRef.current.push(mCtx.getImageData(0, 0, mask.width, mask.height));
          if (historyRef.current.length > 15) historyRef.current.shift();
          setCanUndo(true);
        }
      }
      const aiMask = await createAiPersonMaskCanvas(sourceImg, (info) => setAiProgress(info));
      workingMaskRef.current = aiMask;
      renderComposite();
      onMaskChange(cloneMask(aiMask));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const friendly = msg.includes('dynamically imported module')
        ? 'AI module needs a quick page refresh (F5) to load.'
        : msg || 'AI model could not load (check internet connection).';
      setAiError(`${friendly} You can still use 1-Tap Magic Wand, Erase, or Restore below.`);
    } finally {
      setIsAiRunning(false);
      setAiProgress(null);
    }
  };

  const handleResetFullPerson = () => {
    const mask = workingMaskRef.current;
    if (!mask) return;
    const mCtx = mask.getContext('2d');
    if (mCtx) {
      mCtx.fillStyle = '#FFFFFF';
      mCtx.fillRect(0, 0, mask.width, mask.height);
      historyRef.current = [];
      setCanUndo(false);
      renderComposite();
      onMaskChange(cloneMask(mask));
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#D5DBE7] bg-[#FFFFFF] p-3">
      {/* Primary 1-Tap HD AI Cutout Button */}
      <button
        type="button"
        disabled={isAiRunning}
        onClick={() => void handleAiCutout()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B0B0F] px-3.5 py-2.5 text-[13px] font-medium text-white hover:bg-[#1B48E8] disabled:opacity-60 cursor-pointer transition-colors"
      >
        {isAiRunning ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Wand2 className="h-4 w-4" aria-hidden="true" />
        )}
        {isAiRunning ? 'Running HD AI Cutout…' : 'Auto Remove Background (HD AI)'}
      </button>

      {isAiRunning && aiProgress && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[#474B57]">
            <span>{aiProgress.label}</span>
            <span className="tabular-nums font-medium">{aiProgress.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EE]">
            <div
              className="h-full bg-[#1B48E8] transition-all duration-200"
              style={{ width: `${aiProgress.percent}%` }}
            />
          </div>
        </div>
      )}

      {aiError && (
        <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-[12px] text-[#B42318] break-words">
          {aiError}
        </div>
      )}

      {/* Interactive Cutout Canvas */}
      <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-2 flex flex-col items-center">
        <canvas
          ref={displayCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={commitMask}
          onPointerCancel={commitMask}
          className="max-h-[260px] w-auto max-w-full rounded border border-[#D5DBE7] touch-none cursor-crosshair"
        />
        <span className="mt-1.5 text-[11.5px] text-[#474B57] text-center">
          {brushMode === 'wand'
            ? 'Tap any colored pocket to erase it in 1 tap.'
            : brushMode === 'erase'
              ? 'Drag finger/mouse to erase background behind the person.'
              : 'Drag finger/mouse to restore clipped hair or clothes.'}
        </span>
      </div>

      {/* Clean 3-Tab Tool Selector */}
      <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#F7F8FA] p-1 border border-[#E2E6EE]">
        <button
          type="button"
          onClick={() => setBrushMode('wand')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-[12px] font-medium cursor-pointer transition-colors ${
            brushMode === 'wand'
              ? 'bg-[#1B48E8] text-white shadow-xs'
              : 'text-[#474B57] hover:text-[#0B0B0F]'
          }`}
        >
          <Pipette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          1-Tap Wand
        </button>
        <button
          type="button"
          onClick={() => setBrushMode('erase')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-[12px] font-medium cursor-pointer transition-colors ${
            brushMode === 'erase'
              ? 'bg-[#1B48E8] text-white shadow-xs'
              : 'text-[#474B57] hover:text-[#0B0B0F]'
          }`}
        >
          <Eraser className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Erase
        </button>
        <button
          type="button"
          onClick={() => setBrushMode('restore')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-[12px] font-medium cursor-pointer transition-colors ${
            brushMode === 'restore'
              ? 'bg-[#067647] text-white shadow-xs'
              : 'text-[#474B57] hover:text-[#0B0B0F]'
          }`}
        >
          <Paintbrush className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Restore
        </button>
      </div>

      {/* Brush Size (only shown for Erase / Restore brush modes) */}
      {brushMode !== 'wand' && (
        <div>
          <label className="flex justify-between text-[11.5px] text-[#474B57]">
            <span>Brush Size</span>
            <span className="tabular-nums font-medium text-[#0B0B0F]">{brushSize}px</span>
          </label>
          <input
            type="range"
            min={8}
            max={56}
            step={2}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="mt-1 h-7 w-full accent-[#1B48E8] cursor-pointer"
          />
        </div>
      )}

      {/* Compact Utility Row */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={handleAutoDetect}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] py-1.5 text-[11.5px] font-medium text-[#0B0B0F] hover:border-[#1B48E8] cursor-pointer"
        >
          <Sparkles className="h-3 w-3 text-[#1B48E8]" aria-hidden="true" />
          Fast Auto
        </button>
        <button
          type="button"
          disabled={!canUndo}
          onClick={handleUndo}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] py-1.5 text-[11.5px] font-medium text-[#0B0B0F] disabled:opacity-40 cursor-pointer"
        >
          <Undo2 className="h-3 w-3" aria-hidden="true" />
          Undo
        </button>
        <button
          type="button"
          onClick={handleResetFullPerson}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E6EE] bg-[#F7F8FA] py-1.5 text-[11.5px] font-medium text-[#474B57] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset
        </button>
      </div>
    </div>
  );
};
