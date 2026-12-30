/**
 * Audio & Lip-Sync Engine
 * - Handles Web Audio analyser for uploaded/recorded/ElevenLabs audio
 * - Provides MediaStreamDestination for baking audio straight into WebM exports
 * - Provides natural syllable-cadence lip-sync fallback for Browser Web Speech API
 */

export class AudioLipSyncController {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private musicBus: GainNode | null = null;
  private elementSourceMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
  private currentEl: HTMLAudioElement | null = null;
  private currentUrl: string | null = null;
  private smoothed = 0;

  ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.4;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.mediaDest = this.ctx.createMediaStreamDestination();
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1;
      // Voice goes through analyser -> speakers + export stream
      this.analyser.connect(this.ctx.destination);
      this.analyser.connect(this.mediaDest);
      // Background music bypasses voice analyser so lip-sync reacts only to speech
      this.musicBus.connect(this.ctx.destination);
      this.musicBus.connect(this.mediaDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  attachAudioUrl(url: string | null): HTMLAudioElement | null {
    if (!url) {
      this.stopAudio();
      this.currentEl = null;
      this.currentUrl = null;
      return null;
    }
    if (this.currentUrl === url && this.currentEl) {
      return this.currentEl;
    }

    this.stopAudio();
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    this.currentEl = audio;
    this.currentUrl = url;
    return audio;
  }

  private connectElement(audio: HTMLAudioElement) {
    const ctx = this.ensureContext();
    if (!this.analyser) return;
    if (!this.elementSourceMap.has(audio)) {
      const src = ctx.createMediaElementSource(audio);
      src.connect(this.analyser);
      this.elementSourceMap.set(audio, src);
    }
  }

  async playAudioFrom(url: string, startTime = 0, muted = false): Promise<HTMLAudioElement | null> {
    const audio = this.attachAudioUrl(url);
    if (!audio) return null;
    this.connectElement(audio);
    audio.muted = muted;
    audio.currentTime = Math.max(0, startTime);
    try {
      await audio.play();
    } catch {
      // Browser autoplay restriction ignored gracefully
    }
    return audio;
  }

  setMuted(muted: boolean) {
    if (this.currentEl) {
      this.currentEl.muted = muted;
    }
  }

  stopAudio() {
    if (this.currentEl) {
      this.currentEl.pause();
      try {
        this.currentEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.smoothed = 0;
  }

  getMusicOutput(): { ctx: AudioContext; node: AudioNode } | null {
    const ctx = this.ensureContext();
    if (!this.musicBus) return null;
    return { ctx, node: this.musicBus };
  }

  getRecordingStream(includeMusic = false): MediaStream | null {
    if (!this.currentUrl && !includeMusic) return null;
    this.ensureContext();
    return this.mediaDest?.stream ?? null;
  }

  getAmplitude(): number {
    if (!this.analyser || !this.freqData || !this.currentEl || this.currentEl.paused) {
      this.smoothed *= 0.72;
      return this.smoothed;
    }
    this.analyser.getByteFrequencyData(this.freqData);
    // Focus on human speech frequency band bins (~120Hz - 3kHz)
    let sum = 0;
    const end = Math.min(36, this.freqData.length);
    for (let i = 1; i < end; i++) {
      sum += this.freqData[i];
    }
    const avg = sum / Math.max(1, end - 1);
    const normalized = Math.min(1, Math.max(0, (avg - 14) / 105));
    this.smoothed = this.smoothed * 0.45 + normalized * 0.55;
    return this.smoothed;
  }

  hasActiveAudioElement(): boolean {
    return Boolean(this.currentEl && this.currentUrl);
  }
}

/**
 * Measures the real duration (in seconds) of an audio blob/URL so clip duration
 * and karaoke captions can auto-sync without cutting off mid-sentence.
 */
export function measureAudioDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    const done = (val: number | null) => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      resolve(val && Number.isFinite(val) && val > 0 ? val : null);
    };
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(null);
    audio.src = url;
    // Safety timeout in case metadata event never fires for streamed webm blobs
    window.setTimeout(() => done(audio.duration || null), 2500);
  });
}

/**
 * Generates realistic mouth openness (0..1) synchronized to spoken text cadence
 * when using Browser Web Speech API or silent preview simulation.
 */
export function computeSimulatedMouthOpen(
  text: string,
  timeSec: number,
  isSpeaking: boolean
): number {
  if (!isSpeaking || !text.trim()) return 0;
  const syllabic = Math.abs(Math.sin(timeSec * 14.5)) * 0.65;
  const cadence = Math.max(0, Math.sin(timeSec * 3.1 + 0.4) * 0.55 + 0.55);
  const pauseGate = Math.sin(timeSec * 1.45) > -0.68 ? 1 : 0.1;
  const raw = (syllabic + 0.22) * cadence * pauseGate;
  return Math.max(0, Math.min(1, raw));
}
