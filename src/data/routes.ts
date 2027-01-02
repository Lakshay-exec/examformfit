export const SITE_URL = 'https://examformfit.tech';
export const GITHUB_REPO_URL = 'https://github.com/Lakshay-exec/examformfit';

export type WorkspaceMode =
  | 'validator'
  | 'kit'
  | 'debugger'
  | 'pdf'
  | 'heic-to-jpg'
  | 'webp-to-jpg'
  | 'jpg-to-pdf'
  | 'pdf-to-jpg'
  | 'merge-pdf'
  | 'unlock-pdf'
  | 'video-compressor'
  | 'video-to-jpg'
  | 'video-to-audio'
  | 'pdf-editor'
  | 'office-to-pdf'
  | 'image-converter'
  | 'bg-remover'
  | 'image-upscaler';

export type SubdomainSuite = 'main' | 'pdf' | 'img' | 'video';

export interface ConverterLinkItem {
  path: string;
  mode: WorkspaceMode;
  suite: 'exam' | 'pdf' | 'img' | 'video';
  label: string;
  shortLabel: string;
  shortDesc: string;
}

export const CONVERTER_LINKS: ConverterLinkItem[] = [
  {
    path: '/image-converter',
    mode: 'image-converter',
    suite: 'img',
    label: 'Any Image Converter (PNG/JPG/BMP/WEBP/ICO)',
    shortLabel: 'Any → Any Image',
    shortDesc: 'Convert PNG, JPG, WEBP, BMP, ICO, SVG, AVIF & HEIC offline',
  },
  {
    path: '/bg-remover',
    mode: 'bg-remover',
    suite: 'img',
    label: 'AI Background Remover',
    shortLabel: 'BG Remover',
    shortDesc: 'Remove background to transparent PNG or solid color locally',
  },
  {
    path: '/image-upscaler',
    mode: 'image-upscaler',
    suite: 'img',
    label: 'Image Upscaler (2× / 4×)',
    shortLabel: 'Image Upscaler',
    shortDesc: 'Enlarge low-res photos cleanly with edge sharpening',
  },
  {
    path: '/heic-to-jpg',
    mode: 'heic-to-jpg',
    suite: 'exam',
    label: 'HEIC to JPG Converter',
    shortLabel: 'HEIC → JPG',
    shortDesc: 'iPhone HEIC/HEIF batch to JPG with optional KB cap',
  },
  {
    path: '/webp-to-jpg',
    mode: 'webp-to-jpg',
    suite: 'exam',
    label: 'WEBP & PNG to JPG',
    shortLabel: 'WEBP/PNG → JPG',
    shortDesc: 'Flatten transparent PNGs to #FFFFFF white RGB JPG',
  },
  {
    path: '/jpg-to-pdf',
    mode: 'jpg-to-pdf',
    suite: 'pdf',
    label: 'Images to PDF Converter',
    shortLabel: 'Images → PDF',
    shortDesc: 'Combine JPG/PNG/WEBP into A4 or fitted PDF',
  },
  {
    path: '/pdf-to-jpg',
    mode: 'pdf-to-jpg',
    suite: 'pdf',
    label: 'PDF to JPG / PNG Extractor',
    shortLabel: 'PDF → JPG/PNG',
    shortDesc: 'Render PDF pages at 150, 200, or 300 DPI locally',
  },
  {
    path: '/merge-pdf',
    mode: 'merge-pdf',
    suite: 'pdf',
    label: 'Merge PDF & Remove Pages',
    shortLabel: 'Merge PDF',
    shortDesc: 'Combine PDFs & delete pages losslessly with pdf-lib',
  },
  {
    path: '/unlock-pdf',
    mode: 'unlock-pdf',
    suite: 'pdf',
    label: 'Unlock Protected PDF',
    shortLabel: 'Unlock PDF',
    shortDesc: 'Remove password from e-Aadhaar & bank statements locally',
  },
  {
    path: '/video-compressor',
    mode: 'video-compressor',
    suite: 'video',
    label: 'Video Compressor (MP4/WebM)',
    shortLabel: 'Compress Video',
    shortDesc: 'Shrink MP4, MOV & WebM under MB limits with no login',
  },
  {
    path: '/video-to-jpg',
    mode: 'video-to-jpg',
    suite: 'video',
    label: 'Video to JPG / PNG Frames',
    shortLabel: 'Video → JPG',
    shortDesc: 'Extract full-resolution JPG/PNG frames & send to Validator',
  },
  {
    path: '/video-to-audio',
    mode: 'video-to-audio',
    suite: 'video',
    label: 'Video to Audio (WAV)',
    shortLabel: 'Video → Audio',
    shortDesc: 'Extract lossless 16-bit WAV audio from any video offline',
  },
  {
    path: '/pdf-editor',
    mode: 'pdf-editor',
    suite: 'pdf',
    label: 'Interactive PDF Editor',
    shortLabel: 'PDF Editor',
    shortDesc: 'Edit text, sign, highlight, whiteout, rotate & watermark PDFs',
  },
  {
    path: '/office-to-pdf',
    mode: 'office-to-pdf',
    suite: 'pdf',
    label: 'Docs & Office to PDF',
    shortLabel: 'Docs → PDF',
    shortDesc: 'Convert TXT, MD, CSV, HTML & Office files to A4 PDF',
  },
];

export function isConverterMode(mode: WorkspaceMode): boolean {
  return (
    mode === 'heic-to-jpg' ||
    mode === 'webp-to-jpg' ||
    mode === 'jpg-to-pdf' ||
    mode === 'pdf-to-jpg' ||
    mode === 'merge-pdf' ||
    mode === 'unlock-pdf' ||
    mode === 'video-compressor' ||
    mode === 'video-to-jpg' ||
    mode === 'video-to-audio' ||
    mode === 'pdf-editor' ||
    mode === 'office-to-pdf' ||
    mode === 'image-converter' ||
    mode === 'bg-remover' ||
    mode === 'image-upscaler'
  );
}

export interface RouteFaq {
  question: string;
  answer: string;
}

export interface RouteSpecRow {
  document: string;
  dimensions: string;
  fileSize: string;
  dpi: string;
  format: string;
  notes: string;
}

export interface RouteConfig {
  path: string;
  title: string;
  metaDescription: string;
  keywords?: string;
  h1: string;
  subtitle: string;
  workspaceMode: WorkspaceMode;
  defaultPresetId?: string;
  defaultKitId?: string;
  defaultPdfCapKb?: number;
  pageType: 'tool' | 'directory' | 'info';
  specRows?: RouteSpecRow[];
  troubleshooting?: { error: string; fix: string }[];
  faqs: RouteFaq[];
}

