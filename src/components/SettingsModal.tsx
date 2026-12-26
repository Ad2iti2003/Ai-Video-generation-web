import { RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { CloudApiKeys, ServerProviderStatus } from '../types/studio';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  cloudKeys: CloudApiKeys;
  onUpdateCloudKeys: (patch: Partial<CloudApiKeys>) => void;
  serverStatus: ServerProviderStatus;
  onRefreshStatus: () => void;
}

export function SettingsModal({
  open,
  onClose,
  cloudKeys,
  onUpdateCloudKeys,
  serverStatus,
  onRefreshStatus,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#11111a] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">
              AI Cloud API Keys & Backend Status
            </h3>
            <p className="text-[11px] text-zinc-400">
              Optional — Local Free Studio works completely offline with zero keys
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex items-center justify-between">
            <div className="text-xs">
              <span className="text-zinc-400">Node Proxy Backend: </span>
              <span
                className={
                  serverStatus.online ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'
                }
              >
                {serverStatus.online
                  ? 'Connected (/api)'
                  : 'Offline — start with npm run dev:all'}
              </span>
            </div>
            <button
              onClick={onRefreshStatus}
              className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Check
            </button>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-200 font-medium">fal.ai API Key (Image → Video)</span>
                {serverStatus.fal && (
                  <span className="text-emerald-400">Configured in .env</span>
                )}
              </div>
              <input
                type="password"
                value={cloudKeys.falKey}
                onChange={(e) => onUpdateCloudKeys({ falKey: e.target.value })}
                placeholder="Optional session key (or set FAL_KEY in .env)"
                className="w-full rounded-lg bg-zinc-900 border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-200 font-medium">Replicate Token (Image → Video)</span>
                {serverStatus.replicate && (
                  <span className="text-emerald-400">Configured in .env</span>
                )}
              </div>
              <input
                type="password"
                value={cloudKeys.replicateKey}
                onChange={(e) => onUpdateCloudKeys({ replicateKey: e.target.value })}
                placeholder="r8_... (or set REPLICATE_API_TOKEN in .env)"
                className="w-full rounded-lg bg-zinc-900 border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-200 font-medium">ElevenLabs API Key (AI Voices)</span>
                {serverStatus.elevenlabs && (
                  <span className="text-emerald-400">Configured in .env</span>
                )}
              </div>
              <input
                type="password"
                value={cloudKeys.elevenlabsKey}
                onChange={(e) => onUpdateCloudKeys({ elevenlabsKey: e.target.value })}
                placeholder="sk_... (or set ELEVENLABS_API_KEY in .env)"
                className="w-full rounded-lg bg-zinc-900 border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-200 font-medium">D-ID API Key (Talking Head API)</span>
                {serverStatus.did && (
                  <span className="text-emerald-400">Configured in .env</span>
                )}
              </div>
              <input
                type="password"
                value={cloudKeys.didKey}
                onChange={(e) => onUpdateCloudKeys({ didKey: e.target.value })}
                placeholder="Optional (or set DID_API_KEY in .env)"
                className="w-full rounded-lg bg-zinc-900 border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </label>
          </div>

          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 flex items-start gap-2 text-[11px] text-emerald-200/90">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              Keys typed here stay in memory for your current session only and are sent exclusively to your local Node backend proxy. For persistent setup, copy <code>.env.example</code> to <code>.env</code>.
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-black/20 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
