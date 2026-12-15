import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FileText, Layers, ShieldCheck, Wrench } from 'lucide-react';
import {
  CONVERTER_LINKS,
  SITE_URL,
  isConverterMode,
  resolveRouteConfig,
  type WorkspaceMode,
} from './data/routes';
import { Navbar } from './components/Navbar';
import { AdSlot } from './components/AdSlot';
import { DocumentWorkspace } from './components/DocumentWorkspace';
import { ErrorDebuggerWorkspace } from './components/ErrorDebuggerWorkspace';
import { PdfCompressorWorkspace } from './components/PdfCompressorWorkspace';
import { ImageBatchConverter } from './components/converters/ImageBatchConverter';
import { ImagesToPdfConverter } from './components/converters/ImagesToPdfConverter';
import { PdfToJpgConverter } from './components/converters/PdfToJpgConverter';
import { MergePdfConverter } from './components/converters/MergePdfConverter';
import { UnlockPdfConverter } from './components/converters/UnlockPdfConverter';
import { RouteSeoSections } from './components/RouteSeoSections';
import { PresetsDirectory } from './components/PresetsDirectory';
import { PolicyPages } from './components/PolicyPages';
import { Footer } from './components/Footer';

interface PendingHandoff {
  file: File;
  target: 'validator' | 'pdf';
}

