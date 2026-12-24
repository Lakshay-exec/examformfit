import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Camera, Download, Loader2, Send, ShieldCheck, Upload } from 'lucide-react';
import { AdSlot } from '../AdSlot';
import { PostDownloadCard } from '../PostDownloadCard';
import {
  extractVideoFrames,
  probeVideoMetadata,
  type ExtractedVideoFrame,
  type VideoMetadata,
} from '../../utils/videoEngine';

interface VideoToJpgConverterProps {
  onSendImageToValidator: (file: File) => void;
}

interface FrameWithUrl extends ExtractedVideoFrame {
  previewUrl: string;
}

export const VideoToJpgConverter: React.FC<VideoToJpgConverterProps> = ({
  onSendImageToValidator,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<VideoMetadata | null>(null);
  const [frameCount, setFrameCount] = useState<number>(6);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [targetDpi, setTargetDpi] = useState<96 | 200 | 300>(200);
  const [isExtracting, setIsExtracting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [frames, setFrames] = useState<FrameWithUrl[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showPostDownload, setShowPostDownload] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      frames.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
  }, [videoUrl, frames]);

  const clearFrames = () => {
    frames.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setFrames([]);
  };

  const handleFileSelected = async (selected: File) => {
    setError(null);
    clearFrames();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFile(selected);
    setVideoUrl(URL.createObjectURL(selected));
    try {
      const info = await probeVideoMetadata(selected);
      setMeta(info);
    } catch (err) {
      setMeta(null);
      setError(err instanceof Error ? err.message : 'Unable to read video file.');
    }
  };

  const runExtraction = async (timestamps: number[]) => {
    if (!file) return;
    setError(null);
    clearFrames();
    setIsExtracting(true);
    setProgressText(`Extracting 0 / ${timestamps.length} frames…`);

    try {
      const extracted = await extractVideoFrames(
        file,
        {
          timestampsSec: timestamps,
          format,
          quality: 0.92,
          targetDpi: format === 'image/jpeg' ? targetDpi : undefined,
        },
        (done, total) => setProgressText(`Extracting ${done} / ${total} frames…`)
      );
      setFrames(
        extracted.map((item) => ({
          ...item,
          previewUrl: URL.createObjectURL(item.blob),
        }))
      );
      setShowPostDownload(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract frames.');
    } finally {
      setIsExtracting(false);
      setProgressText('');
    }
  };

  const handleExtractEvenly = () => {
    if (!meta) return;
    const duration = Math.max(0.2, meta.durationSec);
    const count = Math.max(1, Math.min(24, frameCount));
    const timestamps = Array.from({ length: count }, (_, i) =>
      count === 1 ? duration / 2 : (duration * i) / Math.max(1, count - 1)
    );
    void runExtraction(timestamps);
  };

  const handleCaptureCurrentTime = () => {
    const currentTime = previewVideoRef.current?.currentTime ?? 0;
    void runExtraction([currentTime]);
  };

  const handleDownloadAllZip = async () => {
    if (frames.length === 0) return;
    const zip = new JSZip();
    frames.forEach((f) => zip.file(f.fileName, f.blob));
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'examformfit_video_frames.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 rounded-2xl border border-[#E2E6EE] bg-[#FFFFFF] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0B0B0F]">
              Video to JPG / PNG Frame Extractor
            </h2>
            <p className="text-[13px] text-[#474B57]">
              Free, unlimited, no login—capture crisp JPG/PNG frames at full resolution and send any frame to the Portal Validator.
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
            accept="video/*,.mp4,.mov,.webm,.mkv,.m4v"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileSelected(f);
            }}
          />
          <Upload className="mx-auto h-7 w-7 text-[#1B48E8]" aria-hidden="true" />
          <p className="mt-2 text-[14px] font-medium text-[#0B0B0F]">
            {file ? file.name : 'Click or drop a video (MP4, MOV, WEBM)'}
          </p>
          <p className="mt-1 text-[12px] text-[#474B57]">
            {meta
              ? `${meta.width}×${meta.height}px · ${meta.durationSec.toFixed(1)}s`
              : 'Unlimited captures · Zero server uploads'}
          </p>
        </div>

        {videoUrl && (
          <div className="space-y-2">
            <video
              ref={previewVideoRef}
              src={videoUrl}
              controls
              className="w-full max-h-[280px] rounded-xl bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] text-[#474B57]">
                Scrub to any moment in the video to capture a single exact frame, or auto-extract evenly spaced frames.
              </span>
              <button
                type="button"
                disabled={isExtracting}
                onClick={handleCaptureCurrentTime}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B48E8] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#1B48E8] hover:bg-[#EEF2FF] disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Capture Current Frame
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block text-[12px] font-medium text-[#474B57]">
            Auto-Extract Count
            <select
              value={frameCount}
              onChange={(e) => setFrameCount(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value={4}>4 Frames</option>
              <option value={6}>6 Frames</option>
              <option value={10}>10 Frames</option>
              <option value={16}>16 Frames</option>
            </select>
          </label>

          <label className="block text-[12px] font-medium text-[#474B57]">
            Image Format
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'image/jpeg' | 'image/png')}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F]"
            >
              <option value="image/jpeg">JPG (with JFIF DPI)</option>
              <option value="image/png">PNG (Lossless)</option>
            </select>
          </label>

          <label className="block text-[12px] font-medium text-[#474B57]">
            Embedded JPG DPI
            <select
              value={targetDpi}
              disabled={format !== 'image/jpeg'}
              onChange={(e) => setTargetDpi(Number(e.target.value) as 96 | 200 | 300)}
              className="mt-1 w-full rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-2.5 py-2 text-[13px] text-[#0B0B0F] disabled:opacity-50"
            >
              <option value={96}>96 DPI</option>
              <option value={200}>200 DPI</option>
              <option value={300}>300 DPI</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={!file || isExtracting}
            onClick={handleExtractEvenly}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B48E8] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1438BA] disabled:opacity-50 cursor-pointer"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {progressText || 'Extracting…'}
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" aria-hidden="true" />
                Extract {frameCount} Frames
              </>
            )}
          </button>

          {frames.length > 1 && (
            <button
              type="button"
              onClick={() => void handleDownloadAllZip()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EE] bg-[#FFFFFF] px-3.5 py-2 text-[13px] font-medium text-[#0B0B0F] hover:border-[#1B48E8] hover:text-[#1B48E8] cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download All ({frames.length}) as ZIP
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-[13px] text-[#B42318]">
            {error}
          </div>
        )}

        {frames.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {frames.map((frame) => (
              <div
                key={frame.fileName}
                className="rounded-xl border border-[#E2E6EE] bg-[#F7F8FA] p-3 space-y-2.5"
              >
                <img
                  src={frame.previewUrl}
                  alt={frame.fileName}
                  className="w-full h-40 object-contain rounded-lg bg-[#0B0B0F]/5"
                />
                <div className="flex items-center justify-between text-[12px] text-[#474B57] tabular-nums">
                  <span>@{frame.timestampSec.toFixed(2)}s · {frame.width}×{frame.height}</span>
                  <span>{(frame.sizeBytes / 1024).toFixed(1)} KB</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={frame.previewUrl}
                    download={frame.fileName}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B0B0F] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#1B48E8]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const f = new File([frame.blob], frame.fileName, { type: frame.blob.type });
                      onSendImageToValidator(f);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1B48E8] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#1B48E8] hover:bg-[#EEF2FF] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    To Validator
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {frames.length > 0 && showPostDownload && (
          <PostDownloadCard
            fileName={frames[0].fileName}
            presetName="Video to JPG/PNG Frame Extractor"
            shareUrl="https://examformfit.tech/video-to-jpg"
            onDismiss={() => setShowPostDownload(false)}
          />
        )}
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#E2E6EE] bg-[#FFFFFF] p-4 space-y-2 text-[12.5px] text-[#474B57]">
          <h3 className="text-[13.5px] font-semibold text-[#0B0B0F]">Snapshot to Exam Photo</h3>
          <p>
            Need a clear still photo from a recorded video? Scrub to the exact frame, click Capture Current Frame, and send it straight to the ExamFormFit Portal Validator to crop and resize.
          </p>
        </div>
        <AdSlot variant="sidebar-300x250" />
      </aside>
    </div>
  );
};
