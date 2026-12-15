import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, MessageCircle, Star, X } from 'lucide-react';

interface PostDownloadCardProps {
  fileName: string;
  presetName: string;
  shareUrl: string;
  onDismiss: () => void;
}

export const PostDownloadCard: React.FC<PostDownloadCardProps> = ({
  fileName,
  presetName,
  shareUrl,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const whatsappText = encodeURIComponent(
    `Just formatted my ${presetName} in 10 seconds with ExamFormFit (100% browser-processed, exact DPI & KB verified): ${shareUrl}`
  );
  const whatsappHref = `https://wa.me/?text=${whatsappText}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3] p-4 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#067647]" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[#067647]">
              Downloaded compliant file: <span className="font-mono text-[12.5px] break-all">{fileName}</span>
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#065F46]">
              Saved time on portal rejections? Share this exact preset link with friends preparing for the same form, or star the project.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss download confirmation"
          className="rounded-md p-1 text-[#067647] hover:bg-[#D1FADF] cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#A6F4C5] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#067647]" aria-hidden="true" />
              Preset Link Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-[#1B48E8]" aria-hidden="true" />
              Share Preset Link
            </>
          )}
        </button>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#A6F4C5] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#067647] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap"
        >
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Share on WhatsApp
        </a>

        <a
          href="https://github.com/Lakshay-exec/examformfit"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#0B0B0F] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap"
        >
          <Star className="h-3.5 w-3.5 text-[#D97706] fill-[#D97706]" aria-hidden="true" />
          ★ Star on GitHub
        </a>
      </div>
    </div>
  );
};
