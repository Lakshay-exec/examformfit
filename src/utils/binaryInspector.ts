import type { OutputFormat } from '../data/presets';

export type DetectedFormat = 'JPEG' | 'PNG' | 'PDF' | 'WEBP' | 'HEIC' | 'UNKNOWN';
export type ColorSpaceInfo = 'RGB (24-bit)' | 'RGBA (Alpha Channel)' | 'Grayscale' | 'CMYK' | 'PDF Document' | 'Unknown';

export interface BinaryInspection {
  fileName: string;
  byteSize: number;
  sizeKb: number;
  detectedFormat: DetectedFormat;
  widthPx: number | null;
  heightPx: number | null;
  aspectRatio: number | null;
  colorSpace: ColorSpaceInfo;
  hasAlphaChannel: boolean;
  dpiX: number | null;
  dpiY: number | null;
  dpiSource: 'JFIF APP0' | 'EXIF APP1' | 'PNG pHYs' | 'None';
  pdfPageCount: number | null;
}

export interface ComplianceRuleSpec {
  widthPx: number;
  heightPx: number;
  minWidthPx?: number;
  maxWidthPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  minKb: number;
  maxKb: number;
  targetDpi: number;
  requireExactDpi?: boolean;
  outputFormat: OutputFormat;
}

export interface ComplianceCheckItem {
  id: string;
  label: string;
  expected: string;
  actual: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  detail: string;
}

export interface ComplianceReport {
  overallStatus: 'PASS' | 'FAIL';
  passedCount: number;
  totalCount: number;
  checks: ComplianceCheckItem[];
}

export interface ErrorDiagnosis {
  id: string;
  errorTitle: string;
  rootCause: string;
  autoFixSteps: string[];
  recommendedPresetId?: string;
  suggestedTargetDpi?: 96 | 200 | 300 | 600;
  suggestedMaxKb?: number;
  suggestedMinKb?: number;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3]
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] +
    (bytes[offset + 1] << 8) +
    (bytes[offset + 2] << 16) +
    ((bytes[offset + 3] << 24) >>> 0)
  );
}

function matchAscii(bytes: Uint8Array, offset: number, str: string): boolean {
  if (offset + str.length > bytes.length) return false;
  for (let i = 0; i < str.length; i++) {
    if (bytes[offset + i] !== str.charCodeAt(i)) return false;
  }
  return true;
}

function parseExifDpi(bytes: Uint8Array, tiffStart: number): { dpiX: number; dpiY: number } | null {
  if (tiffStart + 8 > bytes.length) return null;
  const littleEndian = bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
  const bigEndian = bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d;
  if (!littleEndian && !bigEndian) return null;

  const r16 = (off: number) => (littleEndian ? readUint16LE(bytes, off) : readUint16BE(bytes, off));
  const r32 = (off: number) => (littleEndian ? readUint32LE(bytes, off) : readUint32BE(bytes, off));

  const ifdOffset = r32(tiffStart + 4);
  const dirStart = tiffStart + ifdOffset;
  if (dirStart + 2 > bytes.length) return null;

  const numEntries = r16(dirStart);
  let xRes: number | null = null;
  let yRes: number | null = null;
  let unit = 2; // 2 = inches, 3 = cm

  for (let i = 0; i < numEntries; i++) {
    const entry = dirStart + 2 + i * 12;
    if (entry + 12 > bytes.length) break;
    const tag = r16(entry);
    if (tag === 0x011a || tag === 0x011b) {
      const valOffset = tiffStart + r32(entry + 8);
      if (valOffset + 8 <= bytes.length) {
        const num = r32(valOffset);
        const den = r32(valOffset + 4);
        if (den > 0) {
          const val = num / den;
          if (tag === 0x011a) xRes = val;
          else yRes = val;
        }
      }
    } else if (tag === 0x0128) {
      unit = r16(entry + 8);
    }
  }

  if (xRes && yRes) {
    const mult = unit === 3 ? 2.54 : 1;
    return { dpiX: Math.round(xRes * mult), dpiY: Math.round(yRes * mult) };
  }
  return null;
}

