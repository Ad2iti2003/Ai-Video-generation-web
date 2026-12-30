import type { VoicePersonaId } from '../types/studio';

export interface VoicePersona {
  id: VoicePersonaId;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
  gender: 'female' | 'male';
  ageGroup: 'child' | 'adult' | 'elderly';
  pitch: number;
  rate: number;
  accentClass: string;
  selectedBorderClass: string;
  elevenVoiceId: string;
  sampleTextEn: string;
  sampleTextHi: string;
}

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'girl-child',
    label: 'Girl Child',
    shortLabel: 'Girl',
    emoji: '👧',
    description: 'Cute, bright young girl voice',
    gender: 'female',
    ageGroup: 'child',
    pitch: 1.55,
    rate: 1.08,
    accentClass: 'text-pink-300',
    selectedBorderClass: 'border-pink-400/80 bg-pink-500/15 ring-1 ring-pink-500/40',
    elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    sampleTextEn: 'Hi there! Look at this amazing story I want to tell you!',
    sampleTextHi: 'नमस्ते! देखो, आज मैं तुम्हें एक बहुत प्यारी कहानी सुनाती हूँ!',
  },
  {
    id: 'boy-child',
    label: 'Boy Child',
    shortLabel: 'Boy',
    emoji: '👦',
    description: 'Playful, energetic young boy voice',
    gender: 'male',
    ageGroup: 'child',
    pitch: 1.32,
    rate: 1.1,
    accentClass: 'text-sky-300',
    selectedBorderClass: 'border-sky-400/80 bg-sky-500/15 ring-1 ring-sky-500/40',
    elevenVoiceId: 'TX3LPaxmHKxFdv7VOQHJ',
    sampleTextEn: 'Hey everyone! Come check out what happens next!',
    sampleTextHi: 'अरे दोस्तों! चलो देखते हैं आगे क्या मज़ेदार होने वाला है!',
  },
  {
    id: 'adult-woman',
    label: 'Adult Woman',
    shortLabel: 'Woman',
    emoji: '👩',
    description: 'Warm, clear natural female voice',
    gender: 'female',
    ageGroup: 'adult',
    pitch: 1.05,
    rate: 1.0,
    accentClass: 'text-violet-300',
    selectedBorderClass: 'border-violet-400/80 bg-violet-500/15 ring-1 ring-violet-500/40',
    elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    sampleTextEn: 'Hello! Welcome back. Today I have something special to share.',
    sampleTextHi: 'नमस्ते! आपका स्वागत है। आज मैं आपसे एक खास बात साझा करने जा रही हूँ।',
  },
  {
    id: 'adult-man',
    label: 'Adult Man',
    shortLabel: 'Man',
    emoji: '👨',
    description: 'Confident, clear adult male voice',
    gender: 'male',
    ageGroup: 'adult',
    pitch: 0.8,
    rate: 0.98,
    accentClass: 'text-indigo-300',
    selectedBorderClass: 'border-indigo-400/80 bg-indigo-500/15 ring-1 ring-indigo-500/40',
    elevenVoiceId: 'pNInz6obpgDQGcFmaJgB',
    sampleTextEn: 'Welcome everyone. Let us take a closer look together.',
    sampleTextHi: 'नमस्कार दोस्तों। आइए आज इस विषय को अच्छे से समझते हैं।',
  },
  {
    id: 'grandmother',
    label: 'Old Grandmother',
    shortLabel: 'Grandma',
    emoji: '👵',
    description: 'Warm, gentle elderly woman voice',
    gender: 'female',
    ageGroup: 'elderly',
    pitch: 0.9,
    rate: 0.84,
    accentClass: 'text-amber-300',
    selectedBorderClass: 'border-amber-400/80 bg-amber-500/15 ring-1 ring-amber-500/40',
    elevenVoiceId: 'EXAVITQu4vr4xnSDxMaL',
    sampleTextEn: 'Come closer, dear. Let me share a little wisdom with you.',
    sampleTextHi: 'अरे बेटा! ज़रा इधर तो आओ, आज मैं तुम्हें एक काम की बात बताती हूँ।',
  },
  {
    id: 'grandfather',
    label: 'Old Grandfather',
    shortLabel: 'Grandpa',
    emoji: '👴',
    description: 'Deep, calm wise elderly man voice',
    gender: 'male',
    ageGroup: 'elderly',
    pitch: 0.6,
    rate: 0.8,
    accentClass: 'text-emerald-300',
    selectedBorderClass: 'border-emerald-400/80 bg-emerald-500/15 ring-1 ring-emerald-500/40',
    elevenVoiceId: 'JBFqnCBsd6RMkjVDRZzb',
    sampleTextEn: 'Listen closely, my child. There is a timeless lesson in this.',
    sampleTextHi: 'सुनो बेटा, ज़िंदगी के अनुभव से आज मैं तुम्हें एक ज़रूरी बात बताता हूँ।',
  },
];

