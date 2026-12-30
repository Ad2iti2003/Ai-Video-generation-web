import type { MusicPreset } from '../types/studio';

/**
 * Procedural copyright-free soft background music engine.
 * Synthesizes gentle ambient chords into a given AudioContext destination
 * (both live speakers and MediaStreamDestination for WebM/MP4 video export).
 */
export class BackgroundMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private schedulerId: number | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customSourceMap = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
  private step = 0;
  private playing = false;
  private volume = 0.14;

  attachContext(ctx: AudioContext, destination: AudioNode) {
    if (this.ctx === ctx && this.masterGain) return;
    this.ctx = ctx;
    const gain = ctx.createGain();
    gain.gain.value = this.volume;
    gain.connect(destination);
    this.masterGain = gain;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
    if (this.customAudioEl) {
      this.customAudioEl.volume = this.volume;
    }
  }

  private schedulePresetChord(preset: Exclude<MusicPreset, 'none' | 'custom'>) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Gentle consonant chord progressions (frequencies in Hz)
    const progressions: Record<Exclude<MusicPreset, 'none' | 'custom'>, number[][]> = {
      'warm-acoustic': [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G
      ],
      'calm-wellness': [
        [220.0, 293.66, 329.63], // A sus4 feel
        [196.0, 246.94, 293.66], // G
        [174.61, 220.0, 261.63], // F
        [196.0, 261.63, 329.63], // C/G
      ],
      'soft-piano': [
        [293.66, 349.23, 440.0, 523.25], // Dm7
        [196.0, 246.94, 349.23, 440.0], // G9 feel
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0], // Am7
      ],
    };

    const chords = progressions[preset];
    const chord = chords[this.step % chords.length];
    this.step += 1;

    const duration = preset === 'calm-wellness' ? 4.2 : 3.2;

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = preset === 'calm-wellness' ? 'sine' : preset === 'warm-acoustic' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(preset === 'soft-piano' ? 950 : 720, now);

      const onset = preset === 'soft-piano' ? now + idx * 0.22 : now + idx * 0.08;
      const peak = preset === 'calm-wellness' ? 0.18 : 0.14;

      noteGain.gain.setValueAtTime(0.0001, onset);
      noteGain.gain.exponentialRampToValueAtTime(peak, onset + 0.55);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, onset + duration);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(this.masterGain);

      osc.start(onset);
      osc.stop(onset + duration + 0.05);
    });
  }

  start(preset: MusicPreset, customUrl: string | null, volume: number, muted = false) {
    this.stop();
    if (preset === 'none' || muted) return;
    if (!this.ctx || !this.masterGain) return;

    this.setVolume(volume);
    this.playing = true;

    if (preset === 'custom' && customUrl) {
      if (!this.customAudioEl || this.customAudioUrl !== customUrl) {
        const el = new Audio(customUrl);
        el.crossOrigin = 'anonymous';
        el.loop = true;
        this.customAudioEl = el;
        this.customAudioUrl = customUrl;
      }
      if (!this.customSourceMap.has(this.customAudioEl)) {
        const src = this.ctx.createMediaElementSource(this.customAudioEl);
        src.connect(this.masterGain);
        this.customSourceMap.set(this.customAudioEl, src);
      }
      this.customAudioEl.currentTime = 0;
      this.customAudioEl.volume = 1; // gain controlled by masterGain
      void this.customAudioEl.play().catch(() => {
        // Autoplay restriction ignored gracefully
      });
      return;
    }

    if (preset !== 'custom') {
      this.step = 0;
      this.schedulePresetChord(preset);
      const intervalMs = preset === 'calm-wellness' ? 3800 : 2900;
      this.schedulerId = window.setInterval(() => {
        if (this.playing) this.schedulePresetChord(preset);
      }, intervalMs);
    }
  }

  stop() {
    this.playing = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
  }
}
