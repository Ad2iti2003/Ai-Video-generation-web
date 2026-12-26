import type {
  BackgroundStyle,
  CharacterConfig,
  MotionPreset,
  ParsedPromptResult,
  ParticleEffect,
} from '../types/studio';

export function parseActionPrompt(prompt: string): ParsedPromptResult {
  const lower = prompt.toLowerCase();
  const tags: string[] = [];

  let motion: MotionPreset = 'breathing';
  if (/danc|groove|party|boogie|vibe/.test(lower)) {
    motion = 'dance';
    tags.push('Dance motion');
  } else if (/walk|run|march|step|approach|forward/.test(lower)) {
    motion = 'walk-in';
    tags.push('Walk forward');
  } else if (/wav|greet|hello|hi |sway|cheer/.test(lower)) {
    motion = 'wave-sway';
    tags.push('Wave & sway');
  } else if (/jump|hop|bounc|excit|happy|laugh/.test(lower)) {
    motion = 'bounce';
    tags.push('Playful bounce');
  } else if (/float|fly|space|levitat|hover|dream|magic/.test(lower)) {
    motion = 'float';
    tags.push('Zero-G float');
  } else if (/spin|turn|twirl|rotat|reveal/.test(lower)) {
    motion = 'spin-reveal';
    tags.push('Spin reveal');
  } else if (/shake|fight|explos|action|scream|angry|thunder|earthquake/.test(lower)) {
    motion = 'dramatic-shake';
    tags.push('Action shake');
  } else if (/zoom\s*out|pull\s*back|wide/.test(lower)) {
    motion = 'zoom-out';
    tags.push('Zoom out');
  } else if (/zoom|hero|epic|dramatic|close/.test(lower)) {
    motion = 'zoom-in';
    tags.push('Heroic zoom');
  } else if (/pan\s*left|look\s*left/.test(lower)) {
    motion = 'pan-left';
    tags.push('Pan left');
  } else if (/pan\s*right|look\s*right/.test(lower)) {
    motion = 'pan-right';
    tags.push('Pan right');
  } else if (/talk|speak|nod|explain|present|sing|story|podcast/.test(lower)) {
    motion = 'talking-bob';
    tags.push('Talking & nodding');
  } else if (/pulse|beat|power|energy|glow/.test(lower)) {
    motion = 'pulse';
    tags.push('Heroic pulse');
  }

  let particles: ParticleEffect = 'none';
  if (/sparkl|magic|star|fairy|glitter|shimmer/.test(lower)) {
    particles = 'sparkles';
    tags.push('Sparkles FX');
  } else if (/confetti|celebrat|party|birthday|festival/.test(lower)) {
    particles = 'confetti';
    tags.push('Confetti FX');
  } else if (/rain|storm|tear|wet|umbrella/.test(lower)) {
    particles = 'rain';
    tags.push('Rain FX');
  } else if (/snow|winter|ice|frost|cold|blizzard/.test(lower)) {
    particles = 'snow';
    tags.push('Snow FX');
  } else if (/neon|cyber|futur|disco|club|orb/.test(lower)) {
    particles = 'neon-glow';
    tags.push('Neon orbs');
  } else if (/speed|anime|fast|run|dash|sprint|rush|punch/.test(lower)) {
    particles = 'speed-lines';
    tags.push('Speed lines');
  } else if (/dust|sunbeam|forest|calm|cozy|floating/.test(lower)) {
    particles = 'dust';
    tags.push('Ambient dust');
  }

  let bgStyle: BackgroundStyle | undefined;
  let colorGrade: CharacterConfig['colorGrade'] | undefined;

  if (/sunset|golden|warm|beach|autumn/.test(lower)) {
    bgStyle = 'sunset';
    colorGrade = 'warm';
    tags.push('Warm sunset tone');
  } else if (/cyber|neon|night city|tokyo|synth/.test(lower)) {
    bgStyle = 'cyber';
    colorGrade = 'vibrant';
    tags.push('Cyber palette');
  } else if (/space|galaxy|magic|purple|mystic/.test(lower)) {
    bgStyle = 'violet-aura';
    colorGrade = 'cinematic';
    tags.push('Violet aura');
  } else if (/black and white|noir|vintage|classic/.test(lower)) {
    colorGrade = 'mono';
    tags.push('Noir grade');
  } else if (/ice|winter|ocean|cold|cool/.test(lower)) {
    colorGrade = 'cool';
    tags.push('Cool grade');
  }

  const summary =
    tags.length > 0
      ? `Detected: ${tags.join(' • ')}`
      : 'Applied natural breathing animation. Try words like "dancing", "sparkling", "walking", "rain", or "confetti".';

  return { motion, particles, bgStyle, colorGrade, tags, summary };
}

export const PROMPT_SUGGESTIONS = [
  { label: 'Waving happily', text: 'Character smiling and waving happily with warm sparkles' },
  { label: 'Energetic dance', text: 'Energetic dancing under neon lights with confetti celebration' },
  { label: 'Talking host', text: 'Talking confidently and nodding like a podcast host in a studio' },
  { label: 'Floating in space', text: 'Floating peacefully in cosmic space with magical glowing stars' },
  { label: 'Epic anime dash', text: 'Dramatic heroic zoom with fast anime speed lines and energy pulse' },
  { label: 'Rainy cinema', text: 'Calm breathing in moody cinematic rain with soft glow' },
];
