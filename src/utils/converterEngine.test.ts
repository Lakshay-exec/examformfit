import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  computePageFitDimensions,
  dpiToPdfJsScale,
  mergePdfBuffersBySelection,
  replaceFileExtension,
} from './converterEngine';
import { inspectBinary } from './binaryInspector';

test('computePageFitDimensions computes clean centered A4 bounds and exact fitted dimensions', () => {
  const a4Portrait = computePageFitDimensions(800, 1200, 'a4');
  assert.equal(a4Portrait.pageWidth, 595.28);
  assert.equal(a4Portrait.pageHeight, 841.89);
  assert.ok(a4Portrait.drawX >= 28 && a4Portrait.drawY >= 28);
  assert.ok(a4Portrait.drawWidth <= 595.28 - 56 + 0.1);

  const a4Landscape = computePageFitDimensions(1600, 900, 'a4');
  assert.equal(a4Landscape.pageWidth, 841.89);
  assert.equal(a4Landscape.pageHeight, 595.28);

  const fitted = computePageFitDimensions(1000, 500, 'fitted');
  assert.equal(fitted.pageWidth, 595.28);
  assert.equal(fitted.pageHeight, 297.64);
  assert.equal(fitted.drawX, 0);
  assert.equal(fitted.drawY, 0);
});

test('dpiToPdfJsScale maps 150/200/300 DPI cleanly relative to 72pt PDF units', () => {
  assert.equal(dpiToPdfJsScale(150), 2.083);
  assert.equal(dpiToPdfJsScale(200), 2.778);
  assert.equal(dpiToPdfJsScale(300), 4.167);
});

test('replaceFileExtension safely swaps HEIC/WEBP/PNG extensions to .jpg', () => {
  assert.equal(replaceFileExtension('IMG_2026.HEIC', 'jpg'), 'IMG_2026.jpg');
  assert.equal(replaceFileExtension('my photo (1).webp', 'jpg'), 'my_photo_1_.jpg');
});

test('mergePdfBuffersBySelection merges multiple PDFs and drops removed pages cleanly', async () => {
  const pdf1 = await PDFDocument.create();
  pdf1.addPage([400, 600]);
  pdf1.addPage([400, 600]);
  const bytes1 = await pdf1.save();

  const pdf2 = await PDFDocument.create();
  pdf2.addPage([500, 700]);
  const bytes2 = await pdf2.save();

  const sources = new Map<string, Uint8Array>([
    ['doc1', bytes1],
    ['doc2', bytes2],
  ]);

  // Keep page 0 of doc1 and page 0 of doc2 (drop page 1 of doc1)
  const merged = await mergePdfBuffersBySelection(sources, [
    { sourceId: 'doc1', pageIndex: 0 },
    { sourceId: 'doc2', pageIndex: 0 },
  ]);

  const info = inspectBinary(merged, 'merged.pdf');
  assert.equal(info.detectedFormat, 'PDF');

  const reloaded = await PDFDocument.load(merged);
  assert.equal(reloaded.getPageCount(), 2);
});
