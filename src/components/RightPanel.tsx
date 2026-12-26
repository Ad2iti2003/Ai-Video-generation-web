import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Crosshair,
  Loader2,
  Mic,
  Palette,
  Square,
  Subtitles,
  Upload,
  Volume2,
  AlertCircle,
  CheckCircle2,
  Play,
} from 'lucide-react';
import type {
  AspectRatio,
  BackgroundStyle,
  CaptionStyle,
  CharacterConfig,
  CloudApiKeys,
  MotionPreset,
  MouthStyle,
  ParticleEffect,
  ServerProviderStatus,
  SpeechSettings,
  StudioMode,
  VoiceSource,
} from '../types/studio';
import {
  BG_LABELS,
  MOTION_LABELS,
  PARTICLE_LABELS,
} from '../types/studio';
import { generateAiVideo, pollAiJob, synthesizeElevenLabs } from '../engine/api';

type RightTab = 'voice' | 'style' | 'cloud';

interface RightPanelProps {
  mode: StudioMode;
  aspectRatio: AspectRatio;
  character: CharacterConfig;
  onUpdateCharacter: (patch: Partial<CharacterConfig>) => void;
  speech: SpeechSettings;
  onUpdateSpeech: (patch: Partial<SpeechSettings>) => void;
  onUpdateMouthRig: (patch: Partial<SpeechSettings['mouthRig']>) => void;
  onUpdateCaptions: (patch: Partial<SpeechSettings['captions']>) => void;
  editMouthMode: boolean;
  onToggleEditMouth: () => void;
  onTestSpeak: () => void;
  cloudKeys: CloudApiKeys;
  serverStatus: ServerProviderStatus;
  onOpenSettings: () => void;
  onAiVideoReady: (url: string, label: string) => void;
  activeTab: RightTab;
  onTabChange: (tab: RightTab) => void;
}

const ELEVEN_VOICES = [
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah (Warm, Clear)' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George (Storyteller)' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam (Energetic Host)' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Deep Narrator)' },
];

