import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ImagePlus,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  CharacterConfig,
  MotionPreset,
  ParticleEffect,
  SceneItem,
  StudioMode,
  TransitionType,
} from '../types/studio';
import {
  MOTION_LABELS,
  PARTICLE_LABELS,
  TRANSITION_LABELS,
} from '../types/studio';
import { SAMPLE_AVATARS, type SampleAvatar } from '../assets/samples';
import { PROMPT_SUGGESTIONS } from '../utils/promptParser';

interface LeftPanelProps {
  mode: StudioMode;
  character: CharacterConfig;
  onUpdateCharacter: (patch: Partial<CharacterConfig>) => void;
  onSelectSampleAvatar: (avatar: SampleAvatar) => void;
  onApplyPrompt: (promptText: string) => void;
  onUsePromptAsScript: (scriptText: string) => void;
  onApplyReelPreset: () => void;
  lastPromptSummary: string;
  scenes: SceneItem[];
  activeSceneId: string | null;
  onSelectScene: (id: string) => void;
  onAddImages: (files: FileList) => void;
  onUpdateScene: (id: string, patch: Partial<SceneItem>) => void;
  onDeleteScene: (id: string) => void;
  onDuplicateScene: (id: string) => void;
  onMoveScene: (id: string, direction: 'up' | 'down') => void;
  onLoadDemoStory: () => void;
}

