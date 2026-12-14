import test from 'node:test';
import assert from 'node:assert/strict';
import { IMPLAYER_USER_AGENTS } from './iptvLogic';
import {
  buildImPlayerAttemptPlan,
  evaluateStallRecoveryAction,
  getHlsLiveProfile,
  getMpegtsBufferProfile,
  resolveImPlayerUaKey,
} from './implayerEngineLogic';

test('IMPLAYER_USER_AGENTS defaults to iMPlayer and never contains ExoPlayer or VLC', () => {
  assert.ok(IMPLAYER_USER_AGENTS[0].toLowerCase().includes('implayer'));
  for (const ua of IMPLAYER_USER_AGENTS) {
    assert.equal(/exoplayer|vlc/i.test(ua), false, `Forbidden player string in UA: ${ua}`);
  }
});

test('resolveImPlayerUaKey maps presets cleanly without VLC or ExoPlayer', () => {
  assert.equal(resolveImPlayerUaKey('iMPlayer/3.8 (Windows Desktop)'), 'implayer');
  assert.equal(resolveImPlayerUaKey('iMPlayer/3.8 (Android TV)'), 'implayer_tv');
  assert.equal(resolveImPlayerUaKey('iMPlayer/3.8 (Pro Engine)'), 'implayer_pro');
  assert.equal(resolveImPlayerUaKey('IPTVSmartersPro/4.0'), 'smarters');
  assert.equal(resolveImPlayerUaKey('unknown-legacy'), 'implayer');
});

test('getMpegtsBufferProfile always enables stash buffer to prevent live TS micro-stutter', () => {
  for (const mode of ['Low Latency', 'Small (1.5s)', 'Zero-Buffer Default', 'Big (8s)', 'Extra Big (15s)']) {
    const profile = getMpegtsBufferProfile(mode);
    assert.equal(profile.enableStashBuffer, true);
    assert.ok(profile.stashInitialSize >= 160);
    assert.equal(profile.autoCleanupSourceBuffer, true);
  }
  assert.equal(getMpegtsBufferProfile('Big (8s)').liveBufferLatencyChasing, false);
  assert.equal(getMpegtsBufferProfile('Low Latency').liveBufferLatencyChasing, true);
});

test('getHlsLiveProfile honors low-latency and anti-freeze buffer presets without clamping low latency to 12s', () => {
  const low = getHlsLiveProfile('Low Latency');
  assert.equal(low.lowLatencyMode, true);
  assert.equal(low.maxBufferLength, 6);

  const big = getHlsLiveProfile('Extra Big (15s)');
  assert.equal(big.lowLatencyMode, false);
  assert.ok(big.maxBufferLength >= 30);
});

test('buildImPlayerAttemptPlan pairs HLS and MPEG-TS siblings for Xtream URLs so single-format channels always play', () => {
  const plan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/4421.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess1',
    zap: 3,
    hlsSupported: true,
    mpegtsSupported: true,
  });

  assert.equal(plan[0].engine, 'iMPlayer TS');
  assert.ok(plan[0].url.includes('/api/radio/stream'));
  assert.ok(plan.some((p) => p.engine === 'iMPlayer HLS' && p.url.includes('4421.m3u8')));
  assert.ok(plan.some((p) => p.uaKey === 'implayer_tv'));
});

test('buildImPlayerAttemptPlan uses direct streams without localhost proxy inside native Windows Electron', () => {
  const plan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/7788.m3u8',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess2',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
    isNativeElectron: true,
  });

  assert.equal(plan[0].engine, 'iMPlayer HLS');
  assert.equal(plan[0].transport, 'direct-hls');
  assert.equal(plan[0].url, 'http://myiptv.example.com:8080/live/demo/pass/7788.m3u8');
  assert.equal(plan[1].engine, 'iMPlayer TS');
  assert.equal(plan[1].url, 'http://myiptv.example.com:8080/live/demo/pass/7788.ts');
});

test('evaluateStallRecoveryAction escalates from nudge -> reconnect -> failover', () => {
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 2.0, recoveryCount: 0, isLive: true }), 'none');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 0, isLive: true }), 'nudge');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 1, isLive: true }), 'reconnect');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 2, isLive: true }), 'failover');
});
