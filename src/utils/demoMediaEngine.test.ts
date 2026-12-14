import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_AUDIO_SPECS,
  buildDemoVideoPosterDataUri,
  generateStudioWavBytes,
} from './demoMediaEngine';

test('generateStudioWavBytes outputs valid 16-bit PCM RIFF/WAVE header and non-zero musical waveform', () => {
  const bytes = generateStudioWavBytes('sapphire-synth', 2, 11025);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Check RIFF / WAVE / fmt / data signatures
  const ascii = (start: number, len: number) =>
    String.fromCharCode(...bytes.slice(start, start + len));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');

  // PCM format = 1, channels = 1, sampleRate = 11025, bitsPerSample = 16
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 11025);
  assert.equal(view.getUint16(34, true), 16);

  const expectedDataBytes = 2 * 11025 * 2;
  assert.equal(view.getUint32(40, true), expectedDataBytes);
  assert.equal(bytes.byteLength, 44 + expectedDataBytes);

  // Confirm waveform contains real non-silent audio energy
  let peak = 0;
  for (let offset = 44; offset < bytes.byteLength; offset += 20) {
    const sample = Math.abs(view.getInt16(offset, true));
    if (sample > peak) peak = sample;
  }
  assert.ok(peak > 4000, `Expected audible waveform peak > 4000, got ${peak}`);
});

test('different studio presets synthesize distinct waveforms and valid SVG video posters', () => {
  const a = generateStudioWavBytes('monsoon-lofi', 1, 8000);
  const b = generateStudioWavBytes('cosmic-arpeggio', 1, 8000);
  assert.equal(a.byteLength, b.byteLength);

  let diffs = 0;
  for (let i = 44; i < a.byteLength; i += 10) {
    if (a[i] !== b[i]) diffs++;
  }
  assert.ok(diffs > 100, 'Different presets must produce distinct audio samples');

  assert.equal(STUDIO_AUDIO_SPECS.length, 4);
  for (const scene of ['aurora', 'himalaya', 'neon-drive'] as const) {
    const uri = buildDemoVideoPosterDataUri(scene);
    assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
  }
});