export function RightPanel({
  mode,
  aspectRatio,
  character,
  onUpdateCharacter,
  speech,
  onUpdateSpeech,
  onUpdateMouthRig,
  onUpdateCaptions,
  editMouthMode,
  onToggleEditMouth,
  onTestSpeak,
  cloudKeys,
  serverStatus,
  onOpenSettings,
  onAiVideoReady,
  activeTab,
  onTabChange,
}: RightPanelProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // ElevenLabs state
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  // AI Video Cloud state
  const [cloudProvider, setCloudProvider] = useState<'fal' | 'replicate'>('fal');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatusText, setAiStatusText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const loadVoices = () => {
      if ('speechSynthesis' in window) {
        const list = window.speechSynthesis.getVoices();
        setVoices(list);
      }
    };
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    };
  }, []);

  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        onUpdateSpeech({
          source: 'record-mic',
          audioUrl: url,
          audioFileName: `Mic Recording (${recordSeconds}s)`,
        });
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setTtsError('Microphone permission denied or unavailable.');
    }
  };

  const stopMicRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const handleAudioUpload = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    onUpdateSpeech({
      source: 'upload-audio',
      audioUrl: url,
      audioFileName: file.name,
    });
  };

  const handleGenerateElevenLabs = async () => {
    if (!speech.script.trim()) {
      setTtsError('Enter a script line first.');
      return;
    }
    setTtsError(null);
    setTtsLoading(true);
    try {
      const blob = await synthesizeElevenLabs(
        speech.script,
        speech.elevenVoiceId,
        cloudKeys
      );
      const url = URL.createObjectURL(blob);
      onUpdateSpeech({
        source: 'elevenlabs',
        audioUrl: url,
        audioFileName: `ElevenLabs AI Voice.mp3`,
      });
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'TTS failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGenerateCloudVideo = async () => {
    setAiError(null);
    setAiLoading(true);
    setAiStatusText('Sending image & prompt to AI provider...');
    try {
      const res = await generateAiVideo(
        {
          provider: cloudProvider,
          imageDataUrl: character.imageUrl,
          prompt: character.prompt || 'Subtle natural character motion, smooth lighting',
          duration: Math.round(character.duration),
          aspectRatio,
        },
        cloudKeys
      );

      if (res.videoUrl) {
        setAiStatusText('AI video generated!');
        onAiVideoReady(res.videoUrl, `${cloudProvider.toUpperCase()} AI Video`);
        return;
      }

      if (res.jobId && cloudProvider === 'replicate') {
        setAiStatusText('Rendering in cloud queue...');
        for (let attempt = 0; attempt < 40; attempt++) {
          await new Promise((r) => setTimeout(r, 3000));
          const poll = await pollAiJob('replicate', res.jobId, cloudKeys);
          setAiStatusText(`Cloud status: ${poll.status}...`);
          if (poll.status === 'succeeded' && poll.videoUrl) {
            onAiVideoReady(poll.videoUrl, 'Replicate AI Video');
            return;
          }
          if (poll.status === 'failed' || poll.status === 'canceled') {
            throw new Error(poll.error || 'AI generation failed.');
          }
        }
        throw new Error('Generation timed out. Check your provider dashboard.');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <aside className="w-80 shrink-0 border-l border-white/10 bg-[#0d0d14] flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-white/10 text-[11px] font-medium">
        <button
          onClick={() => onTabChange('voice')}
          className={`py-3 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
            activeTab === 'voice'
              ? 'border-violet-500 text-violet-300 bg-violet-500/[0.06]'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          Voice
        </button>
        <button
          onClick={() => onTabChange('style')}
          className={`py-3 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
            activeTab === 'style'
              ? 'border-violet-500 text-violet-300 bg-violet-500/[0.06]'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          Motion & FX
        </button>
        <button
          onClick={() => onTabChange('cloud')}
          className={`py-3 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
            activeTab === 'cloud'
              ? 'border-cyan-500 text-cyan-300 bg-cyan-500/[0.06]'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          AI Cloud
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'voice' && (
          <>
            {/* Enable Talking Character */}
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  Talking Character
                </div>
                <div className="text-[10px] text-zinc-400">
                  Voice synthesis + animated lip-sync
                </div>
              </div>
              <button
                onClick={() => onUpdateSpeech({ enabled: !speech.enabled })}
                className={`w-10 h-5 rounded-full p-0.5 transition cursor-pointer ${
                  speech.enabled ? 'bg-violet-600' : 'bg-zinc-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    speech.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {speech.enabled && (
              <>
                {/* Script Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-zinc-300">
                      {mode === 'storyboard'
                        ? 'Fallback / Full Script'
                        : 'What should the character say?'}
                    </label>
                    <button
                      onClick={onTestSpeak}
                      className="text-[10px] text-violet-400 hover:text-violet-300 flex items-center gap-0.5 cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5" /> Test
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={speech.script}
                    onChange={(e) => onUpdateSpeech({ script: e.target.value })}
                    placeholder="Type dialogue here for your character to speak..."
                    className="w-full rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
                  />
                </div>

                {/* Voice Source Selector */}
                <div className="space-y-2">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Voice Source
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['browser-tts', 'Browser Voice'],
                        ['record-mic', 'Record Mic'],
                        ['upload-audio', 'Upload Audio'],
                        ['elevenlabs', 'ElevenLabs AI'],
                      ] as [VoiceSource, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => onUpdateSpeech({ source: id })}
                        className={`px-2 py-2 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                          speech.source === id
                            ? 'bg-violet-500/20 border-violet-500/60 text-violet-200'
                            : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Source-Specific Controls */}
                {speech.source === 'browser-tts' && (
                  <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-zinc-400">System Voice</span>
                      <select
                        value={speech.voiceURI}
                        onChange={(e) => onUpdateSpeech({ voiceURI: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                      >
                        <option value="">Default Voice</option>
                        {voices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-zinc-400">Pitch</span>
                          <span className="text-zinc-200">{speech.pitch.toFixed(1)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.1}
                          value={speech.pitch}
                          onChange={(e) =>
                            onUpdateSpeech({ pitch: Number(e.target.value) })
                          }
                          className="w-full"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-zinc-400">Speed</span>
                          <span className="text-zinc-200">{speech.rate.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.1}
                          value={speech.rate}
                          onChange={(e) =>
                            onUpdateSpeech({ rate: Number(e.target.value) })
                          }
                          className="w-full"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-amber-300/80 leading-snug">
                      Tip: Browser voices speak live in preview. To bake voice audio directly into exported WebM files, use <strong>Record Mic</strong>, <strong>Upload Audio</strong>, or <strong>ElevenLabs AI</strong>.
                    </p>
                  </div>
                )}

                {speech.source === 'record-mic' && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2.5 text-center">
                    {!recording ? (
                      <button
                        onClick={startMicRecording}
                        className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" /> Record Your Voice
                      </button>
                    ) : (
                      <button
                        onClick={stopMicRecording}
                        className="w-full py-2.5 rounded-lg bg-rose-500/20 border border-rose-500 text-rose-200 text-xs font-semibold flex items-center justify-center gap-1.5 animate-pulse cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" /> Stop ({recordSeconds}s)
                      </button>
                    )}
                    {speech.audioFileName && (
                      <div className="text-[11px] text-emerald-300 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {speech.audioFileName}
                      </div>
                    )}
                  </div>
                )}

                {speech.source === 'upload-audio' && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => handleAudioUpload(e.target.files?.[0])}
                    />
                    <button
                      onClick={() => audioInputRef.current?.click()}
                      className="w-full py-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-xs text-zinc-100 font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-violet-400" />
                      Upload MP3 / WAV / OGG
                    </button>
                    {speech.audioFileName && (
                      <div className="text-[11px] text-emerald-300 truncate text-center">
                        Loaded: {speech.audioFileName}
                      </div>
                    )}
                    <p className="text-[10px] text-zinc-400 text-center">
                      Audio drives real-time lip-sync & exports inside your video!
                    </p>
                  </div>
                )}

                {speech.source === 'elevenlabs' && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2.5">
                    <label className="block space-y-1">
                      <span className="text-[10px] text-zinc-400">AI Voice</span>
                      <select
                        value={speech.elevenVoiceId}
                        onChange={(e) =>
                          onUpdateSpeech({ elevenVoiceId: e.target.value })
                        }
                        className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                      >
                        {ELEVEN_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      onClick={handleGenerateElevenLabs}
                      disabled={ttsLoading}
                      className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {ttsLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      Generate Realistic AI Voice
                    </button>
                    {ttsError && (
                      <div className="text-[10px] text-rose-300 flex gap-1 items-start">
                        <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />
                        <span>{ttsError}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Mouth Rig Section */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">
                      Animated Mouth Rig
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={speech.mouthRig.enabled}
                        onChange={(e) =>
                          onUpdateMouthRig({ enabled: e.target.checked })
                        }
                        className="accent-violet-500"
                      />
                      Show
                    </label>
                  </div>

                  {speech.mouthRig.enabled && (
                    <>
                      <button
                        onClick={onToggleEditMouth}
                        className={`w-full py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          editMouthMode
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-white/[0.05] hover:bg-white/[0.09] border-white/12 text-zinc-200'
                        }`}
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        {editMouthMode
                          ? 'Done Dragging Mouth'
                          : 'Drag Mouth Position on Canvas'}
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-[10px] text-zinc-400">Mouth Style</span>
                          <select
                            value={speech.mouthRig.style}
                            onChange={(e) =>
                              onUpdateMouthRig({
                                style: e.target.value as MouthStyle,
                              })
                            }
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                          >
                            <option value="cartoon">Cute Cartoon</option>
                            <option value="anime">Anime</option>
                            <option value="realistic">Realistic Lips</option>
                            <option value="minimal">Minimal Line</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[10px] text-zinc-400">Lip Color</span>
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="color"
                              value={speech.mouthRig.lipColor}
                              onChange={(e) =>
                                onUpdateMouthRig({ lipColor: e.target.value })
                              }
                              className="w-7 h-6 rounded bg-transparent border-0 cursor-pointer"
                            />
                            {['#d95b7a', '#2dd4bf', '#ef4444', '#b4534a'].map(
                              (col) => (
                                <button
                                  key={col}
                                  onClick={() => onUpdateMouthRig({ lipColor: col })}
                                  className="w-4 h-4 rounded-full border border-white/30 cursor-pointer"
                                  style={{ backgroundColor: col }}
                                />
                              )
                            )}
                          </div>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Size</span>
                            <span className="text-zinc-200">
                              {speech.mouthRig.scale.toFixed(2)}x
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.4}
                            max={2.2}
                            step={0.05}
                            value={speech.mouthRig.scale}
                            onChange={(e) =>
                              onUpdateMouthRig({ scale: Number(e.target.value) })
                            }
                            className="w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Head Bob</span>
                            <span className="text-zinc-200">
                              {Math.round(speech.mouthRig.headBobAmount * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1.5}
                            step={0.05}
                            value={speech.mouthRig.headBobAmount}
                            onChange={(e) =>
                              onUpdateMouthRig({
                                headBobAmount: Number(e.target.value),
                              })
                            }
                            className="w-full"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-[11px] text-zinc-300">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={speech.mouthRig.showTeeth}
                            onChange={(e) =>
                              onUpdateMouthRig({ showTeeth: e.target.checked })
                            }
                            className="accent-violet-500"
                          />
                          Teeth
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={speech.mouthRig.showSoundWaves}
                            onChange={(e) =>
                              onUpdateMouthRig({
                                showSoundWaves: e.target.checked,
                              })
                            }
                            className="accent-violet-500"
                          />
                          Sound Waves
                        </label>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'style' && (
          <div className="space-y-5">
            {mode === 'character' && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-zinc-200">
                  Motion & Scene Effects
                </div>
                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-400">Motion Preset</span>
                  <select
                    value={character.motion}
                    onChange={(e) =>
                      onUpdateCharacter({ motion: e.target.value as MotionPreset })
                    }
                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-zinc-200"
                  >
                    {Object.entries(MOTION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-zinc-400">Motion Intensity</span>
                    <span className="text-violet-300 font-mono">
                      {Math.round(character.motionIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    value={character.motionIntensity}
                    onChange={(e) =>
                      onUpdateCharacter({ motionIntensity: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-400">Particle Overlay</span>
                  <select
                    value={character.particles}
                    onChange={(e) =>
                      onUpdateCharacter({
                        particles: e.target.value as ParticleEffect,
                      })
                    }
                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-zinc-200"
                  >
                    {Object.entries(PARTICLE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-400">Background Style</span>
                  <select
                    value={character.bgStyle}
                    onChange={(e) =>
                      onUpdateCharacter({
                        bgStyle: e.target.value as BackgroundStyle,
                      })
                    }
                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-zinc-200"
                  >
                    {Object.entries(BG_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] text-zinc-400">Color Grade</span>
                  <select
                    value={character.colorGrade}
                    onChange={(e) =>
                      onUpdateCharacter({
                        colorGrade: e.target.value as CharacterConfig['colorGrade'],
                      })
                    }
                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-zinc-200"
                  >
                    <option value="natural">Natural</option>
                    <option value="cinematic">Cinematic</option>
                    <option value="vibrant">Vibrant Pop</option>
                    <option value="warm">Warm Golden</option>
                    <option value="cool">Cool Moody</option>
                    <option value="mono">Noir B&W</option>
                  </select>
                </label>

                <div className="flex items-center gap-4 text-[11px] text-zinc-300 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={character.vignette}
                      onChange={(e) =>
                        onUpdateCharacter({ vignette: e.target.checked })
                      }
                      className="accent-violet-500"
                    />
                    Vignette
                  </label>
                  <button
                    onClick={() =>
                      onUpdateCharacter({
                        fitMode: character.fitMode === 'contain' ? 'cover' : 'contain',
                      })
                    }
                    className="px-2 py-1 rounded bg-white/[0.06] border border-white/10 text-[10px] hover:bg-white/10 cursor-pointer"
                  >
                    Fit: {character.fitMode === 'contain' ? 'Full Avatar' : 'Fill Frame'}
                  </button>
                </div>
              </div>
            )}

            {/* Captions */}
            <div
              className={`space-y-3 ${mode === 'character' ? 'pt-4 border-t border-white/10' : ''}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <Subtitles className="w-3.5 h-3.5 text-violet-400" />
                  Dynamic Captions
                </div>
                <input
                  type="checkbox"
                  checked={speech.captions.enabled}
                  onChange={(e) =>
                    onUpdateCaptions({ enabled: e.target.checked })
                  }
                  className="accent-violet-500"
                />
              </div>

              {speech.captions.enabled && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[10px] text-zinc-400">Style</span>
                      <select
                        value={speech.captions.style}
                        onChange={(e) =>
                          onUpdateCaptions({ style: e.target.value as CaptionStyle })
                        }
                        className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                      >
                        <option value="bold-pop">Bold Pop (Shorts)</option>
                        <option value="classic-bar">Classic Bar</option>
                        <option value="neon-glow">Neon Glow</option>
                        <option value="minimal">Minimal</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] text-zinc-400">Position</span>
                      <select
                        value={speech.captions.position}
                        onChange={(e) =>
                          onUpdateCaptions({
                            position: e.target.value as 'bottom' | 'center' | 'top',
                          })
                        }
                        className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                      >
                        <option value="bottom">Bottom</option>
                        <option value="center">Center</option>
                        <option value="top">Top</option>
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-zinc-400">Text Size</span>
                      <span className="text-zinc-200">{speech.captions.fontSize}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={95}
                      value={speech.captions.fontSize}
                      onChange={(e) =>
                        onUpdateCaptions({ fontSize: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-300">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={speech.captions.karaokeHighlight}
                        onChange={(e) =>
                          onUpdateCaptions({ karaokeHighlight: e.target.checked })
                        }
                        className="accent-violet-500"
                      />
                      Word highlight
                    </label>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-zinc-400">Accent</span>
                      <input
                        type="color"
                        value={speech.captions.accentColor}
                        onChange={(e) =>
                          onUpdateCaptions({ accentColor: e.target.value })
                        }
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'cloud' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 p-3 space-y-1.5">
              <div className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5" />
                Generative AI Video (Optional)
              </div>
              <p className="text-[11px] text-cyan-100/80 leading-relaxed">
                Want full neural motion (real arms waving, walking, facial expressions)? Connect a free-tier or paid API key for <strong>fal.ai</strong> or <strong>Replicate</strong>.
              </p>
            </div>

            {/* Provider status chips */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              {[
                ['Backend API', serverStatus.online],
                ['fal.ai', serverStatus.fal || Boolean(cloudKeys.falKey)],
                [
                  'Replicate',
                  serverStatus.replicate || Boolean(cloudKeys.replicateKey),
                ],
                [
                  'ElevenLabs',
                  serverStatus.elevenlabs || Boolean(cloudKeys.elevenlabsKey),
                ],
              ].map(([name, ok]) => (
                <div
                  key={String(name)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                    ok
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-white/[0.03] border-white/10 text-zinc-400'
                  }`}
                >
                  <span>{String(name)}</span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      ok ? 'bg-emerald-400' : 'bg-zinc-600'
                    }`}
                  />
                </div>
              ))}
            </div>

            <button
              onClick={onOpenSettings}
              className="w-full py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/12 text-xs text-zinc-200 font-medium cursor-pointer"
            >
              Configure API Keys
            </button>

            <div className="pt-3 border-t border-white/10 space-y-3">
              <label className="block space-y-1">
                <span className="text-[10px] text-zinc-400">Image-to-Video Model</span>
                <select
                  value={cloudProvider}
                  onChange={(e) =>
                    setCloudProvider(e.target.value as 'fal' | 'replicate')
                  }
                  className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-zinc-200"
                >
                  <option value="fal">fal.ai — Kling 1.6 Image-to-Video</option>
                  <option value="replicate">Replicate — Minimax Video-01 Live</option>
                </select>
              </label>

              <button
                onClick={handleGenerateCloudVideo}
                disabled={aiLoading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-900/30 disabled:opacity-60 cursor-pointer"
              >
                {aiLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                {aiLoading ? 'Generating...' : 'Generate AI Cloud Video'}
              </button>

              {aiStatusText && !aiError && (
                <div className="text-[11px] text-cyan-200 bg-cyan-500/10 border border-cyan-500/25 rounded-lg p-2.5">
                  {aiStatusText}
                </div>
              )}

              {aiError && (
                <div className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                  <span>{aiError}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
