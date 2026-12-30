import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X, AlertTriangle } from 'lucide-react';
import type { AspectRatio, SpeechSettings } from '../types/studio';
import { ASPECT_DIMENSIONS } from '../types/studio';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  aspectRatio: AspectRatio;
  totalDuration: number;
  speech: SpeechSettings;
  isExporting: boolean;
  progress: number; // 0..1
  exportStage?: 'rendering' | 'converting';
  exportedUrl: string | null;
  exportedExt?: 'mp4' | 'webm';
  exportError: string | null;
  onStartExport: (options: { resolution: '720p' | '1080p'; fps: 30 | 60 }) => void;
  onCancelExport: () => void;
}

export function ExportModal({
  open,
  onClose,
  aspectRatio,
  totalDuration,
  speech,
  isExporting,
  progress,
  exportStage = 'rendering',
  exportedUrl,
  exportedExt = 'mp4',
  exportError,
  onStartExport,
  onCancelExport,
}: ExportModalProps) {
  const [resolution, setResolution] = useState<'720p' | '1080p'>(
    aspectRatio === '9:16' ? '1080p' : '720p'
  );
  const [fps, setFps] = useState<30 | 60>(30);

  useEffect(() => {
    if (open && aspectRatio === '9:16') {
      setResolution('1080p');
    }
  }, [open, aspectRatio]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isExporting, onClose]);

  if (!open) return null;

  const base = ASPECT_DIMENSIONS[aspectRatio];
  const scale = resolution === '1080p' ? 1.5 : 1;
  const outW = Math.round(base.w * scale);
  const outH = Math.round(base.h * scale);
  const hasExportableAudio = Boolean(speech.enabled && speech.audioUrl);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#11111a] border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600/25 border border-violet-500/40 flex items-center justify-center">
              <Film className="w-4 h-4 text-violet-300" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Export Animated Video</h3>
              <p className="text-[11px] text-zinc-400">
                {outW}×{outH} • {totalDuration.toFixed(1)}s • H.264/AAC MP4 (Instagram & YouTube ready)
              </p>
            </div>
          </div>
          {!isExporting && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!exportedUrl && !isExporting && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-zinc-300">Resolution</span>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as '720p' | '1080p')}
                    className="w-full bg-zinc-900 border border-white/12 rounded-xl px-3 py-2 text-xs text-zinc-100"
                  >
                    <option value="720p">720p Standard (Fast)</option>
                    <option value="1080p">1080p Full HD (Sharp)</option>
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-zinc-300">Frame Rate</span>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value) as 30 | 60)}
                    className="w-full bg-zinc-900 border border-white/12 rounded-xl px-3 py-2 text-xs text-zinc-100"
                  >
                    <option value={30}>30 FPS (Recommended)</option>
                    <option value={60}>60 FPS (Ultra Smooth)</option>
                  </select>
                </label>
              </div>

              {speech.enabled && !hasExportableAudio && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5 text-[11px] text-amber-200 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <div>
                    <strong>Audio track note:</strong> Browsers do not allow recording system Text-to-Speech directly into video files. Mouth animation & captions <em>will</em> export! To include real spoken voice inside the video file, choose <strong>Record Mic</strong>, <strong>Upload Audio</strong>, or <strong>ElevenLabs AI</strong> in the Voice panel.
                  </div>
                </div>
              )}

              {hasExportableAudio && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center gap-2 text-[11px] text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>
                    Audio track (<strong>{speech.audioFileName}</strong>) will be mixed directly into your exported video!
                  </span>
                </div>
              )}
            </>
          )}

          {isExporting && (
            <div className="py-6 space-y-4 text-center">
              <Loader2 className="w-9 h-9 text-violet-400 animate-spin mx-auto" />
              <div>
                <div className="text-sm font-semibold text-white">
                  {exportStage === 'converting'
                    ? 'Converting to Instagram / YouTube MP4...'
                    : `Rendering video frames... ${Math.round(progress * 100)}%`}
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {exportStage === 'converting'
                    ? 'Encoding universal H.264 (yuv420p) + AAC stereo audio with faststart.'
                    : 'Please keep this tab active while recording completes.'}
                </p>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
                />
              </div>
              <button
                onClick={onCancelExport}
                className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {exportedUrl && !isExporting && (
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden bg-black border border-white/15">
                <video
                  src={exportedUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full max-h-64 object-contain"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {exportedExt === 'mp4'
                    ? 'Ready for direct upload to Instagram Reels & YouTube Shorts (H.264 + AAC .mp4)!'
                    : 'Your animated video is ready to download (.webm fallback).'}
                </span>
              </div>
            </div>
          )}

          {exportError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
              {exportError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-black/20 flex items-center justify-end gap-2">
          {!isExporting && (
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs text-zinc-200 cursor-pointer"
            >
              Close
            </button>
          )}

          {!isExporting && !exportedUrl && (
            <button
              onClick={() => onStartExport({ resolution, fps })}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg shadow-violet-600/25 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              Start Render & Export
            </button>
          )}

          {!isExporting && exportedUrl && (
            <>
              <button
                onClick={() => onStartExport({ resolution, fps })}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-zinc-200 cursor-pointer"
              >
                Re-render
              </button>
              <a
                href={exportedUrl}
                download={`animvox-reel-${Date.now()}.${exportedExt}`}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download {exportedExt === 'mp4' ? 'MP4 (Reels / Shorts)' : `Video (.${exportedExt})`}
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
