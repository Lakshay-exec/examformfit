import { patchJpegDpi } from './binaryInspector';

export interface VideoMetadata {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number;
}

export interface VideoCompressOptions {
  maxHeight: 0 | 1080 | 720 | 480 | 360;
  videoBitrateKbps: number;
  fps: 30 | 24 | 15;
  muteAudio: boolean;
  preferredFormat: 'auto' | 'mp4' | 'webm';
}

export interface VideoCompressResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  width: number;
  height: number;
  durationSec: number;
  sizeBytes: number;
}

export interface ExtractedVideoFrame {
  blob: Blob;
  fileName: string;
  timestampSec: number;
  width: number;
  height: number;
  sizeBytes: number;
}

export interface VideoAudioResult {
  blob: Blob;
  fileName: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  sizeBytes: number;
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'examformfit_video';
}

function makeEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

export function computeScaledVideoDimensions(
  srcWidth: number,
  srcHeight: number,
  maxHeight: number
): { width: number; height: number } {
  if (!maxHeight || srcHeight <= maxHeight) {
    return { width: makeEven(srcWidth), height: makeEven(srcHeight) };
  }
  const scale = maxHeight / srcHeight;
  return {
    width: makeEven(srcWidth * scale),
    height: makeEven(maxHeight),
  };
}

export function pickSupportedVideoMimeType(preferred: 'auto' | 'mp4' | 'webm'): {
  mimeType: string;
  extension: 'mp4' | 'webm';
} {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];

  const order =
    preferred === 'mp4'
      ? [...mp4Candidates, ...webmCandidates]
      : preferred === 'webm'
        ? [...webmCandidates, ...mp4Candidates]
        : [...mp4Candidates, ...webmCandidates];

  for (const candidate of order) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return {
        mimeType: candidate,
        extension: candidate.startsWith('video/mp4') ? 'mp4' : 'webm',
      };
    }
  }

  throw new Error('No supported video recording codec found in this browser.');
}

async function loadVideoElement(file: File): Promise<{
  video: HTMLVideoElement;
  cleanup: () => void;
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.src = url;

  await new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanupListeners();
      resolve();
    };
    const onError = () => {
      cleanupListeners();
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode this video file in the browser.'));
    };
    const cleanupListeners = () => {
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onError);
    };
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onError);
  });

  return {
    video,
    cleanup: () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    },
  };
}

export async function probeVideoMetadata(file: File): Promise<VideoMetadata> {
  const { video, cleanup } = await loadVideoElement(file);
  try {
    return {
      fileName: file.name,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
      width: video.videoWidth || 1280,
      height: video.videoHeight || 720,
      durationSec: Number.isFinite(video.duration) ? video.duration : 0,
    };
  } finally {
    cleanup();
  }
}

