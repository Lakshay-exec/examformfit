import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Loader2, ShieldCheck, Upload, VolumeX, X } from 'lucide-react';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';
import {
  compressOrConvertVideo,
  probeVideoMetadata,
  type VideoCompressResult,
  type VideoMetadata,
} from '../../utils/videoEngine';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VideoCompressorConverter: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMetadata | null>(null);
  const [maxHeight, setMaxHeight] = useState<0 | 1080 | 720 | 480 | 360>(720);
  const [bitrateKbps, setBitrateKbps] = useState<number>(800);
  const [fps, setFps] = useState<30 | 24 | 15>(24);
  const [muteAudio, setMuteAudio] = useState<boolean>(false);
  const [preferredFormat, setPreferredFormat] = useState<'auto' | 'mp4' | 'webm'>('auto');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoCompressResult | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [showPostDownload, setShowPostDownload] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      abortRef.current?.abort();
    };
  }, [resultUrl]);

  const handleFileSelected = async (selected: File) => {
    setError(null);
    setResult(null);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    setFile(selected);
    try {
      const info = await probeVideoMetadata(selected);
      setMeta(info);
    } catch (err) {
      setMeta(null);
      setError(err instanceof Error ? err.message : 'Unable to read video metadata.');
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    setProgress(0);
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }
    setResult(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const out = await compressOrConvertVideo(
        file,
        {
          maxHeight,
          videoBitrateKbps: bitrateKbps,
          fps,
          muteAudio,
          preferredFormat,
        },
        (pct) => setProgress(pct),
        controller.signal
      );
      setResult(out);
      setResultUrl(URL.createObjectURL(out.blob));
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video compression failed.');
    } finally {
      setIsProcessing(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleDownload = () => {
    if (!result || !resultUrl) return;
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = result.fileName;
    a.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Local Video Compressor &amp; MP4 / WebM Converter
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Free, unlimited, no login—shrink MP4, MOV, or WebM videos under strict MB limits right in your browser.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] px-3 py-1 text-[11.5px] font-medium text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            100% On-Device
          </span>
        </div>

        {/* Upload Zone */}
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
            accept="video/*,.mp4,.mov,.webm,.mkv,.m4v"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileSelected(f);
            }}
          />
          <Upload className="mx-auto h-7 w-7 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
            {file ? file.name : 'Click or drop a video file (MP4, MOV, WEBM, MKV)'}
          </p>
          <p className="mt-1 text-[12px] text-[#474B57]">
            {meta
              ? `${meta.width}×${meta.height}px · ${meta.durationSec.toFixed(1)}s · ${formatBytes(meta.sizeBytes)}`
              : 'Unlimited files · No watermarks · Zero server uploads'}
          </p>
        </div>

        {/* Settings Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block text-[12px] font-medium text-[#474B57]">
            Max Resolution
            <select
              value={maxHeight}
              onChange={(e) => setMaxHeight(Number(e.target.value) as 0 | 1080 | 720 | 480 | 360)}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value={0}>Original</option>
              <option value={1080}>1080p (Full HD)</option>
              <option value={720}>720p (HD)</option>
              <option value={480}>480p (SD — Compact)</option>
              <option value={360}>360p (Smallest)</option>
            </select>
          </label>

          <label className="block text-[12px] font-medium text-[#474B57]">
            Video Bitrate
            <select
              value={bitrateKbps}
              onChange={(e) => setBitrateKbps(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value={2500}>2500 kbps (High)</option>
              <option value={1500}>1500 kbps (Balanced)</option>
              <option value={800}>800 kbps (Compact)</option>
              <option value={400}>400 kbps (Max Compression)</option>
            </select>
          </label>

          <label className="block text-[12px] font-medium text-[#474B57]">
            Frame Rate
            <select
              value={fps}
              onChange={(e) => setFps(Number(e.target.value) as 30 | 24 | 15)}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value={30}>30 FPS</option>
              <option value={24}>24 FPS</option>
              <option value={15}>15 FPS (Smaller)</option>
            </select>
          </label>

          <label className="block text-[12px] font-medium text-[#474B57]">
            Output Format
            <select
              value={preferredFormat}
              onChange={(e) => setPreferredFormat(e.target.value as 'auto' | 'mp4' | 'webm')}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value="auto">Auto (Best Supported)</option>
              <option value="mp4">MP4 (H.264)</option>
              <option value="webm">WebM (VP9/VP8)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-[13px] text-[#474B57] cursor-pointer">
            <input
              type="checkbox"
              checked={muteAudio}
              onChange={(e) => setMuteAudio(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#1B48E8]"
            />
            <VolumeX className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
            Strip / mute audio track (saves extra MB)
          </label>

          <div className="flex items-center gap-2">
            {isProcessing ? (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-4 py-2 text-[13px] font-medium text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel ({progress}%)
              </button>
            ) : (
              <button
                type="button"
                disabled={!file}
                onClick={() => void handleCompress()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-50 cursor-pointer"
              >
                <Film className="h-4 w-4" aria-hidden="true" />
                Compress / Convert Video
              </button>
            )}
          </div>
        </div>

        {isProcessing && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[#474B57]">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1B48E8]" aria-hidden="true" />
                Re-encoding locally in real time…
              </span>
              <span className="tabular-nums font-medium">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E6EE]">
              <div
                className="h-full bg-[#1B48E8] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {result && resultUrl && (
          <div className="rounded-xl border border-[#A6F4C5] bg-[#ECFDF3]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold text-[#067647]">
                  Ready: {result.fileName}
                </div>
                <div className="text-[12.5px] text-[#474B57] tabular-nums">
                  {result.width}×{result.height}px · {formatBytes(result.sizeBytes)}
                  {meta && meta.sizeBytes > 0
                    ? ` (${Math.max(0, Math.round((1 - result.sizeBytes / meta.sizeBytes) * 100))}% smaller)`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 rounded-lg bg-[#067647] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#05603A] cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download {result.extension.toUpperCase()}
              </button>
            </div>
            <video src={resultUrl} controls className="w-full max-h-[320px] rounded-lg bg-black" />
          </div>
        )}

        {result && showPostDownload && (
          <PostDownloadCard
            fileName={result.fileName}
            presetName="Local Video Compressor"
            shareUrl="https://examformfit.tech/video-compressor"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">Why Local Video Compression?</h3>
          <p>
            Ideal for interview self-introduction videos, KYC verification clips, and portal video uploads that cap file sizes at 10–50 MB—processed offline without uploading your face or ID to external servers.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
