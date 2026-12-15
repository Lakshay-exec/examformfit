import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Menu, ShieldCheck, Star, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CONVERTER_LINKS } from '../data/routes';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS_BEFORE = [
  { label: 'Validator', path: '/' },
  { label: 'Application Kits', path: '/ibps-sbi-application-kit-resizer' },
];

const NAV_ITEMS_AFTER = [
  { label: 'Error Debugger', path: '/portal-upload-error-fixer' },
  { label: 'All Presets', path: '/exams' },
  { label: 'FAQ', path: '#faq' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [convertersOpen, setConvertersOpen] = useState(false);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const convertersRef = useRef<HTMLDivElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const isConverterRoute = CONVERTER_LINKS.some((c) => c.path === currentPath);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (convertersRef.current && !convertersRef.current.contains(e.target as Node)) {
        setConvertersOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConvertersOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setConvertersOpen(false);
    if (path === '#faq') {
      const el = document.getElementById('faq-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        onNavigate('/');
        setTimeout(() => {
          document.getElementById('faq-section')?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
      return;
    }
    onNavigate(path);
  };

  const renderNavLink = (item: { label: string; path: string }) => {
    const isActive =
      item.path !== '#faq' &&
      (currentPath === item.path ||
        (item.path === '/ibps-sbi-application-kit-resizer' &&
          [
            '/ibps-sbi-application-kit-resizer',
            '/ssc-signature-photo-resizer',
            '/pan-card-200-dpi-photo-signature-resizer',
            '/neet-jee-cuet-photo-resizer',
          ].includes(currentPath)));
    return (
      <a
        key={item.label}
        href={item.path}
        onClick={(e) => handleLinkClick(e, item.path)}
        className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0B0B0F] ${
          isActive ? 'text-[#1B48E8] font-semibold' : 'text-[#474B57]'
        }`}
      >
        {item.label}
      </a>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E2E6EE] bg-[#FFFFFF]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          {/* Brand Logo */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-[#0B0B0F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B48E8] rounded-md"
          >
            <img
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 rounded-md shrink-0"
            />
            <span className="text-[17px] font-semibold tracking-tight text-[#0B0B0F]">
              ExamFormFit
            </span>
          </a>

          {/* Primary Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-5 text-[14px] font-medium text-[#474B57]"
          >
            {NAV_ITEMS_BEFORE.map(renderNavLink)}

            {/* Converters Dropdown */}
            <div ref={convertersRef} className="relative">
              <button
                type="button"
                aria-expanded={convertersOpen}
                aria-haspopup="menu"
                onClick={() => setConvertersOpen((v) => !v)}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#0B0B0F] cursor-pointer ${
                  isConverterRoute || convertersOpen
                    ? 'text-[#1B48E8] font-semibold'
                    : 'text-[#474B57]'
                }`}
              >
                Converters
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    convertersOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {convertersOpen && (
                <div
                  role="menu"
                  aria-label="Local browser converters"
                  className="absolute left-0 top-full z-50 mt-2 w-80 rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-1.5 shadow-lg"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#474B57]">
                    Local Converters · Zero Upload
                  </div>
                  {CONVERTER_LINKS.map((conv) => {
                    const active = currentPath === conv.path;
                    return (
                      <a
                        key={conv.path}
                        role="menuitem"
                        href={conv.path}
                        onClick={(e) => handleLinkClick(e, conv.path)}
                        className={`block rounded-lg px-2.5 py-2 transition-colors ${
                          active
                            ? 'bg-[#1B48E8]/8 text-[#1B48E8]'
                            : 'text-[#0B0B0F] hover:bg-[#F7F8FA]'
                        }`}
                      >
                        <div className="text-[13px] font-semibold leading-tight">
                          {conv.label}
                        </div>
                        <div className="mt-0.5 text-[11.5px] font-normal text-[#474B57]">
                          {conv.shortDesc}
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {NAV_ITEMS_AFTER.map(renderNavLink)}
          </nav>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-1 text-[12px] font-medium text-[#067647] whitespace-nowrap shrink-0"
              title="All image, signature, and PDF operations run locally in your browser. Files never leave your device."
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Browser-Processed · Files Stay on Your Device</span>
              <span className="xl:hidden">Browser-Processed</span>
            </div>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
                Install Offline App
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIosInstall(true)}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Install App
              </button>
            )}

            <a
              href="https://github.com/Lakshay-exec/examformfit"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#0B0B0F] hover:border-[#C5CCD8] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0"
            >
              <Star className="h-3.5 w-3.5 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
              <span className="hidden sm:inline">Star on GitHub</span>
              <span className="sm:hidden">Star</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#E2E6EE] text-[#0B0B0F] hover:bg-[#F7F8FA] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E6EE] bg-[#FFFFFF] px-4 py-3 space-y-3">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#067647] pb-2 border-b border-[#E2E6EE]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Browser-Processed · Files Stay on Your Device</span>
            </div>
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
              {[...NAV_ITEMS_BEFORE, ...NAV_ITEMS_AFTER].map((item) => (
                <a
                  key={item.label}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className="rounded-lg px-3 py-2 text-[14px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA]"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="/pdf-compressor-under-100kb"
                onClick={(e) => handleLinkClick(e, '/pdf-compressor-under-100kb')}
                className="rounded-lg px-3 py-2 text-[14px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA]"
              >
                PDF Compressor
              </a>
            </nav>

            <div className="pt-2 border-t border-[#E2E6EE]">
              <div className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#474B57]">
                Local Converters (Zero Upload)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CONVERTER_LINKS.map((conv) => (
                  <a
                    key={conv.path}
                    href={conv.path}
                    onClick={(e) => handleLinkClick(e, conv.path)}
                    className={`rounded-lg px-3 py-2 text-[13px] font-medium ${
                      currentPath === conv.path
                        ? 'bg-[#1B48E8]/8 text-[#1B48E8]'
                        : 'text-[#0B0B0F] hover:bg-[#F7F8FA]'
                    }`}
                  >
                    {conv.shortLabel}
                  </a>
                ))}
              </div>
            </div>
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  install();
                }}
                className="w-full rounded-lg bg-[#1B48E8] px-3 py-2 text-[13px] font-medium text-white"
              >
                Install Offline App
              </button>
            )}
          </div>
        )}
      </header>

      {/* iOS Safari Install Guide Modal */}
      {showIosInstall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="w-full max-w-sm rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 shadow-lg"
          >
            <h3 id="ios-install-title" className="text-[16px] font-semibold text-[#0B0B0F]">
              Install ExamFormFit Offline on iOS
            </h3>
            <ol className="mt-3 space-y-1.5 text-[13.5px] text-[#474B57] list-decimal list-inside">
              <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
              <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
              <li>Launch offline anytime—all photos &amp; PDFs stay on your iPhone.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosInstall(false)}
              className="mt-4 w-full rounded-lg bg-[#1B48E8] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
