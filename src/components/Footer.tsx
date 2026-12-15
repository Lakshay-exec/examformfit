import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { CONVERTER_LINKS } from '../data/routes';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const isOnline = useOnlineStatus();

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <>
      <footer className="mt-14 border-t border-[#E2E6EE] bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <img src="/icon.svg" alt="" width={24} height={24} className="h-6 w-6 rounded" />
                <span className="text-[15px] font-semibold text-[#0B0B0F]">ExamFormFit</span>
              </div>
              <p className="text-[12.5px] leading-relaxed text-[#474B57]">
                Client-side Exam, Visa, ID &amp; Portal Document Kit Builder, Binary JFIF DPI Fixer, and Local Converters Suite. Zero uploads, offline-capable PWA.
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#0B0B0F]">Exam &amp; PAN Resizers</h3>
              <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-[#474B57]">
                <li>
                  <a href="/ssc-signature-photo-resizer" onClick={(e) => handleNav(e, '/ssc-signature-photo-resizer')} className="hover:text-[#1B48E8]">
                    SSC Photo &amp; Signature (10–20 KB)
                  </a>
                </li>
                <li>
                  <a href="/ibps-sbi-application-kit-resizer" onClick={(e) => handleNav(e, '/ibps-sbi-application-kit-resizer')} className="hover:text-[#1B48E8]">
                    IBPS &amp; SBI 4-in-1 Application Kit
                  </a>
                </li>
                <li>
                  <a href="/pan-card-200-dpi-photo-signature-resizer" onClick={(e) => handleNav(e, '/pan-card-200-dpi-photo-signature-resizer')} className="hover:text-[#1B48E8]">
                    NSDL &amp; UTIITSL PAN 200/300 DPI
                  </a>
                </li>
                <li>
                  <a href="/neet-jee-cuet-photo-resizer" onClick={(e) => handleNav(e, '/neet-jee-cuet-photo-resizer')} className="hover:text-[#1B48E8]">
                    NTA NEET UG, JEE &amp; CUET Resizer
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#0B0B0F]">Local Converters</h3>
              <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-[#474B57]">
                {CONVERTER_LINKS.map((conv) => (
                  <li key={conv.path}>
                    <a
                      href={conv.path}
                      onClick={(e) => handleNav(e, conv.path)}
                      className="hover:text-[#1B48E8]"
                    >
                      {conv.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#0B0B0F]">Visa, PDF &amp; Debugger</h3>
              <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-[#474B57]">
                <li>
                  <a href="/us-schengen-visa-photo-resizer" onClick={(e) => handleNav(e, '/us-schengen-visa-photo-resizer')} className="hover:text-[#1B48E8]">
                    US Visa DS-160 &amp; Schengen Photo
                  </a>
                </li>
                <li>
                  <a href="/pdf-compressor-under-100kb" onClick={(e) => handleNav(e, '/pdf-compressor-under-100kb')} className="hover:text-[#1B48E8]">
                    PDF Merger &amp; Under-100KB Compressor
                  </a>
                </li>
                <li>
                  <a href="/portal-upload-error-fixer" onClick={(e) => handleNav(e, '/portal-upload-error-fixer')} className="hover:text-[#1B48E8]">
                    Portal Upload Error Debugger
                  </a>
                </li>
                <li>
                  <a href="/exams" onClick={(e) => handleNav(e, '/exams')} className="hover:text-[#1B48E8]">
                    All 44+ Exam &amp; Portal Presets
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-[#0B0B0F]">Trust &amp; Transparency</h3>
              <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-[#474B57]">
                <li>
                  <a href="/about" onClick={(e) => handleNav(e, '/about')} className="hover:text-[#1B48E8]">
                    About ExamFormFit
                  </a>
                </li>
                <li>
                  <a href="/privacy-policy" onClick={(e) => handleNav(e, '/privacy-policy')} className="hover:text-[#1B48E8]">
                    Privacy Policy (Local-Only)
                  </a>
                </li>
                <li>
                  <a href="/terms" onClick={(e) => handleNav(e, '/terms')} className="hover:text-[#1B48E8]">
                    Terms of Use
                  </a>
                </li>
                <li>
                  <a href="/contact" onClick={(e) => handleNav(e, '/contact')} className="hover:text-[#1B48E8]">
                    Contact &amp; Preset Updates
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#474B57]">
            <span>© {new Date().getFullYear()} ExamFormFit · 100% Browser-Processed Document Engineering</span>
            <div className="flex items-center gap-4">
              <a href="/llms.txt" className="hover:text-[#0B0B0F]">llms.txt</a>
              <a href="/sitemap.xml" className="hover:text-[#0B0B0F]">sitemap.xml</a>
              <a
                href="https://github.com/Lakshay-exec/examformfit"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#0B0B0F]"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-2 text-[12.5px] font-medium text-[#92400E] shadow-md"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Offline Mode Active — All image &amp; PDF tools continue running locally
        </div>
      )}
    </>
  );
};
