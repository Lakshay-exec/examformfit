import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  FileEdit,
  Highlighter,
  Loader2,
  PenTool,
  RotateCw,
  Send,
  ShieldCheck,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';

interface PdfEditorWorkspaceProps {
  onSendPdfToValidator: (file: File) => void;
}

type EditorTool = 'edit-text' | 'draw' | 'text' | 'highlight' | 'whiteout';

interface DetectedPdfText {
  x: number; // normalized 0..1
  y: number; // normalized 0..1 (top)
  w: number; // normalized 0..1
  h: number; // normalized 0..1
  fontSizePx: number;
  str: string;
}

interface StrokeOp {
  kind: 'stroke';
  color: string;
  width: number;
  alpha: number;
  points: { x: number; y: number }[]; // normalized 0..1
}

interface TextOp {
  kind: 'text';
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  text: string;
  color: string;
  fontSize: number;
}

interface RectOp {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

type PageAnnotation = StrokeOp | TextOp | RectOp;

interface PageState {
  originalIndex: number;
  rotationAdd: number;
  deleted: boolean;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  if (c.length !== 6) return [0, 0, 0];
  return [
    parseInt(c.slice(0, 2), 16) / 255,
    parseInt(c.slice(2, 4), 16) / 255,
    parseInt(c.slice(4, 6), 16) / 255,
  ];
}

export const PdfEditorWorkspace: React.FC<PdfEditorWorkspaceProps> = ({ onSendPdfToValidator }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const [tool, setTool] = useState<EditorTool>('edit-text');
  const [color, setColor] = useState<string>('#0B0B0F');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [textInput, setTextInput] = useState<string>('Verified Copy');
  const [fontSize, setFontSize] = useState<number>(16);
  const [detectedTexts, setDetectedTexts] = useState<DetectedPdfText[]>([]);
  const [selectedTextIdx, setSelectedTextIdx] = useState<number | null>(null);
  const [replacementText, setReplacementText] = useState<string>('');
  const [addPageNumbers, setAddPageNumbers] = useState<boolean>(false);
  const [watermarkText, setWatermarkText] = useState<string>('');

  const [annotations, setAnnotations] = useState<Record<number, PageAnnotation[]>>({});
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedName, setExportedName] = useState<string>('');
  const [exportedFile, setExportedFile] = useState<File | null>(null);
  const [showPostDownload, setShowPostDownload] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef<boolean>(false);
  const draftOpRef = useRef<PageAnnotation | null>(null);
  const pdfDocProxyRef = useRef<unknown>(null);

  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  const visiblePages = pages.filter((p) => !p.deleted);
  const currentPageState = visiblePages[activeIdx] ?? null;

  const drawOverlay = useCallback(
    (extraOp?: PageAnnotation | null) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas || !currentPageState) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const list = [...(annotations[currentPageState.originalIndex] ?? [])];
      if (extraOp) list.push(extraOp);

      if (tool === 'edit-text') {
        detectedTexts.forEach((dt, idx) => {
          ctx.save();
          ctx.strokeStyle = idx === selectedTextIdx ? '#1B48E8' : 'rgba(27, 72, 232, 0.35)';
          ctx.lineWidth = idx === selectedTextIdx ? 2 : 1;
          ctx.setLineDash(idx === selectedTextIdx ? [] : [3, 2]);
          ctx.strokeRect(dt.x * w, dt.y * h, dt.w * w, dt.h * h);
          ctx.restore();
        });
      }

