import type { VoicePersonaId } from '../types/studio';

export interface VoiceAnalysisResult {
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = clamp(Math.floor((sorted.length - 1) * p), 0, sorted.length - 1);
  return sorted[idx];
}

/**
 * Estimates fundamental frequency (F0 in Hz) of a voiced audio frame
 * using normalized autocorrelation within typical human speech bounds.
 */
function estimatePitchAutocorrelation(
  frame: Float32Array,
  sampleRate: number,
  minHz = 65,
  maxHz = 400
): number | null {
  const size = frame.length;
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(Math.floor(size / 2), Math.floor(sampleRate / minHz));
  if (maxLag <= minLag) return null;

  let energy0 = 0;
  for (let i = 0; i < size; i++) {
    energy0 += frame[i] * frame[i];
  }
  if (energy0 < 1e-5) return null;

  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    let eA = 0;
    let eB = 0;
    const limit = size - lag;
    for (let i = 0; i < limit; i++) {
      const a = frame[i];
      const b = frame[i + lag];
      sum += a * b;
      eA += a * a;
      eB += b * b;
    }
    const denom = Math.sqrt(eA * eB);
    if (denom < 1e-6) continue;
    const corr = sum / denom;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  // Require reasonable periodicity to reject unvoiced noise/breath
  if (bestLag === -1 || bestCorr < 0.42) return null;

  return sampleRate / bestLag;
}

function estimateZeroCrossingFreq(frame: Float32Array, sampleRate: number): number {
  let crossings = 0;
  for (let i = 1; i < frame.length; i++) {
    if ((frame[i - 1] >= 0 && frame[i] < 0) || (frame[i - 1] < 0 && frame[i] >= 0)) {
      crossings++;
    }
  }
  return (crossings * sampleRate) / (2 * Math.max(1, frame.length));
}

function computeWaveformBars(samples: Float32Array, bars = 42): number[] {
  const out: number[] = [];
  const blockSize = Math.max(1, Math.floor(samples.length / bars));
  let maxPeak = 0;

  for (let b = 0; b < bars; b++) {
    const start = b * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > peak) peak = v;
    }
    out.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  if (maxPeak < 1e-5) {
    return out.map(() => 0.12);
  }
  return out.map((v) => clamp(v / maxPeak, 0.08, 1));
}

/**
 * Mixes multi-channel AudioBuffer to mono and caps analysis window to 30s
 * so even longer uploads analyze quickly in the browser.
 */
function extractMonoSamples(buffer: AudioBuffer, maxSec = 30): {
  samples: Float32Array;
  sampleRate: number;
} {
  const sampleRate = buffer.sampleRate;
  const length = Math.min(buffer.length, Math.floor(sampleRate * maxSec));
  const mono = new Float32Array(length);
  const channels = buffer.numberOfChannels;

  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += data[i] / channels;
    }
  }

  return { samples: mono, sampleRate };
}

