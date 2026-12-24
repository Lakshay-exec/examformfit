import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Music, ShieldCheck, Upload } from 'lucide-react';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';
import { extractVideoAudioToWav, type VideoAudioResult } from '../../utils/videoEngine';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VideoToAudioConverter: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [result, setResult] = useState<VideoAudioResult | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPostDownload, setShowPostDownload] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleFileSelected = async (selected: File) => {
    setError(null);
    setResult(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setFile(selected);
    setIsExtracting(true);
    try {
      const out = await extractVideoAudioToWav(selected);
      setResult(out);
      setAudioUrl(URL.createObjectURL(out.blob));
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract audio from video.');
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Video to Audio Extractor (MP4 / MOV / WEBM → WAV)
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Free, unlimited, no login—extract clean 16-bit PCM WAV audio from any video file locally in your browser.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            100% On-Device
          </span>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleFileSelected(dropped);
          }}
          className="cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-6 text-center hover:border-[#1B48E8] transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,audio/*,.mp4,.mov,.webm,.m4v,.mkv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileSelected(f);
            }}
          />
          <Upload className="mx-auto h-7 w-7 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
            {file ? file.name : 'Click or drop a video file to extract its audio'}
          </p>
          <p className="mt-1 text-[12px] text-[#474B57]">
            Instant browser decoding · Unlimited files · Zero server uploads
          </p>
        </div>

        {isExtracting && (
          <div className="flex items-center gap-2 rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] px-4 py-3 text-[13px] text-[#474B57]">
            <Loader2 className="h-4 w-4 animate-spin text-[#1B48E8]" aria-hidden="true" />
            Decoding audio track locally…
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {result && audioUrl && (
          <div className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Music className="h-5 w-5 text-[#067647]" aria-hidden="true" />
                <div>
                  <div className="text-[14px] font-semibold text-[#067647]">{result.fileName}</div>
                  <div className="text-[12.5px] text-[#474B57] tabular-nums">
                    {result.durationSec.toFixed(1)}s · {result.sampleRate} Hz ·{' '}
                    {result.channels === 2 ? 'Stereo' : 'Mono'} · {formatBytes(result.sizeBytes)}
                  </div>
                </div>
              </div>
              <a
                href={audioUrl}
                download={result.fileName}
                className="inline-flex items-center gap-2 rounded-lg bg-[#067647] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#05603A]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download WAV
              </a>
            </div>
            <audio src={audioUrl} controls className="w-full" />
          </div>
        )}

        {result && showPostDownload && (
          <PostDownloadCard
            fileName={result.fileName}
            presetName="Video to Audio (WAV) Extractor"
            shareUrl="https://examformfit.tech/video-to-audio"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">Zero-Upload Audio Extraction</h3>
          <p>
            Extracts lecture recordings, voice notes, or interview audio directly into lossless 16-bit PCM WAV using your browser&apos;s Web Audio API—completely offline and unlimited.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
