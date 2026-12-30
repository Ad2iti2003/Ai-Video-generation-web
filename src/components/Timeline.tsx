import { useRef } from 'react';
import { ImagePlus, Mic, Sparkles } from 'lucide-react';
import type { CharacterConfig, SceneItem, SpeechSettings, StudioMode } from '../types/studio';
import { getVoicePersona } from '../utils/voicePersonas';

interface TimelineProps {
  mode: StudioMode;
  character: CharacterConfig;
  scenes: SceneItem[];
  activeSceneId: string | null;
  speech: SpeechSettings;
  currentTime: number;
  totalDuration: number;
  onSeek: (time: number) => void;
  onSelectScene: (id: string) => void;
  onAddImages: (files: FileList) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function Timeline({
  mode,
  character,
  scenes,
  activeSceneId,
  speech,
  currentTime,
  totalDuration,
  onSeek,
  onSelectScene,
  onAddImages,
}: TimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLInputElement>(null);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || totalDuration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(ratio * totalDuration);
  };

  const progressPct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <section className="h-36 shrink-0 border-t border-white/10 bg-[#0b0b11] flex flex-col px-4 py-2.5 select-none">
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Timeline
          </span>
          <span className="text-[11px] font-mono text-violet-300 bg-violet-500/10 border border-violet-500/20 px-2 py-0.5 rounded">
            {formatTime(currentTime)} / {formatTime(totalDuration)}
          </span>
        </div>

        {mode === 'storyboard' && (
          <>
            <input
              ref={addRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onAddImages(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => addRef.current?.click()}
              className="flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-violet-600/30 border border-white/10 text-zinc-200 transition cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5 text-violet-400" />
              Add Scenes
            </button>
          </>
        )}
      </div>

      {/* Scrubbable tracks area */}
      <div
        ref={trackRef}
        onClick={(e) => seekFromClientX(e.clientX)}
        onMouseMove={(e) => {
          if (e.buttons === 1) seekFromClientX(e.clientX);
        }}
        className="relative flex-1 flex flex-col gap-1.5 cursor-pointer"
      >
        {/* Video / Scene Track */}
        <div className="flex-1 flex gap-1 overflow-hidden rounded-lg bg-white/[0.02] border border-white/10 p-1">
          {mode === 'character' ? (
            <div className="relative flex-1 rounded-md overflow-hidden border border-violet-500/40 bg-violet-950/30 flex items-center gap-2.5 px-2.5">
              <img
                src={character.imageUrl}
                alt={character.name}
                className="h-9 w-9 rounded object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium text-white truncate flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-violet-400" />
                  {character.name}
                </div>
                <div className="text-[10px] text-violet-200/75 truncate">
                  {character.prompt || 'Animated character clip'}
                </div>
              </div>
              <span className="ml-auto text-[10px] font-mono text-zinc-300 bg-black/40 px-1.5 py-0.5 rounded">
                {character.duration.toFixed(1)}s
              </span>
            </div>
          ) : (
            scenes.map((scene, idx) => {
              const widthPct =
                totalDuration > 0 ? (scene.duration / totalDuration) * 100 : 100 / scenes.length;
              const selected = activeSceneId === scene.id;
              return (
                <div
                  key={scene.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectScene(scene.id);
                    const start = scenes
                      .slice(0, idx)
                      .reduce((sum, s) => sum + s.duration, 0);
                    onSeek(start);
                  }}
                  style={{ width: `${widthPct}%` }}
                  className={`relative h-full min-w-[60px] rounded-md overflow-hidden border transition flex items-center ${
                    selected
                      ? 'border-violet-400 ring-1 ring-violet-500/50'
                      : 'border-white/15 hover:border-white/35'
                  }`}
                >
                  <img
                    src={scene.imageUrl}
                    alt={scene.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="relative z-10 px-2 w-full flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-white truncate">
                      #{idx + 1} {scene.name.replace(/^Scene \d+\s*—\s*/i, '')}
                    </span>
                    <span className="font-mono text-zinc-200 bg-black/60 px-1 rounded ml-1 shrink-0">
                      {scene.duration.toFixed(1)}s
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Speech / Audio Track */}
        <div
          className={`h-6 rounded-md border flex items-center px-2.5 gap-2 text-[10px] overflow-hidden ${
            speech.enabled
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-white/[0.02] border-white/10 text-zinc-500'
          }`}
        >
          <Mic className="w-3 h-3 shrink-0" />
          <span className="truncate font-medium">
            {speech.enabled
              ? speech.audioFileName
                ? `Audio Track: ${speech.audioFileName}`
                : (() => {
                    const p = getVoicePersona(speech.persona);
                    return speech.script.trim()
                      ? `${p.emoji} ${p.label} · "${speech.script.trim()}"`
                      : `${p.emoji} ${p.label} selected — enter dialogue in Voice panel`;
                  })()
              : 'Speech track muted / disabled'}
          </span>
        </div>

        {/* Playhead Needle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.9)] pointer-events-none z-20"
          style={{ left: `${progressPct}%` }}
        >
          <div className="w-2.5 h-2.5 -ml-[4px] -mt-1 rounded-full bg-violet-300 border border-[#09090d]" />
        </div>
      </div>
    </section>
  );
}
