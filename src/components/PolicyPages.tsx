import React, { useState } from 'react';
import { CheckCircle2, Mail, ShieldCheck } from 'lucide-react';

interface PolicyPagesProps {
  path: string;
  onNavigate: (path: string) => void;
}

export const PolicyPages: React.FC<PolicyPagesProps> = ({ path, onNavigate }) => {
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [portalName, setPortalName] = useState('');
  const [specDetails, setSpecDetails] = useState('');

  if (path === '/about') {
    return (
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-6 sm:p-8 space-y-5 text-[14.5px] leading-relaxed text-[#474B57]">
        <h2 className="text-[26px] font-normal text-[#0B0B0F]">
          Engineered to Stop Last-Minute Exam &amp; Visa Upload Rejections
        </h2>
        <p>
          Every application cycle, millions of applicants for UPSC, SSC, IBPS, SBI, NEET, JEE, PAN Card, and US/Schengen visas lose hours to cryptic upload rejections—&ldquo;Invalid DPI&rdquo;, &ldquo;Alpha channel not allowed&rdquo;, &ldquo;Signature must be between 10 KB and 20 KB&rdquo;, or &ldquo;PDF exceeds 300 KB&rdquo;.
        </p>
        <p>
          Most generic image resizers upload sensitive identity documents to remote servers, strip or ignore binary JFIF DPI headers, and over-compress signatures into blurry artifacts. <strong className="text-[#0B0B0F]">ExamFormFit</strong> solves this with pure browser engineering: HTML5 Canvas flattening, direct ArrayBuffer JFIF APP0 DPI patching, adaptive integral-image shadow removal, and client-side PDF-Lib compression.
        </p>
        <div className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-4 space-y-1.5">
          <h3 className="text-[14px] font-semibold text-[#0B0B0F]">Core Architecture Principles</h3>
          <ul className="list-disc pl-5 space-y-1 text-[13.5px]">
            <li>Zero server uploads, zero login accounts, zero personal data storage.</li>
            <li>Offline-ready Progressive Web App (PWA) via Service Worker caching.</li>
            <li>Transparent Pre-Flight Binary Compliance Validator so you verify bytes before uploading to any official portal.</li>
          </ul>
        </div>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-lg bg-[#1B48E8] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
          >
            Open Document Validator
          </button>
        </div>
      </article>
    );
  }

  if (path === '/privacy-policy') {
    return (
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-6 sm:p-8 space-y-5 text-[14.5px] leading-relaxed text-[#474B57]">
        <div className="flex items-start gap-3 rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] p-4 text-[#067647]">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[14px]">100% Local Browser-Only Processing Guarantee</p>
            <p className="mt-0.5 text-[13px]">
              ExamFormFit has zero file-upload endpoints and zero backend database. Your passport photos, signatures, thumb impressions, handwritten declarations, Aadhaar cards, and PDFs never leave your device memory.
            </p>
          </div>
        </div>

        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">1. Document &amp; File Privacy</h2>
          <p>
            All image cropping, HEIC decoding, JFIF APP0 DPI binary patching, shadow cleaning, and PDF merging/compression run exclusively in your web browser via JavaScript, HTML5 Canvas, ArrayBuffers, and client-side Web Workers. When you close or reload the tab, all temporary in-memory object URLs are discarded immediately by your browser.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">2. Offline Caching (Service Worker)</h2>
          <p>
            ExamFormFit registers a lightweight Service Worker solely to cache static application scripts, stylesheets, and presets so the tool continues functioning offline. User files are never stored in Cache Storage, IndexedDB, or localStorage.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">3. Advertising &amp; Cookies (Google AdSense)</h2>
          <p>
            To keep ExamFormFit permanently free without paywalls or watermarks, clearly labeled Google AdSense slots are reserved on tool pages. Third-party ad vendors, including Google, may use cookies to serve ads based on prior visits. You may opt out of personalized advertising through Google Ads Settings or use privacy browsers—ExamFormFit remains 100% usable with ad blockers enabled.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">4. Contact</h2>
          <p>
            For privacy questions, visit our{' '}
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="text-[#1B48E8] underline"
            >
              Contact page
            </a>
            .
          </p>
        </section>
      </article>
    );
  }

  if (path === '/terms') {
    return (
      <article className="mx-auto max-w-3xl rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-6 sm:p-8 space-y-5 text-[14.5px] leading-relaxed text-[#474B57]">
        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">1. Independent Utility Disclaimer</h2>
          <p>
            ExamFormFit is an independent, client-side document formatting utility. It is not affiliated with, endorsed by, or connected to UPSC, SSC, IBPS, SBI, NTA, Protean (NSDL), UTIITSL, UIDAI, Passport Seva, the US Department of State, VFS Global, or any government or testing agency.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">2. Applicant Verification Responsibility</h2>
          <p>
            Official exam notifications and visa consulates occasionally update photo dimensions, DOP requirements, or KB ceilings. While we maintain 44+ curated presets and a Custom Override panel, applicants must verify their final downloaded image or PDF against the latest official notification before submission.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-[22px] font-normal text-[#0B0B0F]">3. Free As-Is Availability</h2>
          <p>
            ExamFormFit is provided &ldquo;as is&rdquo; free of charge without warranties of any kind. Because processing happens on your local device, you retain 100% ownership and control of every file you create.
          </p>
        </section>
      </article>
    );
  }

  // /contact
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5 text-[#1B48E8]" aria-hidden="true" />
        <h2 className="text-[24px] font-normal text-[#0B0B0F]">
          Suggest a Portal Preset or Report a Spec Change
        </h2>
      </div>
      <p className="text-[14px] text-[#474B57]">
        Notice an updated KB cap, new State PSC notification, or visa photo specification? Share the details below or open an issue on GitHub.
      </p>

      {contactSubmitted ? (
        <div
          role="status"
          className="rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] p-4 text-[#067647] space-y-2"
        >
          <div className="flex items-center gap-2 font-semibold text-[14px]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Preset Update Request Prepared
          </div>
          <p className="text-[13px]">
            Thank you! Because ExamFormFit operates with zero backend database, you can submit this directly via GitHub Issues or send it to our maintainers:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={`https://github.com/Lakshay-exec/examformfit/issues/new?title=${encodeURIComponent(
                `Preset Request: ${portalName}`
              )}&body=${encodeURIComponent(specDetails)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-[#067647] px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-[#05603A]"
            >
              Open Pre-Filled GitHub Issue
            </a>
            <button
              type="button"
              onClick={() => {
                setContactSubmitted(false);
                setPortalName('');
                setSpecDetails('');
              }}
              className="rounded-lg border border-[#A6F4C5] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#067647] cursor-pointer"
            >
              Submit Another
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!portalName.trim() || !specDetails.trim()) return;
            setContactSubmitted(true);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="contact-portal" className="block text-[13px] font-medium text-[#0B0B0F]">
              Exam / Portal Name
            </label>
            <input
              id="contact-portal"
              type="text"
              required
              value={portalName}
              onChange={(e) => setPortalName(e.target.value)}
              placeholder="e.g. KPSC / GATE 2027 / Canada Visa"
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2 text-[13.5px] text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="contact-specs" className="block text-[13px] font-medium text-[#0B0B0F]">
              Required Dimensions, KB Limits &amp; DPI Details
            </label>
            <textarea
              id="contact-specs"
              required
              rows={4}
              value={specDetails}
              onChange={(e) => setSpecDetails(e.target.value)}
              placeholder="Include exact pixel/cm dimensions, min-max KB, DPI, and link to official notification..."
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-2 text-[13.5px] text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#1B48E8] px-4 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#1438BA] cursor-pointer"
          >
            Prepare Preset Request
          </button>
        </form>
      )}
    </div>
  );
};
