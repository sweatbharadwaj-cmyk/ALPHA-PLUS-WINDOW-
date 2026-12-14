import type { WindowsMediaFile } from './windowsMediaLogic';

export type StudioTrackPreset =
  | 'sapphire-synth'
  | 'monsoon-lofi'
  | 'cosmic-arpeggio'
  | 'sitara-chill';

export interface StudioTrackSpec {
  id: string;
  preset: StudioTrackPreset;
  name: string;
  folder: string;
  durationSec: number;
  bpm: number;
}

export const STUDIO_AUDIO_SPECS: readonly StudioTrackSpec[] = [
  {
    id: 'studio_audio_sapphire',
    preset: 'sapphire-synth',
    name: 'Midnight Sapphire Synth (24-Bit Studio)',
    folder: 'Crystal Studio Audio',
    durationSec: 12,
    bpm: 96,
  },
  {
    id: 'studio_audio_monsoon',
    preset: 'monsoon-lofi',
    name: 'Monsoon Lo-Fi Rhodes & Rain',
    folder: 'Crystal Studio Audio',
    durationSec: 12,
    bpm: 84,
  },
  {
    id: 'studio_audio_cosmic',
    preset: 'cosmic-arpeggio',
    name: 'Cosmic Crystal Arpeggio',
    folder: 'Crystal Studio Audio',
    durationSec: 12,
    bpm: 112,
  },
  {
    id: 'studio_audio_sitara',
    preset: 'sitara-chill',
    name: 'Golden Sitara Ambient Chill',
    folder: 'Crystal Studio Audio',
    durationSec: 12,
    bpm: 90,
  },
] as const;

