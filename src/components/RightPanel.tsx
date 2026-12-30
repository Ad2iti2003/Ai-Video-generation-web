import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Crosshair,
  Download,
  Loader2,
  Mic,
  Music,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  AlertCircle,
  CheckCircle2,
  Play,
  AudioLines,
} from 'lucide-react';
import type {
  AspectRatio,
  BackgroundMusicSettings,
  BackgroundStyle,
  CaptionStyle,
  CharacterConfig,
  CloudApiKeys,
  MotionPreset,
  MouthStyle,
  MusicPreset,
  ParticleEffect,
  ServerProviderStatus,
  SpeechSettings,
  StudioMode,
  VoicePersonaId,
  VoiceSource,
} from '../types/studio';
import {
  BG_LABELS,
  MOTION_LABELS,
  MUSIC_LABELS,
  PARTICLE_LABELS,
} from '../types/studio';
import {
  VOICE_PERSONAS,
  getAvailableLanguageCodes,
  getLanguageLabel,
  getVoicePersona,
  resolveSpeechVoice,
} from '../utils/voicePersonas';
import {
  REEL_SCRIPT_TEMPLATES,
  estimateSpeechStats,
  sanitizeSpeechText,
} from '../utils/textUtils';
import {
  cloneAndSpeakVoice,
  fetchElevenLabsVoices,
  generateAiVideo,
  pollAiJob,
  synthesizeElevenLabs,
  type ElevenVoiceOption,
} from '../engine/api';
import { analyzeVoiceSample, blobToBase64 } from '../engine/voiceAnalyzer';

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
  bgMusic: BackgroundMusicSettings;
  onUpdateBgMusic: (patch: Partial<BackgroundMusicSettings>) => void;
  onAudioTrackReady: (
    source: VoiceSource,
    url: string,
    fileName: string
  ) => void;
  editMouthMode: boolean;
  onToggleEditMouth: () => void;
  onSelectPersona: (personaId: VoicePersonaId) => void;
  onPreviewPersona: (personaId: VoicePersonaId) => void;
  onTestSpeak: (overrides?: {
    personaId?: VoicePersonaId;
    pitch?: number;
    rate?: number;
    voiceURI?: string;
    forceBrowserTts?: boolean;
  }) => void;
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
  bgMusic,
  onUpdateBgMusic,
  onAudioTrackReady,
  editMouthMode,
  onToggleEditMouth,
  onSelectPersona,
  onPreviewPersona,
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
  const [elevenVoices, setElevenVoices] = useState<ElevenVoiceOption[]>(ELEVEN_VOICES);
  const [voicesLoading, setVoicesLoading] = useState(false);
  const musicInputRef = useRef<HTMLInputElement>(null);

  // Clone Voice (short sample analysis + optional ElevenLabs Instant Clone) state
  const cloneFileInputRef = useRef<HTMLInputElement>(null);
  const cloneSampleBlobRef = useRef<Blob | null>(null);
  const cloneAudioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const cloneRecorderRef = useRef<MediaRecorder | null>(null);
  const cloneChunksRef = useRef<Blob[]>([]);
  const cloneTimerRef = useRef<number | null>(null);
  const [cloneRecording, setCloneRecording] = useState(false);
  const [cloneRecordSeconds, setCloneRecordSeconds] = useState(0);
  const [cloneAnalyzing, setCloneAnalyzing] = useState(false);
  const [clonePlayingSample, setClonePlayingSample] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [cloneAiLoading, setCloneAiLoading] = useState(false);
  const [cloneAiStatus, setCloneAiStatus] = useState<string | null>(null);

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
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      }
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (cloneTimerRef.current) window.clearInterval(cloneTimerRef.current);
      cloneAudioPreviewRef.current?.pause();
    };
  }, []);

  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      let elapsed = 0;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        onAudioTrackReady('record-mic', url, `Mic Recording (${elapsed}s)`);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        elapsed += 1;
        setRecordSeconds(elapsed);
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
    onAudioTrackReady('upload-audio', url, file.name);
  };

  const handleRefreshElevenVoices = async () => {
    setTtsError(null);
    setVoicesLoading(true);
    try {
      const list = await fetchElevenLabsVoices(cloudKeys);
      if (list.length > 0) {
        setElevenVoices(list);
      }
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Could not load voices.');
    } finally {
      setVoicesLoading(false);
    }
  };

  const handleGenerateElevenLabs = async () => {
    const cleaned = sanitizeSpeechText(speech.script);
    if (!cleaned) {
      setTtsError('Enter a script line first.');
      return;
    }
    setTtsError(null);
    setTtsLoading(true);
    try {
      const blob = await synthesizeElevenLabs(
        cleaned,
        speech.elevenVoiceId,
        cloudKeys
      );
      const url = URL.createObjectURL(blob);
      const picked = elevenVoices.find((v) => v.id === speech.elevenVoiceId);
      const voiceLabel = picked ? picked.name.split('(')[0].trim() : 'AI';
      onAudioTrackReady('elevenlabs', url, `ElevenLabs ${voiceLabel}.mp3`);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'TTS failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  const processVoiceSampleBlob = async (blob: Blob, fileName: string, mimeType: string) => {
    setCloneError(null);
    setCloneAiStatus(null);
    setCloneAnalyzing(true);
    cloneAudioPreviewRef.current?.pause();
    setClonePlayingSample(false);

    try {
      const analysis = await analyzeVoiceSample(blob);
      const sampleUrl = URL.createObjectURL(blob);
      cloneSampleBlobRef.current = blob;

      // Clear any previous cloned output MP3 so the new analyzed profile applies cleanly
      onUpdateSpeech({
        source: 'clone-voice',
        enabled: true,
        persona: analysis.estimatedPersona,
        pitch: analysis.suggestedPitch,
        rate: analysis.suggestedRate,
        voiceURI: '',
        audioUrl: null,
        audioFileName: null,
        voiceSample: {
          sampleUrl,
          fileName,
          mimeType,
          analysis,
          clonedVoiceId: null,
          clonedVoiceName: null,
        },
      });
    } catch (err) {
      setCloneError(
        err instanceof Error
          ? `Could not analyze audio: ${err.message}`
          : 'Could not decode or analyze this audio file. Try MP3, WAV, or OGG.'
      );
    } finally {
      setCloneAnalyzing(false);
    }
  };

  const handleCloneFileUpload = (file: File | undefined) => {
    if (!file) return;
    void processVoiceSampleBlob(file, file.name, file.type || 'audio/wav');
  };

  const startCloneSampleRecording = async () => {
    try {
      setCloneError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      cloneChunksRef.current = [];
      let elapsed = 0;

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) cloneChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = mr.mimeType || 'audio/webm';
        const blob = new Blob(cloneChunksRef.current, { type: mime });
        void processVoiceSampleBlob(blob, `My Voice Sample (${elapsed}s).webm`, mime);
      };

      mr.start();
      cloneRecorderRef.current = mr;
      setCloneRecording(true);
      setCloneRecordSeconds(0);
      cloneTimerRef.current = window.setInterval(() => {
        elapsed += 1;
        setCloneRecordSeconds(elapsed);
        if (elapsed >= 30) {
          stopCloneSampleRecording();
        }
      }, 1000);
    } catch {
      setCloneError('Microphone permission denied or unavailable.');
    }
  };

  const stopCloneSampleRecording = () => {
    cloneRecorderRef.current?.stop();
    setCloneRecording(false);
    if (cloneTimerRef.current) {
      window.clearInterval(cloneTimerRef.current);
      cloneTimerRef.current = null;
    }
  };

  const togglePlayCloneSample = () => {
    const sampleUrl = speech.voiceSample?.sampleUrl;
    if (!sampleUrl) return;
    if (clonePlayingSample && cloneAudioPreviewRef.current) {
      cloneAudioPreviewRef.current.pause();
      setClonePlayingSample(false);
      return;
    }
    if (!cloneAudioPreviewRef.current || cloneAudioPreviewRef.current.src !== sampleUrl) {
      cloneAudioPreviewRef.current?.pause();
      const audio = new Audio(sampleUrl);
      audio.onended = () => setClonePlayingSample(false);
      cloneAudioPreviewRef.current = audio;
    }
    cloneAudioPreviewRef.current.currentTime = 0;
    setClonePlayingSample(true);
    void cloneAudioPreviewRef.current.play().catch(() => setClonePlayingSample(false));
  };

  const handleClearVoiceSample = () => {
    cloneAudioPreviewRef.current?.pause();
    setClonePlayingSample(false);
    cloneSampleBlobRef.current = null;
    setCloneError(null);
    setCloneAiStatus(null);
    onUpdateSpeech({
      voiceSample: null,
      audioUrl: null,
      audioFileName: null,
    });
  };

  const handleSpeakWithLocalClone = () => {
    if (!speech.voiceSample) return;
    if (!speech.script.trim()) {
      setCloneError('Enter a sentence above first so the voice can speak it.');
      return;
    }
    setCloneError(null);
    // Clear any ElevenLabs MP3 so playback uses the free local analyzed profile
    onUpdateSpeech({
      source: 'clone-voice',
      enabled: true,
      persona: speech.voiceSample.analysis.estimatedPersona,
      pitch: speech.voiceSample.analysis.suggestedPitch,
      rate: speech.voiceSample.analysis.suggestedRate,
      voiceURI: '',
      audioUrl: null,
      audioFileName: null,
    });
    // Speak immediately using explicit analyzed overrides (avoids stale closure)
    onTestSpeak({
      personaId: speech.voiceSample.analysis.estimatedPersona,
      pitch: speech.voiceSample.analysis.suggestedPitch,
      rate: speech.voiceSample.analysis.suggestedRate,
      voiceURI: '',
      forceBrowserTts: true,
    });
  };

  const handleCloneAndSpeakElevenLabs = async () => {
    const sample = speech.voiceSample;
    if (!sample) {
      setCloneError('Upload or record a short voice sample first.');
      return;
    }
    if (!speech.script.trim()) {
      setCloneError('Enter a sentence above first.');
      return;
    }

    const hasElevenKey = serverStatus.elevenlabs || Boolean(cloudKeys.elevenlabsKey.trim());
    if (!hasElevenKey) {
      setCloneError(
        'Neural voice cloning needs an ElevenLabs API key. Click "Add Key in Settings" below, or use the free Local Match button!'
      );
      return;
    }

    setCloneError(null);
    setCloneAiLoading(true);
    setCloneAiStatus(
      sample.clonedVoiceId
        ? 'Generating speech with your cloned voice...'
        : 'Uploading sample & creating your AI voice clone...'
    );

    try {
      let audioBase64: string | undefined;
      if (!sample.clonedVoiceId) {
        const refBlob = cloneSampleBlobRef.current;
        const blob: Blob = refBlob
          ? refBlob
          : await (await fetch(sample.sampleUrl)).blob();
        audioBase64 = await blobToBase64(blob);
      }

      const cleanName = sample.fileName.replace(/\.[^.]+$/, '').slice(0, 40) || 'My Custom Voice';
      const result = await cloneAndSpeakVoice(
        {
          audioBase64,
          mimeType: sample.mimeType,
          fileName: sample.fileName,
          voiceName: `AnimVox - ${cleanName}`,
          text: sanitizeSpeechText(speech.script),
          existingVoiceId: sample.clonedVoiceId || undefined,
        },
        cloudKeys
      );

      const mp3Url = result.audioBlob ? URL.createObjectURL(result.audioBlob) : null;
      const clonedFileName = mp3Url ? `Cloned Voice (${cleanName}).mp3` : null;
      onUpdateSpeech({
        source: 'clone-voice',
        enabled: true,
        voiceSample: {
          ...sample,
          clonedVoiceId: result.voiceId || sample.clonedVoiceId,
          clonedVoiceName: cleanName,
        },
      });
      if (mp3Url && clonedFileName) {
        onAudioTrackReady('clone-voice', mp3Url, clonedFileName);
      }
      setCloneAiStatus(
        mp3Url
          ? 'Cloned AI voice MP3 ready! Press Play or Export Video.'
          : 'Voice cloned successfully. Enter text and click again to speak.'
      );
    } catch (err) {
      const maybeVoiceId = (err as Error & { voiceId?: string })?.voiceId;
      if (maybeVoiceId && sample) {
        onUpdateSpeech({
          voiceSample: { ...sample, clonedVoiceId: maybeVoiceId },
        });
      }
      setCloneError(err instanceof Error ? err.message : 'Voice cloning failed.');
      setCloneAiStatus(null);
    } finally {
      setCloneAiLoading(false);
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

            {/* Character Voice Selector (always visible so users can pick a voice in 1 click) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-zinc-200">
                  Choose Character Voice
                </label>
                <span className="text-[10px] text-zinc-500">Click icon to hear</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VOICE_PERSONAS.map((persona) => {
                  const selected = speech.persona === persona.id;
                  return (
                    <div
                      key={persona.id}
                      onClick={() => onSelectPersona(persona.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectPersona(persona.id);
                        }
                      }}
                      className={`group relative rounded-xl border px-2.5 py-2 transition cursor-pointer flex items-center gap-2 ${
                        selected
                          ? persona.selectedBorderClass
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="text-lg leading-none shrink-0" aria-hidden="true">
                        {persona.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[11px] font-semibold truncate ${
                            selected ? persona.accentClass : 'text-zinc-200'
                          }`}
                        >
                          {persona.label}
                        </div>
                        <div className="text-[9px] text-zinc-400 truncate">
                          {persona.ageGroup} · {persona.gender}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPersona(persona.id);
                          onPreviewPersona(persona.id);
                        }}
                        title={`Preview ${persona.label} voice`}
                        className="p-1 rounded-md bg-white/[0.06] hover:bg-white/20 text-zinc-300 hover:text-white transition shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
              {!speech.enabled && (
                <p className="text-[10px] text-violet-300/80">
                  Select any voice above to enable talking & lip-sync automatically.
                </p>
              )}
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
                      onClick={() => onTestSpeak()}
                      className="text-[10px] text-violet-400 hover:text-violet-300 flex items-center gap-0.5 cursor-pointer"
                    >
                      <Play className="w-2.5 h-2.5" /> Test
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={speech.script}
                    onChange={(e) => onUpdateSpeech({ script: e.target.value })}
                    placeholder="Type dialogue in English, Hindi, or any language..."
                    className="w-full rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
                  />
                  {(() => {
                    const stats = estimateSpeechStats(speech.script);
                    const hasMarkdown = /[#*_`]/.test(speech.script);
                    return (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span>
                            {stats.words} words · ~{stats.estimatedSec}s speech
                          </span>
                          {hasMarkdown && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSpeech({
                                  script: sanitizeSpeechText(speech.script),
                                })
                              }
                              className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                            >
                              Clean symbols (###)
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {REEL_SCRIPT_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => onUpdateSpeech({ script: tpl.text })}
                              className="text-[9.5px] px-2 py-0.5 rounded-full bg-white/[0.05] hover:bg-violet-500/20 border border-white/10 text-zinc-300 hover:text-violet-200 transition cursor-pointer"
                            >
                              {tpl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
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
                  <button
                    onClick={() => onUpdateSpeech({ source: 'clone-voice' })}
                    className={`w-full px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      speech.source === 'clone-voice'
                        ? 'bg-fuchsia-500/20 border-fuchsia-400/70 text-fuchsia-200 ring-1 ring-fuchsia-500/35'
                        : 'bg-white/[0.03] border-white/12 text-zinc-200 hover:border-fuchsia-400/50 hover:bg-fuchsia-500/10'
                    }`}
                  >
                    <AudioLines className="w-3.5 h-3.5 text-fuchsia-400" />
                    Clone My Voice (Short Sample)
                  </button>
                </div>

                {/* Source-Specific Controls */}
                {speech.source === 'browser-tts' && (() => {
                  const activePersona = getVoicePersona(speech.persona);
                  const langCodes = getAvailableLanguageCodes(voices);
                  const resolved = resolveSpeechVoice(
                    voices,
                    speech.voiceURI,
                    speech.persona,
                    speech.language,
                    speech.script
                  );
                  const isCustomTuning =
                    Math.abs(speech.pitch - activePersona.pitch) > 0.01 ||
                    Math.abs(speech.rate - activePersona.rate) > 0.01;

                  return (
                    <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-1">
                          <span className="text-[10px] text-zinc-400">Language</span>
                          <select
                            value={speech.language}
                            onChange={(e) =>
                              onUpdateSpeech({ language: e.target.value, voiceURI: '' })
                            }
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                          >
                            <option value="auto">Auto (from text)</option>
                            {langCodes.map((code) => (
                              <option key={code} value={code}>
                                {getLanguageLabel(code)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[10px] text-zinc-400">System Voice</span>
                          <select
                            value={speech.voiceURI}
                            onChange={(e) => onUpdateSpeech({ voiceURI: e.target.value })}
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                          >
                            <option value="">Auto ({activePersona.shortLabel})</option>
                            {voices.map((v) => (
                              <option key={v.voiceURI} value={v.voiceURI}>
                                {v.name} ({v.lang})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {resolved.voice && (
                        <div
                          className={`text-[10px] rounded-lg px-2 py-1.5 border ${
                            resolved.matchedTargetLang
                              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                              : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
                          }`}
                        >
                          <div className="truncate font-medium">
                            Active: {resolved.voice.name} ({resolved.voice.lang})
                          </div>
                          {!resolved.matchedTargetLang && (
                            <div className="text-[9px] opacity-90 mt-0.5">
                              No native {getLanguageLabel(resolved.targetLang)} voice found in this browser. Try Edge/Chrome or install the language pack.
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-zinc-400">
                            {activePersona.emoji} {activePersona.label} tuning
                          </span>
                          {isCustomTuning && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSpeech({
                                  pitch: activePersona.pitch,
                                  rate: activePersona.rate,
                                })
                              }
                              className="text-violet-400 hover:text-violet-300 flex items-center gap-0.5 cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" /> Reset
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-zinc-400">Pitch</span>
                              <span className="text-zinc-200">{speech.pitch.toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={0.5}
                              max={1.8}
                              step={0.05}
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
                              <span className="text-zinc-200">{speech.rate.toFixed(2)}x</span>
                            </div>
                            <input
                              type="range"
                              min={0.6}
                              max={1.6}
                              step={0.05}
                              value={speech.rate}
                              onChange={(e) =>
                                onUpdateSpeech({ rate: Number(e.target.value) })
                              }
                              className="w-full"
                            />
                          </div>
                        </div>
                      </div>

                      <p className="text-[10px] text-amber-300/80 leading-snug">
                        Tip: Browser voices simulate child, adult & elderly personas using voice matching + pitch/speed in preview. To bake voice audio into exported WebM files, use <strong>Record Mic</strong>, <strong>Upload Audio</strong>, or <strong>ElevenLabs AI</strong>.
                      </p>
                    </div>
                  );
                })()}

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
                  <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2.5 overflow-hidden">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400">AI Voice</span>
                        <button
                          type="button"
                          onClick={handleRefreshElevenVoices}
                          disabled={voicesLoading}
                          className="text-[10px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-2.5 h-2.5 ${voicesLoading ? 'animate-spin' : ''}`}
                          />
                          Load Account Voices
                        </button>
                      </div>
                      <select
                        value={speech.elevenVoiceId}
                        onChange={(e) =>
                          onUpdateSpeech({ elevenVoiceId: e.target.value })
                        }
                        className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                      >
                        {elevenVoices.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>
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
                    {speech.audioUrl && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Ready ({speech.audioDuration ? `${speech.audioDuration.toFixed(1)}s` : 'MP3'}) — auto-synced!
                          </span>
                        </div>
                        <a
                          href={speech.audioUrl}
                          download={speech.audioFileName || 'animvox-voice.mp3'}
                          className="w-full py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[10px] text-zinc-200 font-medium flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3 h-3 text-cyan-300" />
                          Download MP3 (for Hedra / HeyGen)
                        </a>
                      </div>
                    )}
                    {ttsError && (
                      <div className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg p-2 flex gap-1.5 items-start min-w-0">
                        <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />
                        <span className="min-w-0 break-words leading-snug">{ttsError}</span>
                      </div>
                    )}
                  </div>
                )}

                {speech.source === 'clone-voice' && (() => {
                  const sample = speech.voiceSample;
                  const matchedPersona = sample
                    ? getVoicePersona(sample.analysis.estimatedPersona)
                    : null;
                  const resolved = sample
                    ? resolveSpeechVoice(
                        voices,
                        '',
                        sample.analysis.estimatedPersona,
                        speech.language,
                        speech.script
                      )
                    : null;
                  const hasElevenKey =
                    serverStatus.elevenlabs || Boolean(cloudKeys.elevenlabsKey.trim());

                  return (
                    <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/[0.04] p-3 space-y-3">
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-fuchsia-200 flex items-center gap-1.5">
                          <AudioLines className="w-3.5 h-3.5" />
                          Analyze Short Voice Recording
                        </div>
                        <p className="text-[10px] text-zinc-400 leading-snug">
                          Upload or record a short clear clip (5–30s) of your voice. We analyze its pitch, tone & pace to speak your sentence.
                        </p>
                      </div>

                      <input
                        ref={cloneFileInputRef}
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          handleCloneFileUpload(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => cloneFileInputRef.current?.click()}
                          disabled={cloneAnalyzing || cloneRecording}
                          className="py-2 px-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-[11px] text-zinc-100 font-medium flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-fuchsia-400" />
                          Upload Sample
                        </button>

                        {!cloneRecording ? (
                          <button
                            type="button"
                            onClick={startCloneSampleRecording}
                            disabled={cloneAnalyzing}
                            className="py-2 px-2 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-medium flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            Record 5–30s
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={stopCloneSampleRecording}
                            className="py-2 px-2 rounded-lg bg-rose-500/25 border border-rose-400 text-rose-100 text-[11px] font-semibold flex items-center justify-center gap-1 animate-pulse cursor-pointer"
                          >
                            <Square className="w-3 h-3 fill-current" />
                            Stop ({cloneRecordSeconds}s)
                          </button>
                        )}
                      </div>

                      {cloneAnalyzing && (
                        <div className="flex items-center justify-center gap-2 py-2 text-[11px] text-fuchsia-200">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Analyzing pitch, tone & speaking pace...
                        </div>
                      )}

                      {sample && matchedPersona && (
                        <div className="space-y-2.5 pt-2 border-t border-white/10">
                          {/* Sample header + mini waveform */}
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={togglePlayCloneSample}
                              className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[10px] text-zinc-100 flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              {clonePlayingSample ? (
                                <Square className="w-2.5 h-2.5 fill-current" />
                              ) : (
                                <Play className="w-2.5 h-2.5 fill-current" />
                              )}
                              {clonePlayingSample ? 'Stop' : 'Play'}
                            </button>
                            <div className="min-w-0 flex-1 text-[10px] text-zinc-300 truncate">
                              {sample.fileName} ({sample.analysis.durationSec}s)
                            </div>
                            <button
                              type="button"
                              onClick={handleClearVoiceSample}
                              title="Remove sample"
                              className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="h-9 flex items-end gap-[2px] px-1.5 py-1 rounded-lg bg-black/35 border border-white/10">
                            {sample.analysis.waveform.map((v, i) => (
                              <div
                                key={i}
                                className="flex-1 rounded-full bg-gradient-to-t from-fuchsia-500/70 to-violet-300/90"
                                style={{ height: `${Math.max(14, Math.round(v * 100))}%` }}
                              />
                            ))}
                          </div>

                          {/* Acoustic stats */}
                          <div className="grid grid-cols-3 gap-1.5 text-center">
                            <div className="rounded-lg bg-white/[0.04] border border-white/10 py-1.5 px-1">
                              <div className="text-[9px] text-zinc-400">Pitch</div>
                              <div className="text-[11px] font-semibold text-fuchsia-200">
                                {sample.analysis.medianPitchHz} Hz
                              </div>
                            </div>
                            <div className="rounded-lg bg-white/[0.04] border border-white/10 py-1.5 px-1">
                              <div className="text-[9px] text-zinc-400">Tone</div>
                              <div className="text-[10px] font-semibold text-zinc-100 truncate">
                                {sample.analysis.toneLabel}
                              </div>
                            </div>
                            <div className="rounded-lg bg-white/[0.04] border border-white/10 py-1.5 px-1">
                              <div className="text-[9px] text-zinc-400">Pace</div>
                              <div className="text-[11px] font-semibold text-zinc-100">
                                {sample.analysis.paceLabel}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-lg bg-white/[0.03] border border-white/10 px-2.5 py-1.5 text-[10px] space-y-0.5">
                            <div className="text-zinc-200 font-medium">
                              Matched: {matchedPersona.emoji} {matchedPersona.label} · Pitch{' '}
                              {sample.analysis.suggestedPitch.toFixed(2)} ·{' '}
                              {sample.analysis.suggestedRate.toFixed(2)}x
                            </div>
                            {resolved?.voice && (
                              <div className="text-zinc-400 truncate">
                                Browser voice: {resolved.voice.name} ({resolved.voice.lang})
                              </div>
                            )}
                          </div>

                          {/* Action buttons */}
                          <button
                            type="button"
                            onClick={handleSpeakWithLocalClone}
                            className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            Speak Sentence (Free Voice Match)
                          </button>

                          <button
                            type="button"
                            onClick={handleCloneAndSpeakElevenLabs}
                            disabled={cloneAiLoading}
                            className="w-full py-2 rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-55 cursor-pointer"
                          >
                            {cloneAiLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            {sample.clonedVoiceId
                              ? 'Regenerate Real Cloned Voice (MP3)'
                              : 'Clone Exact Voice & Speak (ElevenLabs AI)'}
                          </button>

                          {!hasElevenKey && (
                            <div className="flex items-center justify-between gap-2 text-[10px] text-amber-200/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2 py-1.5">
                              <span className="leading-snug">
                                Free mode matches pitch/tone/pace only. Add an ElevenLabs key for exact voice cloning + MP3 export.
                              </span>
                              <button
                                type="button"
                                onClick={onOpenSettings}
                                className="shrink-0 underline text-amber-300 hover:text-amber-200 cursor-pointer"
                              >
                                Key
                              </button>
                            </div>
                          )}

                          {speech.audioUrl && speech.audioFileName && (
                            <div className="text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Exportable MP3 ready: {speech.audioFileName}</span>
                            </div>
                          )}

                          {cloneAiStatus && !cloneError && (
                            <div className="text-[10px] text-cyan-200 bg-cyan-500/10 border border-cyan-500/25 rounded-lg px-2 py-1.5">
                              {cloneAiStatus}
                            </div>
                          )}
                        </div>
                      )}

                      {cloneError && (
                        <div className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2 py-1.5 flex gap-1.5 items-start">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{cloneError}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Soft Background Music Mixer */}
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-fuchsia-400" />
                      Soft Background Music
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      {Math.round(bgMusic.volume * 100)}%
                    </span>
                  </div>
                  <select
                    value={bgMusic.preset}
                    onChange={(e) =>
                      onUpdateBgMusic({ preset: e.target.value as MusicPreset })
                    }
                    className="w-full bg-zinc-900 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200"
                  >
                    {Object.entries(MUSIC_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {bgMusic.preset === 'custom' && (
                    <div>
                      <input
                        ref={musicInputRef}
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          onUpdateBgMusic({
                            preset: 'custom',
                            customUrl: URL.createObjectURL(file),
                            customFileName: file.name,
                          });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => musicInputRef.current?.click()}
                        className="w-full py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[10px] text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3 h-3 text-fuchsia-400" />
                        {bgMusic.customFileName || 'Upload Music MP3 / WAV'}
                      </button>
                    </div>
                  )}
                  {bgMusic.preset !== 'none' && (
                    <input
                      type="range"
                      min={0}
                      max={0.6}
                      step={0.02}
                      value={bgMusic.volume}
                      onChange={(e) =>
                        onUpdateBgMusic({ volume: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  )}
                </div>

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
