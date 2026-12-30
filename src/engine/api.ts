import type { CloudApiKeys, ServerProviderStatus } from '../types/studio';

function buildHeaders(keys: CloudApiKeys): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (keys.falKey.trim()) headers['x-fal-key'] = keys.falKey.trim();
  if (keys.replicateKey.trim()) headers['x-replicate-key'] = keys.replicateKey.trim();
  if (keys.elevenlabsKey.trim()) headers['x-elevenlabs-key'] = keys.elevenlabsKey.trim();
  if (keys.didKey.trim()) headers['x-did-key'] = keys.didKey.trim();
  return headers;
}

export async function checkApiHealth(keys: CloudApiKeys): Promise<ServerProviderStatus> {
  try {
    const resp = await fetch('/api/health', {
      headers: buildHeaders(keys),
    });
    if (!resp.ok) throw new Error('Health failed');
    const data = await resp.json();
    return {
      online: true,
      fal: Boolean(data?.providers?.fal),
      replicate: Boolean(data?.providers?.replicate),
      elevenlabs: Boolean(data?.providers?.elevenlabs),
      did: Boolean(data?.providers?.did),
    };
  } catch {
    return {
      online: false,
      fal: false,
      replicate: false,
      elevenlabs: false,
      did: false,
    };
  }
}

export async function generateAiVideo(
  params: {
    provider: 'fal' | 'replicate';
    imageDataUrl: string;
    prompt: string;
    duration: number;
    aspectRatio: string;
  },
  keys: CloudApiKeys
): Promise<{ status: string; videoUrl?: string | null; jobId?: string; provider: string }> {
  const resp = await fetch('/api/ai/animate', {
    method: 'POST',
    headers: buildHeaders(keys),
    body: JSON.stringify(params),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || 'AI animation request failed.');
  }
  return data;
}

export async function pollAiJob(
  provider: 'replicate' | 'did',
  jobId: string,
  keys: CloudApiKeys
): Promise<{ status: string; videoUrl?: string | null; error?: string | null }> {
  const resp = await fetch(
    `/api/ai/status?provider=${encodeURIComponent(provider)}&jobId=${encodeURIComponent(jobId)}`,
    { headers: buildHeaders(keys) }
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || 'Failed to poll AI job.');
  }
  return data;
}

export interface ElevenVoiceOption {
  id: string;
  name: string;
  category?: string;
}

export async function fetchElevenLabsVoices(
  keys: CloudApiKeys
): Promise<ElevenVoiceOption[]> {
  const resp = await fetch('/api/ai/voices', {
    headers: buildHeaders(keys),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || 'Could not load ElevenLabs voices.');
  }
  return Array.isArray(data?.voices) ? data.voices : [];
}

export async function synthesizeElevenLabs(
  text: string,
  voiceId: string,
  keys: CloudApiKeys
): Promise<Blob> {
  const resp = await fetch('/api/ai/tts', {
    method: 'POST',
    headers: buildHeaders(keys),
    body: JSON.stringify({ text, voiceId }),
  });
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.error || 'ElevenLabs TTS synthesis failed.');
  }
  return await resp.blob();
}

export async function cloneAndSpeakVoice(
  params: {
    audioBase64?: string;
    mimeType?: string;
    fileName?: string;
    voiceName?: string;
    text: string;
    existingVoiceId?: string;
  },
  keys: CloudApiKeys
): Promise<{ voiceId: string; audioBlob: Blob | null }> {
  const resp = await fetch('/api/ai/clone-voice', {
    method: 'POST',
    headers: buildHeaders(keys),
    body: JSON.stringify(params),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data?.error || 'Voice cloning failed.') as Error & {
      voiceId?: string;
    };
    if (data?.voiceId) err.voiceId = data.voiceId;
    throw err;
  }

  let audioBlob: Blob | null = null;
  if (data?.audioBase64) {
    const binary = atob(data.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    audioBlob = new Blob([bytes], { type: data.mimeType || 'audio/mpeg' });
  }

  return {
    voiceId: String(data.voiceId || params.existingVoiceId || ''),
    audioBlob,
  };
}

export async function convertVideoToSocialMp4(
  blob: Blob,
  options: { fps: 30 | 60; ext: 'mp4' | 'webm' }
): Promise<Blob> {
  const resp = await fetch(
    `/api/convert-mp4?fps=${encodeURIComponent(String(options.fps))}&ext=${encodeURIComponent(options.ext)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'application/octet-stream',
      },
      body: blob,
    }
  );
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.error || 'Could not convert video to Instagram/YouTube MP4.');
  }
  return await resp.blob();
}