export const VOICE_PERSONA_MAP: Record<VoicePersonaId, VoicePersona> = VOICE_PERSONAS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<VoicePersonaId, VoicePersona>
);

export function getVoicePersona(id: VoicePersonaId | undefined): VoicePersona {
  return (id && VOICE_PERSONA_MAP[id]) || VOICE_PERSONA_MAP['adult-woman'];
}

export function detectScriptLanguage(text: string): string {
  const sample = text || '';
  if (/[\u0900-\u097F]/.test(sample)) return 'hi'; // Devanagari (Hindi / Marathi)
  if (/[\u0980-\u09FF]/.test(sample)) return 'bn'; // Bengali
  if (/[\u0A00-\u0A7F]/.test(sample)) return 'pa'; // Punjabi (Gurmukhi)
  if (/[\u0A80-\u0AFF]/.test(sample)) return 'gu'; // Gujarati
  if (/[\u0B80-\u0BFF]/.test(sample)) return 'ta'; // Tamil
  if (/[\u0C00-\u0C7F]/.test(sample)) return 'te'; // Telugu
  if (/[\u0C80-\u0CFF]/.test(sample)) return 'kn'; // Kannada
  if (/[\u0D00-\u0D7F]/.test(sample)) return 'ml'; // Malayalam
  if (/[\u0600-\u06FF]/.test(sample)) return 'ur'; // Arabic / Urdu
  if (/[\u3040-\u30FF]/.test(sample)) return 'ja'; // Japanese
  if (/[\uAC00-\uD7AF]/.test(sample)) return 'ko'; // Korean
  if (/[\u4E00-\u9FFF]/.test(sample)) return 'zh'; // Chinese
  return 'en';
}

export function getLanguageBcp47(langCode: string): string {
  switch (langCode) {
    case 'hi':
      return 'hi-IN';
    case 'bn':
      return 'bn-IN';
    case 'pa':
      return 'pa-IN';
    case 'gu':
      return 'gu-IN';
    case 'ta':
      return 'ta-IN';
    case 'te':
      return 'te-IN';
    case 'kn':
      return 'kn-IN';
    case 'ml':
      return 'ml-IN';
    case 'ur':
      return 'ur-PK';
    case 'ja':
      return 'ja-JP';
    case 'ko':
      return 'ko-KR';
    case 'zh':
      return 'zh-CN';
    default:
      return 'en-US';
  }
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  bn: 'Bengali (বাংলা)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  gu: 'Gujarati (ગુજરાતી)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  ur: 'Urdu (اردو)',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
};

export function getLanguageLabel(langCode: string): string {
  const base = langCode.split('-')[0].toLowerCase();
  return LANGUAGE_LABELS[base] || langCode.toUpperCase();
}

export function getAvailableLanguageCodes(voices: SpeechSynthesisVoice[]): string[] {
  const set = new Set<string>(['en', 'hi']);
  for (const v of voices) {
    const base = (v.lang || '').split('-')[0].toLowerCase();
    if (base) set.add(base);
  }
  return Array.from(set).sort((a, b) => {
    if (a === 'en') return -1;
    if (b === 'en') return 1;
    if (a === 'hi') return -1;
    if (b === 'hi') return 1;
    return getLanguageLabel(a).localeCompare(getLanguageLabel(b));
  });
}

const FEMALE_KEYWORDS = [
  'female', 'woman', 'girl',
  'zira', 'aria', 'jenny', 'ava', 'emma', 'ana', 'sonia', 'libby', 'natasha', 'clara', 'michelle',
  'samantha', 'victoria', 'karen', 'moira', 'tessa', 'fiona', 'allison', 'susan', 'kathy',
  'swara', 'neerja', 'heera', 'kalpana', 'lekha', 'veena', 'aditi', 'kavya', 'ananya', 'priya',
  'asha', 'meera', 'kajal', 'nirmala', 'google हिन्दी', 'hindi female',
  'hazel', 'catherine', 'linda', 'sabina', 'hortense', 'elsa', 'helena',
];

