import type {
  BackgroundStyle,
  CaptionSettings,
  CharacterConfig,
  MotionPreset,
  MouthRig,
  ParticleEffect,
  TransitionType,
} from '../types/studio';
import { sanitizeSpeechText } from '../utils/textUtils';

export interface ImageRect {
  x: number;
  y: number;
  w: number;
  h: number;
  centerX: number;
  centerY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
}

export interface SceneRenderSpec {
  image: HTMLImageElement | null;
  motion: MotionPreset;
  motionIntensity: number;
  particles: ParticleEffect;
  bgStyle: BackgroundStyle;
  vignette: boolean;
  colorGrade: CharacterConfig['colorGrade'];
  fitMode: CharacterConfig['fitMode'];
  sceneProgress: number; // 0..1 within this scene
  globalTime: number; // seconds
  mouthRig?: MouthRig;
  mouthOpen?: number; // 0..1
  speechText?: string;
  speechProgress?: number; // 0..1
  caption?: CaptionSettings;
  captionText?: string;
  isTalking?: boolean;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bgStyle: BackgroundStyle,
  image: HTMLImageElement | null,
  t: number
) {
  if (bgStyle === 'blur-fill' && image && image.complete && image.naturalWidth > 0) {
    ctx.save();
    ctx.filter = 'blur(36px) brightness(0.45) saturate(1.25)';
    const imgRatio = image.naturalWidth / image.naturalHeight;
    const canvasRatio = w / h;
    let dw = w * 1.15;
    let dh = h * 1.15;
    if (imgRatio > canvasRatio) {
      dw = dh * imgRatio;
    } else {
      dh = dw / imgRatio;
    }
    ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }

  const grad = ctx.createRadialGradient(
    w * (0.5 + Math.sin(t * 0.4) * 0.08),
    h * 0.35,
    w * 0.05,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.78
  );

  switch (bgStyle) {
    case 'violet-aura':
      grad.addColorStop(0, '#4c1d95');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#09090d');
      break;
    case 'sunset':
      grad.addColorStop(0, '#f59e0b');
      grad.addColorStop(0.45, '#9a3412');
      grad.addColorStop(1, '#1c1917');
      break;
    case 'cyber':
      grad.addColorStop(0, '#0e7490');
      grad.addColorStop(0.5, '#3b0764');
      grad.addColorStop(1, '#020617');
      break;
    case 'studio-light':
      grad.addColorStop(0, '#3f3f46');
      grad.addColorStop(0.6, '#18181b');
      grad.addColorStop(1, '#09090b');
      break;
    case 'midnight':
    case 'blur-fill':
    default:
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#05070c');
      break;
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function getMotionTransform(
  motion: MotionPreset,
  progress: number,
  t: number,
  intensity: number,
  mouthOpen: number,
  headBobAmount: number,
  w: number,
  h: number
) {
  const k = Math.max(0.1, Math.min(1.5, intensity));
  let tx = 0;
  let ty = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotation = 0;

  switch (motion) {
    case 'breathing': {
      const b = Math.sin(t * 2.1);
      scaleX = 1 + b * 0.015 * k;
      scaleY = 1 + b * 0.024 * k;
      ty = -b * h * 0.008 * k;
      break;
    }
    case 'talking-bob': {
      const nod = Math.sin(t * 5.2) * 0.5 + Math.sin(t * 2.3) * 0.5;
      ty = nod * h * 0.012 * k - mouthOpen * h * 0.016 * headBobAmount;
      rotation = Math.sin(t * 1.9) * 0.022 * k + Math.sin(t * 4.5) * mouthOpen * 0.02;
      scaleX = 1.03 + mouthOpen * 0.018;
      scaleY = 1.03 + mouthOpen * 0.018;
      break;
    }
    case 'wave-sway': {
      rotation = Math.sin(t * 2.8) * 0.055 * k;
      tx = Math.sin(t * 2.8) * w * 0.025 * k;
      ty = Math.abs(Math.sin(t * 2.8)) * -h * 0.018 * k;
      scaleX = 1.05;
      scaleY = 1.05;
      break;
    }
    case 'bounce': {
      const hop = Math.abs(Math.sin(t * 4.2));
      ty = -hop * h * 0.055 * k;
      const squash = Math.max(0, 1 - hop * 3.5);
      scaleX = 1 + squash * 0.045 * k;
      scaleY = 1 - squash * 0.035 * k;
      break;
    }
    case 'walk-in': {
      const p = easeInOut(Math.min(1, progress));
      const scale = 0.9 + p * 0.24 * k;
      scaleX = scale;
      scaleY = scale;
      ty = Math.abs(Math.sin(t * 6.5)) * -h * 0.022 * k;
      rotation = Math.sin(t * 3.25) * 0.025 * k;
      break;
    }
    case 'dance': {
      const beat = Math.sin(t * 7.2);
      const half = Math.sin(t * 3.6);
      tx = half * w * 0.04 * k;
      ty = -Math.abs(beat) * h * 0.042 * k;
      rotation = half * 0.075 * k;
      scaleX = 1.06 + beat * 0.035 * k;
      scaleY = 1.06 - beat * 0.025 * k;
      break;
    }
    case 'float': {
      ty = Math.sin(t * 1.45) * h * 0.04 * k;
      tx = Math.cos(t * 0.95) * w * 0.018 * k;
      rotation = Math.sin(t * 1.1) * 0.032 * k;
      scaleX = 1.05;
      scaleY = 1.05;
      break;
    }
    case 'zoom-in': {
      const s = 1 + easeInOut(progress) * 0.22 * k;
      scaleX = s;
      scaleY = s;
      break;
    }
    case 'zoom-out': {
      const s = 1 + (1 - easeInOut(progress)) * 0.22 * k;
      scaleX = s;
      scaleY = s;
      break;
    }
    case 'pan-left': {
      const s = 1.18 + 0.08 * k;
      scaleX = s;
      scaleY = s;
      tx = (0.5 - easeInOut(progress)) * w * 0.12 * k;
      break;
    }
    case 'pan-right': {
      const s = 1.18 + 0.08 * k;
      scaleX = s;
      scaleY = s;
      tx = (easeInOut(progress) - 0.5) * w * 0.12 * k;
      break;
    }
    case 'dramatic-shake': {
      tx = (Math.sin(t * 38) + Math.cos(t * 53)) * w * 0.008 * k;
      ty = (Math.cos(t * 43) + Math.sin(t * 29)) * h * 0.008 * k;
      rotation = Math.sin(t * 27) * 0.022 * k;
      scaleX = 1.07;
      scaleY = 1.07;
      break;
    }
    case 'spin-reveal': {
      const p = Math.min(1, progress * 2.2);
      const ease = 1 - Math.pow(1 - p, 3);
      rotation = (1 - ease) * Math.PI * 0.85 * k;
      const s = 0.55 + ease * 0.45;
      scaleX = s;
      scaleY = s;
      break;
    }
    case 'pulse': {
      const beat = Math.pow(Math.abs(Math.sin(t * 3.1)), 2);
      const s = 1 + beat * 0.08 * k;
      scaleX = s;
      scaleY = s;
      break;
    }
  }

  // Subtle reactive talking lift on top of any motion when speaking
  if (mouthOpen > 0.05 && motion !== 'talking-bob') {
    ty -= mouthOpen * h * 0.008 * headBobAmount;
    const talkBoost = 1 + mouthOpen * 0.012 * headBobAmount;
    scaleX *= talkBoost;
    scaleY *= talkBoost;
  }

  return { tx, ty, scaleX, scaleY, rotation };
}

function getColorFilter(grade: CharacterConfig['colorGrade']): string {
  switch (grade) {
    case 'cinematic':
      return 'contrast(1.12) saturate(1.1) brightness(0.96)';
    case 'vibrant':
      return 'contrast(1.08) saturate(1.38) brightness(1.04)';
    case 'warm':
      return 'sepia(0.18) saturate(1.18) brightness(1.04)';
    case 'cool':
      return 'hue-rotate(12deg) saturate(1.05) brightness(1.02)';
    case 'mono':
      return 'grayscale(1) contrast(1.18)';
    case 'natural':
    default:
      return 'none';
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  effect: ParticleEffect,
  t: number
) {
  if (effect === 'none') return;
  ctx.save();

  if (effect === 'sparkles') {
    const count = 34;
    for (let i = 0; i < count; i++) {
      const bx = hash(i * 3.1);
      const by = hash(i * 7.3);
      const speed = 0.25 + hash(i * 2.7) * 0.45;
      const x = (bx * w + Math.sin(t * 0.8 + i) * 28 + w) % w;
      const y = ((by - t * speed * 0.14) % 1 + 1) % 1 * h;
      const twinkle = Math.max(0, Math.sin(t * (2.5 + hash(i) * 4) + i * 2));
      const size = (4 + hash(i * 5.2) * 10) * twinkle;
      if (size < 1) continue;

      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = twinkle * 0.92;
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#e9d5ff' : '#a5f3fc';
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 === 0 ? size : size * 0.25;
        const a = (p * Math.PI) / 4;
        if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (effect === 'dust') {
    const count = 42;
    for (let i = 0; i < count; i++) {
      const x = ((hash(i * 1.9) + t * 0.015 * (0.5 + hash(i))) % 1) * w;
      const y = (((hash(i * 4.7) - t * 0.02 * (0.5 + hash(i * 2))) % 1) + 1) % 1 * h;
      const r = 1.5 + hash(i * 8.1) * 3.5;
      ctx.fillStyle = `rgba(255, 248, 220, ${0.18 + hash(i * 6.3) * 0.38})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'confetti') {
    const colors = ['#f472b6', '#a78bfa', '#38bdf8', '#fde047', '#34d399', '#fb923c'];
    const count = 58;
    for (let i = 0; i < count; i++) {
      const speed = 0.22 + hash(i * 3.3) * 0.35;
      const x = (hash(i * 2.1) * w + Math.sin(t * 2 + i) * 32 + w) % w;
      const y = ((hash(i * 5.9) + t * speed) % 1) * h;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (2 + hash(i) * 4) + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.88;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  } else if (effect === 'rain') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = 1.8;
    const count = 90;
    for (let i = 0; i < count; i++) {
      const speed = 1.2 + hash(i * 1.3) * 0.8;
      const x = ((hash(i * 6.7) - t * 0.14) % 1 + 1) % 1 * w;
      const y = ((hash(i * 9.1) + t * speed) % 1) * h;
      const len = 18 + hash(i * 2.4) * 26;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.18, y + len);
      ctx.stroke();
    }
  } else if (effect === 'snow') {
    const count = 68;
    for (let i = 0; i < count; i++) {
      const speed = 0.08 + hash(i * 4.1) * 0.14;
      const x = (hash(i * 7.7) * w + Math.sin(t * 1.2 + i) * 24 + w) % w;
      const y = ((hash(i * 2.9) + t * speed) % 1) * h;
      const r = 2 + hash(i * 5.5) * 4.2;
      ctx.fillStyle = `rgba(255,255,255,${0.45 + hash(i) * 0.45})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'neon-glow') {
    const palette = ['rgba(167,139,250,0.22)', 'rgba(34,211,238,0.2)', 'rgba(244,114,182,0.2)'];
    for (let i = 0; i < 12; i++) {
      const x = w * hash(i * 3.7) + Math.sin(t * 0.7 + i) * 45;
      const y = h * hash(i * 6.1) + Math.cos(t * 0.55 + i * 2) * 35;
      const r = 45 + hash(i * 2.2) * 85;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, palette[i % palette.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'speed-lines') {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.hypot(w, h) * 0.62;
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2 + Math.floor(t * 14) * 0.09;
      const innerR = maxR * (0.48 + hash(i + Math.floor(t * 12)) * 0.16);
      ctx.lineWidth = 1.5 + hash(i * 5) * 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawMouthOverlay(
  ctx: CanvasRenderingContext2D,
  rect: ImageRect,
  rig: MouthRig,
  mouthOpen: number,
  t: number,
  isTalking: boolean
) {
  if (!rig.enabled) return;

  const mx = rect.x + rig.x * rect.w;
  const my = rect.y + rig.y * rect.h;
  const baseW = rect.w * 0.115 * rig.scale;
  const open = Math.max(0, Math.min(1, mouthOpen));
  const openH = baseW * (0.12 + open * 0.62);

  // Subtle ambient sound wave halo near mouth when speaking
  if (rig.showSoundWaves && isTalking && open > 0.12) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = rig.lipColor;
    for (let r = 0; r < 2; r++) {
      const wavePhase = ((t * 2.5 + r * 0.5) % 1);
      ctx.globalAlpha = (1 - wavePhase) * 0.45 * open;
      ctx.lineWidth = 2.5;
      const rad = baseW * (0.85 + wavePhase * 1.45);
      ctx.beginPath();
      ctx.arc(0, 0, rad, -0.5, 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rad, Math.PI - 0.5, Math.PI + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate((rig.rotation * Math.PI) / 180);

  // Optional soft skin/shadow patch under mouth to cover static painted smile
  if (rig.skinBlendOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = rig.skinBlendOpacity;
    ctx.fillStyle = '#09090d';
    ctx.beginPath();
    ctx.ellipse(0, 0, baseW * 0.65, baseW * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (rig.style === 'minimal') {
    ctx.strokeStyle = rig.lipColor;
    ctx.fillStyle = rig.insideColor;
    ctx.lineWidth = Math.max(3, baseW * 0.085);
    ctx.lineCap = 'round';
    if (open < 0.12) {
      ctx.beginPath();
      ctx.moveTo(-baseW * 0.45, 0);
      ctx.quadraticCurveTo(0, baseW * 0.12, baseW * 0.45, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, openH * 0.1, baseW * (0.36 + open * 0.1), openH * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (rig.style === 'anime') {
    const mw = baseW * (0.48 + open * 0.08);
    ctx.beginPath();
    ctx.moveTo(-mw, -openH * 0.12);
    ctx.quadraticCurveTo(0, -openH * 0.25, mw, -openH * 0.12);
    ctx.bezierCurveTo(mw * 0.9, openH * 0.95, -mw * 0.9, openH * 0.95, -mw, -openH * 0.12);
    ctx.closePath();

    ctx.fillStyle = rig.insideColor;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (rig.showTeeth && open > 0.18) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-mw, -openH * 0.3, mw * 2, openH * 0.36);
    }
    if (open > 0.24) {
      ctx.fillStyle = rig.tongueColor;
      ctx.beginPath();
      ctx.ellipse(0, openH * 0.72, mw * 0.6, openH * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = rig.lipColor;
    ctx.lineWidth = Math.max(2.5, baseW * 0.055);
    ctx.stroke();
  } else if (rig.style === 'realistic') {
    const mw = baseW * 0.56;
    // Upper lip
    ctx.fillStyle = rig.lipColor;
    ctx.beginPath();
    ctx.moveTo(-mw, 0);
    ctx.quadraticCurveTo(-mw * 0.4, -baseW * 0.18 - openH * 0.12, 0, -baseW * 0.1 - openH * 0.08);
    ctx.quadraticCurveTo(mw * 0.4, -baseW * 0.18 - openH * 0.12, mw, 0);
    ctx.quadraticCurveTo(0, -openH * 0.18, -mw, 0);
    ctx.fill();

    // Cavity
    if (open > 0.08) {
      ctx.beginPath();
      ctx.moveTo(-mw * 0.92, 0);
      ctx.quadraticCurveTo(0, -openH * 0.15, mw * 0.92, 0);
      ctx.quadraticCurveTo(0, openH * 0.95, -mw * 0.92, 0);
      ctx.closePath();
      ctx.fillStyle = rig.insideColor;
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (rig.showTeeth) {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(-mw * 0.7, -openH * 0.2, mw * 1.4, openH * 0.34);
      }
      ctx.fillStyle = rig.tongueColor;
      ctx.beginPath();
      ctx.ellipse(0, openH * 0.65, mw * 0.55, openH * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Lower lip
    ctx.fillStyle = rig.lipColor;
    ctx.beginPath();
    ctx.moveTo(-mw, 0);
    ctx.quadraticCurveTo(0, openH * 0.9, mw, 0);
    ctx.quadraticCurveTo(0, openH * 0.9 + baseW * 0.2, -mw, 0);
    ctx.fill();
  } else {
    // Cute Cartoon style (default)
    const mw = baseW * (0.48 + open * 0.08);
    ctx.beginPath();
    if (open < 0.1) {
      ctx.moveTo(-mw, 0);
      ctx.quadraticCurveTo(0, baseW * 0.18, mw, 0);
      ctx.strokeStyle = rig.lipColor;
      ctx.lineWidth = Math.max(3, baseW * 0.085);
      ctx.lineCap = 'round';
      ctx.stroke();
    } else {
      ctx.ellipse(0, openH * 0.12, mw * 0.92, openH * 0.62, 0, 0, Math.PI * 2);
      ctx.fillStyle = rig.insideColor;
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (rig.showTeeth && open > 0.16) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-mw * 0.68, -openH * 0.6, mw * 1.36, openH * 0.44, 6);
        ctx.fill();
      }
      if (open > 0.22) {
        ctx.fillStyle = rig.tongueColor;
        ctx.beginPath();
        ctx.ellipse(0, openH * 0.56, mw * 0.62, openH * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = rig.lipColor;
      ctx.lineWidth = Math.max(2.5, baseW * 0.065);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(current);
      current = words[i];
    } else {
      current = test;
    }
  }
  lines.push(current);
  return lines;
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  settings: CaptionSettings,
  progress: number
) {
  const cleanedText = sanitizeSpeechText(text);
  if (!settings.enabled || !cleanedText) return;

  const isPortrait = h > w;
  const fontSize = Math.round((settings.fontSize / 100) * Math.min(w, h) * 0.08 + 16);
  const maxWidth = w * (isPortrait ? 0.86 : 0.84);

  ctx.save();
  ctx.font =
    settings.style === 'bold-pop'
      ? `800 ${fontSize}px "Noto Sans Devanagari", "Nirmala UI", "Space Grotesk", "Inter", sans-serif`
      : `600 ${Math.round(fontSize * 0.88)}px "Noto Sans Devanagari", "Nirmala UI", "Inter", sans-serif`;
  ctx.textBaseline = 'middle';

  const words = cleanedText.split(/\s+/).filter(Boolean);
  const activeWordIdx = settings.karaokeHighlight
    ? Math.min(words.length - 1, Math.floor(Math.max(0, Math.min(0.999, progress)) * words.length))
    : -1;

  // Show rolling window of words for bold-pop shorts style if text is long
  let displayWords = words;
  let windowOffset = 0;
  const maxChunk = isPortrait ? 5 : 6;
  if (settings.style === 'bold-pop' && words.length > maxChunk + 1) {
    const active = Math.max(0, activeWordIdx);
    const chunkIndex = Math.floor(active / maxChunk);
    windowOffset = chunkIndex * maxChunk;
    displayWords = words.slice(windowOffset, windowOffset + maxChunk);
  }

  const lines = wrapTextLines(ctx, displayWords.join(' '), maxWidth);
  const lineHeight = fontSize * 1.32;
  const totalH = lines.length * lineHeight;

  // Keep bottom captions inside Instagram Reels / YouTube Shorts safe zone on 9:16
  let baseY = h - totalH / 2 - (isPortrait ? h * 0.14 : h * 0.095);
  if (settings.position === 'center') baseY = h * 0.55;
  if (settings.position === 'top') baseY = totalH / 2 + (isPortrait ? h * 0.11 : h * 0.09);

  if (settings.style === 'classic-bar') {
    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const padX = 28;
    const padY = 16;
    ctx.fillStyle = 'rgba(9, 9, 15, 0.78)';
    ctx.beginPath();
    ctx.roundRect(
      w / 2 - maxLineW / 2 - padX,
      baseY - totalH / 2 - padY,
      maxLineW + padX * 2,
      totalH + padY * 2,
      14
    );
    ctx.fill();
  }

  let runningIdx = windowOffset;
  lines.forEach((line, li) => {
    const y = baseY - totalH / 2 + lineHeight * (li + 0.5);
    const lineWords = line.split(' ');
    const lineWidth = ctx.measureText(line).width;
    let cursorX = w / 2 - lineWidth / 2;

    lineWords.forEach((word, wi) => {
      const isHighlighted = settings.karaokeHighlight && runningIdx === activeWordIdx;
      const wordText = wi < lineWords.length - 1 ? `${word} ` : word;
      const wordWidth = ctx.measureText(wordText).width;

      if (settings.style === 'neon-glow') {
        ctx.shadowColor = isHighlighted ? settings.accentColor : 'rgba(139, 92, 246, 0.8)';
        ctx.shadowBlur = isHighlighted ? 26 : 14;
      } else if (settings.style === 'bold-pop' || settings.style === 'minimal') {
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 3;
      }

      if (settings.style === 'bold-pop') {
        ctx.lineWidth = Math.max(4, fontSize * 0.14);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
        ctx.lineJoin = 'round';
        ctx.strokeText(word, cursorX, y);
      }

      ctx.fillStyle = isHighlighted ? settings.accentColor : '#ffffff';
      ctx.fillText(word, cursorX, y);

      cursorX += wordWidth;
      runningIdx++;
    });
  });

  ctx.restore();
}

export function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: SceneRenderSpec
): ImageRect | null {
  ctx.save();
  drawBackground(ctx, w, h, spec.bgStyle, spec.image, spec.globalTime);

  let renderedRect: ImageRect | null = null;

  if (spec.image && spec.image.complete && spec.image.naturalWidth > 0) {
    const imgW = spec.image.naturalWidth;
    const imgH = spec.image.naturalHeight;
    const imgRatio = imgW / imgH;
    const canvasRatio = w / h;

    let drawW = w;
    let drawH = h;
    if (spec.fitMode === 'cover') {
      if (imgRatio > canvasRatio) {
        drawW = h * imgRatio;
      } else {
        drawH = w / imgRatio;
      }
    } else {
      if (imgRatio > canvasRatio) {
        drawH = w / imgRatio;
      } else {
        drawW = h * imgRatio;
      }
    }

    const headBob = spec.mouthRig?.headBobAmount ?? 0.6;
    const mouthOpen = spec.mouthOpen ?? 0;
    const tr = getMotionTransform(
      spec.motion,
      spec.sceneProgress,
      spec.globalTime,
      spec.motionIntensity,
      mouthOpen,
      headBob,
      w,
      h
    );

    const cx = w / 2 + tr.tx;
    const cy = h / 2 + tr.ty;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tr.rotation);
    ctx.scale(tr.scaleX, tr.scaleY);

    ctx.filter = getColorFilter(spec.colorGrade);
    ctx.drawImage(spec.image, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.filter = 'none';

    renderedRect = {
      x: -drawW / 2,
      y: -drawH / 2,
      w: drawW,
      h: drawH,
      centerX: cx,
      centerY: cy,
      scaleX: tr.scaleX,
      scaleY: tr.scaleY,
      rotation: tr.rotation,
    };

    if (spec.mouthRig) {
      drawMouthOverlay(
        ctx,
        renderedRect,
        spec.mouthRig,
        mouthOpen,
        spec.globalTime,
        Boolean(spec.isTalking)
      );
    }

    ctx.restore();

    // Return screen-space approximate rect for interactive mouth handle dragging
    renderedRect = {
      x: cx - (drawW * tr.scaleX) / 2,
      y: cy - (drawH * tr.scaleY) / 2,
      w: drawW * tr.scaleX,
      h: drawH * tr.scaleY,
      centerX: cx,
      centerY: cy,
      scaleX: tr.scaleX,
      scaleY: tr.scaleY,
      rotation: tr.rotation,
    };
  }

  drawParticles(ctx, w, h, spec.particles, spec.globalTime);

  if (spec.vignette) {
    const vig = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.34,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  if (spec.caption && spec.captionText) {
    drawCaptionOverlay(
      ctx,
      w,
      h,
      spec.captionText,
      spec.caption,
      spec.speechProgress ?? spec.sceneProgress
    );
  }

  ctx.restore();
  return renderedRect;
}

export function renderTransition(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  transition: TransitionType,
  t: number // 0..1
) {
  const p = easeInOut(Math.max(0, Math.min(1, t)));
  ctx.clearRect(0, 0, w, h);

  switch (transition) {
    case 'none':
      ctx.drawImage(p < 0.5 ? fromCanvas : toCanvas, 0, 0, w, h);
      break;
    case 'slide-left':
      ctx.drawImage(fromCanvas, -p * w, 0, w, h);
      ctx.drawImage(toCanvas, (1 - p) * w, 0, w, h);
      break;
    case 'slide-right':
      ctx.drawImage(fromCanvas, p * w, 0, w, h);
      ctx.drawImage(toCanvas, -(1 - p) * w, 0, w, h);
      break;
    case 'wipe':
      ctx.drawImage(fromCanvas, 0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w * p, h);
      ctx.clip();
      ctx.drawImage(toCanvas, 0, 0, w, h);
      ctx.restore();
      break;
    case 'dip-black':
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      if (p < 0.5) {
        ctx.globalAlpha = 1 - p * 2;
        ctx.drawImage(fromCanvas, 0, 0, w, h);
      } else {
        ctx.globalAlpha = (p - 0.5) * 2;
        ctx.drawImage(toCanvas, 0, 0, w, h);
      }
      ctx.globalAlpha = 1;
      break;
    case 'zoom-fade':
      ctx.save();
      ctx.globalAlpha = 1 - p;
      const fs = 1 + p * 0.25;
      ctx.translate(w / 2, h / 2);
      ctx.scale(fs, fs);
      ctx.drawImage(fromCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = p;
      const ts = 0.85 + p * 0.15;
      ctx.translate(w / 2, h / 2);
      ctx.scale(ts, ts);
      ctx.drawImage(toCanvas, -w / 2, -h / 2, w, h);
      ctx.restore();
      break;
    case 'crossfade':
    default:
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(fromCanvas, 0, 0, w, h);
      ctx.globalAlpha = p;
      ctx.drawImage(toCanvas, 0, 0, w, h);
      ctx.globalAlpha = 1;
      break;
  }
}
