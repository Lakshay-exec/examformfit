import React from 'react';
import { ArrowRight, ChevronDown, HelpCircle, Wrench } from 'lucide-react';
import { CONVERTER_LINKS, isConverterMode, type RouteConfig } from '../data/routes';
import { AdSlot } from './AdSlot';

interface RouteSeoSectionsProps {
  route: RouteConfig;
  onNavigate: (path: string) => void;
}

const RELATED_ROUTES = [
  { path: '/ssc-signature-photo-resizer', title: 'SSC Photo & Signature (10–20 KB)', meta: 'CGL · CHSL · GD · MTS' },
  { path: '/ibps-sbi-application-kit-resizer', title: 'IBPS & SBI 4-in-1 Kit Builder', meta: 'Photo · Sign · Thumb · Declaration' },
  { path: '/pan-card-200-dpi-photo-signature-resizer', title: 'NSDL & UTIITSL PAN 200/300 DPI', meta: '213×213 px · Exact JFIF Header' },
  { path: '/neet-jee-cuet-photo-resizer', title: 'NTA NEET UG, JEE & CUET Resizer', meta: '80% Face Guide · 4×6 Postcard' },
  { path: '/us-schengen-visa-photo-resizer', title: 'US Visa DS-160 & Schengen Photo', meta: '600×600 px · 35×45 mm ICAO' },
  { path: '/pdf-compressor-under-100kb', title: 'PDF Merger & Under-100KB Compressor', meta: 'Grayscale Scan · Reorder Pages' },
  { path: '/portal-upload-error-fixer', title: 'Portal Upload Error Debugger', meta: 'Binary Inspector · 1-Click Fix' },
  { path: '/exams', title: 'Browse All 44+ Exam & Visa Presets', meta: 'UPSC · State PSCs · IELTS · GRE' },
];

export const RouteSeoSections: React.FC<RouteSeoSectionsProps> = ({ route, onNavigate }) => {
  return (
    <div className="mt-10 space-y-8">
      {/* Specification Table */}
      {route.specRows && route.specRows.length > 0 && (
        <section className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6">
          <h2 className="text-[24px] font-normal text-[#0B0B0F]">
            Official Document Specifications &amp; Compliance Matrix
          </h2>
          <p className="mt-1 text-[13.5px] text-[#474B57]">
            Verified pixel bounds, KB ceilings, and embedded DPI headers enforced by portal upload validators.
          </p>

          <div className="mt-4 overflow-x-auto rounded-lg border border-[#E2E6EE]">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#F7F8FA] text-[#474B57] border-b border-[#E2E6EE]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Document / Portal</th>
                  <th className="px-3.5 py-2.5 font-medium">Dimensions</th>
                  <th className="px-3.5 py-2.5 font-medium">File Size</th>
                  <th className="px-3.5 py-2.5 font-medium">DPI Header</th>
                  <th className="px-3.5 py-2.5 font-medium">Format</th>
                  <th className="px-3.5 py-2.5 font-medium">Key Requirement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EE] tabular-nums">
                {route.specRows.map((row) => (
                  <tr key={row.document} className="bg-[#FFFFFF] hover:bg-[#F7F8FA]/60">
                    <td className="px-3.5 py-2.5 font-medium text-[#0B0B0F] whitespace-nowrap">
                      {row.document}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#0B0B0F] whitespace-nowrap">
                      {row.dimensions}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#0B0B0F] whitespace-nowrap">
                      {row.fileSize}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#1B48E8] font-medium whitespace-nowrap">
                      {row.dpi}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#474B57] whitespace-nowrap">
                      {row.format}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#474B57] min-w-[220px]">
                      {row.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Mid-Page In-Article AdSense Placeholder */}
      <AdSlot variant="in-article" />

      {/* Troubleshooting Guide */}
      {route.troubleshooting && route.troubleshooting.length > 0 && (
        <section className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#1B48E8]" aria-hidden="true" />
            <h2 className="text-[24px] font-normal text-[#0B0B0F]">
              Common Portal Upload Rejection Fixes
            </h2>
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {route.troubleshooting.map((item) => (
              <article
                key={item.error}
                className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-4"
              >
                <h3 className="text-[14px] font-semibold text-[#0B0B0F] leading-snug">
                  {item.error}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#474B57]">
                  {item.fix}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* FAQ Section */}
      {route.faqs.length > 0 && (
        <section id="faq-section" className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#1B48E8]" aria-hidden="true" />
            <h2 className="text-[24px] font-normal text-[#0B0B0F]">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-4 divide-y divide-[#E2E6EE] border-t border-b border-[#E2E6EE]">
            {route.faqs.map((faq) => (
              <details key={faq.question} className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14.5px] font-medium text-[#0B0B0F]">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#474B57] transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2.5 pr-6 text-[13.5px] leading-relaxed text-[#474B57]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* Suite-Scoped Converters Cross-Links (only shown on converter/subdomain pages to keep exam pages clean) */}
      {isConverterMode(route.workspaceMode) && (
        <section className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6">
          <h2 className="text-[20px] font-normal text-[#0B0B0F]">
            More Tools in This Suite
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {CONVERTER_LINKS.filter((c) => {
              const currentSuite = CONVERTER_LINKS.find((x) => x.mode === route.workspaceMode)?.suite;
              return c.path !== route.path && (!currentSuite || c.suite === currentSuite);
            }).map((conv) => (
              <a
                key={conv.path}
                href={conv.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(conv.path);
                }}
                className="group flex flex-col justify-between rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3.5 hover:border-[#1B48E8] hover:bg-[#FFFFFF] transition-colors"
              >
                <div>
                  <div className="text-[13.5px] font-semibold text-[#0B0B0F] group-hover:text-[#1B48E8] transition-colors">
                    {conv.label}
                  </div>
                  <div className="mt-1 text-[12px] text-[#474B57]">{conv.shortDesc}</div>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-[#1B48E8]">
                  Open Tool
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Dedicated Portal Tools Directory Links */}
      <section className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6">
        <h2 className="text-[22px] font-normal text-[#0B0B0F]">
          Dedicated Exam, PAN &amp; Visa Resizer Tools
        </h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {RELATED_ROUTES.filter((r) => r.path !== route.path).map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.path);
              }}
              className="group flex flex-col justify-between rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-3.5 hover:border-[#1B48E8] hover:bg-[#FFFFFF] transition-colors"
            >
              <div>
                <div className="text-[13.5px] font-semibold text-[#0B0B0F] group-hover:text-[#1B48E8] transition-colors">
                  {item.title}
                </div>
                <div className="mt-1 text-[12px] text-[#474B57]">{item.meta}</div>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-[#1B48E8]">
                Open Tool
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