const PRESET_CHORDS: Record<StudioTrackPreset, number[][]> = {
  'sapphire-synth': [
    [146.83, 220.0, 261.63, 329.63, 440.0], // Dm9
    [116.54, 174.61, 220.0, 293.66, 349.23], // Bbmaj7
    [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
    [110.0, 164.81, 220.0, 261.63, 329.63], // Am7
  ],
  'monsoon-lofi': [
    [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
    [110.0, 130.81, 164.81, 196.0, 246.94], // Am9
    [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
    [98.0, 146.83, 196.0, 246.94, 329.63], // G13
  ],
  'cosmic-arpeggio': [
    [164.81, 246.94, 329.63, 392.0, 493.88], // Em7
    [130.81, 196.0, 261.63, 329.63, 392.0], // C
    [146.83, 220.0, 293.66, 369.99, 440.0], // D
    [123.47, 185.0, 246.94, 293.66, 369.99], // Bm7
  ],
  'sitara-chill': [
    [146.83, 220.0, 293.66, 329.63, 440.0], // D5/9
    [146.83, 220.0, 277.18, 329.63, 440.0], // Dmaj7
    [146.83, 196.0, 246.94, 293.66, 392.0], // G/D
    [146.83, 220.0, 293.66, 369.99, 440.0], // D
  ],
};

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Pure deterministic 16-bit PCM RIFF/WAV synthesizer.
 * Produces rich multi-harmonic chord + crystalline arpeggio audio tracks locally
 * with zero network dependency so Music Player+ and Video Player+ always play smoothly.
 */
export function generateStudioWavBytes(
  preset: StudioTrackPreset,
  durationSec = 10,
  sampleRate = 22050
): Uint8Array<ArrayBuffer> {
  const numSamples = Math.max(1024, Math.floor(durationSec * sampleRate));
  const dataByteLength = numSamples * 2; // 16-bit mono PCM
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  // Standard RIFF/WAVE PCM header
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const chords = PRESET_CHORDS[preset];
  const chordLenSec = durationSec / chords.length;
  const twoPi = Math.PI * 2;
  const arpStepSec = preset === 'cosmic-arpeggio' ? 0.25 : preset === 'monsoon-lofi' ? 0.5 : 0.375;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor(t / chordLenSec));
    const chord = chords[chordIdx];
    const localChordT = t - chordIdx * chordLenSec;

    // Gentle fade-in and fade-out envelope on the track + per-chord swell
    const trackEnv = Math.min(1, t / 0.35) * Math.min(1, (durationSec - t) / 0.45);
    const chordEnv = 0.72 + 0.28 * Math.sin(Math.min(1, localChordT / chordLenSec) * Math.PI);

    // Warm bass root + harmonic pad
    let sample = 0;
    const bassFreq = chord[0] * 0.5;
    sample += Math.sin(twoPi * bassFreq * t) * 0.26;
    sample += Math.sin(twoPi * chord[0] * t) * 0.16;
    sample += Math.sin(twoPi * chord[1] * t) * 0.13;
    sample += Math.sin(twoPi * chord[2] * t) * 0.11;
    sample += Math.sin(twoPi * chord[3] * t) * 0.09;

    // Shimmering crystalline arpeggio note
    const stepIdx = Math.floor(t / arpStepSec);
    const stepLocalT = t - stepIdx * arpStepSec;
    const arpFreq = chord[(stepIdx % (chord.length - 1)) + 1] * 2;
    const pluckEnv = Math.exp(-stepLocalT * 6.5);
    sample +=
      (Math.sin(twoPi * arpFreq * t) * 0.18 + Math.sin(twoPi * arpFreq * 2 * t) * 0.05) *
      pluckEnv;

    // Soft rhythmic pulse kick on beat
    const beatT = t % (arpStepSec * 2);
    const pulseEnv = Math.exp(-beatT * 22);
    sample += Math.sin(twoPi * (56 + 48 * pulseEnv) * beatT) * 0.14 * pulseEnv;

    const finalVal = Math.max(-0.96, Math.min(0.96, sample * trackEnv * chordEnv));
    view.setInt16(44 + i * 2, Math.round(finalVal * 32767), true);
  }

  return new Uint8Array(buffer);
}

/**
 * Generates crisp bespoke cinema poster artwork data-URI for built-in Video Player+ showcase clips.
 */
export function buildDemoVideoPosterDataUri(scene: 'aurora' | 'himalaya' | 'neon-drive'): string {
  const svgMap: Record<'aurora' | 'himalaya' | 'neon-drive', string> = {
    aurora: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#050b24"/><stop offset="55%" stop-color="#0d2658"/><stop offset="100%" stop-color="#2c125c"/></linearGradient>
        <linearGradient id="aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.1"/><stop offset="35%" stop-color="#34d399" stop-opacity="0.78"/><stop offset="68%" stop-color="#a855f7" stop-opacity="0.75"/><stop offset="100%" stop-color="#ec4899" stop-opacity="0.15"/></linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#bg)"/>
      <path d="M0 155 Q160 65 320 140 T640 110 L640 235 Q480 185 320 220 T0 205 Z" fill="url(#aur)"/>
      <circle cx="110" cy="68" r="2.2" fill="#fff"/><circle cx="240" cy="48" r="1.8" fill="#bae6fd"/><circle cx="485" cy="64" r="2.5" fill="#fde68a"/><circle cx="560" cy="94" r="1.8" fill="#fff"/>
      <polygon points="0,360 140,245 275,360" fill="#060d24" opacity="0.92"/>
      <polygon points="190,360 360,215 530,360" fill="#0a1433" opacity="0.95"/>
      <polygon points="430,360 565,248 640,320 640,360" fill="#050a1e"/>
      <text x="34" y="324" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="800" letter-spacing="1.2">COSMIC AURORA 4K</text>
    </svg>`,
    himalaya: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0c1c42"/><stop offset="52%" stop-color="#1d4ed8"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient>
        <radialGradient id="sun" cx="68%" cy="46%" r="32%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#fb923c" stop-opacity="0.55"/><stop offset="100%" stop-color="#fb923c" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#sky)"/>
      <circle cx="435" cy="165" r="110" fill="url(#sun)"/>
      <polygon points="0,360 155,175 310,360" fill="#1e293b"/>
      <polygon points="155,175 190,220 152,216 124,228" fill="#f8fafc" opacity="0.88"/>
      <polygon points="210,360 390,145 570,360" fill="#0f172a"/>
      <polygon points="390,145 436,204 388,195 344,210" fill="#ffffff" opacity="0.92"/>
      <polygon points="465,360 585,212 640,275 640,360" fill="#090f24"/>
      <text x="34" y="324" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="800" letter-spacing="1.2">HIMALAYAN AERIAL HD</text>
    </svg>`,
    'neon-drive': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="nbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#09061d"/><stop offset="55%" stop-color="#31105f"/><stop offset="100%" stop-color="#090d24"/></linearGradient>
        <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ec4899" stop-opacity="0.65"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0.85"/></linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#nbg)"/>
      <circle cx="320" cy="182" r="64" fill="#fb7185" opacity="0.85"/>
      <rect x="0" y="200" width="640" height="160" fill="#09071a"/>
      <polygon points="270,200 370,200 540,360 100,360" fill="url(#road)" opacity="0.34"/>
      <line x1="320" y1="200" x2="320" y2="360" stroke="#fde047" stroke-width="4" stroke-dasharray="14 12"/>
      <line x1="270" y1="200" x2="100" y2="360" stroke="#38bdf8" stroke-width="3"/>
      <line x1="370" y1="200" x2="540" y2="360" stroke="#ec4899" stroke-width="3"/>
      <text x="34" y="324" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="800" letter-spacing="1.2">NEON NIGHT DRIVE 60FPS</text>
    </svg>`,
  };
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMap[scene])}`;
}

/**
 * Creates 4 real playable studio audio tracks (synthesized WAV blobs) so Music Player+
 * opens with an immediately playable crystal music library alongside Windows folder picking.
 */
export function createDemoAudioTracks(): { tracks: WindowsMediaFile[]; blobUrls: string[] } {
  const blobUrls: string[] = [];
  const now = Date.now();
  const tracks: WindowsMediaFile[] = STUDIO_AUDIO_SPECS.map((spec, idx) => {
    const wavBytes = generateStudioWavBytes(spec.preset, spec.durationSec, 22050);
    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    blobUrls.push(url);
    return {
      id: spec.id,
      name: spec.name,
      folder: spec.folder,
      ext: 'WAV',
      size: wavBytes.byteLength,
      modifiedAt: now - idx * 60_000,
      kind: 'audio',
      streamUrl: url,
      source: 'studio-demo',
      durationSec: spec.durationSec,
    };
  });
  return { tracks, blobUrls };
}

/**
 * Creates 3 playable built-in 60fps Crystal Cinema demo clips (with synchronized studio WAV audio)
 * so Video Player+ never opens empty and every control (play/pause, seek, brightness, volume, snapshot) works instantly.
 */
export function createDemoVideoClips(): { clips: WindowsMediaFile[]; blobUrls: string[] } {
  const blobUrls: string[] = [];
  const now = Date.now();
  const defs: Array<{
    id: string;
    name: string;
    scene: 'aurora' | 'himalaya' | 'neon-drive';
    preset: StudioTrackPreset;
    sizeBytes: number;
  }> = [
    {
      id: 'studio_video_aurora',
      name: 'Cosmic Aurora 4K Showcase',
      scene: 'aurora',
      preset: 'cosmic-arpeggio',
      sizeBytes: 48_600_000,
    },
    {
      id: 'studio_video_himalaya',
      name: 'Himalayan Drone Aerial HD',
      scene: 'himalaya',
      preset: 'sitara-chill',
      sizeBytes: 62_400_000,
    },
    {
      id: 'studio_video_neon',
      name: 'Neon Tokyo Night Drive 60FPS',
      scene: 'neon-drive',
      preset: 'sapphire-synth',
      sizeBytes: 54_200_000,
    },
  ];

  const clips: WindowsMediaFile[] = defs.map((d, idx) => {
    const wavBytes = generateStudioWavBytes(d.preset, 14, 22050);
    const audioUrl = URL.createObjectURL(new Blob([wavBytes], { type: 'audio/wav' }));
    blobUrls.push(audioUrl);
    return {
      id: d.id,
      name: d.name,
      folder: 'Crystal Cinema Demos',
      ext: '4K HDR',
      size: d.sizeBytes,
      modifiedAt: now - idx * 120_000,
      kind: 'video',
      streamUrl: `demo-canvas://${d.scene}`,
      audioTrackUrl: audioUrl,
      posterUrl: buildDemoVideoPosterDataUri(d.scene),
      demoScene: d.scene,
      source: 'studio-demo',
      durationSec: 14,
    };
  });

  return { clips, blobUrls };
}