export const ROUTE_CONFIGS: Record<string, RouteConfig> = {
  '/': {
    path: '/',
    title: 'ExamFormFit (Exam Form Fit) — Free No-Login Document Resizer',
    metaDescription:
      'ExamFormFit (Exam Form Fit): Free, unlimited, no-login photo & signature resizer, 200/300 DPI fixer, PDF compressor & video converters. Zero uploads.',
    keywords:
      'exam photo resizer, exam form fit, ssc photo signature resizer 10kb to 20kb, upsc otr photo resizer, pan card 200 dpi photo resizer, ibps 4 in 1 kit, neet photo resizer, passport photo white background, pdf compressor under 100kb, no login, unlimited',
    h1: 'ExamFormFit — Exam, Visa & Portal Document Resizer (Free, Unlimited, No Login)',
    subtitle:
      'Exam Form Fit lets you resize photos, clean signature shadows, patch 200/300 DPI headers, compress PDFs under 100KB, and convert videos—unlimited, no login, 100% locally on your device.',
    workspaceMode: 'validator',
    defaultPresetId: 'ssc-photo',
    pageType: 'tool',
    specRows: [
      { document: 'UPSC OTR Photo', dimensions: '350×350 to 1000×1000 px', fileSize: '20–300 KB', dpi: '300 DPI', format: 'JPG', notes: '3/4th face coverage + Name & DOP strip' },
      { document: 'SSC CGL / CHSL Signature', dimensions: '4.0 × 2.0 cm (315×157 px)', fileSize: '10–20 KB', dpi: '200 DPI', format: 'JPEG', notes: 'Strict 10 KB floor; black ink on white paper' },
      { document: 'IBPS / SBI 4-in-1 Kit', dimensions: '200×230 / 140×60 / 240×240 / 800×400', fileSize: '10–100 KB', dpi: '200 DPI', format: 'JPG', notes: 'Exact 200 DPI JFIF header across all 4 uploads' },
      { document: 'NSDL PAN Card Photo', dimensions: '213 × 213 px', fileSize: '≤ 50 KB', dpi: '200 DPI', format: 'JPG', notes: 'Exact JFIF APP0 200 DPI + 24-bit RGB' },
      { document: 'US Visa DS-160 Photo', dimensions: '600×600 to 1200×1200 px', fileSize: '≤ 240 KB', dpi: '300 DPI', format: 'JPEG', notes: 'Square 1:1 sRGB white background, no glasses' },
      { document: 'Schengen Visa Photo', dimensions: '35 × 45 mm (413×531 px)', fileSize: '≤ 200 KB', dpi: '300 DPI', format: 'JPG', notes: '70–80% biometric face height compliance' },
    ],
    troubleshooting: [
      { error: '"Invalid DPI" on NSDL PAN or IBPS portals', fix: 'Phone & browser JPEGs default to 96 DPI. ExamFormFit patches the JFIF APP0 Xdensity/Ydensity header bytes directly to exact 200 or 300 DPI.' },
      { error: '"Size must be between 10KB and 20KB" on SSC/IBPS Signatures', fix: 'Standard compressors shrink white signatures down to 5 KB (rejected). ExamFormFit uses binary-search quality tuning plus compliant JPEG floor padding.' },
      { error: '"Alpha channel not allowed" on PNG screenshots', fix: 'Screenshots carry 4-channel RGBA transparency. ExamFormFit composites onto opaque pure-white RGB and outputs authentic FF D8 FF E0 baseline JPEG.' },
    ],
    faqs: [
      {
        question: 'Are my passport photos, signatures, or Aadhaar PDFs ever uploaded to a server?',
        answer: 'Never. ExamFormFit runs 100% locally inside your browser using HTML5 Canvas, ArrayBuffer binary patching, and client-side PDF-Lib. You can even disconnect Wi-Fi after loading the page and every feature continues working offline.',
      },
      {
        question: 'Why do NSDL PAN, IBPS, and UPSC reject photos that have the right pixel size?',
        answer: 'Many government portals inspect the raw JFIF APP0 binary header inside the JPEG file for exact 200 DPI or 300 DPI metadata, reject RGBA PNGs renamed to .jpg, or enforce strict minimum KB floors (such as 10 KB for signatures). Our Pre-Flight Validator checks and fixes all of these at the binary level.',
      },
      {
        question: 'Does ExamFormFit support iPhone HEIC/HEIF photos?',
        answer: 'Yes. When you select an iPhone .HEIC or .HEIF image, ExamFormFit dynamically loads the client-side heic2any decoder in your browser and converts it directly into a portal-compliant 24-bit RGB JPEG.',
      },
      {
        question: 'How does the Signature & Declaration Shadow Cleaner work?',
        answer: 'Instead of a harsh global black-and-white threshold that erases thin pen strokes in dim corners, ExamFormFit runs an adaptive local-mean integral image filter that lifts uneven grey/yellow room shadows and notebook lines to pure white while keeping blue and black ink sharp.',
      },
    ],
  },
  '/ssc-signature-photo-resizer': {
    path: '/ssc-signature-photo-resizer',
    title: 'SSC Signature (10–20 KB) & Photo (20–50 KB) Resizer — ExamFormFit',
    metaDescription:
      'Resize SSC CGL, CHSL, GD & MTS passport photo (20–50 KB) and horizontal signature (10–20 KB) with shadow removal and DOP strip in-browser.',
    h1: 'SSC CGL, CHSL, GD & MTS Photo & Signature Resizer',
    subtitle:
      'Pre-configured for SSC 3.5×4.5 cm (20–50 KB) photos and strict 4.0×2.0 cm (10–20 KB) crisp signatures with zero blur.',
    workspaceMode: 'kit',
    defaultKitId: 'ssc-kit',
    defaultPresetId: 'ssc-signature',
    pageType: 'tool',
    specRows: [
      { document: 'SSC Passport Photo', dimensions: '3.5 × 4.5 cm (276×354 px)', fileSize: '20–50 KB', dpi: '200 DPI', format: 'JPEG', notes: 'No spectacles/cap; optional Name & DOP strip' },
      { document: 'SSC Signature', dimensions: '4.0 × 2.0 cm (315×157 px)', fileSize: '10–20 KB', dpi: '200 DPI', format: 'JPEG', notes: 'Horizontal orientation; strictly 10–20 KB' },
    ],
    troubleshooting: [
      { error: 'SSC portal rejects signature as "Blurred" or "Too Small (<10 KB)"', fix: 'Enable the Adaptive Shadow Cleaner to remove dark phone shadows, and let our JPEG engine maintain crisp edges while staying strictly between 10 KB and 20 KB.' },
    ],
    faqs: [
      {
        question: 'What is the exact SSC signature size in KB and pixels?',
        answer: 'SSC CGL, CHSL, MTS, and GD require a horizontal JPEG signature measuring 4.0 cm × 2.0 cm (315×157 px at 200 DPI) strictly between 10 KB and 20 KB.',
      },
      {
        question: 'Should I add Date of Photo (DOP) to my SSC photo?',
        answer: 'While recent SSC notifications use live webcam capture for some posts, OTR and departmental forms frequently accept uploaded 20–50 KB photos. You can toggle the clean non-distorting white DOP bottom strip on or off in one click.',
      },
    ],
  },
  '/ibps-sbi-application-kit-resizer': {
    path: '/ibps-sbi-application-kit-resizer',
    title: 'IBPS & SBI 4-in-1 Application Kit Resizer — ExamFormFit',
    metaDescription:
      'Prepare all 4 IBPS & SBI PO/Clerk files—Photo (200×230), Signature (140×60), Left Thumb (240×240), and Declaration (800×400)—at exact 200 DPI.',
    h1: 'IBPS & SBI 4-in-1 Application Kit Builder',
    subtitle:
      'Switch across Photo, Signature, Left Thumb Impression, and Handwritten Declaration tabs—each locked to exact 200 DPI and IBPS KB caps—and download your complete compliant kit.',
    workspaceMode: 'kit',
    defaultKitId: 'ibps-sbi-kit',
    defaultPresetId: 'ibps-sbi-photo',
    pageType: 'tool',
    specRows: [
      { document: 'IBPS / SBI Photo', dimensions: '200 × 230 px', fileSize: '20–50 KB', dpi: '200 DPI', format: 'JPG', notes: 'Color photo on plain light/white background' },
      { document: 'IBPS / SBI Signature', dimensions: '140 × 60 px', fileSize: '10–20 KB', dpi: '200 DPI', format: 'JPG', notes: 'Black ink on white paper; no ALL-CAPS' },
      { document: 'Left Thumb Impression', dimensions: '240 × 240 px', fileSize: '20–50 KB', dpi: '200 DPI', format: 'JPG', notes: 'Blue or black ink pad impression on white paper' },
      { document: 'Handwritten Declaration', dimensions: '800 × 400 px', fileSize: '50–100 KB', dpi: '200 DPI', format: 'JPG', notes: 'English black ink; strictly 50–100 KB at 200 DPI' },
    ],
    troubleshooting: [
      { error: 'Handwritten Declaration rejected as under 50 KB', fix: 'Clean white paper declarations often compress down to 25 KB. ExamFormFit automatically maintains high JPEG sharpness and pads compliant bytes to stay safely inside 50–100 KB.' },
      { error: 'IBPS portal rejects 200×230 photo for DPI', fix: 'Every tab automatically patches the binary JFIF APP0 header to exact 200 DPI.' },
    ],
    faqs: [
      {
        question: 'Can I download all 4 IBPS/SBI files together?',
        answer: 'Yes. Once you process your Photo, Signature, Left Thumb Impression, and Handwritten Declaration across the 4 tabs, click "Download All Compliant Files" to export a clean ZIP bundle containing every verified 200 DPI file.',
      },
      {
        question: 'What text should I write for the IBPS Handwritten Declaration?',
        answer: 'Write in English with black ink on unruled white paper: "I, [Your Name], hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required."',
      },
    ],
  },
  '/pan-card-200-dpi-photo-signature-resizer': {
    path: '/pan-card-200-dpi-photo-signature-resizer',
    title: 'NSDL & UTIITSL PAN Card 200 DPI Resizer — ExamFormFit',
    metaDescription:
      'Fix NSDL & UTIITSL PAN Card Invalid DPI errors. Resize photo to 213×213 px, patch 200 or 300 DPI JFIF header, and keep under 50 KB locally.',
    h1: 'NSDL & UTIITSL PAN Card 200 / 300 DPI Resizer',
    subtitle:
      'Exact 213×213 px dimensions with genuine JFIF APP0 binary DPI patching (200 DPI for NSDL, 300 DPI for UTIITSL) and strict <50 KB / <30 KB compliance.',
    workspaceMode: 'kit',
    defaultKitId: 'pan-card-kit',
    defaultPresetId: 'nsdl-pan-photo',
    pageType: 'tool',
    specRows: [
      { document: 'NSDL / Protean PAN Photo', dimensions: '213 × 213 px', fileSize: '≤ 50 KB', dpi: '200 DPI', format: 'JPG', notes: 'Exact 200 DPI JFIF header + 24-bit RGB' },
      { document: 'NSDL PAN Signature', dimensions: '400 × 200 px', fileSize: '≤ 50 KB', dpi: '200 DPI', format: 'JPG', notes: 'Black ink on clean white paper, 200 DPI' },
      { document: 'UTIITSL PAN Photo', dimensions: '213 × 213 px', fileSize: '≤ 30 KB', dpi: '300 DPI', format: 'JPG', notes: 'Strict <30 KB cap at 300 DPI' },
      { document: 'PAN Supporting Document PDF', dimensions: 'A4 Scanned PDF', fileSize: '≤ 300 KB', dpi: '200 DPI', format: 'PDF', notes: 'Aadhaar/POI/POA merged under 300 KB' },
    ],
    troubleshooting: [
      { error: '"Photo resolution must be 200 DPI" on NSDL Protean', fix: 'HTML5 canvas exports default to 96 DPI. ExamFormFit edits bytes 13–17 of the JFIF APP0 segment to exact 200 DPI (0x00C8) so Protean accepts it on the first try.' },
    ],
    faqs: [
      {
        question: 'Why does NSDL say my 213×213 photo has invalid DPI?',
        answer: 'Most online resizers only change pixel dimensions without updating the embedded JFIF APP0 density metadata, leaving the file at 72 or 96 DPI. ExamFormFit writes the exact 200 DPI binary values directly into the JPEG header.',
      },
      {
        question: 'Does this also work for UTIITSL 300 DPI <30 KB PAN photos?',
        answer: 'Yes. Select the "UTIITSL PAN Card Photo (300 DPI)" preset or override Target DPI to 300 and Max KB to 30 in the Custom Override panel.',
      },
    ],
  },
  '/neet-jee-cuet-photo-resizer': {
    path: '/neet-jee-cuet-photo-resizer',
    title: 'NTA NEET UG, JEE Main, CUET & UGC NET Photo & Signature Resizer',
    metaDescription:
      'Format NTA NEET UG passport & 4×6 postcard photos (80% face coverage + DOP strip), JEE Main, CUET UG, and UGC NET signatures (4–30 KB) locally in-browser.',
    h1: 'NTA NEET UG, JEE Main, CUET & UGC NET Document Resizer',
    subtitle:
      'Includes biometric 80% face-coverage alignment overlay, non-distorting Name & Date of Photo strip, 4×6 postcard photo mode, and 4–30 KB signature cleaner.',
    workspaceMode: 'kit',
    defaultKitId: 'neet-ug-kit',
    defaultPresetId: 'neet-ug-passport-photo',
    pageType: 'tool',
    specRows: [
      { document: 'NEET / JEE / CUET Passport Photo', dimensions: '35 × 45 mm (413×531 px)', fileSize: '10–200 KB', dpi: '300 DPI', format: 'JPG', notes: '80% face coverage, ears visible, white bg' },
      { document: 'NEET UG Postcard Photo (4×6 in)', dimensions: '800 × 1200 px (4×6 in)', fileSize: '10–200 KB', dpi: '200 DPI', format: 'JPG', notes: 'Same recent photo as passport size' },
      { document: 'NTA Signature', dimensions: '256 × 64 px', fileSize: '4–30 KB', dpi: '200 DPI', format: 'JPG', notes: 'Running hand in black ink on white paper' },
      { document: 'NEET Left & Right Fingers/Thumb', dimensions: '600 × 400 px', fileSize: '10–200 KB', dpi: '200 DPI', format: 'JPG', notes: 'Clean white paper with blue ink impression' },
    ],
    troubleshooting: [
      { error: 'Face coverage fails NTA 80% requirement', fix: 'Turn on the Biometric Face-Coverage Guide overlay and adjust zoom/pan until the head crown and chin align inside the 70–80% dashed guide zone.' },
    ],
    faqs: [
      {
        question: 'How do I ensure 80% face coverage for NTA NEET UG and JEE Main?',
        answer: 'Enable the built-in Biometric Face-Coverage Guide in Photo mode. Zoom and drag your photo so both ears are visible, eyes align on the eye-line marker, and head height fills the 70–80% zone.',
      },
    ],
  },
  '/us-schengen-visa-photo-resizer': {
    path: '/us-schengen-visa-photo-resizer',
    title: 'US Visa DS-160, Schengen & UK Visa Photo Resizer — ExamFormFit',
    metaDescription:
      'Create compliant US Visa DS-160 (600×600, ≤240 KB), Schengen 35×45 mm 300 DPI, and UK Visa biometric photos with eye-line guides in-browser.',
    h1: 'US Visa DS-160, Schengen & UK Visa Biometric Photo Resizer',
    subtitle:
      'Precision 1:1 square DS-160 (≤240 KB sRGB) and 35×45 mm Schengen/ICAO framing with toggleable head-and-eye biometric guides.',
    workspaceMode: 'validator',
    defaultPresetId: 'us-visa-ds160',
    pageType: 'tool',
    specRows: [
      { document: 'US Visa DS-160 (CEAC)', dimensions: '600×600 to 1200×1200 px', fileSize: '≤ 240 KB', dpi: '300 DPI', format: 'JPEG', notes: '1:1 square, 24-bit sRGB, eyes 56–69% from bottom' },
      { document: 'Schengen Visa (VFS)', dimensions: '35 × 45 mm (413×531 px)', fileSize: '≤ 200 KB', dpi: '300 DPI', format: 'JPG', notes: 'ICAO biometric 70–80% head height' },
      { document: 'UK Visa / UKVI Digital', dimensions: '600 × 750 px min', fileSize: '50–1000 KB', dpi: '300 DPI', format: 'JPG', notes: 'Neutral expression, plain light background' },
    ],
    troubleshooting: [
      { error: 'CEAC DS-160 photo tool rejects file as over 240 KB or wrong ratio', fix: 'Use the US Visa DS-160 preset: it locks exact 1:1 square pixel bounds (600×600 px), strips transparency, and binary-searches JPEG quality cleanly under 240 KB.' },
    ],
    faqs: [
      {
        question: 'What are the exact digital requirements for the US DS-160 visa photo?',
        answer: 'The US Department of State requires a square (1:1 aspect ratio) color sRGB JPEG between 600×600 px and 1200×1200 px, strictly 240 KB or less, with zero glasses and eyes aligned within the biometric band.',
      },
    ],
  },
  '/pdf-compressor-under-100kb': {
    path: '/pdf-compressor-under-100kb',
    title: 'PDF Merger & Under-100KB / 300KB Compressor — ExamFormFit',
    metaDescription:
      'Merge images or PDFs, reorder/delete pages, enable crisp grayscale scan mode, and compress under 100KB, 200KB, or 300KB locally in your browser.',
    h1: 'PDF Merger & Under-100KB / 300KB Compressor',
    subtitle:
      'Merge Aadhaar, marksheets, and PDFs, reorder pages, apply crisp grayscale scan enhancement, and hit 100 KB, 200 KB, or 300 KB caps locally.',
    workspaceMode: 'pdf',
    defaultPdfCapKb: 100,
    pageType: 'tool',
    specRows: [
      { document: 'Strict Portal Certificate PDF', dimensions: 'A4 Portrait', fileSize: '≤ 100 KB', dpi: '150–200 DPI', format: 'PDF', notes: 'Use Crisp Grayscale Scan Mode for multi-page clarity' },
      { document: 'Aadhaar / DigiLocker Upload', dimensions: 'A4 Portrait', fileSize: '≤ 200 KB', dpi: '200 DPI', format: 'PDF', notes: 'Front & back merged into single compact PDF' },
      { document: 'PAN / UPSC ID Proof PDF', dimensions: 'A4 Portrait', fileSize: '≤ 300 KB', dpi: '200 DPI', format: 'PDF', notes: 'NSDL, UTIITSL & UPSC OTR ceiling' },
    ],
    troubleshooting: [
      { error: 'Multi-page PDF stays above 100 KB in color mode', fix: 'Toggle "Crisp Grayscale Scan Mode" on. Converting shaded phone backgrounds to crisp white + sharp dark text cuts PDF byte size by 50–70% while improving legibility.' },
    ],
    faqs: [
      {
        question: 'Can I combine JPG photos and existing PDFs into one compressed file?',
        answer: 'Yes. Upload any mix of JPG, PNG, HEIC, or PDF files. ExamFormFit extracts every page locally, lets you reorder or delete pages, and rebuilds a single optimized PDF beneath your exact KB ceiling.',
      },
    ],
  },
  '/portal-upload-error-fixer': {
    path: '/portal-upload-error-fixer',
    title: 'Portal Upload Error Debugger & Auto-Fixer — ExamFormFit',
    metaDescription:
      'Inspect bytes, JFIF DPI headers, RGBA alpha channels, and dimensions of rejected exam or PAN uploads—and auto-fix every failing check in one click.',
    h1: 'Portal Upload Error Debugger & Binary Auto-Fixer',
    subtitle:
      'Paste a portal error message or upload a rejected file to inspect raw magic bytes, color channels, and JFIF DPI headers—then auto-fix every failure in one click.',
    workspaceMode: 'debugger',
    defaultPresetId: 'nsdl-pan-photo',
    pageType: 'tool',
    troubleshooting: [
      { error: 'Invalid DPI (Expected 200 or 300 DPI)', fix: 'One-click Auto-Fix patches the JFIF APP0 Xdensity/Ydensity header directly without visual re-sampling loss.' },
      { error: 'Alpha channel not allowed / RGBA PNG', fix: 'Auto-Fix composites onto solid white (#FFFFFF) and encodes genuine 24-bit RGB JPEG.' },
      { error: 'File size must be 10KB–20KB', fix: 'Auto-Fix runs binary-search JPEG quantization and compliant floor padding.' },
    ],
    faqs: [
      {
        question: 'What does the Binary File Inspector read?',
        answer: 'It reads your file ArrayBuffer directly in JavaScript to verify magic header bytes (JPEG/PNG/PDF/HEIC/WEBP), SOF0/IHDR pixel dimensions, exact aspect ratio, alpha channel presence, and JFIF APP0 / EXIF APP1 / PNG pHYs DPI metadata.',
      },
    ],
  },
  '/heic-to-jpg': {
    path: '/heic-to-jpg',
    title: 'HEIC to JPG Batch Converter (No Login, Offline) — ExamFormFit',
    metaDescription:
      'Convert iPhone HEIC and HEIF photos to 24-bit RGB JPG locally in-browser. Unlimited batch conversion, optional KB cap, and 1-click Validator handoff.',
    h1: 'iPhone HEIC / HEIF to JPG Local Converter',
    subtitle:
      'Batch-convert Apple HEIC/HEIF camera photos into portal-accepted 24-bit RGB JPG files with optional KB caps—100% locally in your browser.',
    workspaceMode: 'heic-to-jpg',
    pageType: 'tool',
    specRows: [
      { document: 'iPhone HEIC Passport Photo', dimensions: 'Original or Portal Resized', fileSize: 'Max Clarity or ≤ 50–200 KB', dpi: '200 / 300 DPI', format: 'JPG (sRGB)', notes: 'Decoded via client-side heic2any; zero server transfer' },
      { document: 'Batch Multi-Photo Conversion', dimensions: 'Preserves full resolution', fileSize: 'Optional per-file KB cap', dpi: '200 DPI JFIF', format: 'JPG / ZIP', notes: 'Download individual JPGs or all files as one ZIP' },
    ],
    troubleshooting: [
      { error: 'Government or university portal says "Invalid file format (.heic)"', fix: 'Apple iPhones save photos in High Efficiency Image Container (HEIC), which UPSC, SSC, NSDL, and CEAC portals reject. Converting locally writes genuine FF D8 FF E0 baseline JPEG bytes.' },
      { error: 'Converted photo is still too large (e.g. 2.4 MB) for upload', fix: 'Choose an optional Max KB cap (≤ 50 KB, ≤ 100 KB, or ≤ 200 KB) or click "Send to Portal Validator" to crop and lock exact exam pixel & DPI rules.' },
      { error: 'Privacy concerns uploading personal ID photos to online HEIC converters', fix: 'ExamFormFit dynamically loads the WebAssembly/JS HEIC decoder directly inside your browser tab—your iPhone photos never leave your device.' },
    ],
    faqs: [
      {
        question: 'Does this HEIC to JPG converter upload my iPhone photos to a cloud server?',
        answer: 'No. Every .heic and .heif photo is decoded and encoded to JPEG strictly inside your browser memory using client-side JavaScript and HTML5 Canvas.',
      },
      {
        question: 'Can I convert multiple iPhone HEIC photos at once and target a KB limit?',
        answer: 'Yes. Select or drop multiple HEIC files together, pick Max Clarity or an optional KB cap (50 KB, 100 KB, 200 KB), download all as a ZIP, or send any converted JPG straight into the Portal Validator.',
      },
      {
        question: 'Why do exam portals reject HEIC files even if I rename them to .jpg?',
        answer: 'Renaming a file extension does not change its binary magic bytes. Portals inspect the file header and reject HEIC/ISOBMFF headers. Real decoding and JPEG re-encoding is required.',
      },
    ],
  },
  '/webp-to-jpg': {
    path: '/webp-to-jpg',
    title: 'WEBP & PNG to JPG Converter (White BG) — ExamFormFit',
    metaDescription:
      'Convert WEBP and transparent PNG images to solid white (#FFFFFF) 24-bit RGB JPG locally so exam, PAN, and visa portals never reject alpha channels.',
    h1: 'WEBP & Transparent PNG to JPG Converter',
    subtitle:
      'Batch-convert WEBP downloads and transparent PNG screenshots into opaque pure-white (#FFFFFF) 24-bit RGB JPGs—100% locally on your device.',
    workspaceMode: 'webp-to-jpg',
    pageType: 'tool',
    specRows: [
      { document: 'Transparent PNG Signature / Photo', dimensions: 'Original resolution kept', fileSize: 'Max Clarity or ≤ 50–200 KB', dpi: '200 DPI JFIF', format: 'JPG (24-bit RGB)', notes: 'Flattens alpha channel strictly onto #FFFFFF white' },
      { document: 'WEBP Image from WhatsApp / Web', dimensions: 'Original resolution kept', fileSize: 'Optional KB ceiling', dpi: '200 DPI JFIF', format: 'JPG (24-bit RGB)', notes: 'Produces authentic baseline JPEG headers' },
    ],
    troubleshooting: [
      { error: '"Alpha channel not allowed" or black background behind PNG signature', fix: 'Some converters drop the alpha channel directly to black (#000000). ExamFormFit composites every transparent pixel over pure white (#FFFFFF) before JPEG encoding.' },
      { error: 'WhatsApp or browser saved document as .webp instead of .jpg', fix: 'Drop any number of .webp files here to batch-convert them to clean baseline .jpg files with JFIF DPI metadata intact.' },
      { error: 'Need exact 213×213 px or 10–20 KB after converting PNG to JPG', fix: 'Click "Send to Portal Validator" on any converted file to immediately open it in ExamFormFit with 44+ exam, PAN, and visa presets.' },
    ],
    faqs: [
      {
        question: 'What happens to transparent backgrounds when converting PNG to JPG?',
        answer: 'JPEG does not support transparency. ExamFormFit fills the canvas with pure white (#FFFFFF) before drawing your PNG so signatures, logos, and background-removed passport photos never turn black.',
      },
      {
        question: 'Why do Indian exam and PAN portals reject PNG or WEBP files?',
        answer: 'Most legacy government and banking upload validators strictly require 3-channel 24-bit RGB baseline JPEG (magic bytes FF D8 FF) and fail immediately on 4-channel RGBA PNGs or RIFF/WEBP containers.',
      },
      {
        question: 'Can I batch-convert multiple PNG and WEBP files offline?',
        answer: 'Yes. Drop multiple PNG and WEBP files simultaneously, apply an optional max-KB target, download individually or as a ZIP, and even run offline once the page is cached.',
      },
    ],
  },
  '/jpg-to-pdf': {
    path: '/jpg-to-pdf',
    title: 'Images to PDF Converter (A4 & Under 100KB) — ExamFormFit',
    metaDescription:
      'Combine JPG, PNG, and WEBP images into one A4 or fitted PDF locally in-browser. Drag-to-reorder pages with optional under-100KB/300KB compression.',
    h1: 'Images (JPG, PNG, WEBP) to PDF Local Converter',
    subtitle:
      'Combine scans, Aadhaar cards, and certificates into a single A4 or image-fitted PDF, drag to reorder pages, and optionally cap file size under 100 KB or 300 KB.',
    workspaceMode: 'jpg-to-pdf',
    pageType: 'tool',
    specRows: [
      { document: 'A4 Standard Portrait PDF', dimensions: '595 × 842 pt (A4)', fileSize: 'No cap or ≤ 100 / 200 / 300 KB', dpi: 'Auto-scaled', format: 'PDF 1.7', notes: 'Centers each image cleanly inside A4 margins' },
      { document: 'Fit-to-Image Exact PDF', dimensions: 'Matches image aspect ratio', fileSize: 'No cap or ≤ 100 / 200 / 300 KB', dpi: 'Native pixels', format: 'PDF 1.7', notes: 'Zero white borders around full-bleed scans' },
    ],
    troubleshooting: [
      { error: 'Pages appear in the wrong sequence after selecting multiple photos', fix: 'Drag any page card by its handle (or use the accessible Up/Down buttons) to put front/back ID sides and marksheets in exact order before exporting.' },
      { error: 'Combined PDF exceeds 300 KB limit for PAN or UPSC upload', fix: 'Select the ≤ 100 KB, ≤ 200 KB, or ≤ 300 KB compression cap directly—or click "Send to Portal Validator" to enable Crisp Grayscale Scan Mode.' },
      { error: 'PNG images with transparent margins look grey in PDF', fix: 'Every PNG and WEBP page is composited onto pure white (#FFFFFF) before embedding inside the PDF.' },
    ],
    faqs: [
      {
        question: 'Should I choose A4 Portrait or Fit to Image page sizing?',
        answer: 'Choose A4 Portrait for official application portals (UPSC, PAN, DigiLocker, college admissions) so mixed-orientation scans print uniformly. Choose Fit to Image when you want zero margins around full-page document scans.',
      },
      {
        question: 'How does optional under-100KB / 300KB PDF compression work?',
        answer: 'When you pick a KB target, ExamFormFit runs an automated local optimization loop across JPEG quantization and pixel scale until the compiled pdf-lib document lands cleanly below your chosen KB limit.',
      },
    ],
  },
  '/pdf-to-jpg': {
    path: '/pdf-to-jpg',
    title: 'PDF to JPG / PNG Extractor (150–300 DPI) — ExamFormFit',
    metaDescription:
      'Extract PDF pages to crisp JPG or PNG images at 150, 200, or 300 DPI locally in your browser. Download single pages or all pages as a ZIP.',
    h1: 'PDF to JPG / PNG High-DPI Page Extractor',
    subtitle:
      'Render every page of a PDF locally via pdf.js at 150, 200, or 300 DPI—download single pages, grab all pages as a ZIP, or send any page straight to the Portal Validator.',
    workspaceMode: 'pdf-to-jpg',
    pageType: 'tool',
    specRows: [
      { document: '150 DPI Standard Extract', dimensions: '~1240 × 1754 px (A4)', fileSize: 'Compact web size', dpi: '150 DPI JFIF', format: 'JPG / PNG', notes: 'Fast extraction for screen previews & email' },
      { document: '200 DPI Portal Extract', dimensions: '~1654 × 2339 px (A4)', fileSize: 'Balanced clarity', dpi: '200 DPI JFIF', format: 'JPG / PNG', notes: 'Matches NSDL PAN, IBPS & SSC 200 DPI standard' },
      { document: '300 DPI Print / Archival Extract', dimensions: '~2480 × 3508 px (A4)', fileSize: 'Maximum text sharpness', dpi: '300 DPI JFIF', format: 'JPG / PNG', notes: 'Best for dense marksheets, UPSC & visa scans' },
    ],
    troubleshooting: [
      { error: 'Small marksheet numbers look blurry after converting PDF to JPG', fix: 'Switch the DPI selector to 200 DPI or 300 DPI before extracting—pdf.js re-renders vector PDF fonts directly at higher resolution.' },
      { error: 'Need to crop a single photo or signature out of a PDF page', fix: 'Extract the page to JPG here, then click "Send to Portal Validator" on that page to crop, clean shadows, and lock exact portal KB limits.' },
    ],
    faqs: [
      {
        question: 'Does the extracted JPG include the exact 150, 200, or 300 DPI header?',
        answer: 'Yes. In addition to rendering the PDF canvas at the exact pixel scale for 150, 200, or 300 DPI, ExamFormFit patches the JFIF APP0 DPI metadata header in every JPG output.',
      },
      {
        question: 'Can I download all extracted PDF pages in one click?',
        answer: 'Yes. Click "Download All Pages (ZIP)" to bundle every rendered page into a single ZIP archive locally without touching any server.',
      },
    ],
  },
  '/merge-pdf': {
    path: '/merge-pdf',
    title: 'Local PDF Merger & Page Remover (No Login) — ExamFormFit',
    metaDescription:
      'Combine multiple PDF documents, reorder pages, and delete unwanted pages losslessly inside your browser using pdf-lib. Zero server uploads.',
    h1: 'Local PDF Merger & Page Remover',
    subtitle:
      'Combine multiple PDFs, reorder individual pages, and delete blank or unwanted pages losslessly using pdf-lib—100% on your device.',
    workspaceMode: 'merge-pdf',
    pageType: 'tool',
    specRows: [
      { document: 'Lossless Vector PDF Merge', dimensions: 'Preserves original page sizes', fileSize: 'Zero re-compression loss', dpi: 'Vector text intact', format: 'PDF', notes: 'Copies raw PDF page objects directly with pdf-lib' },
      { document: 'Page Removal & Reordering', dimensions: 'Per-page visual thumbnails', fileSize: 'Removes deleted page objects', dpi: 'Selectable text kept', format: 'PDF', notes: 'Move pages up/down or delete cover/blank pages' },
    ],
    troubleshooting: [
      { error: 'Merged PDF is over a portal’s 100 KB or 300 KB upload limit', fix: 'Click "Send to Portal Validator" right after merging to open your merged PDF inside our Under-100KB / 300KB Compressor with Crisp Grayscale Scan Mode.' },
      { error: 'Cannot merge a password-protected e-Aadhaar or bank statement PDF', fix: 'First remove the password locally in our Unlock Protected PDF tool, then drop the unlocked PDF right back here to merge.' },
    ],
    faqs: [
      {
        question: 'Does merging PDFs here reduce text quality or turn text into images?',
        answer: 'No. The Local PDF Merger uses pdf-lib copyPages to transfer original vector text, fonts, and embedded objects losslessly into the merged PDF.',
      },
      {
        question: 'Can I delete just one or two unwanted pages from a single PDF?',
        answer: 'Yes. Upload a single PDF, click the trash icon next to any unwanted page thumbnails, and click "Merge Kept Pages" to export a clean trimmed PDF.',
      },
    ],
  },
  '/unlock-pdf': {
    path: '/unlock-pdf',
    title: 'Unlock Protected PDF (e-Aadhaar, Zero Upload) — ExamFormFit',
    metaDescription:
      'Unlock password-protected PDFs like e-Aadhaar, e-PAN, and bank statements locally in your browser. Your PDF and password never leave your device.',
    h1: 'Local PDF Password Remover (Zero-Upload Unlock)',
    subtitle:
      'Enter the password for your protected e-Aadhaar, e-PAN, or bank statement PDF and export an unlocked, portal-ready PDF strictly inside your browser.',
    workspaceMode: 'unlock-pdf',
    pageType: 'tool',
    specRows: [
      { document: 'e-Aadhaar (UIDAI) Unlock', dimensions: 'Original A4 preserved', fileSize: 'Clean unencrypted PDF', dpi: '200 or 300 DPI', format: 'PDF (Unlocked)', notes: 'Password format: First 4 letters of Name (CAPS) + Birth Year (YYYY)' },
      { document: 'e-PAN / Bank Statements', dimensions: 'Original pages preserved', fileSize: 'Ready for portal upload', dpi: '200 or 300 DPI', format: 'PDF (Unlocked)', notes: 'e-PAN password format: DDMMYYYY birth date' },
    ],
    troubleshooting: [
      { error: 'Government portal rejects e-Aadhaar with "Encrypted/Protected PDF not allowed"', fix: 'UIDAI e-Aadhaar PDFs carry owner/user encryption that exam and KYC portals refuse. Unlock it locally here so the exported PDF opens without any password prompt.' },
      { error: 'Unlocked e-Aadhaar PDF is larger than 200 KB or 300 KB', fix: 'Click "Send to Portal Validator" immediately after unlocking to compress the unlocked PDF under 100 KB, 200 KB, or 300 KB.' },
      { error: 'Wrong password error when unlocking e-Aadhaar', fix: 'Use UPPERCASE for the first 4 characters of your name (excluding spaces/dots) followed immediately by your 4-digit year of birth, e.g., RAVI1998.' },
    ],
    faqs: [
      {
        question: 'Is it safe to enter my e-Aadhaar or bank statement password here?',
        answer: 'Yes. ExamFormFit has zero backend servers and never sends your PDF or password over the network. Decryption happens strictly inside your browser tab memory via pdf.js, and you can even turn off Wi-Fi before unlocking.',
      },
      {
        question: 'Can this tool crack or bypass a forgotten PDF password?',
        answer: 'No. This tool is strictly for authorized document owners who know the PDF password (such as their own e-Aadhaar, e-PAN, or payslip password) and need an unencrypted copy for a portal upload.',
      },
    ],
  },
  '/video-compressor': {
    path: '/video-compressor',
    title: 'Free Video Compressor & MP4/WebM Converter — ExamFormFit',
    metaDescription:
      'Compress and resize MP4, MOV, and WebM videos locally in-browser with no login, no watermarks, and unlimited files. Shrink videos under MB limits.',
    keywords:
      'video compressor online free, reduce video size mb, compress mp4 online no watermark, mov to mp4 converter, video to jpg frame extractor, mp4 to wav audio extractor, no login, unlimited',
    h1: 'Local Video Compressor & MP4 / WebM Converter',
    subtitle:
      'Free, unlimited, no-login video compression and resolution downscaling (1080p/720p/480p/360p) processed 100% on your device.',
    workspaceMode: 'video-compressor',
    pageType: 'tool',
    specRows: [
      { document: 'Interview / KYC Video', dimensions: '720p or 480p', fileSize: 'Reduced via bitrate/FPS', dpi: 'N/A', format: 'MP4 / WebM', notes: 'Re-encoded locally via Canvas + MediaRecorder; zero server uploads' },
    ],
    troubleshooting: [
      { error: 'Video file too large for portal or email upload', fix: 'Select 480p or 360p max resolution with 400–800 kbps bitrate and optionally mute audio to shrink file size dramatically.' },
    ],
    faqs: [
      {
        question: 'Are my videos uploaded to a server for compression?',
        answer: 'No. ExamFormFit compresses and converts videos 100% locally inside your browser tab using HTML5 Canvas and MediaRecorder—unlimited files, no login, and zero watermarks.',
      },
    ],
  },
  '/video-to-jpg': {
    path: '/video-to-jpg',
    title: 'Video to JPG / PNG Frame Extractor (No Login) — ExamFormFit',
    metaDescription:
      'Extract crisp JPG or PNG frames from MP4, MOV, and WebM videos locally in-browser. Download ZIP or send any frame straight to the Portal Validator.',
    h1: 'Video to JPG / PNG Frame Extractor',
    subtitle:
      'Scrub to any exact frame or auto-extract evenly spaced JPG/PNG snapshots with embedded 96/200/300 DPI headers—free, unlimited, no login.',
    workspaceMode: 'video-to-jpg',
    pageType: 'tool',
    specRows: [
      { document: 'Extracted Video Frame', dimensions: 'Original video resolution', fileSize: 'High-quality JPG/PNG', dpi: '96 / 200 / 300 DPI', format: 'JPG / PNG', notes: '1-click Send to Portal Validator for exam/visa cropping' },
    ],
    faqs: [
      {
        question: 'Can I turn a video frame into an exam or visa passport photo?',
        answer: 'Yes. Capture any frame from your video and click "To Validator" to crop, resize, and patch 200/300 DPI headers for any exam or visa portal.',
      },
    ],
  },
  '/video-to-audio': {
    path: '/video-to-audio',
    title: 'Video to Audio Extractor (MP4/MOV to WAV, No Login) — ExamFormFit',
    metaDescription:
      'Extract lossless 16-bit PCM WAV audio from MP4, MOV, and WebM videos locally in your browser with zero uploads, no login, and unlimited files.',
    h1: 'Video to Audio Extractor (MP4 / MOV / WEBM → WAV)',
    subtitle:
      'Decode and extract clean 16-bit PCM WAV audio from any video file offline in your browser—free, unlimited, and no login.',
    workspaceMode: 'video-to-audio',
    pageType: 'tool',
    specRows: [
      { document: 'Extracted Audio Track', dimensions: 'Original sample rate', fileSize: 'Uncompressed 16-bit PCM', dpi: 'N/A', format: 'WAV', notes: 'Decoded locally via Web Audio API; works offline' },
    ],
    faqs: [
      {
        question: 'Does extracting audio from video require uploading my file?',
        answer: 'Never. Your video is decoded strictly in browser memory using the Web Audio API and saved directly as a .wav file on your device.',
      },
    ],
  },
  '/exams': {
    path: '/exams',
    title: 'All 44+ Exam, Visa & PAN Presets Directory — ExamFormFit',
    metaDescription:
      'Browse pixel dimensions, KB limits, and DPI rules for UPSC, SSC, IBPS, SBI, RRB, NEET, JEE, CUET, State PSCs, PAN Card, and US/Schengen Visas.',
    h1: 'Master Exam, Visa & Portal Presets Directory',
    subtitle:
      'Search 44+ verified portal specifications across Indian Central Exams, State PSCs, PAN/ID portals, Global Visas, and Standardized Tests—launch any preset directly.',
    workspaceMode: 'validator',
    pageType: 'directory',
    faqs: [
      {
        question: 'What if my exam or state portal is not listed?',
        answer: 'Pick the closest preset or click Custom Override in the workspace to enter any custom Width px, Height px, Min/Max KB, DPI (96/200/300/600), and JPG/JPEG/PDF format.',
      },
    ],
  },
  '/about': {
    path: '/about',
    title: 'About ExamFormFit — Zero-Upload Document Tools',
    metaDescription:
      'Learn how ExamFormFit solves government exam, PAN card, and visa portal upload rejections locally in your browser without storing personal documents.',
    h1: 'About ExamFormFit',
    subtitle:
      'Built to end last-minute exam portal upload rejections with transparent binary inspection and strict client-side privacy.',
    workspaceMode: 'validator',
    pageType: 'info',
    faqs: [],
  },
  '/privacy-policy': {
    path: '/privacy-policy',
    title: 'Privacy Policy — ExamFormFit (100% Client-Side Processing)',
    metaDescription:
      'ExamFormFit processes all photos, signatures, thumb impressions, and PDFs strictly in your browser. Zero files are ever uploaded or stored.',
    h1: 'Privacy Policy',
    subtitle:
      'Your identity documents, passport photos, signatures, and PDFs never leave your device.',
    workspaceMode: 'validator',
    pageType: 'info',
    faqs: [],
  },
  '/terms': {
    path: '/terms',
    title: 'Terms of Use — ExamFormFit',
    metaDescription:
      'Terms of use and disclaimer for ExamFormFit client-side exam, visa, and portal document formatting tools.',
    h1: 'Terms of Use',
    subtitle: 'Clear, plain-language terms for using ExamFormFit.',
    workspaceMode: 'validator',
    pageType: 'info',
    faqs: [],
  },
  '/contact': {
    path: '/contact',
    title: 'Contact & Preset Updates — ExamFormFit',
    metaDescription:
      'Report a changed exam portal specification, request a new State PSC or visa preset, or contribute to ExamFormFit.',
    h1: 'Contact & Preset Requests',
    subtitle: 'Found a new exam notification with updated KB or DPI specs? Send us the details.',
    workspaceMode: 'validator',
    pageType: 'info',
    faqs: [],
  },
  '/bg-remover': {
    path: '/bg-remover',
    title: 'Free HD AI Background Remover (No Paywall) — ExamFormFit',
    metaDescription:
      'Free full-resolution AI background remover with zero paywalls, no watermarks, manual brush control, and 100% browser privacy. Export HD PNG.',
    keywords:
      'free hd background remover, remove.bg alternative free full resolution, ai background remover no watermark, no login background remover, transparent png maker, erase background from image',
    h1: 'Free Full-HD AI Background Remover (Zero Uploads)',
    subtitle:
      'Unlike paywalled tools that cap free downloads to low resolution, get full-HD PNG cutouts + manual brush control—100% private & free.',
    workspaceMode: 'bg-remover',
    pageType: 'tool',
    faqs: [
      {
        question: 'Is high-resolution background removal really free with no login?',
        answer: 'Yes. Unlike sites that limit free users to small previews or charge for HD downloads, ExamFormFit exports full-resolution transparent PNGs with zero watermarks and zero uploads.',
      },
    ],
  },
  '/image-upscaler': {
    path: '/image-upscaler',
    title: 'Free Image Upscaler 2x / 4x (No Login) — ExamFormFit',
    metaDescription:
      'Upscale and sharpen low-resolution photos 2x, 3x, or 4x locally in your browser with progressive smoothing and edge sharpening. Free, unlimited.',
    keywords:
      'image upscaler online free, 4x image enlarger, increase image resolution without losing quality, sharpen blurry photo, no login, unlimited',
    h1: 'Image Upscaler (2× / 3× / 4× Local Enhancer)',
    subtitle:
      'Enlarge small images cleanly up to 4× with progressive scaling and edge sharpening—free, unlimited, no login.',
    workspaceMode: 'image-upscaler',
    pageType: 'tool',
    faqs: [
      {
        question: 'Can I upscale multiple images without watermarks or limits?',
        answer: 'Yes. Everything runs locally in your browser with zero account limits, zero watermarks, and zero server uploads.',
      },
    ],
  },
  '/image-converter': {
    path: '/image-converter',
    title: 'Free Image Converter (PNG, JPG, BMP, WEBP, ICO) — ExamFormFit',
    metaDescription:
      'Convert any image format locally: PNG to JPG, PNG to BMP, JPG to PNG, WEBP to PNG, HEIC to JPG, SVG to PNG & ICO icon maker. Unlimited, no login.',
    keywords:
      'image converter online free, png to jpg, jpg to png, png to bmp converter, bmp to jpg, webp to png, heic to jpg, svg to png, avif to jpg, image to ico converter, batch image converter no login, unlimited',
    h1: 'Universal Any-to-Any Image Converter',
    subtitle:
      'Convert PNG, JPG, WEBP, BMP, ICO, SVG, AVIF, GIF, or HEIC to any format with resize & quality control—unlimited, no login.',
    workspaceMode: 'image-converter',
    pageType: 'tool',
    faqs: [
      {
        question: 'Which image formats can I convert here?',
        answer: 'You can upload JPG, PNG, WEBP, HEIC/HEIF, BMP, SVG, GIF, AVIF, or ICO and convert them to JPG, PNG, WEBP, BMP, ICO, or AVIF locally in your browser with zero server uploads.',
      },
    ],
  },
  '/pdf-editor': {
    path: '/pdf-editor',
    title: 'Free Online PDF Editor (Edit Text, Sign, Whiteout) — ExamFormFit',
    metaDescription:
      'Edit text inside PDF, draw signatures, highlight, whiteout, rotate/delete pages, watermark & number pages locally. Free, unlimited, no login.',
    keywords:
      'free pdf editor online, edit text in pdf online free, sign pdf online no login, whiteout pdf, highlight pdf, rotate pdf pages, delete pdf pages, pdf watermark, merge pdf, pdf to jpg 300 dpi, unlock aadhaar pdf',
    h1: 'Interactive PDF Editor (Zero Uploads, Unlimited)',
    subtitle:
      'Sign, add text, highlight, whiteout, rotate or delete pages, and add watermarks or page numbers—100% locally in your browser.',
    workspaceMode: 'pdf-editor',
    pageType: 'tool',
    faqs: [
      {
        question: 'Are my PDFs uploaded when I edit or sign them here?',
        answer: 'No. All PDF rendering and editing run strictly in your browser using pdf.js and pdf-lib with zero server uploads.',
      },
    ],
  },
  '/office-to-pdf': {
    path: '/office-to-pdf',
    title: 'Docs, Text, HTML & Office to PDF Converter — ExamFormFit',
    metaDescription:
      'Convert TXT, Markdown, CSV, HTML, and Office files into clean A4 PDFs locally with no login, no watermarks, and unlimited files.',
    h1: 'Multi-File & Document to PDF Converter',
    subtitle:
      'Convert TXT, Markdown, CSV, and HTML locally in-browser (and DOCX/PPTX/XLSX when linked to a LibreOffice container).',
    workspaceMode: 'office-to-pdf',
    pageType: 'tool',
    faqs: [
      {
        question: 'Which document formats convert 100% offline in the browser?',
        answer: 'TXT, Markdown, CSV, and HTML convert directly in your browser via pdf-lib. For DOCX, PPTX, and XLSX, connect a LibreOffice container via VITE_OFFICE_CONVERTER_URL.',
      },
    ],
  },
};

