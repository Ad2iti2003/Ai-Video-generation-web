import type { SceneItem } from '../types/studio';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export interface SampleAvatar {
  id: string;
  name: string;
  imageUrl: string;
  mouthPos: { x: number; y: number; scale: number };
  lipColor: string;
  insideColor: string;
  defaultPrompt: string;
  defaultScript: string;
}

export const SAMPLE_AVATARS: SampleAvatar[] = [
  {
    id: 'nova',
    name: 'Nova (Sci-Fi Host)',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
        <defs>
          <radialGradient id="bg" cx="50%" cy="35%" r="75%">
            <stop offset="0%" stop-color="#312e81"/>
            <stop offset="55%" stop-color="#1e1b4b"/>
            <stop offset="100%" stop-color="#090915"/>
          </radialGradient>
          <radialGradient id="aura" cx="50%" cy="42%" r="36%">
            <stop offset="0%" stop-color="#a855f7" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#a855f7" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="jacket" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6366f1"/>
            <stop offset="100%" stop-color="#312e81"/>
          </linearGradient>
          <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fde2d2"/>
            <stop offset="100%" stop-color="#f1c0a8"/>
          </linearGradient>
          <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#c084fc"/>
            <stop offset="50%" stop-color="#7c3aed"/>
            <stop offset="100%" stop-color="#3b0764"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#bg)"/>
        <circle cx="400" cy="340" r="300" fill="url(#aura)"/>
        <g opacity="0.55">
          <circle cx="130" cy="140" r="3" fill="#e9d5ff"/>
          <circle cx="670" cy="190" r="4" fill="#a5f3fc"/>
          <circle cx="620" cy="110" r="2.5" fill="#fff"/>
          <circle cx="180" cy="590" r="3" fill="#c4b5fd"/>
          <circle cx="690" cy="520" r="2.5" fill="#fff"/>
        </g>
        <!-- Back Hair -->
        <path d="M245 330 C225 460 235 560 290 610 L510 610 C565 560 575 460 555 330 C540 190 480 150 400 150 C320 150 260 190 245 330Z" fill="url(#hair)"/>
        <!-- Shoulders & Jacket -->
        <path d="M180 800 C185 630 275 565 400 565 C525 565 615 630 620 800 Z" fill="url(#jacket)"/>
        <path d="M320 575 L400 665 L480 575 L445 800 L355 800 Z" fill="#18182b"/>
        <path d="M270 620 L345 645 L335 765" stroke="#a5f3fc" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>
        <path d="M530 620 L455 645 L465 765" stroke="#a5f3fc" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.8"/>
        <!-- Glowing Collar -->
        <path d="M318 575 Q400 618 482 575" stroke="#67e8f9" stroke-width="6" fill="none" stroke-linecap="round"/>
        <!-- Neck -->
        <rect x="366" y="485" width="68" height="96" rx="30" fill="#eab89f"/>
        <ellipse cx="400" cy="502" rx="44" ry="18" fill="#d99d82" opacity="0.45"/>
        <!-- Headphones -->
        <path d="M258 345 C258 175 542 175 542 345" stroke="#38bdf8" stroke-width="16" fill="none" stroke-linecap="round"/>
        <rect x="234" y="315" width="46" height="106" rx="22" fill="#0f172a" stroke="#67e8f9" stroke-width="5"/>
        <rect x="520" y="315" width="46" height="106" rx="22" fill="#0f172a" stroke="#67e8f9" stroke-width="5"/>
        <!-- Head -->
        <ellipse cx="400" cy="355" rx="126" ry="145" fill="url(#skin)"/>
        <!-- Blush -->
        <ellipse cx="322" cy="396" rx="26" ry="14" fill="#fb7185" opacity="0.28"/>
        <ellipse cx="478" cy="396" rx="26" ry="14" fill="#fb7185" opacity="0.28"/>
        <!-- Eyes -->
        <g>
          <ellipse cx="348" cy="342" rx="28" ry="30" fill="#ffffff"/>
          <circle cx="350" cy="345" r="18" fill="#4f46e5"/>
          <circle cx="350" cy="345" r="10" fill="#1e1b4b"/>
          <circle cx="342" cy="336" r="6" fill="#ffffff"/>
          <circle cx="358" cy="353" r="3" fill="#a5f3fc"/>
          <path d="M316 320 Q348 298 378 318" stroke="#3b0764" stroke-width="6" fill="none" stroke-linecap="round"/>
        </g>
        <g>
          <ellipse cx="452" cy="342" rx="28" ry="30" fill="#ffffff"/>
          <circle cx="450" cy="345" r="18" fill="#4f46e5"/>
          <circle cx="450" cy="345" r="10" fill="#1e1b4b"/>
          <circle cx="442" cy="336" r="6" fill="#ffffff"/>
          <circle cx="458" cy="353" r="3" fill="#a5f3fc"/>
          <path d="M422 318 Q452 298 484 320" stroke="#3b0764" stroke-width="6" fill="none" stroke-linecap="round"/>
        </g>
        <!-- Eyebrows -->
        <path d="M316 292 Q348 278 376 290" stroke="#581c87" stroke-width="6" fill="none" stroke-linecap="round"/>
        <path d="M424 290 Q452 278 484 292" stroke="#581c87" stroke-width="6" fill="none" stroke-linecap="round"/>
        <!-- Nose -->
        <path d="M400 368 Q393 386 404 391" stroke="#d99d82" stroke-width="4" fill="none" stroke-linecap="round"/>
        <!-- Subtle Base Smile (rigged mouth sits cleanly here) -->
        <path d="M376 425 Q400 432 424 425" stroke="#d07b6e" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.55"/>
        <!-- Front Bangs -->
        <path d="M270 300 C275 190 360 155 425 162 C495 168 532 225 530 305 C495 255 452 238 415 248 C390 255 375 270 350 252 C320 232 295 262 270 300Z" fill="url(#hair)"/>
        <path d="M315 202 Q390 175 462 208" stroke="#f0abfc" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.55"/>
      </svg>
    `),
    mouthPos: { x: 0.5, y: 0.535, scale: 1.0 },
    lipColor: '#d95b7a',
    insideColor: '#59162d',
    defaultPrompt: 'Talking confidently and nodding with magical glowing sparkles',
    defaultScript:
      'Welcome to AnimVox Studio! Upload any avatar or a full story of images, and bring them to life with motion and speech.',
  },
  {
    id: 'byte',
    name: 'Byte (Friendly Bot)',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
        <defs>
          <radialGradient id="bg2" cx="50%" cy="40%" r="75%">
            <stop offset="0%" stop-color="#0f766e"/>
            <stop offset="55%" stop-color="#0f2937"/>
            <stop offset="100%" stop-color="#060c14"/>
          </radialGradient>
          <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="100%" stop-color="#cbd5e1"/>
          </linearGradient>
          <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="100%" stop-color="#020617"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#bg2)"/>
        <circle cx="400" cy="360" r="270" fill="#2dd4bf" opacity="0.14"/>
        <!-- Antenna -->
        <line x1="400" y1="185" x2="400" y2="108" stroke="#94a3b8" stroke-width="14" stroke-linecap="round"/>
        <circle cx="400" cy="96" r="26" fill="#2dd4bf"/>
        <circle cx="392" cy="88" r="8" fill="#ccfbf1"/>
        <!-- Ears -->
        <rect x="195" y="295" width="44" height="120" rx="20" fill="#14b8a6"/>
        <rect x="561" y="295" width="44" height="120" rx="20" fill="#14b8a6"/>
        <!-- Body -->
        <path d="M235 800 C235 600 285 555 400 555 C515 555 565 600 565 800 Z" fill="url(#metal)"/>
        <circle cx="400" cy="675" r="46" fill="#0f172a" stroke="#2dd4bf" stroke-width="8"/>
        <path d="M376 675 L393 692 L428 656" stroke="#5eead4" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Head -->
        <rect x="230" y="185" width="340" height="320" rx="108" fill="url(#metal)"/>
        <rect x="266" y="226" width="268" height="238" rx="76" fill="url(#screen)" stroke="#334155" stroke-width="6"/>
        <!-- Eyes -->
        <circle cx="338" cy="322" r="34" fill="#2dd4bf"/>
        <circle cx="326" cy="310" r="10" fill="#ccfbf1"/>
        <circle cx="462" cy="322" r="34" fill="#2dd4bf"/>
        <circle cx="450" cy="310" r="10" fill="#ccfbf1"/>
        <!-- Cheeks -->
        <ellipse cx="298" cy="378" rx="18" ry="9" fill="#38bdf8" opacity="0.35"/>
        <ellipse cx="502" cy="378" rx="18" ry="9" fill="#38bdf8" opacity="0.35"/>
      </svg>
    `),
    mouthPos: { x: 0.5, y: 0.495, scale: 1.1 },
    lipColor: '#2dd4bf',
    insideColor: '#042f2e',
    defaultPrompt: 'Bouncing happily and waving with futuristic neon orbs',
    defaultScript:
      'Beep boop! Hello creator! I am Byte, ready to animate your characters and narrate your awesome videos!',
  },
  {
    id: 'kai',
    name: 'Kai (Adventure Hero)',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
        <defs>
          <linearGradient id="bg3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f59e0b"/>
            <stop offset="48%" stop-color="#ea580c"/>
            <stop offset="100%" stop-color="#451a03"/>
          </linearGradient>
          <linearGradient id="skin3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f5c6a5"/>
            <stop offset="100%" stop-color="#d99a74"/>
          </linearGradient>
        </defs>
        <rect width="800" height="800" fill="url(#bg3)"/>
        <circle cx="400" cy="310" r="245" fill="#fef08a" opacity="0.35"/>
        <!-- Jacket -->
        <path d="M165 800 C180 620 270 560 400 560 C530 560 620 620 635 800 Z" fill="#1e293b"/>
        <path d="M295 570 L400 710 L505 570 L470 565 L400 650 L330 565 Z" fill="#f97316"/>
        <!-- Scarf -->
        <path d="M280 565 Q400 625 520 565 L505 525 Q400 568 295 525 Z" fill="#dc2626"/>
        <path d="M465 568 L525 715 L465 730 L425 585 Z" fill="#b91c1c"/>
        <!-- Neck -->
        <rect x="364" y="475" width="72" height="88" rx="28" fill="#d99a74"/>
        <!-- Ears -->
        <ellipse cx="272" cy="360" rx="24" ry="34" fill="#d99a74"/>
        <ellipse cx="528" cy="360" rx="24" ry="34" fill="#d99a74"/>
        <!-- Face -->
        <ellipse cx="400" cy="350" rx="124" ry="142" fill="url(#skin3)"/>
        <!-- Hair -->
        <path d="M265 320 L250 225 L312 190 L352 130 L420 165 L485 135 L520 198 L562 232 L538 328 L508 262 L440 242 L392 272 L338 238 Z" fill="#1c1917"/>
        <!-- Eyebrows -->
        <path d="M312 296 L378 308" stroke="#1c1917" stroke-width="11" stroke-linecap="round"/>
        <path d="M488 296 L422 308" stroke="#1c1917" stroke-width="11" stroke-linecap="round"/>
        <!-- Eyes -->
        <ellipse cx="348" cy="346" rx="22" ry="22" fill="#fff"/>
        <circle cx="352" cy="348" r="13" fill="#0f172a"/>
        <circle cx="346" cy="342" r="4.5" fill="#fff"/>
        <ellipse cx="452" cy="346" rx="22" ry="22" fill="#fff"/>
        <circle cx="448" cy="348" r="13" fill="#0f172a"/>
        <circle cx="442" cy="342" r="4.5" fill="#fff"/>
        <!-- Nose -->
        <path d="M400 368 Q392 388 408 394" stroke="#b47551" stroke-width="5" fill="none" stroke-linecap="round"/>
      </svg>
    `),
    mouthPos: { x: 0.5, y: 0.535, scale: 1.0 },
    lipColor: '#b4534a',
    insideColor: '#450a0a',
    defaultPrompt: 'Dramatic heroic zoom with fast anime speed lines and warm sunset',
    defaultScript:
      'Every great story starts with a single frame. Let us turn these pictures into an unforgettable adventure!',
  },
];

export const SAMPLE_STORY_SCENES: SceneItem[] = [
  {
    id: 'demo-scene-1',
    name: 'Scene 1 — Sunrise Peak',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e1b4b"/>
            <stop offset="45%" stop-color="#7c3aed"/>
            <stop offset="80%" stop-color="#f97316"/>
            <stop offset="100%" stop-color="#fde047"/>
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#sky1)"/>
        <circle cx="640" cy="430" r="110" fill="#fef08a" opacity="0.9"/>
        <path d="M0 540 L260 350 L490 500 L760 280 L1040 480 L1280 330 L1280 720 L0 720 Z" fill="#312e81"/>
        <path d="M0 600 L190 460 L440 580 L690 410 L960 560 L1280 430 L1280 720 L0 720 Z" fill="#1e1b4b"/>
        <path d="M0 650 Q320 610 640 645 T1280 630 L1280 720 L0 720 Z" fill="#0f172a"/>
        <!-- Hero silhouette -->
        <circle cx="640" cy="545" r="22" fill="#090915"/>
        <path d="M622 570 L658 570 L668 640 L612 640 Z" fill="#090915"/>
      </svg>
    `),
    duration: 3.5,
    motion: 'zoom-in',
    motionIntensity: 0.7,
    transition: 'crossfade',
    particles: 'dust',
    caption: 'Dawn breaks over the quiet mountain ridge.',
    speechLine: 'At the edge of dawn, our journey begins.',
    bgStyle: 'sunset',
  },
  {
    id: 'demo-scene-2',
    name: 'Scene 2 — Neon Metropolis',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#090918"/>
            <stop offset="65%" stop-color="#3b0764"/>
            <stop offset="100%" stop-color="#be185d"/>
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#sky2)"/>
        <g fill="#0f172a">
          <rect x="40" y="210" width="140" height="510"/>
          <rect x="200" y="130" width="170" height="590"/>
          <rect x="400" y="240" width="130" height="480"/>
          <rect x="560" y="90" width="210" height="630"/>
          <rect x="810" y="170" width="160" height="550"/>
          <rect x="1000" y="110" width="180" height="610"/>
        </g>
        <g fill="#22d3ee" opacity="0.85">
          <rect x="230" y="170" width="110" height="10" rx="4"/>
          <rect x="230" y="210" width="80" height="8" rx="4"/>
          <rect x="600" y="140" width="130" height="12" rx="4"/>
          <rect x="600" y="185" width="95" height="10" rx="4"/>
          <rect x="1030" y="160" width="120" height="10" rx="4"/>
        </g>
        <g fill="#f472b6" opacity="0.85">
          <rect x="70" y="260" width="80" height="10" rx="4"/>
          <rect x="430" y="290" width="70" height="8" rx="4"/>
          <rect x="840" y="230" width="100" height="10" rx="4"/>
          <rect x="840" y="275" width="70" height="8" rx="4"/>
        </g>
        <rect x="0" y="610" width="1280" height="110" fill="#09090d" opacity="0.92"/>
        <line x1="0" y1="620" x2="1280" y2="620" stroke="#22d3ee" stroke-width="5"/>
      </svg>
    `),
    duration: 3.5,
    motion: 'pan-right',
    motionIntensity: 0.75,
    transition: 'slide-left',
    particles: 'neon-glow',
    caption: 'A glowing skyline wakes beneath electric skies.',
    speechLine: 'Ahead lies a city of lights and endless possibility.',
    bgStyle: 'cyber',
  },
  {
    id: 'demo-scene-3',
    name: 'Scene 3 — Starlight Forest',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <radialGradient id="sky3" cx="50%" cy="30%" r="75%">
            <stop offset="0%" stop-color="#0d9488"/>
            <stop offset="50%" stop-color="#0f2937"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#sky3)"/>
        <circle cx="640" cy="210" r="95" fill="#ccfbf1" opacity="0.9"/>
        <g fill="#042f2e">
          <polygon points="100,720 190,340 280,720"/>
          <polygon points="240,720 350,290 460,720"/>
          <polygon points="820,720 930,300 1040,720"/>
          <polygon points="990,720 1100,350 1210,720"/>
        </g>
        <g fill="#fef08a">
          <circle cx="480" cy="460" r="7"/>
          <circle cx="560" cy="390" r="5"/>
          <circle cx="690" cy="490" r="8"/>
          <circle cx="760" cy="360" r="6"/>
          <circle cx="620" cy="540" r="5"/>
        </g>
        <rect x="0" y="620" width="1280" height="100" fill="#020617"/>
      </svg>
    `),
    duration: 3.5,
    motion: 'float',
    motionIntensity: 0.65,
    transition: 'zoom-fade',
    particles: 'sparkles',
    caption: 'Fireflies guide the way through the silver woods.',
    speechLine: 'Even in the quiet night, tiny sparks light the path.',
    bgStyle: 'midnight',
  },
  {
    id: 'demo-scene-4',
    name: 'Scene 4 — Celebration Finale',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <radialGradient id="sky4" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stop-color="#8b5cf6"/>
            <stop offset="55%" stop-color="#4c1d95"/>
            <stop offset="100%" stop-color="#09090d"/>
          </radialGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#sky4)"/>
        <circle cx="640" cy="360" r="210" fill="none" stroke="#c4b5fd" stroke-width="4" opacity="0.4"/>
        <circle cx="640" cy="360" r="290" fill="none" stroke="#a78bfa" stroke-width="2" opacity="0.25"/>
        <text x="640" y="345" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="88" fill="#ffffff">ANIMVOX</text>
        <text x="640" y="420" text-anchor="middle" font-family="Inter, sans-serif" font-weight="600" font-size="34" fill="#ddd6fe" letter-spacing="8">YOUR STORY, IN MOTION</text>
      </svg>
    `),
    duration: 3.5,
    motion: 'pulse',
    motionIntensity: 0.75,
    transition: 'crossfade',
    particles: 'confetti',
    caption: 'Every picture becomes a living video.',
    speechLine: 'With AnimVox Studio, your imagination speaks!',
    bgStyle: 'violet-aura',
  },
];