export function inspectBinary(bytes: Uint8Array, fileName = 'document'): BinaryInspection {
  const byteSize = bytes.length;
  const sizeKb = Math.round((byteSize / 1024) * 100) / 100;

  // Detect format via magic bytes
  let detectedFormat: DetectedFormat = 'UNKNOWN';
  if (byteSize >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedFormat = 'JPEG';
  } else if (
    byteSize >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    detectedFormat = 'PNG';
  } else if (byteSize >= 4 && matchAscii(bytes, 0, '%PDF')) {
    detectedFormat = 'PDF';
  } else if (byteSize >= 12 && matchAscii(bytes, 0, 'RIFF') && matchAscii(bytes, 8, 'WEBP')) {
    detectedFormat = 'WEBP';
  } else if (byteSize >= 12 && matchAscii(bytes, 4, 'ftyp')) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
      detectedFormat = 'HEIC';
    }
  }

  let widthPx: number | null = null;
  let heightPx: number | null = null;
  let colorSpace: ColorSpaceInfo = 'Unknown';
  let hasAlphaChannel = false;
  let dpiX: number | null = null;
  let dpiY: number | null = null;
  let dpiSource: BinaryInspection['dpiSource'] = 'None';
  let pdfPageCount: number | null = null;

  if (detectedFormat === 'JPEG') {
    colorSpace = 'RGB (24-bit)';
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      if (offset >= bytes.length) break;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (offset + 2 > bytes.length) break;
      const segLen = readUint16BE(bytes, offset);
      if (segLen < 2 || offset + segLen > bytes.length) break;

      // APP0 JFIF
      if (marker === 0xe0 && segLen >= 16 && matchAscii(bytes, offset + 2, 'JFIF\0')) {
        const units = bytes[offset + 9];
        const xDen = readUint16BE(bytes, offset + 10);
        const yDen = readUint16BE(bytes, offset + 12);
        if (units === 1 && xDen > 0 && yDen > 0) {
          dpiX = xDen;
          dpiY = yDen;
          dpiSource = 'JFIF APP0';
        } else if (units === 2 && xDen > 0 && yDen > 0) {
          dpiX = Math.round(xDen * 2.54);
          dpiY = Math.round(yDen * 2.54);
          dpiSource = 'JFIF APP0';
        }
      }

      // APP1 EXIF fallback
      if (marker === 0xe1 && dpiX === null && segLen >= 16 && matchAscii(bytes, offset + 2, 'Exif\0\0')) {
        const parsed = parseExifDpi(bytes, offset + 8);
        if (parsed) {
          dpiX = parsed.dpiX;
          dpiY = parsed.dpiY;
          dpiSource = 'EXIF APP1';
        }
      }

      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 8 < bytes.length) {
          heightPx = readUint16BE(bytes, offset + 3);
          widthPx = readUint16BE(bytes, offset + 5);
          const components = bytes[offset + 7];
          if (components === 1) colorSpace = 'Grayscale';
          else if (components === 3) colorSpace = 'RGB (24-bit)';
          else if (components === 4) colorSpace = 'CMYK';
        }
      }

      offset += segLen;
    }
  } else if (detectedFormat === 'PNG') {
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const chunkLen = readUint32BE(bytes, offset);
      const chunkType = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );
      const dataStart = offset + 8;
      if (dataStart + chunkLen > bytes.length) break;

      if (chunkType === 'IHDR' && chunkLen >= 13) {
        widthPx = readUint32BE(bytes, dataStart);
        heightPx = readUint32BE(bytes, dataStart + 4);
        const colorType = bytes[dataStart + 9];
        if (colorType === 6 || colorType === 4) {
          hasAlphaChannel = true;
          colorSpace = 'RGBA (Alpha Channel)';
        } else if (colorType === 0) {
          colorSpace = 'Grayscale';
        } else {
          colorSpace = 'RGB (24-bit)';
        }
      } else if (chunkType === 'tRNS') {
        hasAlphaChannel = true;
        colorSpace = 'RGBA (Alpha Channel)';
      } else if (chunkType === 'pHYs' && chunkLen >= 9) {
        const ppuX = readUint32BE(bytes, dataStart);
        const ppuY = readUint32BE(bytes, dataStart + 4);
        const unit = bytes[dataStart + 8];
        if (unit === 1 && ppuX > 0 && ppuY > 0) {
          dpiX = Math.round(ppuX * 0.0254);
          dpiY = Math.round(ppuY * 0.0254);
          dpiSource = 'PNG pHYs';
        }
      } else if (chunkType === 'IEND') {
        break;
      }

      offset = dataStart + chunkLen + 4;
    }
  } else if (detectedFormat === 'PDF') {
    colorSpace = 'PDF Document';
    const text = new TextDecoder('latin1').decode(bytes);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    pdfPageCount = matches ? matches.length : 1;
  }

  const aspectRatio =
    widthPx && heightPx ? Math.round((widthPx / heightPx) * 1000) / 1000 : null;

  return {
    fileName,
    byteSize,
    sizeKb,
    detectedFormat,
    widthPx,
    heightPx,
    aspectRatio,
    colorSpace,
    hasAlphaChannel,
    dpiX,
    dpiY,
    dpiSource,
    pdfPageCount,
  };
}