const MALE_KEYWORDS = [
  'male', 'man', 'boy',
  'david', 'mark', 'guy', 'andrew', 'brian', 'christopher', 'eric', 'roger', 'steffan', 'william',
  'ryan', 'thomas', 'oliver', 'george', 'daniel', 'alex', 'fred', 'aaron', 'arthur', 'nathan',
  'madhur', 'prabhat', 'ravi', 'hemant', 'rishi', 'arjun', 'kabir', 'rohan', 'dev', 'kunal',
  'hindi male', 'sean', 'richard', 'james', 'stefan', 'paul',
];

const CHILD_FEMALE_KEYWORDS = ['ana', 'child', 'kid', 'girl', 'maisie'];
const CHILD_MALE_KEYWORDS = ['kid', 'boy', 'child', 'junior'];

export function inferVoiceGender(name: string): 'female' | 'male' | 'unknown' {
  const lower = name.toLowerCase();
  // Check female first only after removing ambiguous substrings like "male" inside "female"
  if (/\bfemale\b/.test(lower)) return 'female';
  if (/\bmale\b/.test(lower)) return 'male';
  if (FEMALE_KEYWORDS.some((kw) => kw !== 'female' && lower.includes(kw))) return 'female';
  if (MALE_KEYWORDS.some((kw) => kw !== 'male' && lower.includes(kw))) return 'male';
  return 'unknown';
}

export interface ResolvedVoiceResult {
  voice: SpeechSynthesisVoice | null;
  targetLang: string;
  matchedTargetLang: boolean;
  matchedGender: boolean;
  isManual: boolean;
}

export function resolveSpeechVoice(
  voices: SpeechSynthesisVoice[],
  manualVoiceURI: string,
  personaId: VoicePersonaId,
  preferredLang: string,
  text: string
): ResolvedVoiceResult {
  const persona = getVoicePersona(personaId);
  const detectedLang = detectScriptLanguage(text);
  const targetLang = preferredLang && preferredLang !== 'auto' ? preferredLang.split('-')[0].toLowerCase() : detectedLang;

  if (manualVoiceURI) {
    const manual = voices.find((v) => v.voiceURI === manualVoiceURI) || null;
    if (manual) {
      return {
        voice: manual,
        targetLang,
        matchedTargetLang: (manual.lang || '').toLowerCase().startsWith(targetLang),
        matchedGender: inferVoiceGender(manual.name) === persona.gender,
        isManual: true,
      };
    }
  }

  if (!voices.length) {
    return {
      voice: null,
      targetLang,
      matchedTargetLang: false,
      matchedGender: false,
      isManual: false,
    };
  }

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;

  for (const voice of voices) {
    const langLower = (voice.lang || '').toLowerCase();
    const baseLang = langLower.split('-')[0];
    const nameLower = voice.name.toLowerCase();
    const gender = inferVoiceGender(voice.name);

    let score = 0;

    // Language matching (highest priority)
    if (baseLang === targetLang) {
      score += 100;
      if (targetLang === 'hi' && langLower === 'hi-in') score += 15;
      if (targetLang === 'en' && langLower === 'en-in') score += 8;
    } else if (
      ['hi', 'mr', 'bn', 'ta', 'te', 'gu', 'kn', 'ml', 'pa', 'ur'].includes(targetLang) &&
      langLower === 'en-in'
    ) {
      // Indian English accent as graceful secondary fallback for Indic text
      score += 35;
    } else if (baseLang === 'en') {
      score += 15;
    }

    // Gender matching
    if (gender === persona.gender) {
      score += 40;
    } else if (gender === 'unknown') {
      score += 5;
    } else {
      score -= 15;
    }

    // Child voice bonus (e.g. Microsoft Ana Online (Natural))
    if (persona.ageGroup === 'child') {
      const kws = persona.gender === 'female' ? CHILD_FEMALE_KEYWORDS : CHILD_MALE_KEYWORDS;
      if (kws.some((kw) => nameLower.includes(kw))) {
        score += 30;
      }
    }

    // Prefer higher quality neural / natural / online voices
    if (nameLower.includes('natural')) score += 18;
    else if (nameLower.includes('neural')) score += 16;
    else if (nameLower.includes('google')) score += 12;
    else if (nameLower.includes('online')) score += 8;

    if (voice.localService) score += 2;

    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return {
    voice: best,
    targetLang,
    matchedTargetLang: Boolean(best && (best.lang || '').toLowerCase().startsWith(targetLang)),
    matchedGender: Boolean(best && inferVoiceGender(best.name) === persona.gender),
    isManual: false,
  };
}

export function getSampleTextForPersona(personaId: VoicePersonaId, langCode: string): string {
  const persona = getVoicePersona(personaId);
  return langCode.startsWith('hi') ? persona.sampleTextHi : persona.sampleTextEn;
}