function readInitialPresetQuery(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  return params.get('preset') ?? undefined;
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [queryPresetId, setQueryPresetId] = useState<string | undefined>(() =>
    readInitialPresetQuery()
  );
  const [pendingHandoff, setPendingHandoff] = useState<PendingHandoff | null>(null);

  const route = useMemo(() => resolveRouteConfig(pathname), [pathname]);
  const [activeMode, setActiveMode] = useState<WorkspaceMode>(route.workspaceMode);

  // Sync active mode when route changes
  useEffect(() => {
    setActiveMode(route.workspaceMode);
  }, [route]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
      setQueryPresetId(readInitialPresetQuery());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Update <title>, meta description, OpenGraph, canonical URL, and JSON-LD Schema.org per route
  useEffect(() => {
    document.title = route.title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };
    const canonicalHref = route.path === '/' ? `${SITE_URL}/` : `${SITE_URL}${route.path}`;

    setMeta('meta[name="description"]', route.metaDescription);
    setMeta('meta[property="og:title"]', route.title);
    setMeta('meta[property="og:description"]', route.metaDescription);
    setMeta('meta[property="og:url"]', canonicalHref);
    setMeta('meta[name="twitter:title"]', route.title);
    setMeta('meta[name="twitter:description"]', route.metaDescription);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalHref;

    // Inject SoftwareApplication + FAQPage JSON-LD structured data
    const schemaGraph: Record<string, unknown>[] = [
      {
        '@type': 'SoftwareApplication',
        name: 'ExamFormFit',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'All',
        url: canonicalHref,
        description: route.metaDescription,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        featureList: [
          '4-in-1 Application Kit Mode (Photo, Signature, Left Thumb Impression, Handwritten Declaration)',
          'Binary JFIF APP0 200 DPI and 300 DPI Header Patching',
          'Biometric Face-Coverage Guide (70-80% Face Zone + Eye Line) and DOP Strip',
          'Adaptive Local-Threshold Signature and Declaration Shadow Cleaner',
          'Client-Side PDF Merger and Under-100KB/300KB Compressor',
          'Local Browser Converters Suite: HEIC to JPG, WEBP/PNG to JPG, Images to PDF, PDF to JPG/PNG, Merge PDF, and Unlock Protected PDF',
        ],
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

    let ldScript = document.getElementById('examformfit-jsonld') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'examformfit-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': schemaGraph,
    });
  }, [route]);

  const navigate = useCallback((targetPath: string, presetOverride?: string) => {
    const cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    const url = presetOverride
      ? `${cleanPath}?preset=${encodeURIComponent(presetOverride)}`
      : cleanPath;
    window.history.pushState({}, '', url);
    setPathname(cleanPath);
    setQueryPresetId(presetOverride);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSendImageToValidator = useCallback(
    (file: File) => {
      setPendingHandoff({ file, target: 'validator' });
      navigate('/');
    },
    [navigate]
  );

  const handleSendPdfToValidator = useCallback(
    (file: File) => {
      setPendingHandoff({ file, target: 'pdf' });
      navigate('/pdf-compressor-under-100kb');
    },
    [navigate]
  );

  const clearPendingHandoff = useCallback(() => {
    setPendingHandoff(null);
  }, []);

  const handleModeSwitch = (nextMode: WorkspaceMode) => {
    setActiveMode(nextMode);
    if (nextMode === 'pdf' && pathname !== '/pdf-compressor-under-100kb') {
      navigate('/pdf-compressor-under-100kb');
    } else if (nextMode === 'debugger' && pathname !== '/portal-upload-error-fixer') {
      navigate('/portal-upload-error-fixer');
    } else if (
      nextMode === 'kit' &&
      ![
        '/ibps-sbi-application-kit-resizer',
        '/ssc-signature-photo-resizer',
        '/pan-card-200-dpi-photo-signature-resizer',
        '/neet-jee-cuet-photo-resizer',
      ].includes(pathname)
    ) {
      navigate('/ibps-sbi-application-kit-resizer');
    } else if (
      nextMode === 'validator' &&
      pathname !== '/' &&
      pathname !== '/us-schengen-visa-photo-resizer'
    ) {
      navigate('/');
    }
  };

  const resolvedInitialPresetId = queryPresetId ?? route.defaultPresetId;
  const onConverterPage = isConverterMode(activeMode);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0B0B0F]">
      <Navbar currentPath={pathname} onNavigate={(p) => navigate(p)} />

      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 pt-5 pb-8 sm:px-6">
        {/* Compact Above-the-Fold Header */}
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-[28px] sm:text-[34px] font-normal leading-[1.12] text-[#0B0B0F]">
              {route.h1}
            </h1>
            <p className="mt-1.5 text-[14px] sm:text-[15px] leading-relaxed text-[#474B57]">
              {route.subtitle}
            </p>
          </div>

          {/* Interactive Tool Mode Switcher (Primary Tools vs Converter Suite Bar) */}
          {route.pageType === 'tool' && !onConverterPage && (
            <div
              role="tablist"
              aria-label="Document engineering tools"
              className="grid grid-cols-2 sm:inline-flex items-center gap-1 rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'validator'}
                onClick={() => handleModeSwitch('validator')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeMode === 'validator'
                    ? 'bg-[#1B48E8] text-white'
                    : 'text-[#474B57] hover:text-[#0B0B0F] hover:bg-[#F7F8FA]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Validator
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'kit'}
                onClick={() => handleModeSwitch('kit')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeMode === 'kit'
                    ? 'bg-[#1B48E8] text-white'
                    : 'text-[#474B57] hover:text-[#0B0B0F] hover:bg-[#F7F8FA]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                4-in-1 Kits
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'debugger'}
                onClick={() => handleModeSwitch('debugger')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeMode === 'debugger'
                    ? 'bg-[#1B48E8] text-white'
                    : 'text-[#474B57] hover:text-[#0B0B0F] hover:bg-[#F7F8FA]'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                Error Debugger
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'pdf'}
                onClick={() => handleModeSwitch('pdf')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeMode === 'pdf'
                    ? 'bg-[#1B48E8] text-white'
                    : 'text-[#474B57] hover:text-[#0B0B0F] hover:bg-[#F7F8FA]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                PDF &lt;100KB
              </button>
            </div>
          )}

          {route.pageType === 'tool' && onConverterPage && (
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center justify-center gap-1.5 self-start lg:self-end rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3 py-2 text-[12.5px] font-medium text-[#0B0B0F] hover:border-[#1B48E8] hover:text-[#1B48E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Portal Validator
            </button>
          )}
        </div>

        {/* Local Converters Sub-Navigation Bar on Converter Routes */}
        {route.pageType === 'tool' && onConverterPage && (
          <nav
            aria-label="Local converters suite"
            className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-1.5 rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-1.5"
          >
            {CONVERTER_LINKS.map((conv) => {
              const isSelected = activeMode === conv.mode;
              return (
                <a
                  key={conv.path}
                  href={conv.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(conv.path);
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1B48E8] text-white'
                      : 'text-[#474B57] hover:text-[#0B0B0F] hover:bg-[#F7F8FA]'
                  }`}
                >
                  {conv.shortLabel}
                </a>
              );
            })}
          </nav>
        )}

        {/* Interactive Above-the-Fold Workspace */}
        {route.pageType === 'tool' && (
          <>
            {(activeMode === 'validator' || activeMode === 'kit') && (
              <DocumentWorkspace
                mode={activeMode}
                initialPresetId={resolvedInitialPresetId}
                initialKitId={route.defaultKitId}
                handoffFile={pendingHandoff?.target === 'validator' ? pendingHandoff.file : null}
                onHandoffConsumed={clearPendingHandoff}
                onNavigate={(p) => navigate(p)}
              />
            )}

            {activeMode === 'debugger' && <ErrorDebuggerWorkspace />}

            {activeMode === 'pdf' && (
              <PdfCompressorWorkspace
                defaultCapKb={route.defaultPdfCapKb ?? 100}
                handoffFile={pendingHandoff?.target === 'pdf' ? pendingHandoff.file : null}
                onHandoffConsumed={clearPendingHandoff}
              />
            )}

            {activeMode === 'heic-to-jpg' && (
              <ImageBatchConverter
                key="heic"
                variant="heic"
                onSendToValidator={handleSendImageToValidator}
              />
            )}

            {activeMode === 'webp-to-jpg' && (
              <ImageBatchConverter
                key="webp"
                variant="webp"
                onSendToValidator={handleSendImageToValidator}
              />
            )}

            {activeMode === 'jpg-to-pdf' && (
              <ImagesToPdfConverter onSendPdfToValidator={handleSendPdfToValidator} />
            )}

            {activeMode === 'pdf-to-jpg' && (
              <PdfToJpgConverter onSendImageToValidator={handleSendImageToValidator} />
            )}

            {activeMode === 'merge-pdf' && (
              <MergePdfConverter onSendPdfToValidator={handleSendPdfToValidator} />
            )}

            {activeMode === 'unlock-pdf' && (
              <UnlockPdfConverter onSendPdfToValidator={handleSendPdfToValidator} />
            )}

            {/* Top Leaderboard Ad Slot placed cleanly right below the primary workspace so the interactive tool stays strictly above the fold */}
            <div className="mt-6">
              <AdSlot variant="leaderboard" />
            </div>

            <RouteSeoSections route={route} onNavigate={(p) => navigate(p)} />
          </>
        )}

        {/* /exams Master Presets Directory */}
        {route.pageType === 'directory' && (
          <PresetsDirectory
            onSelectPreset={(presetId, outputFormat, routeSlug) => {
              if (outputFormat === 'PDF') {
                navigate('/pdf-compressor-under-100kb');
              } else {
                navigate(routeSlug ?? '/', presetId);
              }
            }}
            onNavigate={(p) => navigate(p)}
          />
        )}

        {/* /about, /privacy-policy, /terms, /contact */}
        {route.pageType === 'info' && (
          <PolicyPages path={route.path} onNavigate={(p) => navigate(p)} />
        )}
      </main>

      <Footer onNavigate={(p) => navigate(p)} />
    </div>
  );
}