export function getActiveSubdomain(): SubdomainSuite {
  if (typeof window === 'undefined') return 'main';
  const host = window.location.hostname.toLowerCase();
  if (host === 'pdf.examformfit.tech' || host.startsWith('pdf.')) return 'pdf';
  if (host === 'img.examformfit.tech' || host.startsWith('img.')) return 'img';
  if (host === 'video.examformfit.tech' || host.startsWith('video.')) return 'video';
  const q = new URLSearchParams(window.location.search).get('subdomain');
  if (q === 'pdf' || q === 'img' || q === 'video') return q;
  return 'main';
}

export function getSubdomainOrigin(suite: SubdomainSuite): string {
  if (suite === 'pdf') return 'https://pdf.examformfit.tech';
  if (suite === 'img') return 'https://img.examformfit.tech';
  if (suite === 'video') return 'https://video.examformfit.tech';
  return SITE_URL;
}

export function getSuiteHref(suite: SubdomainSuite): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.vercel.app')) {
      return suite === 'main' ? '/' : `/?subdomain=${suite}`;
    }
  }
  return `${getSubdomainOrigin(suite)}/`;
}

export function isPdfSubdomainHost(): boolean {
  return getActiveSubdomain() === 'pdf';
}

export function resolveRouteConfig(pathname: string): RouteConfig {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
  if (normalized === '/') {
    const sub = getActiveSubdomain();
    if (sub === 'pdf') return { ...ROUTE_CONFIGS['/pdf-editor'], path: '/' };
    if (sub === 'img') return { ...ROUTE_CONFIGS['/image-converter'], path: '/' };
    if (sub === 'video') return { ...ROUTE_CONFIGS['/video-compressor'], path: '/' };
  }
  return ROUTE_CONFIGS[normalized] ?? ROUTE_CONFIGS['/'];
}
