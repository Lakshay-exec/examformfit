import { PDFDocument } from 'pdf-lib';
import {
  inspectBinary,
  validateCompliance,
  type BinaryInspection,
  type ComplianceReport,
} from './binaryInspector';
import { loadImageFromBlob, normalizeInputImageFile } from './imageProcessor';

export interface PdfPageItem {
  id: string;
  label: string;
  sourceType: 'image' | 'pdf';
  width: number;
  height: number;
  previewDataUrl: string;
  canvas: HTMLCanvasElement;
}

export interface CompressedPdfResult {
  bytes: Uint8Array;
  blob: Blob;
  objectUrl: string;
  fileName: string;
  pageCount: number;
  qualityUsed: number;
  scaleUsed: number;
  inspection: BinaryInspection;
  compliance: ComplianceReport;
}

let pdfJsLoaded: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfJsLoaded) {
    const mod = await import('pdfjs-dist');
    mod.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
    pdfJsLoaded = mod;
  }
  return pdfJsLoaded;
}

export async function extractPagesFromFiles(files: File[]): Promise<PdfPageItem[]> {
  const results: PdfPageItem[] = [];

  for (const file of files) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      const pdfjs = await getPdfJs();
      const buffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
      const pdf = await loadingTask.promise;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        }).promise;

        results.push({
          id: `${file.name}-p${pageNum}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: `${file.name} (Page ${pageNum})`,
          sourceType: 'pdf',
          width: canvas.width,
          height: canvas.height,
          previewDataUrl: canvas.toDataURL('image/jpeg', 0.65),
          canvas,
        });
      }
    } else {
      const blob = await normalizeInputImageFile(file);
      const img = await loadImageFromBlob(blob);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(100, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(100, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      results.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: file.name,
        sourceType: 'image',
        width: canvas.width,
        height: canvas.height,
        previewDataUrl: canvas.toDataURL('image/jpeg', 0.65),
        canvas,
      });
    }
  }

  return results;
}

function renderPageCanvas(
  sourceCanvas: HTMLCanvasElement,
  scale: number,
  grayscaleScan: boolean
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.max(240, Math.round(sourceCanvas.width * scale));
  out.height = Math.max(240, Math.round(sourceCanvas.height * scale));
  const ctx = out.getContext('2d', { willReadFrequently: grayscaleScan });
  if (!ctx) return sourceCanvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, out.width, out.height);

  if (grayscaleScan) {
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Crisp document scan curve: push paper to bright white, sharpen dark text
      let adj = (lum - 128) * 1.45 + 148;
      if (adj > 225) adj = 255;
      if (adj < 35) adj = 18;
      const v = Math.max(0, Math.min(255, Math.round(adj)));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return out;
}

function canvasToJpegBuffer(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PDF page image.'));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

async function buildPdfFromPages(
  pages: PdfPageItem[],
  scale: number,
  quality: number,
  grayscaleScan: boolean
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setProducer('ExamFormFit Client-Side Engine');
  pdfDoc.setCreator('ExamFormFit');

  for (const item of pages) {
    const rendered = renderPageCanvas(item.canvas, scale, grayscaleScan);
    const jpgBytes = await canvasToJpegBuffer(rendered, quality);
    const embedded = await pdfDoc.embedJpg(jpgBytes);

    // Fit cleanly onto standard A4 width (595.28 pt) preserving aspect ratio
    const pageW = 595.28;
    const pageH = (rendered.height / rendered.width) * pageW;
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: pageW,
      height: pageH,
    });
  }

  return pdfDoc.save({ useObjectStreams: true });
}

export async function mergeAndCompressPdf(
  pages: PdfPageItem[],
  targetMaxKb: number,
  grayscaleScan: boolean,
  outputBaseName = 'examformfit_document'
): Promise<CompressedPdfResult> {
  if (pages.length === 0) {
    throw new Error('Add at least one image or PDF page to merge and compress.');
  }

  const maxBytes = Math.floor(targetMaxKb * 1024);
  const scales = [1.0, 0.78, 0.62, 0.48, 0.36];
  let bestBytes: Uint8Array | null = null;
  let bestQuality = 0.8;
  let bestScale = 1.0;

  for (const scale of scales) {
    // Test high quality first at this scale
    const highAttempt = await buildPdfFromPages(pages, scale, 0.82, grayscaleScan);
    if (highAttempt.length <= maxBytes) {
      bestBytes = highAttempt;
      bestQuality = 0.82;
      bestScale = scale;
      break;
    }

    // Test lower bound at this scale; if even 0.18 exceeds maxBytes, move to smaller scale
    const lowAttempt = await buildPdfFromPages(pages, scale, 0.18, grayscaleScan);
    if (lowAttempt.length > maxBytes) {
      bestBytes = lowAttempt;
      bestQuality = 0.18;
      bestScale = scale;
      continue;
    }

    // Binary search JPEG quality at this scale
    let lo = 0.18;
    let hi = 0.82;
    bestBytes = lowAttempt;
    bestQuality = 0.18;
    bestScale = scale;
    for (let iter = 0; iter < 5; iter++) {
      const mid = (lo + hi) / 2;
      const attempt = await buildPdfFromPages(pages, scale, mid, grayscaleScan);
      if (attempt.length <= maxBytes) {
        bestBytes = attempt;
        bestQuality = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    break;
  }

  const finalBytes = bestBytes ?? (await buildPdfFromPages(pages, 0.36, 0.16, grayscaleScan));
  const fileName = `${outputBaseName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_under_${targetMaxKb}kb.pdf`;
  const inspection = inspectBinary(finalBytes, fileName);
  const compliance = validateCompliance(inspection, {
    widthPx: 1240,
    heightPx: 1754,
    minKb: 1,
    maxKb: targetMaxKb,
    targetDpi: 200,
    outputFormat: 'PDF',
  });

  const blob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);

  return {
    bytes: finalBytes,
    blob,
    objectUrl,
    fileName,
    pageCount: pages.length,
    qualityUsed: Math.round(bestQuality * 100),
    scaleUsed: Math.round(bestScale * 100),
    inspection,
    compliance,
  };
}
