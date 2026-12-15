import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import {
  PRESETS,
  type DocumentType,
  type RegionCategory,
} from '../data/presets';
import { AdSlot } from './AdSlot';

interface PresetsDirectoryProps {
  onSelectPreset: (presetId: string, outputFormat: string, routeSlug?: string) => void;
  onNavigate: (path: string) => void;
}

const REGIONS: ('All' | RegionCategory)[] = [
  'All',
  'India',
  'International / Visa',
  'Academic & Standardized Tests',
];

const DOC_TYPES: ('All' | DocumentType)[] = [
  'All',
  'Passport Photo',
  'Signature',
  'Thumb Impression',
  'Handwritten Declaration',
  'PDF Document',
];

export const PresetsDirectory: React.FC<PresetsDirectoryProps> = ({
  onSelectPreset,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'All' | RegionCategory>('All');
  const [docTypeFilter, setDocTypeFilter] = useState<'All' | DocumentType>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRESETS.filter((p) => {
      if (regionFilter !== 'All' && p.region !== regionFilter) return false;
      if (docTypeFilter !== 'All' && p.docType !== docTypeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.portal.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q)
      );
    });
  }, [query, regionFilter, docTypeFilter]);

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search all exam, visa, and portal presets"
              placeholder="Search UPSC, SSC, UPPSC, TNPSC, PAN, DS-160, IELTS..."
              className="w-full rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] py-2 pl-9 pr-3 text-[13.5px] text-[#0B0B0F] focus:border-[#1B48E8] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>

          <div className="text-[12.5px] font-medium text-[#474B57] tabular-nums">
            Showing <strong className="text-[#0B0B0F]">{filtered.length}</strong> of {PRESETS.length} verified presets
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[12px] font-medium text-[#474B57] mr-1">Region:</span>
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegionFilter(r)}
              className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                regionFilter === r
                  ? 'border-[#1B48E8] bg-[#1B48E8] text-white'
                  : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium text-[#474B57] mr-1">Document:</span>
          {DOC_TYPES.map((dt) => (
            <button
              key={dt}
              type="button"
              onClick={() => setDocTypeFilter(dt)}
              className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                docTypeFilter === dt
                  ? 'border-[#0B0B0F] bg-[#0B0B0F] text-white'
                  : 'border-[#E2E6EE] bg-[#F7F8FA] text-[#474B57] hover:text-[#0B0B0F]'
              }`}
            >
              {dt}
            </button>
          ))}
        </div>
      </div>

      {/* Master Preset Table */}
      <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-[#F7F8FA] text-[#474B57] border-b border-[#E2E6EE]">
              <tr>
                <th className="px-4 py-3 font-medium">Preset &amp; Portal</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Dimensions</th>
                <th className="px-4 py-3 font-medium">Size Range</th>
                <th className="px-4 py-3 font-medium">DPI / Format</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EE] tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#474B57]">
                    No presets match your filter. Reset filters or use Custom Override in the main validator.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F8FA]/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0B0B0F]">{p.name}</div>
                      <div className="text-[12px] text-[#474B57]">
                        {p.portal} · {p.docType}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#474B57] whitespace-nowrap">
                      {p.region} / {p.subCategory}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0B0B0F] whitespace-nowrap">
                      {p.widthPx} × {p.heightPx} px
                      {p.physicalSizeMm && (
                        <div className="text-[11.5px] font-normal text-[#474B57]">
                          {p.physicalSizeMm}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#0B0B0F] whitespace-nowrap">
                      {p.minKb}–{p.maxKb} KB
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-medium text-[#1B48E8]">{p.targetDpi} DPI</span>{' '}
                      <span className="text-[#474B57]">· {p.outputFormat}</span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectPreset(p.id, p.outputFormat, p.routeSlug)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1B48E8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1438BA] transition-colors cursor-pointer"
                      >
                        Use Preset
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AdSlot variant="in-article" />

      {/* Direct Route Links Strip */}
      <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-5">
        <h2 className="text-[20px] font-normal text-[#0B0B0F]">
          Specialized Portal Guides &amp; Multi-Document Kits
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { label: 'SSC Signature & Photo Resizer', path: '/ssc-signature-photo-resizer' },
            { label: 'IBPS & SBI 4-in-1 Application Kit', path: '/ibps-sbi-application-kit-resizer' },
            { label: 'NSDL & UTIITSL PAN 200 DPI Tool', path: '/pan-card-200-dpi-photo-signature-resizer' },
            { label: 'NTA NEET, JEE & CUET Photo Resizer', path: '/neet-jee-cuet-photo-resizer' },
            { label: 'US DS-160 & Schengen Visa Resizer', path: '/us-schengen-visa-photo-resizer' },
            { label: 'PDF Merger & Under-100KB Compressor', path: '/pdf-compressor-under-100kb' },
            { label: 'Portal Error Debugger', path: '/portal-upload-error-fixer' },
          ].map((link) => (
            <a
              key={link.path}
              href={link.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(link.path);
              }}
              className="rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] font-medium text-[#1B48E8] hover:border-[#1B48E8] hover:bg-[#FFFFFF] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};
