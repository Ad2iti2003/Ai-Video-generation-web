export type StudioMode = 'character' | 'storyboard';
export type RenderEngine = 'local' | 'cloud';
export type AspectRatio = '16:9' | '9:16' | '1:1';

export type MotionPreset =
  | 'breathing'
  | 'talking-bob'
  | 'wave-sway'
  | 'bounce'
  | 'walk-in'
  | 'dance'
  | 'float'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'dramatic-shake'
  | 'spin-reveal'
  | 'pulse';

export type TransitionType =
  | 'crossfade'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-fade'
  | 'wipe'
  | 'dip-black'
  | 'none';

export type ParticleEffect =
  | 'none'
  | 'sparkles'
  | 'dust'
  | 'confetti'
  | 'rain'
  | 'snow'
  | 'neon-glow'
  | 'speed-lines';

export type BackgroundStyle =
  | 'blur-fill'
  | 'midnight'
  | 'violet-aura'
  | 'sunset'
  | 'cyber'
  | 'studio-light';

export type MouthStyle = 'cartoon' | 'anime' | 'realistic' | 'minimal';
export type CaptionStyle = 'bold-pop' | 'classic-bar' | 'neon-glow' | 'minimal';
export type MusicPreset = 'none' | 'warm-acoustic' | 'calm-wellness' | 'soft-piano' | 'custom';

export interface BackgroundMusicSettings {
  preset: MusicPreset;
  volume: number; // 0..1
  customUrl: string | null;
  customFileName: string | null;
}

export const MUSIC_LABELS: Record<MusicPreset, string> = {
  none: 'No Music',
  'warm-acoustic': 'Warm Acoustic',
  'calm-wellness': 'Calm Wellness',
  'soft-piano': 'Soft Piano',
  custom: 'Custom Music File',
};
export type VoiceSource =
  | 'browser-tts'
  | 'upload-audio'
  | 'record-mic'
  | 'elevenlabs'
  | 'clone-voice';
export type VoicePersonaId =
  | 'girl-child'
  | 'boy-child'
  | 'adult-woman'
  | 'adult-man'
  | 'grandmother'
  | 'grandfather';

export interface MouthRig {
  enabled: boolean;
  /** Normalized 0..1 relative to the rendered character image rect */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  style: MouthStyle;
  lipColor: string;
  insideColor: string;
  tongueColor: string;
  showTeeth: boolean;
  skinBlendOpacity: number;
  headBobAmount: number;
  showSoundWaves: boolean;
}

export interface CaptionSettings {
  enabled: boolean;
  style: CaptionStyle;
  position: 'bottom' | 'center' | 'top';
  fontSize: number;
  accentColor: string;
  karaokeHighlight: boolean;
}

export interface VoiceSampleAnalysis {
  durationSec: number;
  medianPitchHz: number;
  pitchRangeHz: [number, number];
  brightnessHz: number;
  toneLabel: 'Deep & Warm' | 'Warm' | 'Balanced' | 'Bright';
  syllablesPerSec: number;
  paceLabel: 'Slow' | 'Natural' | 'Brisk';
  estimatedGender: 'female' | 'male';
  estimatedPersona: VoicePersonaId;
  suggestedPitch: number;
  suggestedRate: number;
  waveform: number[];
  voicedRatio: number;
}

export interface VoiceSampleState {
  sampleUrl: string;
  fileName: string;
  mimeType: string;
  analysis: VoiceSampleAnalysis;
  clonedVoiceId: string | null;
  clonedVoiceName: string | null;
}

export interface SpeechSettings {
  enabled: boolean;
  source: VoiceSource;
  persona: VoicePersonaId;
  language: string;
  script: string;
  voiceURI: string;
  pitch: number;
  rate: number;
  audioUrl: string | null;
  audioFileName: string | null;
  audioDuration: number | null;
  elevenVoiceId: string;
  voiceSample: VoiceSampleState | null;
  captions: CaptionSettings;
  mouthRig: MouthRig;
}

export interface SceneItem {
  id: string;
  name: string;
  imageUrl: string;
  duration: number;
  motion: MotionPreset;
  motionIntensity: number;
  transition: TransitionType;
  particles: ParticleEffect;
  caption: string;
  speechLine: string;
  bgStyle: BackgroundStyle;
}

export interface CloudApiKeys {
  falKey: string;
  replicateKey: string;
  elevenlabsKey: string;
  didKey: string;
}

export interface ServerProviderStatus {
  online: boolean;
  fal: boolean;
  replicate: boolean;
  elevenlabs: boolean;
  did: boolean;
}

export interface CharacterConfig {
  name: string;
  imageUrl: string;
  prompt: string;
  duration: number;
  motion: MotionPreset;
  motionIntensity: number;
  particles: ParticleEffect;
  bgStyle: BackgroundStyle;
  vignette: boolean;
  colorGrade: 'natural' | 'cinematic' | 'vibrant' | 'warm' | 'cool' | 'mono';
  fitMode: 'contain' | 'cover';
}

export interface ParsedPromptResult {
  motion: MotionPreset;
  particles: ParticleEffect;
  bgStyle?: BackgroundStyle;
  colorGrade?: CharacterConfig['colorGrade'];
  tags: string[];
  summary: string;
}

export const ASPECT_DIMENSIONS: Record<AspectRatio, { w: number; h: number; label: string }> = {
  '16:9': { w: 1280, h: 720, label: '16:9 Landscape' },
  '9:16': { w: 720, h: 1280, label: '9:16 Reels / Shorts' },
  '1:1': { w: 960, h: 960, label: '1:1 Square' },
};

export const MOTION_LABELS: Record<MotionPreset, string> = {
  breathing: 'Gentle Breathing',
  'talking-bob': 'Talking & Nodding',
  'wave-sway': 'Wave & Sway',
  bounce: 'Playful Bounce',
  'walk-in': 'Walk Forward',
  dance: 'Energetic Dance',
  float: 'Zero-G Float',
  'zoom-in': 'Ken Burns Zoom In',
  'zoom-out': 'Ken Burns Zoom Out',
  'pan-left': 'Cinematic Pan Left',
  'pan-right': 'Cinematic Pan Right',
  'dramatic-shake': 'Action Shake',
  'spin-reveal': 'Spin Reveal',
  pulse: 'Heroic Pulse',
};

export const TRANSITION_LABELS: Record<TransitionType, string> = {
  crossfade: 'Crossfade',
  'slide-left': 'Slide Left',
  'slide-right': 'Slide Right',
  'zoom-fade': 'Zoom Fade',
  wipe: 'Wipe Reveal',
  'dip-black': 'Dip to Black',
  none: 'Hard Cut',
};

export const PARTICLE_LABELS: Record<ParticleEffect, string> = {
  none: 'None',
  sparkles: 'Magic Sparkles',
  dust: 'Floating Dust',
  confetti: 'Confetti Party',
  rain: 'Cinematic Rain',
  snow: 'Soft Snow',
  'neon-glow': 'Neon Orbs',
  'speed-lines': 'Anime Speed Lines',
};

export const BG_LABELS: Record<BackgroundStyle, string> = {
  'blur-fill': 'Smart Blur Backdrop',
  midnight: 'Midnight Studio',
  'violet-aura': 'Violet Aura',
  sunset: 'Golden Sunset',
  cyber: 'Cyber Neon',
  'studio-light': 'Clean Studio',
};
