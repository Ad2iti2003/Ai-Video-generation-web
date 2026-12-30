import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Crosshair,
} from 'lucide-react';
import type {
  AspectRatio,
  BackgroundMusicSettings,
  CharacterConfig,
  CloudApiKeys,
  RenderEngine,
  SceneItem,
  ServerProviderStatus,
  SpeechSettings,
  StudioMode,
  VoicePersonaId,
  VoiceSource,
} from './types/studio';
import { ASPECT_DIMENSIONS } from './types/studio';
import {
  SAMPLE_AVATARS,
  SAMPLE_STORY_SCENES,
  type SampleAvatar,
} from './assets/samples';
import { parseActionPrompt } from './utils/promptParser';
import {
  detectScriptLanguage,
  getLanguageBcp47,
  getSampleTextForPersona,
  getVoicePersona,
  resolveSpeechVoice,
} from './utils/voicePersonas';
import {
  renderSceneFrame,
  renderTransition,
  type ImageRect,
} from './engine/renderer';
import {
  AudioLipSyncController,
  computeSimulatedMouthOpen,
  measureAudioDuration,
} from './engine/audioLipSync';
import { BackgroundMusicEngine } from './engine/backgroundMusic';
import { sanitizeSpeechText } from './utils/textUtils';
import { checkApiHealth, convertVideoToSocialMp4 } from './engine/api';
import { EngineBadge, Header } from './components/Header';
import { LeftPanel } from './components/LeftPanel';
import { RightPanel } from './components/RightPanel';
import { Timeline } from './components/Timeline';
import { ExportModal } from './components/ExportModal';
import { SettingsModal } from './components/SettingsModal';

const TRANSITION_DURATION = 0.7; // seconds

