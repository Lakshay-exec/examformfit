import fs from 'fs';
import path from 'path';
import { ROUTE_CONFIGS, SITE_URL, type RouteConfig } from '../src/data/routes';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildJsonLd(route: RouteConfig, canonicalHref: string): string {
  const schemaGraph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'ExamFormFit',
      alternateName: ['Exam Form Fit', 'exam form fit'],
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/pwa-512x512.png`,
        width: 512,
        height: 512,
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'ExamFormFit',
      alternateName: ['Exam Form Fit', 'exam form fit'],
      url: `${SITE_URL}/`,
      publisher: { '@id': `${SITE_URL}/#organization` },
      description:
        'ExamFormFit (Exam Form Fit): Free, unlimited, no-login, 100% browser-processed Exam, Visa & Portal Document Kit Builder, Binary DPI Fixer, PDF Compressor, and Local Video Converters.',
      inLanguage: 'en',
    },
    {
      '@type': 'SoftwareApplication',
      name: 'ExamFormFit',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      url: canonicalHref,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      description: route.metaDescription,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
  ];

  if (route.faqs.length > 0) {
    schemaGraph.push({
      '@type': 'FAQPage',
      mainEntity: route.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.answer,
        },
      })),
    });
  }

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': schemaGraph,
  }).replace(/</g, '\\u003c');
}

function buildStaticBody(route: RouteConfig): string {
  const specsHtml =
    route.specRows && route.specRows.length > 0
      ? `<section><h2>Verified Specifications</h2><ul>${route.specRows
          .map(
            (r) =>
              `<li><strong>${escapeHtml(r.document)}</strong>: ${escapeHtml(r.dimensions)}, ${escapeHtml(r.fileSize)}, ${escapeHtml(r.dpi)} (${escapeHtml(r.format)}) — ${escapeHtml(r.notes)}</li>`
          )
          .join('')}</ul></section>`
      : '';

  const faqsHtml =
    route.faqs.length > 0
      ? `<section><h2>Frequently Asked Questions</h2>${route.faqs
          .map((f) => `<article><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></article>`)
          .join('')}</section>`
      : '';

  return `<main style="max-width:1280px;margin:0 auto;padding:24px 16px;font-family:system-ui,-apple-system,sans-serif"><h1>${escapeHtml(route.h1)}</h1><p>${escapeHtml(route.subtitle)}</p>${specsHtml}${faqsHtml}</main>`;
}

function renderRouteHtml(template: string, route: RouteConfig): string {
  const canonicalHref = route.path === '/' ? `${SITE_URL}/` : `${SITE_URL}${route.path}`;
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.metaDescription);
  const safeKeywords = escapeHtml(route.keywords ?? '');
  const safeCanonical = escapeHtml(canonicalHref);

  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  if (safeKeywords) {
    html = html.replace(
      /<meta\s+name="keywords"[\s\S]*?\/>/i,
      `<meta name="keywords" content="${safeKeywords}" />`
    );
  }
  html = html.replace(
    /<link\s+rel="canonical"[\s\S]*?\/>/i,
    `<link rel="canonical" href="${safeCanonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );

  const jsonLdTag = `<script id="examformfit-jsonld" type="application/ld+json">${buildJsonLd(
    route,
    canonicalHref
  )}</script>`;

  html = html.replace('</head>', `  ${jsonLdTag}\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root">${buildStaticBody(route)}</div>`);

  return html;
}

function main() {
  const distDir = path.resolve(import.meta.dirname, '..', 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`Missing ${indexHtmlPath}. Run "vite build" first.`);
  }

  const template = fs.readFileSync(indexHtmlPath, 'utf-8');
  const routes = Object.values(ROUTE_CONFIGS);

  for (const route of routes) {
    const outHtml = renderRouteHtml(template, route);
    if (route.path === '/') {
      fs.writeFileSync(indexHtmlPath, outHtml, 'utf-8');
    } else {
      const cleanSlug = route.path.replace(/^\/+|\/+$/g, '');
      const outPath = path.join(distDir, `${cleanSlug}.html`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, outHtml, 'utf-8');
    }
  }

  console.log(`[prerender-routes] Generated static SEO HTML for ${routes.length} routes.`);
}

main();