/**
 * Patches JFIF APP0 header bytes (units=1, Xdensity=dpi, Ydensity=dpi) on a JPEG ArrayBuffer.
 * If no JFIF APP0 segment exists after SOI (FF D8), inserts a canonical 18-byte JFIF v1.01 APP0 segment.
 */
export function patchJpegDpi(jpegBytes: Uint8Array, dpi: number): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    throw new Error('Input is not a valid JPEG binary (missing FF D8 SOI marker).');
  }

  const safeDpi = Math.max(72, Math.min(1200, Math.round(dpi)));
  const hi = (safeDpi >> 8) & 0xff;
  const lo = safeDpi & 0xff;

  // Scan segments before SOS for existing JFIF APP0
  let offset = 2;
  while (offset + 4 < jpegBytes.length) {
    if (jpegBytes[offset] !== 0xff) break;
    const marker = jpegBytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const segLen = readUint16BE(jpegBytes, offset + 2);
    if (segLen < 2 || offset + 2 + segLen > jpegBytes.length) break;

    if (marker === 0xe0 && segLen >= 16 && matchAscii(jpegBytes, offset + 4, 'JFIF\0')) {
      const patched = new Uint8Array(jpegBytes);
      patched[offset + 11] = 0x01; // units = dots per inch
      patched[offset + 12] = hi; // Xdensity high byte
      patched[offset + 13] = lo; // Xdensity low byte
      patched[offset + 14] = hi; // Ydensity high byte
      patched[offset + 15] = lo; // Ydensity low byte
      return patched;
    }

    offset += 2 + segLen;
  }

  // Insert canonical 18-byte JFIF v1.01 APP0 right after FF D8
  const app0 = new Uint8Array([
    0xff, 0xe0, // APP0 marker
    0x00, 0x10, // length = 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // version 1.01
    0x01, // units = 1 (dots per inch)
    hi, lo, // Xdensity
    hi, lo, // Ydensity
    0x00, 0x00, // no thumbnail
  ]);

  const output = new Uint8Array(jpegBytes.length + app0.length);
  output.set(jpegBytes.subarray(0, 2), 0);
  output.set(app0, 2);
  output.set(jpegBytes.subarray(2), 2 + app0.length);
  return output;
}

/**
 * Pads a compliant JPEG cleanly above a strict minimum KB threshold (e.g. SSC/IBPS 10 KB minimum)
 * using harmless JPEG COM (0xFF 0xFE) comment segments right before EOI (0xFF 0xD9).
 */
export function padJpegToMinBytes(jpegBytes: Uint8Array, minBytes: number): Uint8Array {
  if (jpegBytes.length >= minBytes) return jpegBytes;
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return jpegBytes;

  // Locate EOI (FF D9) near the end
  let eoiIdx = jpegBytes.length - 2;
  if (jpegBytes[eoiIdx] !== 0xff || jpegBytes[eoiIdx + 1] !== 0xd9) {
    return jpegBytes;
  }

  const needed = minBytes - jpegBytes.length;
  const segments: Uint8Array[] = [];
  let remaining = needed;
  while (remaining > 0) {
    const payloadLen = Math.min(remaining, 32000);
    const segTotalLen = payloadLen + 2; // length field includes its own 2 bytes
    const seg = new Uint8Array(4 + payloadLen);
    seg[0] = 0xff;
    seg[1] = 0xfe; // COM marker
    seg[2] = (segTotalLen >> 8) & 0xff;
    seg[3] = segTotalLen & 0xff;
    seg.fill(0x20, 4); // spaces
    segments.push(seg);
    remaining -= seg.length;
  }

  const extraTotal = segments.reduce((acc, s) => acc + s.length, 0);
  const out = new Uint8Array(jpegBytes.length + extraTotal);
  out.set(jpegBytes.subarray(0, eoiIdx), 0);
  let cursor = eoiIdx;
  for (const s of segments) {
    out.set(s, cursor);
    cursor += s.length;
  }
  out.set(jpegBytes.subarray(eoiIdx), cursor);
  return out;
}

