import {
  Cloud,
  Download,
  Film,
  Images,
  Settings,
  Sparkles,
  UserRound,
  Cpu,
} from 'lucide-react';
import type {
  AspectRatio,
  RenderEngine,
  ServerProviderStatus,
  StudioMode,
} from '../types/studio';

interface HeaderProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  engine: RenderEngine;
  onEngineChange: (engine: RenderEngine) => void;
  aspectRatio: AspectRatio;
  onAspectRatioChange: (ratio: AspectRatio) => void;
  serverStatus: ServerProviderStatus;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  totalDuration: number;
}

export function Header({
  mode,
  onModeChange,
  engine,
  onEngineChange,
  aspectRatio,
  onAspectRatioChange,
  serverStatus,
  onOpenSettings,
  onOpenExport,
  totalDuration,
}: HeaderProps) {
  const anyCloudConfigured =
    serverStatus.fal || serverStatus.replicate || serverStatus.elevenlabs || serverStatus.did;

  return (
    <header className="h-14 shrink-0 border-b border-white/10 bg-[#0d0d14]/95 px-4 flex items-center justify-between gap-3 z-20">
      {/* Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-violet-500/25">
          <Film className="w-4 h-4 text-white" />
        </div>
        <div className="leading-tight">
          <div className="font-display font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
            AnimVox
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30">
              Studio
            </span>
          </div>
          <div className="text-[10px] text-zinc-400 hidden sm:block">
            Character & Storyboard Video Creator
          </div>
        </div>
      </div>

      {/* Center Mode Switcher */}
      <div className="flex items-center bg-white/[0.04] p-1 rounded-xl border border-white/10">
        <button
          onClick={() => onModeChange('character')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            mode === 'character'
              ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <UserRound className="w-3.5 h-3.5" />
          <span>Character Action</span>
        </button>
        <button
          onClick={() => onModeChange('storyboard')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            mode === 'storyboard'
              ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Images className="w-3.5 h-3.5" />
          <span>Multi-Image Story</span>
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2">
        {/* Aspect Ratio */}
        <select
          value={aspectRatio}
          onChange={(e) => onAspectRatioChange(e.target.value as AspectRatio)}
          title="Canvas Aspect Ratio"
          className="hidden md:block bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500 cursor-pointer"
        >
          <option value="16:9" className="bg-zinc-900">16:9 Landscape</option>
          <option value="9:16" className="bg-zinc-900">9:16 Reels/Shorts</option>
          <option value="1:1" className="bg-zinc-900">1:1 Square</option>
        </select>

        {/* Engine Toggle */}
        <div className="hidden lg:flex items-center bg-white/[0.04] p-0.5 rounded-lg border border-white/10">
          <button
            onClick={() => onEngineChange('local')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
              engine === 'local'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Cpu className="w-3 h-3" />
            Local Free
          </button>
          <button
            onClick={() => onEngineChange('cloud')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition cursor-pointer ${
              engine === 'cloud'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Cloud className="w-3 h-3" />
            AI Cloud
          </button>
        </div>

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          title="API Keys & Studio Settings"
          className="relative p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
        >
          <Settings className="w-4 h-4" />
          <span
            className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
              anyCloudConfigured ? 'bg-emerald-400' : 'bg-zinc-500'
            }`}
          />
        </button>

        {/* Export CTA */}
        <button
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-semibold shadow-lg shadow-violet-600/25 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
          <span className="hidden sm:inline text-white/75 font-normal">
            ({totalDuration.toFixed(1)}s)
          </span>
        </button>
      </div>
    </header>
  );
}

export function EngineBadge({ engine }: { engine: RenderEngine }) {
  return engine === 'local' ? (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300 bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 rounded-full">
      <Sparkles className="w-2.5 h-2.5" /> Instant Free Render
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-cyan-300 bg-cyan-500/15 border border-cyan-500/25 px-2 py-0.5 rounded-full">
      <Cloud className="w-2.5 h-2.5" /> Cloud AI Ready
    </span>
  );
}