export default function App() {
  const defaultAvatar = SAMPLE_AVATARS[0];

  // Studio Core State
  const [mode, setMode] = useState<StudioMode>('character');
  const [engine, setEngine] = useState<RenderEngine>('local');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [rightTab, setRightTab] = useState<'voice' | 'style' | 'cloud'>('voice');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Character Mode State
  const [character, setCharacter] = useState<CharacterConfig>({
    name: defaultAvatar.name,
    imageUrl: defaultAvatar.imageUrl,
    prompt: defaultAvatar.defaultPrompt,
    duration: 6,
    motion: 'talking-bob',
    motionIntensity: 0.8,
    particles: 'sparkles',
    bgStyle: 'violet-aura',
    vignette: true,
    colorGrade: 'natural',
    fitMode: 'contain',
  });
  const [lastPromptSummary, setLastPromptSummary] = useState(
    'Loaded sample character "Nova" — edit the prompt, drag the mouth pin, or upload your own avatar!'
  );

  // Storyboard Mode State
  const [scenes, setScenes] = useState<SceneItem[]>(SAMPLE_STORY_SCENES);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(
    SAMPLE_STORY_SCENES[0].id
  );

  // Speech & Talking Rig State
  const [speech, setSpeech] = useState<SpeechSettings>({
    enabled: true,
    source: 'browser-tts',
    persona: 'adult-woman',
    language: 'auto',
    script: defaultAvatar.defaultScript,
    voiceURI: '',
    pitch: 1.05,
    rate: 1.0,
    audioUrl: null,
    audioFileName: null,
    audioDuration: null,
    elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    voiceSample: null,
    captions: {
      enabled: true,
      style: 'bold-pop',
      position: 'bottom',
      fontSize: 42,
      accentColor: '#fde047',
      karaokeHighlight: true,
    },
    mouthRig: {
      enabled: true,
      x: defaultAvatar.mouthPos.x,
      y: defaultAvatar.mouthPos.y,
      scale: defaultAvatar.mouthPos.scale,
      rotation: 0,
      style: 'cartoon',
      lipColor: defaultAvatar.lipColor,
      insideColor: defaultAvatar.insideColor,
      tongueColor: '#fb7185',
      showTeeth: true,
      skinBlendOpacity: 0,
      headBobAmount: 0.7,
      showSoundWaves: true,
    },
  });

  // Playback State
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [editMouthMode, setEditMouthMode] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Cloud & Export State
  const [cloudKeys, setCloudKeys] = useState<CloudApiKeys>({
    falKey: '',
    replicateKey: '',
    elevenlabsKey: '',
    didKey: '',
  });
  const [serverStatus, setServerStatus] = useState<ServerProviderStatus>({
    online: false,
    fal: false,
    replicate: false,
    elevenlabs: false,
    did: false,
  });
  const [aiResult, setAiResult] = useState<{ url: string; label: string } | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStage, setExportStage] = useState<'rendering' | 'converting'>('rendering');
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedExt, setExportedExt] = useState<'mp4' | 'webm'>('mp4');
  const [exportError, setExportError] = useState<string | null>(null);
  const cancelExportRef = useRef(false);

  const [bgMusic, setBgMusic] = useState<BackgroundMusicSettings>({
    preset: 'none',
    volume: 0.14,
    customUrl: null,
    customFileName: null,
  });

  // Canvas & Engine Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenARef = useRef<HTMLCanvasElement | null>(null);
  const offscreenBRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const lastImageRectRef = useRef<ImageRect | null>(null);
  const audioCtrlRef = useRef<AudioLipSyncController | null>(null);
  const bgMusicRef = useRef<BackgroundMusicEngine | null>(null);
  const isDraggingMouthRef = useRef(false);
  const lastSpokenKeyRef = useRef<string>('');
  const currentTimeRef = useRef(0);
  const isPlayingRef = useRef(false);

  if (!audioCtrlRef.current && typeof window !== 'undefined') {
    audioCtrlRef.current = new AudioLipSyncController();
  }
  if (!bgMusicRef.current && typeof window !== 'undefined') {
    bgMusicRef.current = new BackgroundMusicEngine();
  }

  // Derived Duration
  const totalDuration = useMemo(() => {
    if (mode === 'character') return character.duration;
    return Math.max(
      1,
      scenes.reduce((sum, s) => sum + s.duration, 0)
    );
  }, [mode, character.duration, scenes]);

  // Keep refs fresh
  currentTimeRef.current = currentTime;
  isPlayingRef.current = isPlaying;

  // Image Loader with Cache
  const getOrLoadImage = useCallback((url: string): HTMLImageElement | null => {
    if (!url) return null;
    const cached = imageCacheRef.current.get(url);
    if (cached) return cached;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imageCacheRef.current.set(url, img);
    return img;
  }, []);

  // Refresh Backend Provider Status
  const refreshServerStatus = useCallback(async () => {
    const status = await checkApiHealth(cloudKeys);
    setServerStatus(status);
  }, [cloudKeys]);

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const syncVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  // Preload active images
  useEffect(() => {
    getOrLoadImage(character.imageUrl);
    scenes.forEach((s) => getOrLoadImage(s.imageUrl));
  }, [character.imageUrl, scenes, getOrLoadImage]);

  // Attach uploaded/generated audio when changed
  useEffect(() => {
    audioCtrlRef.current?.attachAudioUrl(speech.audioUrl);
  }, [speech.audioUrl]);

  useEffect(() => {
    audioCtrlRef.current?.setMuted(muted);
    if (muted) bgMusicRef.current?.stop();
  }, [muted]);

  useEffect(() => {
    bgMusicRef.current?.setVolume(bgMusic.volume);
  }, [bgMusic.volume]);

  const startMusicIfEnabled = useCallback(() => {
    if (bgMusic.preset === 'none' || muted) return;
    const out = audioCtrlRef.current?.getMusicOutput();
    if (!out || !bgMusicRef.current) return;
    bgMusicRef.current.attachContext(out.ctx, out.node);
    bgMusicRef.current.start(bgMusic.preset, bgMusic.customUrl, bgMusic.volume, muted);
  }, [bgMusic.preset, bgMusic.customUrl, bgMusic.volume, muted]);

  // Stop speech cleanly
  const stopAllSpeech = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    audioCtrlRef.current?.stopAudio();
    bgMusicRef.current?.stop();
    lastSpokenKeyRef.current = '';
  }, []);

  const handleAudioTrackReady = useCallback(
    (source: VoiceSource, url: string, fileName: string) => {
      setSpeech((prev) => ({
        ...prev,
        enabled: true,
        source,
        audioUrl: url,
        audioFileName: fileName,
      }));
      void measureAudioDuration(url).then((dur) => {
        if (!dur) return;
        const rounded = Math.min(180, Math.max(2, Math.ceil(dur * 2) / 2));
        setSpeech((prev) =>
          prev.audioUrl === url ? { ...prev, audioDuration: dur } : prev
        );
        if (mode === 'character') {
          setCharacter((prev) => ({ ...prev, duration: rounded }));
        }
      });
    },
    [mode]
  );

  const handleApplyReelPreset = useCallback(() => {
    stopAllSpeech();
    setAspectRatio('9:16');
    setCharacter((prev) => ({
      ...prev,
      fitMode: 'cover',
      motion: 'talking-bob',
      motionIntensity: 0.7,
      particles: 'sparkles',
      vignette: true,
    }));
    setSpeech((prev) => ({
      ...prev,
      enabled: true,
      captions: {
        ...prev.captions,
        enabled: true,
        style: 'bold-pop',
        position: 'bottom',
        fontSize: 44,
        accentColor: '#fde047',
        karaokeHighlight: true,
      },
      // Disable cartoon overlay mouth by default so illustrated characters keep their natural face
      mouthRig: {
        ...prev.mouthRig,
        enabled: false,
        headBobAmount: 0.55,
      },
    }));
    setBgMusic((prev) => ({
      ...prev,
      preset: prev.preset === 'none' ? 'warm-acoustic' : prev.preset,
      volume: prev.volume || 0.14,
    }));
    setRightTab('voice');
    setLastPromptSummary(
      '9:16 Reel preset ready (1080×1920): full-frame portrait, bold captions, soft music, natural motion.'
    );
  }, [stopAllSpeech]);

  const speakBrowserText = useCallback(
    (
      text: string,
      overrides?: {
        personaId?: VoicePersonaId;
        voiceURI?: string;
        pitch?: number;
        rate?: number;
        language?: string;
        forceUnmuted?: boolean;
      }
    ) => {
      if ((!overrides?.forceUnmuted && muted) || !text.trim() || !('speechSynthesis' in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const voices = availableVoices.length ? availableVoices : window.speechSynthesis.getVoices();
      const personaId = overrides?.personaId ?? speech.persona;
      const persona = getVoicePersona(personaId);
      const voiceURI = overrides?.voiceURI ?? speech.voiceURI;
      const language = overrides?.language ?? speech.language;
      const resolved = resolveSpeechVoice(voices, voiceURI, personaId, language, text);

      const utt = new SpeechSynthesisUtterance(sanitizeSpeechText(text));
      if (resolved.voice) {
        utt.voice = resolved.voice;
        utt.lang = resolved.voice.lang;
      } else {
        utt.lang = getLanguageBcp47(resolved.targetLang);
      }
      utt.pitch = overrides?.pitch ?? (overrides?.personaId ? persona.pitch : speech.pitch);
      utt.rate = overrides?.rate ?? (overrides?.personaId ? persona.rate : speech.rate);
      window.speechSynthesis.speak(utt);
    },
    [availableVoices, muted, speech.persona, speech.voiceURI, speech.language, speech.pitch, speech.rate]
  );

  const handleSelectPersona = useCallback((personaId: VoicePersonaId) => {
    const persona = getVoicePersona(personaId);
    lastSpokenKeyRef.current = '';
    setSpeech((prev) => ({
      ...prev,
      enabled: true,
      persona: personaId,
      pitch: persona.pitch,
      rate: persona.rate,
      voiceURI: '',
      elevenVoiceId: persona.elevenVoiceId,
    }));
  }, []);

  const handlePreviewPersona = useCallback(
    (personaId: VoicePersonaId) => {
      const persona = getVoicePersona(personaId);
      const trimmed = speech.script.trim();
      const targetLang =
        speech.language && speech.language !== 'auto'
          ? speech.language
          : detectScriptLanguage(trimmed);
      const sampleText = trimmed
        ? trimmed.slice(0, 140)
        : getSampleTextForPersona(personaId, targetLang);
      speakBrowserText(sampleText, {
        personaId,
        voiceURI: '',
        pitch: persona.pitch,
        rate: persona.rate,
        language: speech.language,
        forceUnmuted: true,
      });
    },
    [speech.script, speech.language, speakBrowserText]
  );

  const handleUsePromptAsScript = useCallback((scriptText: string) => {
    const cleaned = scriptText.trim();
    if (!cleaned) return;
    lastSpokenKeyRef.current = '';
    setSpeech((prev) => ({
      ...prev,
      enabled: true,
      script: cleaned,
    }));
    setRightTab('voice');
  }, []);

  // Determine scene & local progress at any timestamp
  const resolveStoryboardAtTime = useCallback(
    (t: number) => {
      let elapsed = 0;
      for (let i = 0; i < scenes.length; i++) {
        const s = scenes[i];
        const end = elapsed + s.duration;
        if (t < end || i === scenes.length - 1) {
          const localTime = Math.max(0, t - elapsed);
          const progress = Math.min(1, localTime / Math.max(0.1, s.duration));
          const inTransition = i > 0 && localTime < TRANSITION_DURATION;
          const transitionT = inTransition
            ? Math.min(1, localTime / TRANSITION_DURATION)
            : 1;
          return {
            index: i,
            scene: s,
            prevScene: i > 0 ? scenes[i - 1] : null,
            localTime,
            progress,
            inTransition,
            transitionT,
          };
        }
        elapsed = end;
      }
      return null;
    },
    [scenes]
  );

  // Derived audio/TTS mode helpers (clone-voice uses MP3 track when cloned, else analyzed local TTS)
  const usesAudioTrack =
    speech.enabled &&
    Boolean(speech.audioUrl) &&
    speech.source !== 'browser-tts';
  const usesBrowserTts =
    speech.enabled &&
    (speech.source === 'browser-tts' || (speech.source === 'clone-voice' && !speech.audioUrl));

  // Core Frame Renderer (reusable for live preview AND export!)
  const drawFrameAt = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      t: number,
      isSpeakingNow: boolean,
      mouthAmplitudeOverride?: number
    ) => {
      const hasAudioEl = usesAudioTrack;

      if (mode === 'character') {
        const progress = Math.min(1, t / Math.max(0.1, character.duration));
        const captionProgress =
          hasAudioEl && speech.audioDuration
            ? Math.min(1, t / Math.max(0.1, speech.audioDuration))
            : progress;
        const liveAmp =
          mouthAmplitudeOverride !== undefined
            ? mouthAmplitudeOverride
            : speech.enabled
            ? hasAudioEl && isSpeakingNow
              ? audioCtrlRef.current?.getAmplitude() ?? 0
              : computeSimulatedMouthOpen(speech.script, t, isSpeakingNow)
            : 0;

        const rect = renderSceneFrame(ctx, w, h, {
          image: getOrLoadImage(character.imageUrl),
          motion: character.motion,
          motionIntensity: character.motionIntensity,
          particles: character.particles,
          bgStyle: character.bgStyle,
          vignette: character.vignette,
          colorGrade: character.colorGrade,
          fitMode: character.fitMode,
          sceneProgress: progress,
          globalTime: t,
          mouthRig: speech.enabled ? speech.mouthRig : undefined,
          mouthOpen: liveAmp,
          speechText: speech.script,
          speechProgress: captionProgress,
          caption: speech.captions,
          captionText: speech.enabled ? speech.script : '',
          isTalking: isSpeakingNow && liveAmp > 0.08,
        });
        return rect;
      }

      // Storyboard mode
      const info = resolveStoryboardAtTime(t);
      if (!info) return null;

      const captionText = info.scene.caption || info.scene.speechLine;
      const liveAmp =
        mouthAmplitudeOverride !== undefined
          ? mouthAmplitudeOverride
          : speech.enabled && hasAudioEl && isSpeakingNow
          ? audioCtrlRef.current?.getAmplitude() ?? 0
          : 0;

      if (!info.inTransition || !info.prevScene || info.scene.transition === 'none') {
        return renderSceneFrame(ctx, w, h, {
          image: getOrLoadImage(info.scene.imageUrl),
          motion: info.scene.motion,
          motionIntensity: info.scene.motionIntensity,
          particles: info.scene.particles,
          bgStyle: info.scene.bgStyle,
          vignette: true,
          colorGrade: 'natural',
          fitMode: 'cover',
          sceneProgress: info.progress,
          globalTime: t,
          mouthOpen: liveAmp,
          speechProgress: info.progress,
          caption: speech.captions,
          captionText: captionText,
          isTalking: isSpeakingNow,
        });
      }

      // Transition blend using offscreen canvases
      if (!offscreenARef.current) offscreenARef.current = document.createElement('canvas');
      if (!offscreenBRef.current) offscreenBRef.current = document.createElement('canvas');
      const ca = offscreenARef.current;
      const cb = offscreenBRef.current;
      if (ca.width !== w || ca.height !== h) {
        ca.width = w;
        ca.height = h;
      }
      if (cb.width !== w || cb.height !== h) {
        cb.width = w;
        cb.height = h;
      }
      const ctxA = ca.getContext('2d');
      const ctxB = cb.getContext('2d');
      if (!ctxA || !ctxB) return null;

      renderSceneFrame(ctxA, w, h, {
        image: getOrLoadImage(info.prevScene.imageUrl),
        motion: info.prevScene.motion,
        motionIntensity: info.prevScene.motionIntensity,
        particles: info.prevScene.particles,
        bgStyle: info.prevScene.bgStyle,
        vignette: true,
        colorGrade: 'natural',
        fitMode: 'cover',
        sceneProgress: 1,
        globalTime: t,
        caption: speech.captions,
        captionText: info.prevScene.caption || info.prevScene.speechLine,
      });

      const rect = renderSceneFrame(ctxB, w, h, {
        image: getOrLoadImage(info.scene.imageUrl),
        motion: info.scene.motion,
        motionIntensity: info.scene.motionIntensity,
        particles: info.scene.particles,
        bgStyle: info.scene.bgStyle,
        vignette: true,
        colorGrade: 'natural',
        fitMode: 'cover',
        sceneProgress: info.progress,
        globalTime: t,
        caption: speech.captions,
        captionText: captionText,
      });

      renderTransition(ctx, w, h, ca, cb, info.scene.transition, info.transitionT);
      return rect;
    },
    [mode, character, speech, usesAudioTrack, getOrLoadImage, resolveStoryboardAtTime]
  );

  // Main 60fps preview animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loopFrame = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      let t = currentTimeRef.current;

      if (isPlayingRef.current && !isExporting) {
        t += dt;
        if (t >= totalDuration) {
          if (loop) {
            t = 0;
            lastSpokenKeyRef.current = '';
            if (usesAudioTrack && speech.audioUrl) {
              void audioCtrlRef.current?.playAudioFrom(speech.audioUrl, 0, muted);
            }
          } else {
            t = totalDuration;
            setIsPlaying(false);
            stopAllSpeech();
          }
        }
        currentTimeRef.current = t;
        setCurrentTime(t);

        // Trigger Browser TTS cleanly when entering clip/scene
        if (usesBrowserTts && !muted) {
          if (mode === 'character') {
            const key = `char:${speech.script}`;
            if (lastSpokenKeyRef.current !== key) {
              lastSpokenKeyRef.current = key;
              speakBrowserText(speech.script);
            }
          } else {
            const info = resolveStoryboardAtTime(t);
            if (info) {
              const key = `scene:${info.scene.id}:${info.scene.speechLine}`;
              if (lastSpokenKeyRef.current !== key && info.scene.speechLine.trim()) {
                lastSpokenKeyRef.current = key;
                speakBrowserText(info.scene.speechLine);
              }
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const isSpeakingNow =
            speech.enabled && (isPlayingRef.current || editMouthMode);
          const rect = drawFrameAt(
            ctx,
            canvas.width,
            canvas.height,
            t,
            isSpeakingNow
          );
          if (rect) lastImageRectRef.current = rect;
        }
      }

      rafId = requestAnimationFrame(loopFrame);
    };

    rafId = requestAnimationFrame(loopFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    totalDuration,
    loop,
    muted,
    mode,
    speech.enabled,
    speech.source,
    speech.audioUrl,
    speech.script,
    usesAudioTrack,
    usesBrowserTts,
    editMouthMode,
    isExporting,
    drawFrameAt,
    resolveStoryboardAtTime,
    speakBrowserText,
    stopAllSpeech,
  ]);

  // Play / Pause Handler
  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopAllSpeech();
      return;
    }
    const restartAt = currentTime >= totalDuration - 0.05 ? 0 : currentTime;
    setCurrentTime(restartAt);
    currentTimeRef.current = restartAt;
    lastSpokenKeyRef.current = '';
    setIsPlaying(true);
    startMusicIfEnabled();
    if (usesAudioTrack && speech.audioUrl) {
      void audioCtrlRef.current?.playAudioFrom(speech.audioUrl, restartAt, muted);
    }
  };

  const handleRestart = () => {
    stopAllSpeech();
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setIsPlaying(true);
    startMusicIfEnabled();
    if (usesAudioTrack && speech.audioUrl) {
      void audioCtrlRef.current?.playAudioFrom(speech.audioUrl, 0, muted);
    }
  };

  const handleSeek = (t: number) => {
    const clamped = Math.max(0, Math.min(totalDuration, t));
    setCurrentTime(clamped);
    currentTimeRef.current = clamped;
    lastSpokenKeyRef.current = '';
    if (isPlaying && usesAudioTrack && speech.audioUrl) {
      void audioCtrlRef.current?.playAudioFrom(speech.audioUrl, clamped, muted);
    }
  };

  // Spacebar play/pause shortcut (skip inside inputs/textareas)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Stop speech when switching modes
  const handleModeChange = (nextMode: StudioMode) => {
    stopAllSpeech();
    setIsPlaying(false);
    setCurrentTime(0);
    setMode(nextMode);
    setEditMouthMode(false);
  };

  // Prompt parser apply
  const handleApplyPrompt = (promptText: string) => {
    const parsed = parseActionPrompt(promptText);
    setCharacter((prev) => ({
      ...prev,
      motion: parsed.motion,
      particles: parsed.particles,
      ...(parsed.bgStyle ? { bgStyle: parsed.bgStyle } : {}),
      ...(parsed.colorGrade ? { colorGrade: parsed.colorGrade } : {}),
    }));
    setLastPromptSummary(parsed.summary);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleSelectSampleAvatar = (av: SampleAvatar) => {
    stopAllSpeech();
    setCharacter((prev) => ({
      ...prev,
      name: av.name,
      imageUrl: av.imageUrl,
      prompt: av.defaultPrompt,
    }));
    setSpeech((prev) => ({
      ...prev,
      script: av.defaultScript,
      mouthRig: {
        ...prev.mouthRig,
        x: av.mouthPos.x,
        y: av.mouthPos.y,
        scale: av.mouthPos.scale,
        lipColor: av.lipColor,
        insideColor: av.insideColor,
      },
    }));
    handleApplyPrompt(av.defaultPrompt);
  };

  // Storyboard helpers
  const handleAddImages = (files: FileList) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) return;
    const motions: SceneItem['motion'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left', 'float'];
    const transitions: SceneItem['transition'][] = ['crossfade', 'slide-left', 'zoom-fade', 'wipe'];
    const created: SceneItem[] = [];

    let loaded = 0;
    list.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          created.push({
            id: `scene-${Date.now()}-${idx}`,
            name: file.name.replace(/\.[^.]+$/, ''),
            imageUrl: reader.result,
            duration: 3.5,
            motion: motions[idx % motions.length],
            motionIntensity: 0.7,
            transition: transitions[idx % transitions.length],
            particles: 'none',
            caption: '',
            speechLine: '',
            bgStyle: 'blur-fill',
          });
        }
        loaded++;
        if (loaded === list.length && created.length > 0) {
          setScenes((prev) => [...prev, ...created]);
          setActiveSceneId(created[0].id);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleUpdateScene = (id: string, patch: Partial<SceneItem>) => {
    setScenes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleDeleteScene = (id: string) => {
    setScenes((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((s) => s.id !== id);
      if (activeSceneId === id) setActiveSceneId(next[0].id);
      return next;
    });
  };

  const handleDuplicateScene = (id: string) => {
    setScenes((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const copy: SceneItem = {
        ...prev[idx],
        id: `scene-${Date.now()}`,
        name: `${prev[idx].name} (Copy)`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      setActiveSceneId(copy.id);
      return next;
    });
  };

  const handleMoveScene = (id: string, direction: 'up' | 'down') => {
    setScenes((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  // Interactive Mouth Rig Drag on Canvas
  const updateMouthFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const rect = lastImageRectRef.current;
    if (!canvas || !rect) return;
    const bounds = canvas.getBoundingClientRect();
    const cx = ((clientX - bounds.left) / bounds.width) * canvas.width;
    const cy = ((clientY - bounds.top) / bounds.height) * canvas.height;
    const nx = Math.max(0.05, Math.min(0.95, (cx - rect.x) / rect.w));
    const ny = Math.max(0.05, Math.min(0.95, (cy - rect.y) / rect.h));
    setSpeech((prev) => ({
      ...prev,
      mouthRig: { ...prev.mouthRig, x: nx, y: ny },
    }));
  };

  // WebM Video Exporter
  const handleStartExport = async ({
    resolution,
    fps,
  }: {
    resolution: '720p' | '1080p';
    fps: 30 | 60;
  }) => {
    setExportError(null);
    setExportedUrl(null);
    setExportProgress(0);
    setExportStage('rendering');
    setIsExporting(true);
    setIsPlaying(false);
    stopAllSpeech();
    cancelExportRef.current = false;

    try {
      const base = ASPECT_DIMENSIONS[aspectRatio];
      const scale = resolution === '1080p' ? 1.5 : 1;
      const outW = Math.round(base.w * scale);
      const outH = Math.round(base.h * scale);

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = outW;
      exportCanvas.height = outH;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) throw new Error('Unable to create export canvas context.');

      const videoStream = exportCanvas.captureStream(fps);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      const useAudioTrack = usesAudioTrack;
      const includeMusic = bgMusic.preset !== 'none';
      if ((useAudioTrack || includeMusic) && audioCtrlRef.current) {
        const audioStream = audioCtrlRef.current.getRecordingStream(includeMusic);
        if (audioStream) {
          audioStream.getAudioTracks().forEach((tr) => tracks.push(tr));
        }
        if (includeMusic) {
          const out = audioCtrlRef.current.getMusicOutput();
          if (out && bgMusicRef.current) {
            bgMusicRef.current.attachContext(out.ctx, out.node);
            bgMusicRef.current.start(bgMusic.preset, bgMusic.customUrl, bgMusic.volume, false);
          }
        }
        if (useAudioTrack && speech.audioUrl) {
          await audioCtrlRef.current.playAudioFrom(speech.audioUrl, 0, false);
        }
      }

      const combinedStream = new MediaStream(tracks);
      const candidates = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm',
      ];
      const mimeType =
        candidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: resolution === '1080p' ? 6_000_000 : 3_500_000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        recorder.onerror = () => reject(new Error('MediaRecorder error while exporting.'));
      });

      recorder.start(100);

      const startWall = performance.now();
      const durationMs = totalDuration * 1000;

      await new Promise<void>((resolve) => {
        const tick = () => {
          if (cancelExportRef.current) {
            resolve();
            return;
          }
          const elapsedMs = performance.now() - startWall;
          const t = Math.min(totalDuration, elapsedMs / 1000);
          drawFrameAt(ctx, outW, outH, t, speech.enabled);
          setExportProgress(Math.min(1, elapsedMs / durationMs));
          if (elapsedMs >= durationMs) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      audioCtrlRef.current?.stopAudio();
      bgMusicRef.current?.stop();
      recorder.stop();

      if (cancelExportRef.current) {
        setIsExporting(false);
        return;
      }

      const rawBlob = await donePromise;
      const rawExt: 'mp4' | 'webm' = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';

      let finalBlob = rawBlob;
      let finalExt: 'mp4' | 'webm' = rawExt;

      // Transcode via local FFmpeg to universal H.264 (yuv420p) + AAC stereo MP4
      // so Instagram Reels & YouTube Shorts accept the file directly
      try {
        setExportStage('converting');
        setExportProgress(0.98);
        finalBlob = await convertVideoToSocialMp4(rawBlob, { fps, ext: rawExt });
        finalExt = 'mp4';
      } catch (convErr) {
        const msg =
          convErr instanceof Error ? convErr.message : 'MP4 conversion unavailable.';
        setExportError(
          `Saved raw .${rawExt} fallback because MP4 conversion failed: ${msg}`
        );
      }

      setExportedExt(finalExt);
      const url = URL.createObjectURL(finalBlob);
      setExportedUrl(url);
      setExportProgress(1);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportStage('rendering');
      setIsExporting(false);
    }
  };

  const dims = ASPECT_DIMENSIONS[aspectRatio];

  // Mouth overlay indicator coords in % relative to canvas box
  const mouthHandleStyle = useMemo(() => {
    const rect = lastImageRectRef.current;
    if (!rect || mode !== 'character' || !editMouthMode) return null;
    const leftPct = ((rect.x + speech.mouthRig.x * rect.w) / dims.w) * 100;
    const topPct = ((rect.y + speech.mouthRig.y * rect.h) / dims.h) * 100;
    return { left: `${leftPct}%`, top: `${topPct}%` };
  }, [editMouthMode, mode, speech.mouthRig.x, speech.mouthRig.y, dims.w, dims.h, currentTime]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#09090d] text-zinc-100 overflow-hidden">
      {/* Top Studio Header */}
      <Header
        mode={mode}
        onModeChange={handleModeChange}
        engine={engine}
        onEngineChange={(next) => {
          setEngine(next);
          if (next === 'cloud') setRightTab('cloud');
        }}
        aspectRatio={aspectRatio}
        onAspectRatioChange={setAspectRatio}
        serverStatus={serverStatus}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => {
          setExportedUrl(null);
          setExportError(null);
          setExportOpen(true);
        }}
        totalDuration={totalDuration}
      />

      {/* Main Studio Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Panel */}
        <LeftPanel
          mode={mode}
          character={character}
          onUpdateCharacter={(patch) => setCharacter((p) => ({ ...p, ...patch }))}
          onSelectSampleAvatar={handleSelectSampleAvatar}
          onApplyPrompt={handleApplyPrompt}
          onUsePromptAsScript={handleUsePromptAsScript}
          onApplyReelPreset={handleApplyReelPreset}
          lastPromptSummary={lastPromptSummary}
          scenes={scenes}
          activeSceneId={activeSceneId}
          onSelectScene={(id) => {
            setActiveSceneId(id);
            const idx = scenes.findIndex((s) => s.id === id);
            if (idx >= 0) {
              const start = scenes.slice(0, idx).reduce((sum, s) => sum + s.duration, 0);
              handleSeek(start + 0.05);
            }
          }}
          onAddImages={handleAddImages}
          onUpdateScene={handleUpdateScene}
          onDeleteScene={handleDeleteScene}
          onDuplicateScene={handleDuplicateScene}
          onMoveScene={handleMoveScene}
          onLoadDemoStory={() => {
            setScenes(SAMPLE_STORY_SCENES);
            setActiveSceneId(SAMPLE_STORY_SCENES[0].id);
            handleSeek(0);
          }}
        />

        {/* Center Canvas Stage */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#07070b] studio-grid-bg relative overflow-hidden">
          {/* Subtle Top Stage Info */}
          <div className="h-9 px-4 flex items-center justify-between text-[11px] shrink-0">
            <div className="flex items-center gap-2">
              <EngineBadge engine={engine} />
              <span className="text-zinc-500">
                {dims.w}×{dims.h} • Press <kbd className="px-1 py-0.5 rounded bg-white/10 text-zinc-300 font-mono text-[10px]">Space</kbd> to play
              </span>
            </div>
            {editMouthMode && mode === 'character' && (
              <div className="flex items-center gap-1.5 text-amber-300 bg-amber-500/15 border border-amber-500/35 px-2.5 py-0.5 rounded-full">
                <Crosshair className="w-3 h-3" />
                Click or drag on the avatar's mouth to align
              </div>
            )}
          </div>

          {/* Canvas Preview Frame */}
          <div className="flex-1 min-h-0 flex items-center justify-center px-6 py-2">
            <div
              className="relative max-w-full max-h-full rounded-2xl overflow-hidden shadow-[0_20px_70px_rgba(0,0,0,0.75)] ring-1 ring-white/15 bg-black"
              style={{
                aspectRatio: `${dims.w} / ${dims.h}`,
                height: aspectRatio === '9:16' ? '100%' : undefined,
                width: aspectRatio === '16:9' ? '100%' : undefined,
                maxWidth: aspectRatio === '16:9' ? '920px' : aspectRatio === '1:1' ? '540px' : '380px',
              }}
            >
              <canvas
                ref={canvasRef}
                width={dims.w}
                height={dims.h}
                onPointerDown={(e) => {
                  if (!editMouthMode || mode !== 'character') return;
                  isDraggingMouthRef.current = true;
                  updateMouthFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDraggingMouthRef.current || !editMouthMode) return;
                  updateMouthFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  isDraggingMouthRef.current = false;
                }}
                onPointerLeave={() => {
                  isDraggingMouthRef.current = false;
                }}
                className={`w-full h-full block ${
                  editMouthMode && mode === 'character' ? 'cursor-crosshair' : ''
                }`}
              />

              {/* Visual Draggable Mouth Pin Indicator */}
              {mouthHandleStyle && (
                <div
                  style={mouthHandleStyle}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-amber-400 bg-amber-400/20 shadow-[0_0_16px_rgba(251,191,36,0.7)] flex items-center justify-center"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                </div>
              )}

              {/* Optional AI Cloud Generated Video Overlay */}
              {aiResult && (
                <div className="absolute inset-0 bg-black/95 flex flex-col z-30">
                  <div className="px-3 py-2 flex items-center justify-between border-b border-white/10 text-xs">
                    <span className="font-medium text-cyan-300">{aiResult.label}</span>
                    <div className="flex items-center gap-2">
                      <a
                        href={aiResult.url}
                        download="animvox-ai-video.mp4"
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-medium"
                      >
                        <Download className="w-3 h-3" /> Save
                      </a>
                      <button
                        onClick={() => setAiResult(null)}
                        className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <video
                    src={aiResult.url}
                    controls
                    autoPlay
                    loop
                    className="flex-1 w-full min-h-0 object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Floating Transport Bar */}
          <div className="h-14 shrink-0 flex items-center justify-center gap-3 px-4">
            <div className="flex items-center gap-1.5 bg-[#12121b]/95 border border-white/12 rounded-full px-3 py-1.5 shadow-xl">
              <button
                onClick={handleRestart}
                title="Restart"
                className="p-1.5 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                onClick={togglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
                className="w-9 h-9 rounded-full bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center shadow-lg shadow-violet-600/35 transition cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                onClick={() => setLoop((l) => !l)}
                title="Loop Playback"
                className={`p-1.5 rounded-full transition cursor-pointer ${
                  loop
                    ? 'bg-violet-500/20 text-violet-300'
                    : 'hover:bg-white/10 text-zinc-400'
                }`}
              >
                <Repeat className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (next) stopAllSpeech();
                }}
                title={muted ? 'Unmute Speech' : 'Mute Speech'}
                className={`p-1.5 rounded-full transition cursor-pointer ${
                  muted
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'hover:bg-white/10 text-zinc-300'
                }`}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <div className="h-4 w-px bg-white/10 mx-1" />

              <span className="text-[11px] font-mono text-zinc-300 min-w-[82px] text-center">
                {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
              </span>
            </div>
          </div>
        </main>

        {/* Right Inspector Panel */}
        <RightPanel
          mode={mode}
          aspectRatio={aspectRatio}
          character={character}
          onUpdateCharacter={(patch) => setCharacter((p) => ({ ...p, ...patch }))}
          speech={speech}
          onUpdateSpeech={(patch) => setSpeech((p) => ({ ...p, ...patch }))}
          onUpdateMouthRig={(patch) =>
            setSpeech((p) => ({ ...p, mouthRig: { ...p.mouthRig, ...patch } }))
          }
          onUpdateCaptions={(patch) =>
            setSpeech((p) => ({ ...p, captions: { ...p.captions, ...patch } }))
          }
          bgMusic={bgMusic}
          onUpdateBgMusic={(patch) => setBgMusic((p) => ({ ...p, ...patch }))}
          onAudioTrackReady={handleAudioTrackReady}
          editMouthMode={editMouthMode}
          onToggleEditMouth={() => setEditMouthMode((v) => !v)}
          onSelectPersona={handleSelectPersona}
          onPreviewPersona={handlePreviewPersona}
          onTestSpeak={(overrides) => {
            if (!overrides?.forceBrowserTts && usesAudioTrack && speech.audioUrl) {
              void audioCtrlRef.current?.playAudioFrom(speech.audioUrl, 0, false);
            } else {
              speakBrowserText(speech.script, {
                personaId: overrides?.personaId,
                pitch: overrides?.pitch,
                rate: overrides?.rate,
                voiceURI: overrides?.voiceURI,
                forceUnmuted: true,
              });
            }
          }}
          cloudKeys={cloudKeys}
          serverStatus={serverStatus}
          onOpenSettings={() => setSettingsOpen(true)}
          onAiVideoReady={(url, label) => setAiResult({ url, label })}
          activeTab={rightTab}
          onTabChange={setRightTab}
        />
      </div>

      {/* Bottom Timeline */}
      <Timeline
        mode={mode}
        character={character}
        scenes={scenes}
        activeSceneId={activeSceneId}
        speech={speech}
        currentTime={currentTime}
        totalDuration={totalDuration}
        onSeek={handleSeek}
        onSelectScene={(id) => setActiveSceneId(id)}
        onAddImages={handleAddImages}
      />

      {/* Modals */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        aspectRatio={aspectRatio}
        totalDuration={totalDuration}
        speech={speech}
        isExporting={isExporting}
        progress={exportProgress}
        exportStage={exportStage}
        exportedUrl={exportedUrl}
        exportedExt={exportedExt}
        exportError={exportError}
        onStartExport={handleStartExport}
        onCancelExport={() => {
          cancelExportRef.current = true;
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        cloudKeys={cloudKeys}
        onUpdateCloudKeys={(patch) => setCloudKeys((p) => ({ ...p, ...patch }))}
        serverStatus={serverStatus}
        onRefreshStatus={refreshServerStatus}
      />
    </div>
  );
}