export function validateCompliance(
  inspection: BinaryInspection,
  spec: ComplianceRuleSpec
): ComplianceReport {
  const checks: ComplianceCheckItem[] = [];
  const isPdfTarget = spec.outputFormat === 'PDF';

  // 1. Format check
  const formatPass = isPdfTarget
    ? inspection.detectedFormat === 'PDF'
    : inspection.detectedFormat === 'JPEG';
  checks.push({
    id: 'format',
    label: 'Binary Format',
    expected: spec.outputFormat,
    actual: inspection.detectedFormat,
    status: formatPass ? 'PASS' : 'FAIL',
    detail: formatPass
      ? `Valid ${inspection.detectedFormat} magic header detected.`
      : `Portal requires ${spec.outputFormat}, found ${inspection.detectedFormat}.`,
  });

  // 2. File size check
  const sizePass = inspection.sizeKb >= spec.minKb && inspection.sizeKb <= spec.maxKb;
  checks.push({
    id: 'size',
    label: 'File Size',
    expected: `${spec.minKb}–${spec.maxKb} KB`,
    actual: `${inspection.sizeKb.toFixed(2)} KB`,
    status: sizePass ? 'PASS' : 'FAIL',
    detail: sizePass
      ? `Lands cleanly inside ${spec.minKb}–${spec.maxKb} KB cap (${inspection.byteSize.toLocaleString()} bytes).`
      : inspection.sizeKb > spec.maxKb
        ? `Exceeds maximum limit by ${(inspection.sizeKb - spec.maxKb).toFixed(2)} KB.`
        : `Below minimum portal floor (${spec.minKb} KB) by ${(spec.minKb - inspection.sizeKb).toFixed(2)} KB.`,
  });

  if (!isPdfTarget) {
    // 3. Pixel dimensions check
    const minW = spec.minWidthPx ?? spec.widthPx;
    const maxW = spec.maxWidthPx ?? spec.widthPx;
    const minH = spec.minHeightPx ?? spec.heightPx;
    const maxH = spec.maxHeightPx ?? spec.heightPx;
    const dimPass =
      inspection.widthPx !== null &&
      inspection.heightPx !== null &&
      inspection.widthPx >= minW &&
      inspection.widthPx <= maxW &&
      inspection.heightPx >= minH &&
      inspection.heightPx <= maxH;

    const expectedDimLabel =
      minW === maxW && minH === maxH
        ? `${spec.widthPx} × ${spec.heightPx} px`
        : `${minW}–${maxW} × ${minH}–${maxH} px`;

    checks.push({
      id: 'dimensions',
      label: 'Pixel Dimensions',
      expected: expectedDimLabel,
      actual:
        inspection.widthPx && inspection.heightPx
          ? `${inspection.widthPx} × ${inspection.heightPx} px`
          : 'Unreadable',
      status: dimPass ? 'PASS' : 'FAIL',
      detail: dimPass
        ? 'Pixel width and height satisfy portal specification.'
        : `Expected ${expectedDimLabel}.`,
    });

    // 4. Aspect ratio check
    const targetRatio = spec.widthPx / spec.heightPx;
    const ratioDiff =
      inspection.aspectRatio !== null ? Math.abs(inspection.aspectRatio - targetRatio) / targetRatio : 1;
    const ratioPass = inspection.aspectRatio !== null && ratioDiff <= 0.03;
    checks.push({
      id: 'aspect',
      label: 'Aspect Ratio',
      expected: `${targetRatio.toFixed(2)}:1`,
      actual: inspection.aspectRatio !== null ? `${inspection.aspectRatio.toFixed(2)}:1` : 'N/A',
      status: ratioPass ? 'PASS' : 'FAIL',
      detail: ratioPass
        ? 'Matches required geometric proportion within ±3%.'
        : 'Aspect ratio mismatch may stretch face or trigger portal rejection.',
    });

    // 5. Color channels / Alpha check
    const alphaPass = !inspection.hasAlphaChannel && inspection.colorSpace !== 'CMYK';
    checks.push({
      id: 'colorspace',
      label: 'Color Channels',
      expected: 'RGB (No Alpha)',
      actual: inspection.colorSpace,
      status: alphaPass ? 'PASS' : 'FAIL',
      detail: alphaPass
        ? 'Standard 24-bit RGB without alpha transparency.'
        : inspection.hasAlphaChannel
          ? 'Alpha channel (RGBA) detected — rejected by government portals.'
          : 'CMYK color profile detected — convert to sRGB.',
    });

    // 6. DPI header check
    const actualDpi = inspection.dpiX ?? 96;
    const dpiMatches =
      inspection.dpiX !== null &&
      Math.abs(inspection.dpiX - spec.targetDpi) <= 2 &&
      (inspection.dpiY === null || Math.abs(inspection.dpiY - spec.targetDpi) <= 2);

    const dpiStatus: 'PASS' | 'FAIL' | 'WARN' = dpiMatches
      ? 'PASS'
      : spec.requireExactDpi || inspection.dpiX === null || actualDpi < spec.targetDpi
        ? 'FAIL'
        : 'PASS';

    checks.push({
      id: 'dpi',
      label: 'JFIF / EXIF DPI',
      expected: `${spec.targetDpi} DPI`,
      actual:
        inspection.dpiX !== null
          ? `${inspection.dpiX} DPI (${inspection.dpiSource})`
          : 'Missing (Defaults 96 DPI)',
      status: dpiStatus,
      detail:
        dpiStatus === 'PASS'
          ? `Binary header carries exact ${inspection.dpiX} DPI metadata.`
          : `Patch JFIF APP0 Xdensity/Ydensity header to ${spec.targetDpi} DPI.`,
    });
  } else {
    checks.push({
      id: 'pages',
      label: 'PDF Pages',
      expected: '≥ 1 Page',
      actual: `${inspection.pdfPageCount ?? 1} page(s)`,
      status: 'PASS',
      detail: 'Valid PDF structure verified locally.',
    });
  }

  const passedCount = checks.filter((c) => c.status === 'PASS').length;
  const overallStatus = checks.every((c) => c.status === 'PASS') ? 'PASS' : 'FAIL';

  return {
    overallStatus,
    passedCount,
    totalCount: checks.length,
    checks,
  };
}