      for (const op of list) {
        if (op.kind === 'stroke') {
          if (op.points.length === 0) continue;
          ctx.save();
          ctx.globalAlpha = op.alpha;
          ctx.strokeStyle = op.color;
          ctx.lineWidth = op.width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(op.points[0].x * w, op.points[0].y * h);
          for (let i = 1; i < op.points.length; i++) {
            ctx.lineTo(op.points[i].x * w, op.points[i].y * h);
          }
          if (op.points.length === 1) {
            ctx.lineTo(op.points[0].x * w + 0.1, op.points[0].y * h + 0.1);
          }
          ctx.stroke();
          ctx.restore();
        } else if (op.kind === 'rect') {
          ctx.save();
          ctx.fillStyle = op.color;
          ctx.fillRect(op.x * w, op.y * h, op.w * w, op.h * h);
          ctx.restore();
        } else if (op.kind === 'text') {
          ctx.save();
          ctx.fillStyle = op.color;
          ctx.font = `600 ${op.fontSize}px sans-serif`;
          ctx.textBaseline = 'top';
          ctx.fillText(op.text, op.x * w, op.y * h);
          ctx.restore();
        }
      }
    },
    [annotations, currentPageState, detectedTexts, selectedTextIdx, tool]
  );

  const renderCurrentPage = useCallback(async () => {
    const proxy = pdfDocProxyRef.current as {
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number; rotation?: number }) => {
          width: number;
          height: number;
          transform: number[];
        };
        getTextContent: () => Promise<{
          items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }>;
        }>;
        render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
      }>;
    } | null;
    if (!proxy || !currentPageState || !bgCanvasRef.current || !overlayCanvasRef.current) return;

    const page = await proxy.getPage(currentPageState.originalIndex + 1);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(1.8, 720 / Math.max(1, baseVp.width));
    const vp = page.getViewport({
      scale,
      rotation: currentPageState.rotationAdd,
    });

    const bg = bgCanvasRef.current;
    const ov = overlayCanvasRef.current;
    bg.width = Math.round(vp.width);
    bg.height = Math.round(vp.height);
    ov.width = bg.width;
    ov.height = bg.height;

    const ctx = bg.getContext('2d');
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport: vp }).promise;

    // Extract selectable text runs so users can click & replace pre-written PDF text
    try {
      const tc = await page.getTextContent();
      const [a, b, c, d, e, f] = vp.transform;
      const items: DetectedPdfText[] = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim() || !it.transform) continue;
        const tx = it.transform[4];
        const ty = it.transform[5];
        const vx = a * tx + c * ty + e;
        const vy = b * tx + d * ty + f;
        const fontPx = Math.max(8, Math.hypot(it.transform[2], it.transform[3]) * scale);
        const boxW = Math.max(12, (it.width ?? fontPx * it.str.length * 0.55) * scale);
        const boxH = fontPx * 1.2;
        items.push({
          x: Math.max(0, vx / bg.width),
          y: Math.max(0, (vy - fontPx) / bg.height),
          w: Math.min(1, boxW / bg.width),
          h: Math.min(1, boxH / bg.height),
          fontSizePx: Math.round(fontPx),
          str: it.str,
        });
      }
      setDetectedTexts(items);
      setSelectedTextIdx(null);
    } catch {
      setDetectedTexts([]);
    }

    drawOverlay();
  }, [currentPageState, drawOverlay]);

  useEffect(() => {
    void renderCurrentPage();
  }, [renderCurrentPage]);

  useEffect(() => {
    drawOverlay();
  }, [drawOverlay]);

  const handleLoadPdf = async (file: File) => {
    setError(null);
    if (exportedUrl) {
      URL.revokeObjectURL(exportedUrl);
      setExportedUrl(null);
    }
    setExportedFile(null);
    setShowPostDownload(false);
    setIsLoadingPdf(true);

    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();

      const doc = await pdfjs.getDocument({ data: buf.slice() }).promise;
      pdfDocProxyRef.current = doc;
      setPdfFile(file);
      setPdfBytes(buf);
      setPages(
        Array.from({ length: doc.numPages }, (_, i) => ({
          originalIndex: i,
          rotationAdd: 0,
          deleted: false,
        }))
      );
      setActiveIdx(0);
      setAnnotations({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this PDF.');
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = overlayCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentPageState) return;
    const pt = getNormPoint(e);

    if (tool === 'edit-text') {
      const hitIdx = detectedTexts.findIndex(
        (dt) => pt.x >= dt.x && pt.x <= dt.x + dt.w && pt.y >= dt.y && pt.y <= dt.y + dt.h
      );
      if (hitIdx >= 0) {
        setSelectedTextIdx(hitIdx);
        setReplacementText(detectedTexts[hitIdx].str);
      } else {
        setSelectedTextIdx(null);
      }
      return;
    }

    if (tool === 'text') {
      const clean = textInput.trim();
      if (!clean) return;
      const op: TextOp = {
        kind: 'text',
        x: pt.x,
        y: pt.y,
        text: clean,
        color,
        fontSize,
      };
      setAnnotations((prev) => ({
        ...prev,
        [currentPageState.originalIndex]: [...(prev[currentPageState.originalIndex] ?? []), op],
      }));
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    if (tool === 'whiteout') {
      draftOpRef.current = { kind: 'rect', x: pt.x, y: pt.y, w: 0, h: 0, color: '#FFFFFF' };
    } else {
      draftOpRef.current = {
        kind: 'stroke',
        color: tool === 'highlight' ? '#FACC15' : color,
        width: tool === 'highlight' ? Math.max(14, strokeWidth * 4) : strokeWidth,
        alpha: tool === 'highlight' ? 0.35 : 1,
        points: [pt],
      };
    }
    drawOverlay(draftOpRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !draftOpRef.current) return;
    const pt = getNormPoint(e);
    if (draftOpRef.current.kind === 'stroke') {
      draftOpRef.current.points.push(pt);
    } else if (draftOpRef.current.kind === 'rect') {
      draftOpRef.current.w = pt.x - draftOpRef.current.x;
      draftOpRef.current.h = pt.y - draftOpRef.current.y;
    }
    drawOverlay(draftOpRef.current);
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !draftOpRef.current || !currentPageState) return;
    isDrawingRef.current = false;
    const finalized = draftOpRef.current;
    draftOpRef.current = null;

    if (finalized.kind === 'rect') {
      if (Math.abs(finalized.w) < 0.005 || Math.abs(finalized.h) < 0.005) {
        drawOverlay();
        return;
      }
      if (finalized.w < 0) {
        finalized.x += finalized.w;
        finalized.w = Math.abs(finalized.w);
      }
      if (finalized.h < 0) {
        finalized.y += finalized.h;
        finalized.h = Math.abs(finalized.h);
      }
    }

    setAnnotations((prev) => ({
      ...prev,
      [currentPageState.originalIndex]: [...(prev[currentPageState.originalIndex] ?? []), finalized],
    }));
  };

  const handleUndoPage = () => {
    if (!currentPageState) return;
    setAnnotations((prev) => {
      const list = prev[currentPageState.originalIndex] ?? [];
      if (list.length === 0) return prev;
      return {
        ...prev,
        [currentPageState.originalIndex]: list.slice(0, -1),
      };
    });
  };

  const handleRotatePage = () => {
    if (!currentPageState) return;
    setPages((prev) =>
      prev.map((p) =>
        p.originalIndex === currentPageState.originalIndex
          ? { ...p, rotationAdd: (p.rotationAdd + 90) % 360 }
          : p
      )
    );
  };

  const handleDeletePage = () => {
    if (!currentPageState || visiblePages.length <= 1) return;
    setPages((prev) =>
      prev.map((p) =>
        p.originalIndex === currentPageState.originalIndex ? { ...p, deleted: true } : p
      )
    );
    setActiveIdx((i) => Math.max(0, Math.min(i, visiblePages.length - 2)));
  };

  const handleExportPdf = async () => {
    if (!pdfBytes || !pdfFile) return;
    setIsExporting(true);
    setError(null);
    if (exportedUrl) {
      URL.revokeObjectURL(exportedUrl);
      setExportedUrl(null);
    }

    try {
      const srcDoc = await PDFDocument.load(pdfBytes);
      const outDoc = await PDFDocument.create();
      outDoc.setProducer('ExamFormFit PDF Editor');
      outDoc.setCreator('ExamFormFit');
      const font = await outDoc.embedFont(StandardFonts.HelveticaBold);

      const indices = visiblePages.map((p) => p.originalIndex);
      const copiedPages = await outDoc.copyPages(srcDoc, indices);

      const overlayW = overlayCanvasRef.current?.width || 720;

      for (let i = 0; i < copiedPages.length; i++) {
        const page = copiedPages[i];
        const state = visiblePages[i];
        outDoc.addPage(page);

        if (state.rotationAdd !== 0) {
          const curRot = page.getRotation().angle;
          page.setRotation(degrees((curRot + state.rotationAdd) % 360));
        }

        const { width: pw, height: ph } = page.getSize();
        const ops = annotations[state.originalIndex] ?? [];

        for (const op of ops) {
          if (op.kind === 'rect') {
            const [r, g, b] = hexToRgbTuple(op.color);
            page.drawRectangle({
              x: op.x * pw,
              y: ph - (op.y + op.h) * ph,
              width: op.w * pw,
              height: op.h * ph,
              color: rgb(r, g, b),
            });
          } else if (op.kind === 'text') {
            const [r, g, b] = hexToRgbTuple(op.color);
            const scaledFont = (op.fontSize / overlayW) * pw;
            page.drawText(op.text, {
              x: op.x * pw,
              y: ph - op.y * ph - scaledFont,
              size: Math.max(6, scaledFont),
              font,
              color: rgb(r, g, b),
            });
          } else if (op.kind === 'stroke' && op.points.length > 0) {
            const [r, g, b] = hexToRgbTuple(op.color);
            const thickness = Math.max(1, (op.width / overlayW) * pw);
            for (let j = 1; j < op.points.length; j++) {
              const p1 = op.points[j - 1];
              const p2 = op.points[j];
              page.drawLine({
                start: { x: p1.x * pw, y: ph - p1.y * ph },
                end: { x: p2.x * pw, y: ph - p2.y * ph },
                thickness,
                color: rgb(r, g, b),
                opacity: op.alpha,
              });
            }
          }
        }

        if (watermarkText.trim()) {
          page.drawText(watermarkText.trim(), {
            x: pw * 0.2,
            y: ph * 0.45,
            size: Math.max(24, pw * 0.06),
            font,
            color: rgb(0.55, 0.58, 0.65),
            opacity: 0.22,
            rotate: degrees(32),
          });
        }

        if (addPageNumbers) {
          page.drawText(`${i + 1} / ${copiedPages.length}`, {
            x: pw / 2 - 14,
            y: 16,
            size: 10,
            font,
            color: rgb(0.28, 0.3, 0.35),
          });
        }
      }

      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const cleanName = pdfFile.name.replace(/\.pdf$/i, '') + '_edited.pdf';
      const fileOut = new File([blob], cleanName, { type: 'application/pdf' });

      setExportedUrl(URL.createObjectURL(blob));
      setExportedName(cleanName);
      setExportedFile(fileOut);
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export edited PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">Interactive PDF Editor</h2>
            <p className="text-[12.5px] text-[#474B57]">
              Sign, add text, highlight, whiteout, rotate, watermark, or number pages—100% locally.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Zero Uploads
          </span>
        </div>

        {/* Upload Zone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleLoadPdf(f);
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-5 text-center hover:border-[#1B48E8] transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleLoadPdf(f);
              e.target.value = '';
            }}
          />
          <Upload className="mx-auto h-6 w-6 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-1.5 text-[13.5px] font-medium text-[#0B0B0F]">
            {pdfFile ? `Loaded: ${pdfFile.name} (${visiblePages.length} pages)` : 'Click or drop a PDF to edit'}
          </p>
        </div>

        {isLoadingPdf && (
          <div className="flex items-center gap-2 text-[13px] text-[#474B57]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1B48E8]" aria-hidden="true" />
            Rendering PDF locally…
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {currentPageState && (
          <>
            {/* Tool Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-1.5">
              {(
                [
                  { id: 'edit-text', label: 'Edit Text', icon: FileEdit },
                  { id: 'draw', label: 'Draw / Sign', icon: PenTool },
                  { id: 'text', label: 'Add Text', icon: Type },
                  { id: 'highlight', label: 'Highlight', icon: Highlighter },
                  { id: 'whiteout', label: 'Whiteout', icon: Eraser },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12.5px] font-medium cursor-pointer ${
                      tool === item.id
                        ? 'bg-[#1B48E8] text-white'
                        : 'text-[#474B57] hover:bg-[#FFFFFF]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Tool Options */}
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2.5 text-[12px]">
              {(tool === 'draw' || tool === 'text') && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[#474B57]">Color:</span>
                  {['#0B0B0F', '#1B48E8', '#B42318'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Color ${c}`}
                      className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                        color === c ? 'border-[#1B48E8] scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              )}

              {tool === 'edit-text' && (
                <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[220px]">
                  {selectedTextIdx !== null && detectedTexts[selectedTextIdx] ? (
                    <>
                      <input
                        type="text"
                        value={replacementText}
                        onChange={(e) => setReplacementText(e.target.value)}
                        className="flex-1 min-w-[140px] rounded-md border border-[#1B48E8] bg-white px-2.5 py-1 text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentPageState || selectedTextIdx === null) return;
                          const dt = detectedTexts[selectedTextIdx];
                          const whiteRect: RectOp = {
                            kind: 'rect',
                            x: Math.max(0, dt.x - 0.004),
                            y: Math.max(0, dt.y - 0.004),
                            w: dt.w + 0.008,
                            h: dt.h + 0.008,
                            color: '#FFFFFF',
                          };
                          const newText: TextOp = {
                            kind: 'text',
                            x: dt.x,
                            y: dt.y,
                            text: replacementText,
                            color,
                            fontSize: dt.fontSizePx,
                          };
                          setAnnotations((prev) => ({
                            ...prev,
                            [currentPageState.originalIndex]: [
                              ...(prev[currentPageState.originalIndex] ?? []),
                              whiteRect,
                              newText,
                            ],
                          }));
                          setSelectedTextIdx(null);
                        }}
                        className="rounded-md bg-[#1B48E8] px-3 py-1 text-[12px] font-medium text-white cursor-pointer"
                      >
                        Apply
                      </button>
                    </>
                  ) : (
                    <span className="text-[#474B57]">
                      {detectedTexts.length > 0
                        ? 'Tap any highlighted text box on the PDF to edit it.'
                        : 'No selectable text on this page (scanned PDF) — use Whiteout + Add Text.'}
                    </span>
                  )}
                </div>
              )}

              {tool === 'text' ? (
                <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[200px]">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Text to place on tap…"
                    className="flex-1 min-w-[140px] rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 text-[12.5px]"
                  />
                  <select
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="rounded-md border border-[#E2E6EE] bg-white px-2 py-1 text-[12.5px]"
                  >
                    <option value={12}>12px</option>
                    <option value={16}>16px</option>
                    <option value={22}>22px</option>
                    <option value={28}>28px</option>
                  </select>
                </div>
              ) : (
                tool !== 'whiteout' && (
                  <label className="flex items-center gap-2 text-[#474B57]">
                    <span>Size:</span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      className="w-24 accent-[#1B48E8] cursor-pointer"
                    />
                  </label>
                )
              )}

              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleUndoPage}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 font-medium text-[#0B0B0F] cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleRotatePage}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 font-medium text-[#0B0B0F] cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  90°
                </button>
                <button
                  type="button"
                  disabled={visiblePages.length <= 1}
                  onClick={handleDeletePage}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 font-medium text-[#B42318] disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Interactive PDF Page Stage */}
            <div className="flex flex-col items-center rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
              <div className="relative inline-block max-w-full shadow-sm border border-[#D5DBE7] bg-white">
                <canvas ref={bgCanvasRef} className="block max-w-full h-auto" />
                <canvas
                  ref={overlayCanvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="absolute inset-0 h-full w-full touch-none cursor-crosshair"
                />
              </div>

              {/* Page Switcher */}
              <div className="mt-3 flex items-center gap-3 text-[12.5px]">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </button>
                <span className="tabular-nums font-medium text-[#0B0B0F]">
                  Page {activeIdx + 1} of {visiblePages.length}
                </span>
                <button
                  type="button"
                  disabled={activeIdx >= visiblePages.length - 1}
                  onClick={() => setActiveIdx((i) => Math.min(visiblePages.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E6EE] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Watermark + Page Numbers + Export */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3">
              <input
                type="text"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Optional diagonal watermark (e.g. SELF ATTESTED)"
                className="rounded-md border border-[#E2E6EE] bg-white px-3 py-2 text-[12.5px]"
              />
              <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#0B0B0F] cursor-pointer px-1">
                <input
                  type="checkbox"
                  checked={addPageNumbers}
                  onChange={(e) => setAddPageNumbers(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#1B48E8]"
                />
                Add Page Numbers (1 / N)
              </label>
            </div>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleExportPdf()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-60 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {isExporting ? 'Saving PDF…' : 'Export Edited PDF'}
            </button>
          </>
        )}

        {exportedUrl && exportedFile && (
          <div className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13.5px] font-semibold text-[#067647] truncate">
              {exportedName}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={exportedUrl}
                download={exportedName}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#067647] px-3.5 py-2 text-[12.5px] font-medium text-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </a>
              <button
                type="button"
                onClick={() => onSendPdfToValidator(exportedFile)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B48E8] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1B48E8] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Compress &lt;100KB
              </button>
            </div>
          </div>
        )}

        {showPostDownload && exportedFile && (
          <PostDownloadCard
            fileName={exportedName}
            presetName="Interactive PDF Editor"
            shareUrl="https://pdf.examformfit.tech/pdf-editor"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">100% Private PDF Editing</h3>
          <p>
            Draw signatures, add text, whiteout sensitive numbers, rotate or remove pages, and add watermarks without uploading your PDF to any server.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
