import test from 'node:test';
import assert from 'node:assert/strict';
import {
  diagnosePortalError,
  inspectBinary,
  padJpegToMinBytes,
  patchJpegDpi,
  validateCompliance,
} from './binaryInspector';

/** Builds a minimal synthetic JPEG binary with SOI, optional JFIF APP0, SOF0 (width/height), and EOI */
function makeSyntheticJpeg(width: number, height: number, dpi: number | null, extraBytes = 15000): Uint8Array {
  const parts: number[] = [0xff, 0xd8]; // SOI

  if (dpi !== null) {
    parts.push(
      0xff, 0xe0, // APP0
      0x00, 0x10, // length 16
      0x4a, 0x46, 0x49, 0x46, 0x00, // JFIF\0
      0x01, 0x01, // v1.01
      0x01, // units = DPI
      (dpi >> 8) & 0xff, dpi & 0xff,
      (dpi >> 8) & 0xff, dpi & 0xff,
      0x00, 0x00
    );
  }

  // SOF0 segment: length 17, precision 8, height, width, 3 components (RGB/YCbCr)
  parts.push(
    0xff, 0xc0,
    0x00, 0x11,
    0x08,
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x03,
    0x01, 0x11, 0x00,
    0x02, 0x11, 0x01,
    0x03, 0x11, 0x01
  );

  // SOS + dummy payload
  parts.push(0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00);
  for (let i = 0; i < extraBytes; i++) parts.push(0x42);
  parts.push(0xff, 0xd9); // EOI
  return new Uint8Array(parts);
}

/** Builds a minimal synthetic PNG binary with IHDR (colorType 6 = RGBA) and optional pHYs */
function makeSyntheticPng(width: number, height: number, colorType = 6): Uint8Array {
  const ihdr = new Uint8Array(25);
  // length = 13
  ihdr[3] = 13;
  // "IHDR"
  ihdr[4] = 0x49; ihdr[5] = 0x48; ihdr[6] = 0x44; ihdr[7] = 0x52;
  // width
  ihdr[8] = (width >>> 24) & 0xff; ihdr[9] = (width >>> 16) & 0xff; ihdr[10] = (width >>> 8) & 0xff; ihdr[11] = width & 0xff;
  // height
  ihdr[12] = (height >>> 24) & 0xff; ihdr[13] = (height >>> 16) & 0xff; ihdr[14] = (height >>> 8) & 0xff; ihdr[15] = height & 0xff;
  ihdr[16] = 8; // bit depth
  ihdr[17] = colorType;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const iend = new Uint8Array([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0, 0, 0, 0]);
  const out = new Uint8Array(sig.length + ihdr.length + iend.length);
  out.set(sig, 0);
  out.set(ihdr, sig.length);
  out.set(iend, sig.length + ihdr.length);
  return out;
}

test('inspectBinary reads JPEG dimensions, RGB color space, and JFIF APP0 DPI', () => {
  const jpg = makeSyntheticJpeg(213, 213, 96, 24000);
  const info = inspectBinary(jpg, 'pan_test.jpg');

  assert.equal(info.detectedFormat, 'JPEG');
  assert.equal(info.widthPx, 213);
  assert.equal(info.heightPx, 213);
  assert.equal(info.aspectRatio, 1);
  assert.equal(info.colorSpace, 'RGB (24-bit)');
  assert.equal(info.hasAlphaChannel, false);
  assert.equal(info.dpiX, 96);
  assert.equal(info.dpiY, 96);
  assert.equal(info.dpiSource, 'JFIF APP0');
});

test('patchJpegDpi overwrites existing JFIF APP0 header to exact 200 DPI and 300 DPI', () => {
  const original = makeSyntheticJpeg(213, 213, 96, 20000);
  const patched200 = patchJpegDpi(original, 200);
  const info200 = inspectBinary(patched200);
  assert.equal(info200.dpiX, 200);
  assert.equal(info200.dpiY, 200);
  assert.equal(info200.widthPx, 213);

  const patched300 = patchJpegDpi(original, 300);
  const info300 = inspectBinary(patched300);
  assert.equal(info300.dpiX, 300);
  assert.equal(info300.dpiY, 300);
});

test('patchJpegDpi inserts a new JFIF APP0 header when JPEG has none', () => {
  const noApp0 = makeSyntheticJpeg(600, 600, null, 25000);
  assert.equal(inspectBinary(noApp0).dpiX, null);

  const patched = patchJpegDpi(noApp0, 300);
  const info = inspectBinary(patched);
  assert.equal(info.dpiX, 300);
  assert.equal(info.dpiY, 300);
  assert.equal(info.dpiSource, 'JFIF APP0');
  assert.equal(info.widthPx, 600);
  assert.equal(info.heightPx, 600);
});

test('padJpegToMinBytes raises undersized signatures cleanly above strict 10 KB floor', () => {
  const tinySig = makeSyntheticJpeg(140, 60, 200, 4200);
  assert.ok(tinySig.length < 10240);

  const padded = padJpegToMinBytes(tinySig, 11 * 1024);
  assert.ok(padded.length >= 11 * 1024);
  const info = inspectBinary(padded);
  assert.equal(info.detectedFormat, 'JPEG');
  assert.equal(info.dpiX, 200);
  assert.equal(info.widthPx, 140);
  assert.equal(info.heightPx, 60);
});

test('inspectBinary flags RGBA PNG alpha channel and validateCompliance marks FAIL', () => {
  const png = makeSyntheticPng(800, 600, 6);
  const info = inspectBinary(png, 'broken.png');
  assert.equal(info.detectedFormat, 'PNG');
  assert.equal(info.hasAlphaChannel, true);
  assert.equal(info.colorSpace, 'RGBA (Alpha Channel)');

  const report = validateCompliance(info, {
    widthPx: 213,
    heightPx: 213,
    minKb: 5,
    maxKb: 50,
    targetDpi: 200,
    requireExactDpi: true,
    outputFormat: 'JPG',
  });
  assert.equal(report.overallStatus, 'FAIL');
  assert.equal(report.checks.find((c) => c.id === 'colorspace')?.status, 'FAIL');
  assert.equal(report.checks.find((c) => c.id === 'format')?.status, 'FAIL');
});

test('validateCompliance returns PASS when all binary properties match NSDL PAN spec', () => {
  const compliant = patchJpegDpi(makeSyntheticJpeg(213, 213, 96, 26000), 200);
  const info = inspectBinary(compliant, 'nsdl_pan.jpg');
  const report = validateCompliance(info, {
    widthPx: 213,
    heightPx: 213,
    minKb: 5,
    maxKb: 50,
    targetDpi: 200,
    requireExactDpi: true,
    outputFormat: 'JPG',
  });
  assert.equal(report.overallStatus, 'PASS');
  assert.equal(report.passedCount, report.totalCount);
});

test('diagnosePortalError maps real portal rejection messages accurately', () => {
  const dpiDiag = diagnosePortalError('Invalid DPI: Must be 200 DPI for NSDL');
  assert.equal(dpiDiag.id, 'dpi-mismatch');
  assert.equal(dpiDiag.suggestedTargetDpi, 200);

  const alphaDiag = diagnosePortalError('Alpha channel not allowed in photo');
  assert.equal(alphaDiag.id, 'alpha-channel');

  const sizeDiag = diagnosePortalError('Size must be 10KB-20KB');
  assert.equal(sizeDiag.id, 'kb-range');
});
