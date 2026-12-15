import React from 'react';

interface AdSlotProps {
  variant: 'leaderboard' | 'sidebar-300x250' | 'in-article';
  className?: string;
}

/**
 * Reserved-height, ad-blocker resilient Google AdSense placeholder slots.
 * Maintains zero layout shift (CLS) whether ads render or are blocked by Brave Shields / uBlock.
 */
export const AdSlot: React.FC<AdSlotProps> = ({ variant, className = '' }) => {
  const config = {
    leaderboard: {
      dimensions: '728 × 90 Leaderboard',
      heightClass: 'min-h-[90px] w-full',
      slotId: 'ad-slot-leaderboard',
    },
    'sidebar-300x250': {
      dimensions: '300 × 250 Medium Rectangle',
      heightClass: 'min-h-[250px] w-full max-w-[336px] mx-auto',
      slotId: 'ad-slot-sidebar',
    },
    'in-article': {
      dimensions: 'Responsive In-Article Ad',
      heightClass: 'min-h-[120px] w-full',
      slotId: 'ad-slot-in-article',
    },
  }[variant];

  return (
    <aside
      aria-label={`Advertisement placeholder (${config.dimensions})`}
      data-ad-slot={config.slotId}
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D5DBE7] bg-[#FFFFFF]/80 px-4 py-3 text-center select-none ${config.heightClass} ${className}`}
    >
      <span className="text-[11px] font-medium tracking-wide text-[#6B7280]">
        Advertisement · Reserved Slot ({config.dimensions})
      </span>
      <span className="mt-1 text-[11.5px] text-[#8C93A4]">
        AdSense ready · Zero layout shift when blocked · Never obstructs document tools
      </span>
    </aside>
  );
};
