import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FileText, Layers, ShieldCheck, Wrench } from 'lucide-react';
import {
  CONVERTER_LINKS,
  SITE_URL,
  getActiveSubdomain,
  getSubdomainOrigin,
  getSuiteHref,
  isConverterMode,
  resolveRouteConfig,
  type SubdomainSuite,
  type WorkspaceMode,
} from './data/routes';
import { Navbar } from './components/Navbar';
import { AdSlot } from './components/AdSlot';
import { DocumentWorkspace } from './components/DocumentWorkspace';
import { RouteSeoSections } from './components/RouteSeoSections';
import { Footer } from './components/Footer';

const ErrorDebuggerWorkspace = lazy(() =>
  import('./components/ErrorDebuggerWorkspace').then((m) => ({ default: m.ErrorDebuggerWorkspace }))
);
const PdfCompressorWorkspace = lazy(() =>
  import('./components/PdfCompressorWorkspace').then((m) => ({ default: m.PdfCompressorWorkspace }))
);
const ImageBatchConverter = lazy(() =>
  import('./components/converters/ImageBatchConverter').then((m) => ({ default: m.ImageBatchConverter }))
);
const ImagesToPdfConverter = lazy(() =>
  import('./components/converters/ImagesToPdfConverter').then((m) => ({ default: m.ImagesToPdfConverter }))
);
const PdfToJpgConverter = lazy(() =>
  import('./components/converters/PdfToJpgConverter').then((m) => ({ default: m.PdfToJpgConverter }))
);
const MergePdfConverter = lazy(() =>
  import('./components/converters/MergePdfConverter').then((m) => ({ default: m.MergePdfConverter }))
);
const UnlockPdfConverter = lazy(() =>
  import('./components/converters/UnlockPdfConverter').then((m) => ({ default: m.UnlockPdfConverter }))
);
const VideoCompressorConverter = lazy(() =>
  import('./components/converters/VideoCompressorConverter').then((m) => ({
    default: m.VideoCompressorConverter,
  }))
);
const VideoToJpgConverter = lazy(() =>
  import('./components/converters/VideoToJpgConverter').then((m) => ({
    default: m.VideoToJpgConverter,
  }))
);
const VideoToAudioConverter = lazy(() =>
  import('./components/converters/VideoToAudioConverter').then((m) => ({
    default: m.VideoToAudioConverter,
  }))
);
const PdfEditorWorkspace = lazy(() =>
  import('./components/converters/PdfEditorWorkspace').then((m) => ({
    default: m.PdfEditorWorkspace,
  }))
);
const OfficeToPdfConverter = lazy(() =>
  import('./components/converters/OfficeToPdfConverter').then((m) => ({
    default: m.OfficeToPdfConverter,
  }))
);
const UniversalImageConverter = lazy(() =>
  import('./components/converters/UniversalImageConverter').then((m) => ({
    default: m.UniversalImageConverter,
  }))
);
const BgRemoverTool = lazy(() =>
  import('./components/converters/BgRemoverTool').then((m) => ({
    default: m.BgRemoverTool,
  }))
);
const ImageUpscalerTool = lazy(() =>
  import('./components/converters/ImageUpscalerTool').then((m) => ({
    default: m.ImageUpscalerTool,
  }))
);
const PresetsDirectory = lazy(() =>
  import('./components/PresetsDirectory').then((m) => ({ default: m.PresetsDirectory }))
);
const PolicyPages = lazy(() =>
  import('./components/PolicyPages').then((m) => ({ default: m.PolicyPages }))
);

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
    const activeSubdomain = getActiveSubdomain();
    const activeBaseUrl = getSubdomainOrigin(activeSubdomain);
    const canonicalHref = route.path === '/' ? `${activeBaseUrl}/` : `${activeBaseUrl}${route.path}`;

    setMeta('meta[name="description"]', route.metaDescription);
    if (route.keywords) {
      setMeta('meta[name="keywords"]', route.keywords);
    }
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

    // Inject WebSite + Organization + SoftwareApplication + FAQPage JSON-LD structured data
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
  const activeSubdomain = getActiveSubdomain();

  const subdomainPills: { suite: SubdomainSuite; host: string; label: string }[] = [
    { suite: 'main', host: 'examformfit.tech', label: 'Exams & IDs' },
    { suite: 'pdf', host: 'pdf.examformfit.tech', label: 'Assignments & PDF' },
    { suite: 'img', host: 'img.examformfit.tech', label: 'Images' },
    { suite: 'video', host: 'video.examformfit.tech', label: 'Video' },
  ];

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
            <div
              aria-label="Dedicated tool suites"
              className="mt-2.5 flex flex-wrap items-center gap-1.5"
            >
              {subdomainPills.map((pill) => {
                const isActive = activeSubdomain === pill.suite;
                return (
                  <a
                    key={pill.suite}
                    href={getSuiteHref(pill.suite)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-all duration-150 hover:-translate-y-[1px] whitespace-nowrap ${
                      isActive
                        ? 'border-[#1B48E8]/30 bg-[#1B48E8]/8 text-[#1B48E8] shadow-xs'
                        : 'border-slate-200/80 bg-[#FFFFFF] text-[#474B57] hover:border-[#1B48E8]/40 hover:text-[#0B0B0F] shadow-xs'
                    }`}
                  >
                    <span className="font-semibold">{pill.host}</span>
                    <span className="text-[#9CA3AF]">·</span>
                    <span>{pill.label}</span>
                  </a>
                );
              })}
            </div>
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
            {CONVERTER_LINKS.filter((conv) => {
              const activeLink = CONVERTER_LINKS.find((c) => c.mode === activeMode);
              return activeLink ? conv.suite === activeLink.suite : true;
            }).map((conv) => {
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
            <div key={activeMode} className="animate-tab-enter">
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

              <Suspense
                fallback={
                  <div className="min-h-[340px] rounded-2xl border border-slate-200/80 bg-white/80 shadow-xs flex items-center justify-center text-sm text-[#6B7280]">
                    Loading workspace…
                  </div>
                }
              >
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

              {activeMode === 'video-compressor' && <VideoCompressorConverter />}

              {activeMode === 'video-to-jpg' && (
                <VideoToJpgConverter onSendImageToValidator={handleSendImageToValidator} />
              )}

              {activeMode === 'video-to-audio' && <VideoToAudioConverter />}

              {activeMode === 'pdf-editor' && (
                <PdfEditorWorkspace onSendPdfToValidator={handleSendPdfToValidator} />
              )}

              {activeMode === 'office-to-pdf' && (
                <OfficeToPdfConverter onSendPdfToValidator={handleSendPdfToValidator} />
              )}

              {activeMode === 'image-converter' && <UniversalImageConverter />}

              {activeMode === 'bg-remover' && <BgRemoverTool />}

              {activeMode === 'image-upscaler' && <ImageUpscalerTool />}
            </Suspense>
            </div>

            {/* Top Leaderboard Ad Slot placed cleanly right below the primary workspace so the interactive tool stays strictly above the fold */}
            <div className="mt-6">
              <AdSlot variant="leaderboard" />
            </div>

            <RouteSeoSections route={route} onNavigate={(p) => navigate(p)} />
          </>
        )}

        {/* /exams Master Presets Directory */}
        {route.pageType === 'directory' && (
          <Suspense
            fallback={
              <div className="min-h-[340px] rounded-2xl border border-[#E2E6EE] bg-white/80 flex items-center justify-center text-sm text-[#6B7280]">
                Loading presets directory…
              </div>
            }
          >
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
          </Suspense>
        )}

        {/* /about, /privacy-policy, /terms, /contact */}
        {route.pageType === 'info' && (
          <Suspense
            fallback={
              <div className="min-h-[260px] rounded-2xl border border-[#E2E6EE] bg-white/80 flex items-center justify-center text-sm text-[#6B7280]">
                Loading page…
              </div>
            }
          >
            <PolicyPages path={route.path} onNavigate={(p) => navigate(p)} />
          </Suspense>
        )}
      </main>

      <Footer onNavigate={(p) => navigate(p)} />
    </div>
  );
}
