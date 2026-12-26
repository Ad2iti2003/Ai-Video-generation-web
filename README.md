# AnimVox Studio

A sleek dark-mode web studio that turns **a character/avatar + action prompt** or **multiple storyboard images** into **animated, talking videos** — working immediately for free in your browser, with optional plug-in AI cloud APIs.

## Features

- **Character Action Mode**
  - Upload any character/avatar image (or try 3 built-in sample avatars in 1 click).
  - Write a natural prompt describing what the character is doing (e.g., *"Smiling and waving happily with sparkles"*, *"Energetic dancing with confetti"*, *"Talking like a podcast host"*).
  - Smart prompt parser automatically maps keywords to motion animations, particle FX, background aura, and color grading.
- **Multi-Image Storyboard Mode**
  - Drag and drop multiple images to build a full animated video sequence.
  - Reorder, duplicate, or delete scenes; customize per-scene duration, motion, transitions (`Crossfade`, `Slide`, `Zoom Fade`, `Wipe`, `Dip to Black`), particle FX, and narration lines.
  - Includes a 1-click **Demo Story** with 4 illustrated scenes.
- **Talking Character & Speech**
  - **4 Voice Sources**: Browser Text-to-Speech, Built-in Microphone Recorder, Custom Audio Upload (MP3/WAV/OGG), and optional **ElevenLabs AI Voice**.
  - **Interactive Talking Mouth Rig**: Drag the mouth marker right onto your character's face in the live preview, switch styles (`Cartoon`, `Anime`, `Realistic`, `Minimal`), tune size/color/head-bob/sound waves, and drive real-time lip-sync from audio amplitude or speech cadence.
  - **Dynamic Karaoke Captions**: Animated word-by-word subtitles in `Bold Pop (Shorts)`, `Classic Bar`, `Neon Glow`, and `Minimal` styles.
- **In-Browser Video Export**
  - Export `16:9`, `9:16` (Reels/Shorts), or `1:1` videos in **720p** or **1080p** at **30/60 FPS** directly to `.webm`.
  - Mic recordings, uploaded audio, and ElevenLabs MP3 audio are mixed directly into the exported video track.
- **Optional AI Cloud Backend (`server/index.js`)**
  - Zero-dependency Node.js proxy for **fal.ai** (Kling image-to-video), **Replicate** (Minimax Video-01 Live), **ElevenLabs** (AI TTS), and **D-ID** (talking-head API).

## Quick Start

```bash
# 1. Install frontend dependencies
npm install

# 2. Run both the frontend studio (http://localhost:5173) and optional API backend (http://localhost:3001)
npm run dev:all
```

Or run only the free browser studio:

```bash
npm run dev
```

## Optional: Enable AI Cloud Providers

Copy `.env.example` to `.env` and add only the keys you want to use:

```env
FAL_KEY=
REPLICATE_API_TOKEN=
ELEVENLABS_API_KEY=
DID_API_KEY=
```

You can also enter session-only keys inside the app via **Settings (gear icon)**.
