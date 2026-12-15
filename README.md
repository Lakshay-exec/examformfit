# ExamFormFit

> **100% client-side exam, visa & portal document resizer, PDF compressor, and binary JFIF/EXIF pre-flight validator.**

[![Live App](https://img.shields.io/badge/Live-examformfit.tech-1B48E8?style=flat-square)](https://examformfit.tech)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-111418?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-111418?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-111418?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)

## Overview

**ExamFormFit** ([examformfit.tech](https://examformfit.tech)) processes all photos, signatures, and PDFs **100% locally in the browser** — zero server uploads, zero file retention. Built for strict Indian and global portal requirements (SSC, IBPS/SBI, NEET/JEE/CUET, PAN NSDL/UTIITSL, US & Schengen Visa).

## Core Features

- **Exact KB & Dimension Resizer:** Presets for 44+ exam, visa, and ID portals with live pre-flight compliance checks.
- **Binary JFIF / EXIF Inspector & Fixer:** Diagnoses and repairs portal upload rejections (`/portal-upload-error-fixer`) including baseline JPEG encoding, DPI metadata, and color-space issues.
- **Local PDF Suite:** Compress PDFs under 100 KB, merge/reorder pages, convert `JPG ↔ PDF`, and unlock password-protected PDFs using `pdf-lib` and `pdfjs-dist`.
- **Batch Image Converters:** Client-side `HEIC → JPG` (`heic2any`) and `WEBP / PNG → JPG` conversion.
- **Offline-Ready PWA:** Installable progressive web app with reserved-height, ad-blocker-safe layout.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite 8
- **Client-Side Processing:** `pdf-lib`, `pdfjs-dist`, `heic2any`, `jszip`, HTML5 Canvas
- **Hosting:** Vercel (`https://examformfit.tech`)

## Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```

Build & typecheck:

```bash
npm run lint
npm run build
```