export async function compressOrConvertVideo(
  file: File,
  options: VideoCompressOptions,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<VideoCompressResult> {
  const { mimeType, extension } = pickSupportedVideoMimeType(options.preferredFormat);
  const { video, cleanup } = await loadVideoElement(file);

  try {
    const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const { width, height } = computeScaledVideoDimensions(
      video.videoWidth || 1280,
      video.videoHeight || 720,
      options.maxHeight
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas for video processing.');
    }

    const canvasStream = canvas.captureStream(options.fps);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Attach audio track if requested and browser supports video.captureStream
    if (!options.muteAudio) {
      const videoWithCapture = video as HTMLVideoElement & {
        captureStream?: () => MediaStream;
        mozCaptureStream?: () => MediaStream;
      };
      const sourceStream =
        typeof videoWithCapture.captureStream === 'function'
          ? videoWithCapture.captureStream()
          : typeof videoWithCapture.mozCaptureStream === 'function'
            ? videoWithCapture.mozCaptureStream()
            : null;
      if (sourceStream) {
        for (const audioTrack of sourceStream.getAudioTracks()) {
          combinedTracks.push(audioTrack);
        }
      }
    }

    const outputStream = new MediaStream(combinedTracks);
    const recorder = new MediaRecorder(outputStream, {
      mimeType,
      videoBitsPerSecond: options.videoBitrateKbps * 1000,
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    // Keep speaker silent during real-time local re-encoding unless audio capture requires unmuted element
    video.muted = options.muteAudio || combinedTracks.length === canvasStream.getVideoTracks().length;
    video.volume = 0.001;
    video.currentTime = 0;

    let rafId = 0;
    const resultBlob = await new Promise<Blob>((resolve, reject) => {
      const onAbort = () => {
        cancelAnimationFrame(rafId);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        reject(new Error('Video compression was cancelled.'));
      };

      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });

      recorder.onstop = () => {
        cancelAnimationFrame(rafId);
        signal?.removeEventListener('abort', onAbort);
        resolve(new Blob(chunks, { type: mimeType }));
      };

      recorder.onerror = () => {
        cancelAnimationFrame(rafId);
        signal?.removeEventListener('abort', onAbort);
        reject(new Error('MediaRecorder failed while encoding this video.'));
      };

      const drawFrame = () => {
        if (video.ended || video.paused) {
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        const pct = Math.min(99, Math.round((video.currentTime / durationSec) * 100));
        onProgress?.(pct);
        rafId = requestAnimationFrame(drawFrame);
      };

      video.onended = () => {
        onProgress?.(100);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      recorder.start(250);
      video
        .play()
        .then(() => {
          rafId = requestAnimationFrame(drawFrame);
        })
        .catch((err) => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          reject(err instanceof Error ? err : new Error('Failed to play video for local encoding.'));
        });
    });

    const base = stripExtension(file.name);
    return {
      blob: resultBlob,
      fileName: `${base}_${height}p.${extension}`,
      mimeType,
      extension,
      width,
      height,
      durationSec,
      sizeBytes: resultBlob.size,
    };
  } finally {
    cleanup();
  }
}

export async function extractVideoFrames(
  file: File,
  options: {
    timestampsSec: number[];
    format: 'image/jpeg' | 'image/png';
    quality: number;
    targetDpi?: 96 | 200 | 300;
  },
  onProgress?: (done: number, total: number) => void
): Promise<ExtractedVideoFrame[]> {
  const { video, cleanup } = await loadVideoElement(file);
  try {
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas for frame extraction.');
    }

    const base = stripExtension(file.name);
    const ext = options.format === 'image/png' ? 'png' : 'jpg';
    const results: ExtractedVideoFrame[] = [];
    const total = options.timestampsSec.length;

    for (let i = 0; i < total; i++) {
      const ts = Math.max(0, Math.min(options.timestampsSec[i], Math.max(0, video.duration - 0.05)));
      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onErr);
          resolve();
        };
        const onErr = () => {
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onErr);
          reject(new Error(`Failed to seek video to ${ts.toFixed(2)}s.`));
        };
        video.addEventListener('seeked', onSeeked);
        video.addEventListener('error', onErr);
        video.currentTime = ts;
      });

      ctx.drawImage(video, 0, 0, width, height);
      let blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode video frame.'))),
          options.format,
          options.format === 'image/jpeg' ? options.quality : undefined
        );
      });

      if (options.format === 'image/jpeg' && options.targetDpi) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        const patched = patchJpegDpi(buf, options.targetDpi);
        blob = new Blob([patched.buffer as ArrayBuffer], { type: 'image/jpeg' });
      }

      results.push({
        blob,
        fileName: `${base}_frame_${String(i + 1).padStart(2, '0')}.${ext}`,
        timestampSec: ts,
        width,
        height,
        sizeBytes: blob.size,
      });
      onProgress?.(i + 1, total);
    }

    return results;
  } finally {
    cleanup();
  }
}

function encodeAudioBufferToWav(audioBuffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export async function extractVideoAudioToWav(file: File): Promise<VideoAudioResult> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const wavBlob = encodeAudioBufferToWav(audioBuffer);
    const base = stripExtension(file.name);

    return {
      blob: wavBlob,
      fileName: `${base}_audio.wav`,
      durationSec: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: Math.min(2, audioBuffer.numberOfChannels),
      sizeBytes: wavBlob.size,
    };
  } catch {
    throw new Error('Could not extract an audio track from this video (the file may have no audio or use an unsupported codec).');
  } finally {
    await ctx.close().catch(() => undefined);
  }
}