export async function analyzeVoiceSample(fileOrBlob: Blob): Promise<VoiceAnalysisResult> {
  const arrayBuffer = await fileOrBlob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const durationSec = decoded.duration;
    const { samples, sampleRate } = extractMonoSamples(decoded, 30);

    const frameSize = Math.floor(sampleRate * 0.04); // 40ms
    const hopSize = Math.floor(sampleRate * 0.02); // 20ms

    const rmsValues: number[] = [];
    for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
      let sq = 0;
      for (let i = 0; i < frameSize; i++) {
        const v = samples[start + i];
        sq += v * v;
      }
      rmsValues.push(Math.sqrt(sq / frameSize));
    }

    const medianRms = median(rmsValues);
    const activeThreshold = Math.max(0.014, medianRms * 0.65);

    const pitches: number[] = [];
    const brightnesses: number[] = [];
    let voicedFrames = 0;
    let totalFrames = 0;

    // Limit heavy autocorrelation loops to ~500 frames max for responsiveness
    const stride = Math.max(1, Math.floor(rmsValues.length / 500));

    for (let idx = 0; idx < rmsValues.length; idx += stride) {
      totalFrames++;
      if (rmsValues[idx] < activeThreshold) continue;
      const start = idx * hopSize;
      const frame = samples.subarray(start, start + frameSize);
      const f0 = estimatePitchAutocorrelation(frame, sampleRate);
      if (f0 && f0 >= 65 && f0 <= 390) {
        pitches.push(f0);
        brightnesses.push(estimateZeroCrossingFreq(frame, sampleRate));
        voicedFrames++;
      }
    }

    const voicedRatio = totalFrames > 0 ? voicedFrames / totalFrames : 0;

    // Speaking pace via energy envelope peak counting (syllable proxy)
    let peaks = 0;
    let lastPeakIdx = -10;
    const minPeakGapFrames = Math.ceil(0.13 / 0.02); // 130ms
    for (let i = 1; i < rmsValues.length - 1; i++) {
      const curr = rmsValues[i];
      if (
        curr > activeThreshold * 1.15 &&
        curr >= rmsValues[i - 1] &&
        curr >= rmsValues[i + 1] &&
        i - lastPeakIdx >= minPeakGapFrames
      ) {
        peaks++;
        lastPeakIdx = i;
      }
    }

    const activeDurationSec = Math.max(
      0.5,
      rmsValues.filter((r) => r >= activeThreshold).length * 0.02
    );
    const syllablesPerSec = clamp(peaks / activeDurationSec, 1.5, 6.8);

    const medianPitchHz = pitches.length ? Math.round(median(pitches)) : 175;
    const lowPitch = pitches.length ? Math.round(percentile(pitches, 0.15)) : Math.max(70, medianPitchHz - 25);
    const highPitch = pitches.length ? Math.round(percentile(pitches, 0.85)) : Math.min(390, medianPitchHz + 25);
    const brightnessHz = brightnesses.length ? Math.round(median(brightnesses)) : 1300;

    const toneLabel: VoiceAnalysisResult['toneLabel'] =
      brightnessHz < 950
        ? 'Deep & Warm'
        : brightnessHz < 1350
        ? 'Warm'
        : brightnessHz < 1850
        ? 'Balanced'
        : 'Bright';

    const paceLabel: VoiceAnalysisResult['paceLabel'] =
      syllablesPerSec < 3.0 ? 'Slow' : syllablesPerSec < 4.5 ? 'Natural' : 'Brisk';

    // Classify voice persona & gender from F0 + brightness + cadence
    let estimatedGender: 'female' | 'male' = 'female';
    let estimatedPersona: VoicePersonaId = 'adult-woman';

    if (medianPitchHz < 108) {
      estimatedGender = 'male';
      estimatedPersona = syllablesPerSec < 3.4 ? 'grandfather' : 'adult-man';
    } else if (medianPitchHz < 162) {
      estimatedGender = 'male';
      estimatedPersona = syllablesPerSec < 2.8 ? 'grandfather' : 'adult-man';
    } else if (medianPitchHz < 186) {
      if (brightnessHz >= 1500) {
        estimatedGender = 'female';
        estimatedPersona = syllablesPerSec < 3.1 ? 'grandmother' : 'adult-woman';
      } else {
        estimatedGender = 'male';
        estimatedPersona = syllablesPerSec >= 4.4 ? 'boy-child' : 'adult-man';
      }
    } else if (medianPitchHz < 238) {
      estimatedGender = 'female';
      estimatedPersona = syllablesPerSec < 3.0 ? 'grandmother' : 'adult-woman';
    } else if (medianPitchHz < 272) {
      estimatedGender = brightnessHz < 1450 && syllablesPerSec > 4.2 ? 'male' : 'female';
      estimatedPersona = estimatedGender === 'male' ? 'boy-child' : 'girl-child';
    } else {
      estimatedGender = 'female';
      estimatedPersona = 'girl-child';
    }

    // Relative pitch shift for typical browser TTS baseline (~120Hz male, ~205Hz female)
    const baselineHz = estimatedGender === 'male' ? 122 : 205;
    const rawPitchRatio = medianPitchHz / baselineHz;
    const suggestedPitch = Number(clamp(Math.pow(rawPitchRatio, 0.85), 0.55, 1.72).toFixed(2));

    // Pace multiplier relative to natural ~3.7 syllables/sec
    const rawRate = syllablesPerSec / 3.7;
    const suggestedRate = Number(clamp(rawRate, 0.72, 1.38).toFixed(2));

    return {
      durationSec: Number(durationSec.toFixed(1)),
      medianPitchHz,
      pitchRangeHz: [lowPitch, highPitch],
      brightnessHz,
      toneLabel,
      syllablesPerSec: Number(syllablesPerSec.toFixed(1)),
      paceLabel,
      estimatedGender,
      estimatedPersona,
      suggestedPitch,
      suggestedRate,
      waveform: computeWaveformBars(samples, 42),
      voicedRatio: Number(voicedRatio.toFixed(2)),
    };
  } finally {
    void ctx.close();
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}