export const COMMON_PORTAL_ERRORS: { label: string; query: string }[] = [
  { label: 'Invalid DPI (200 DPI Required — PAN/IBPS)', query: 'Invalid DPI: Image resolution must be 200 DPI' },
  { label: 'Alpha Channel / PNG Transparency Rejected', query: 'Alpha channel not allowed. Upload 24-bit RGB JPG only' },
  { label: 'Strict 10KB–20KB Signature Size Error (SSC/IBPS)', query: 'Size must be between 10KB and 20KB' },
  { label: 'Aspect Ratio / Pixel Dimension Mismatch', query: 'Aspect ratio mismatch: Image dimensions must be 213x213 px' },
  { label: 'iPhone HEIC / Invalid Extension Error', query: 'Invalid file format: HEIC/WEBP not supported' },
  { label: 'PDF Exceeds 100KB / 300KB Limit', query: 'PDF file size exceeds maximum limit of 300KB' },
];

export function diagnosePortalError(rawError: string): ErrorDiagnosis {
  const q = rawError.toLowerCase();

  if (q.includes('dpi') || q.includes('resolution') || q.includes('200') || q.includes('300')) {
    const is300 = q.includes('300');
    return {
      id: 'dpi-mismatch',
      errorTitle: `Binary JFIF/EXIF DPI Header Mismatch (${is300 ? '300' : '200'} DPI Required)`,
      rootCause:
        'Browsers and phone cameras default exported JPEGs to 72 or 96 DPI in the JFIF APP0 header. Strict portals like NSDL/UTIITSL PAN, IBPS, and UPSC read bytes 13–17 of the JPEG header directly and reject 96 DPI uploads even when pixel width/height are right.',
      autoFixSteps: [
        `Patch JFIF APP0 bytes (units=0x01, Xdensity & Ydensity) to exact ${is300 ? 300 : 200} DPI.`,
        'Re-encode to baseline 24-bit RGB JPEG without corrupt EXIF orientation tags.',
        'Verify header with binary pre-flight inspector before download.',
      ],
      recommendedPresetId: is300 ? 'utiitsl-pan-photo' : 'nsdl-pan-photo',
      suggestedTargetDpi: is300 ? 300 : 200,
    };
  }

  if (q.includes('alpha') || q.includes('transparent') || q.includes('rgba') || q.includes('png')) {
    return {
      id: 'alpha-channel',
      errorTitle: 'Alpha Channel / RGBA Transparency Detected',
      rootCause:
        'Screenshots, background-removed photos, and PNG exports carry a 4th alpha transparency channel (RGBA). Legacy government Java/PHP validators crash or throw "Alpha channel not allowed" unless flattened onto opaque white RGB.',
      autoFixSteps: [
        'Composite image onto a solid pure-white (#FFFFFF) RGB canvas.',
        'Convert to baseline 24-bit sRGB JPEG (3 color components, zero transparency).',
        'Patch JFIF DPI header and enforce portal KB ceiling.',
      ],
      recommendedPresetId: 'ssc-photo',
    };
  }

  if (q.includes('10kb') || q.includes('20kb') || q.includes('size') || q.includes('kb') || q.includes('exceed')) {
    if (q.includes('pdf')) {
      return {
        id: 'pdf-size',
        errorTitle: 'PDF Exceeds Portal KB Cap',
        rootCause:
          'Phone-scanned PDFs embed uncompressed full-color 12MP camera images, making a 2-page PDF exceed 3 MB instead of the 100–300 KB portal limit.',
        autoFixSteps: [
          'Rasterize PDF pages locally and enable Crisp Grayscale Scan Mode.',
          'Run binary-search JPEG page compression inside PDF-Lib.',
          'Output a clean multi-page PDF strictly beneath 100 KB, 200 KB, or 300 KB.',
        ],
        recommendedPresetId: 'pan-supporting-pdf',
        suggestedMaxKb: q.includes('100') ? 100 : 300,
      };
    }

    const isSigRange = q.includes('10') && q.includes('20');
    return {
      id: 'kb-range',
      errorTitle: isSigRange ? 'Strict 10 KB – 20 KB File Size Window Error' : 'File Size Outside Allowed KB Range',
      rootCause:
        'Standard image compressors either overshoot the max KB cap or compress simple white signatures down to 4–7 KB, which gets rejected by portals enforcing a strict 10 KB minimum floor.',
      autoFixSteps: [
        'Run 9-step binary search on JPEG quantization quality to land cleanly below the max KB cap.',
        'If output drops below the strict min-KB floor, append benign JPEG COM padding bytes before EOI.',
        'Preserve sharp ink readability without blurry over-compression.',
      ],
      recommendedPresetId: isSigRange ? 'ssc-signature' : 'ibps-sbi-photo',
      suggestedMinKb: isSigRange ? 10 : 20,
      suggestedMaxKb: isSigRange ? 20 : 50,
    };
  }

  if (q.includes('aspect') || q.includes('ratio') || q.includes('dimension') || q.includes('213') || q.includes('pixel')) {
    return {
      id: 'aspect-ratio',
      errorTitle: 'Pixel Dimensions & Aspect Ratio Mismatch',
      rootCause:
        'Phone camera photos default to 4:3 or 16:9 ratios, whereas exam and visa portals enforce exact pixel dimensions (213×213, 200×230, 600×600, or 35×45 mm).',
      autoFixSteps: [
        'Center-crop image to exact target aspect ratio without stretching facial proportions.',
        'Resample onto exact target width × height pixel grid.',
        'Patch target DPI header and verify compliance.',
      ],
      recommendedPresetId: q.includes('213') ? 'nsdl-pan-photo' : 'us-visa-ds160',
    };
  }

  if (q.includes('heic') || q.includes('heif') || q.includes('webp') || q.includes('format') || q.includes('extension')) {
    return {
      id: 'format-unsupported',
      errorTitle: 'Unsupported Modern Image Format (HEIC / WEBP)',
      rootCause:
        'iPhones capture HEIC/HEIF files and WhatsApp/web downloads save WEBP files. Renaming the extension to .jpg does NOT change the internal binary magic bytes, so portals reject it.',
      autoFixSteps: [
        'Decode HEIC/WEBP locally in-browser into raw RGBA pixel buffers.',
        'Re-encode to authentic JPEG magic header (FF D8 FF E0) with 24-bit RGB channels.',
        'Write exact JFIF DPI header and enforce portal size limits.',
      ],
      recommendedPresetId: 'ssc-photo',
    };
  }

  return {
    id: 'general-fix',
    errorTitle: 'General Portal Rejection Diagnostic',
    rootCause:
      'Most government & exam portal rejections stem from one of 5 binary issues: missing JFIF 200/300 DPI header, RGBA alpha channel, KB size outside strict min/max window, wrong aspect ratio, or HEIC/WEBP container.',
    autoFixSteps: [
      'Inspect raw magic bytes, color components, pixel size, and JFIF APP0 DPI.',
      'Flatten to opaque white RGB, crop to exact target pixels, and patch JFIF DPI.',
      'Tune JPEG quality via binary search to pass every compliance check.',
    ],
    recommendedPresetId: 'nsdl-pan-photo',
  };
}