export function LeftPanel({
  mode,
  character,
  onUpdateCharacter,
  onSelectSampleAvatar,
  onApplyPrompt,
  onUsePromptAsScript,
  onApplyReelPreset,
  lastPromptSummary,
  scenes,
  activeSceneId,
  onSelectScene,
  onAddImages,
  onUpdateScene,
  onDeleteScene,
  onDuplicateScene,
  onMoveScene,
  onLoadDemoStory,
}: LeftPanelProps) {
  const charInputRef = useRef<HTMLInputElement>(null);
  const storyInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? null;

  const handleCharacterFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCharacter({
          imageUrl: reader.result,
          name: file.name.replace(/\.[^.]+$/, ''),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  if (mode === 'character') {
    return (
      <aside className="w-80 shrink-0 border-r border-white/10 bg-[#0d0d14] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Character & Prompt
          </h2>
          <span className="text-[10px] text-zinc-500">Single Avatar Mode</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Upload Dropzone */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
              <span>Character / Avatar Image</span>
              <button
                onClick={() => charInputRef.current?.click()}
                className="text-[11px] text-violet-400 hover:text-violet-300 cursor-pointer"
              >
                Replace
              </button>
            </label>
            <input
              ref={charInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleCharacterFile(e.target.files?.[0])}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleCharacterFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => charInputRef.current?.click()}
              className={`group relative rounded-xl border-2 border-dashed p-3 transition cursor-pointer ${
                dragOver
                  ? 'border-violet-500 bg-violet-500/10'
                  : 'border-white/15 hover:border-violet-500/60 bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-zinc-900 border border-white/10 shrink-0">
                  <img
                    src={character.imageUrl}
                    alt={character.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-zinc-100 truncate">
                    {character.name}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1">
                    <Upload className="w-3 h-3 text-violet-400" />
                    Drop or click to upload PNG/JPG
                  </div>
                </div>
              </div>
            </div>
            {/* 1-Click 9:16 Reel / YouTube Short Setup */}
            <button
              type="button"
              onClick={onApplyReelPreset}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-fuchsia-600/25 to-amber-500/20 hover:from-fuchsia-600/35 hover:to-amber-500/30 border border-fuchsia-400/40 text-fuchsia-100 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              9:16 Reel / Short Setup (1080×1920)
            </button>
          </div>

          {/* Sample Avatars */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-400">
              Try a sample character
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_AVATARS.map((av) => {
                const selected = character.imageUrl === av.imageUrl;
                return (
                  <button
                    key={av.id}
                    onClick={() => onSelectSampleAvatar(av)}
                    className={`rounded-xl overflow-hidden border transition p-1 text-left cursor-pointer ${
                      selected
                        ? 'border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/50'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                    }`}
                  >
                    <div className="aspect-square rounded-lg overflow-hidden bg-zinc-900">
                      <img
                        src={av.imageUrl}
                        alt={av.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-[10px] text-zinc-300 truncate mt-1 text-center">
                      {av.name.split(' ')[0]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Prompt */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-violet-400" />
              What is your character doing?
            </label>
            <textarea
              rows={3}
              value={character.prompt}
              onChange={(e) => onUpdateCharacter({ prompt: e.target.value })}
              placeholder="e.g. Smiling and waving happily with magical glowing sparkles..."
              className="w-full rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
            />
            <button
              onClick={() => onApplyPrompt(character.prompt)}
              className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-md shadow-violet-600/20 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply Action Prompt
            </button>
            <button
              onClick={() => onUsePromptAsScript(character.prompt)}
              disabled={!character.prompt.trim()}
              className="w-full py-1.5 rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/40 text-zinc-200 hover:text-emerald-200 text-[11px] font-medium flex items-center justify-center gap-1.5 transition disabled:opacity-40 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              Make Character Speak This Text
            </button>
            {lastPromptSummary && (
              <div className="text-[11px] text-violet-200/90 bg-violet-500/10 border border-violet-500/25 rounded-lg px-2.5 py-2 leading-relaxed">
                {lastPromptSummary}
              </div>
            )}
          </div>

          {/* Quick Prompt Ideas */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-400">Quick actions</div>
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_SUGGESTIONS.map((chip) => (
                <button
                  key={chip.label}
                  onClick={() => {
                    onUpdateCharacter({ prompt: chip.text });
                    onApplyPrompt(chip.text);
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-violet-500/20 border border-white/10 hover:border-violet-500/40 text-zinc-300 hover:text-violet-200 transition cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Duration Slider */}
          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">Clip Duration</span>
              <span className="text-violet-300 font-mono">
                {character.duration >= 60
                  ? `${Math.floor(character.duration / 60)}m ${Math.round(character.duration % 60)}s`
                  : `${character.duration.toFixed(1)}s`}
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={120}
              step={0.5}
              value={character.duration}
              onChange={(e) => onUpdateCharacter({ duration: Number(e.target.value) })}
              className="w-full"
            />
            <div className="flex justify-between text-[10px] text-zinc-500">
              <span>2s</span>
              <span>45s</span>
              <span>120s (2m)</span>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // STORYBOARD MODE
  return (
    <aside className="w-80 shrink-0 border-r border-white/10 bg-[#0d0d14] flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Image Storyboard ({scenes.length})
        </h2>
        <button
          onClick={onLoadDemoStory}
          className="text-[11px] text-violet-400 hover:text-violet-300 cursor-pointer"
        >
          Demo Story
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Multi-image uploader */}
        <input
          ref={storyInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onAddImages(e.target.files);
            e.target.value = '';
          }}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) onAddImages(e.dataTransfer.files);
          }}
          onClick={() => storyInputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed px-3 py-3.5 text-center transition cursor-pointer ${
            dragOver
              ? 'border-violet-500 bg-violet-500/15'
              : 'border-white/15 hover:border-violet-500/60 bg-white/[0.02]'
          }`}
        >
          <ImagePlus className="w-5 h-5 text-violet-400 mx-auto mb-1" />
          <div className="text-xs font-medium text-zinc-200">
            Add Multiple Pictures
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">
            Drag & drop or click to select many images
          </div>
        </div>

        {/* Scene List */}
        <div className="space-y-2">
          {scenes.map((scene, idx) => {
            const isSelected = activeScene?.id === scene.id;
            return (
              <div
                key={scene.id}
                onClick={() => onSelectScene(scene.id)}
                className={`rounded-xl border p-2 transition cursor-pointer ${
                  isSelected
                    ? 'border-violet-500 bg-violet-500/10'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="relative w-14 h-10 rounded-md overflow-hidden bg-zinc-900 shrink-0 border border-white/10">
                    <img
                      src={scene.imageUrl}
                      alt={scene.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-0.5 left-0.5 text-[9px] font-bold px-1 rounded bg-black/75 text-white">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-zinc-100 truncate">
                      {scene.name}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {scene.duration.toFixed(1)}s • {MOTION_LABELS[scene.motion]}
                    </div>
                  </div>
                  <div
                    className="flex flex-col gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex gap-0.5">
                      <button
                        disabled={idx === 0}
                        onClick={() => onMoveScene(scene.id, 'up')}
                        className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        disabled={idx === scenes.length - 1}
                        onClick={() => onMoveScene(scene.id, 'down')}
                        className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex gap-0.5">
                      <button
                        onClick={() => onDuplicateScene(scene.id)}
                        className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                        title="Duplicate Scene"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        disabled={scenes.length <= 1}
                        onClick={() => onDeleteScene(scene.id)}
                        className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 disabled:opacity-25 cursor-pointer"
                        title="Delete Scene"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Scene Editor */}
        {activeScene && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-3 mt-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
              Selected Scene Settings
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-300">Duration</span>
                <span className="font-mono text-violet-300">
                  {activeScene.duration.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={1.5}
                max={60}
                step={0.5}
                value={activeScene.duration}
                onChange={(e) =>
                  onUpdateScene(activeScene.id, { duration: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400">Motion</span>
                <select
                  value={activeScene.motion}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, {
                      motion: e.target.value as MotionPreset,
                    })
                  }
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none focus:border-violet-500"
                >
                  {Object.entries(MOTION_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400">Transition In</span>
                <select
                  value={activeScene.transition}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, {
                      transition: e.target.value as TransitionType,
                    })
                  }
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none focus:border-violet-500"
                >
                  {Object.entries(TRANSITION_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[10px] text-zinc-400">Particle FX</span>
              <select
                value={activeScene.particles}
                onChange={(e) =>
                  onUpdateScene(activeScene.id, {
                    particles: e.target.value as ParticleEffect,
                  })
                }
                className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none focus:border-violet-500"
              >
                {Object.entries(PARTICLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] text-zinc-400">
                Scene Spoken Line & Subtitle
              </span>
              <textarea
                rows={2}
                value={activeScene.speechLine}
                onChange={(e) =>
                  onUpdateScene(activeScene.id, {
                    speechLine: e.target.value,
                    caption: e.target.value,
                  })
                }
                placeholder="What should the narrator/character say here?"
                className="w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
