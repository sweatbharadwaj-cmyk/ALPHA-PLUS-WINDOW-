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

test('getMpegtsBufferProfile always uses real KB byte stash buffers to prevent live TS micro-stutter', () => {
  for (const mode of ['Low Latency', 'Small (1.5s)', 'Anti-Freeze Balanced', 'Big (8s)', 'Extra Big (15s)']) {
    const profile = getMpegtsBufferProfile(mode);
    assert.equal(profile.enableStashBuffer, true);
    assert.ok(profile.stashInitialSize >= 192 * 1024, `Expected >= 192KB stash, got ${profile.stashInitialSize}`);
    assert.equal(profile.autoCleanupSourceBuffer, true);
  }
  assert.equal(getMpegtsBufferProfile('Anti-Freeze Balanced').stashInitialSize, 384 * 1024);
  assert.equal(getMpegtsBufferProfile('Extra Big (15s)').stashInitialSize, 1024 * 1024);
  assert.equal(getMpegtsBufferProfile('Big (8s)').liveBufferLatencyChasing, false);
  assert.equal(getMpegtsBufferProfile('Low Latency').liveBufferLatencyChasing, true);
});

test('getHlsLiveProfile honors low-latency and anti-freeze buffer presets with resilient retry counts', () => {
  const low = getHlsLiveProfile('Low Latency');
  assert.equal(low.lowLatencyMode, true);
  assert.equal(low.maxBufferLength, 6);
  assert.ok(low.manifestLoadingMaxRetry >= 4);

  const balanced = getHlsLiveProfile('Anti-Freeze Balanced');
  assert.equal(balanced.lowLatencyMode, false);
  assert.ok(balanced.maxBufferLength >= 20);
  assert.ok(balanced.manifestLoadingMaxRetry >= 6);
  assert.ok(balanced.fragLoadingMaxRetry >= 6);

  const big = getHlsLiveProfile('Extra Big (15s)');
  assert.equal(big.lowLatencyMode, false);
  assert.ok(big.maxBufferLength >= 30);
  assert.ok(big.manifestLoadingMaxRetry >= 8);
});

test('buildImPlayerAttemptPlan pairs HLS, MPEG-TS, and FFmpeg Remux/Universal fallbacks for Xtream URLs', () => {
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
  assert.ok(plan.some((p) => p.engine === 'iMPlayer Remux' && p.url.includes('/api/iptv/remux') && p.url.includes('mode=remux')));
  assert.ok(plan.some((p) => p.engine === 'iMPlayer Universal' && p.url.includes('/api/iptv/remux') && p.url.includes('mode=universal')));
});

test('buildImPlayerAttemptPlan prioritizes FFmpeg Audio Fix / Universal when selected and remuxes MKV VOD to MP4', () => {
  const remuxPlan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/5512.ts',
    streamFormat: 'FFmpeg Audio Fix',
    uaKey: 'implayer',
    sid: 'sess3',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: true,
  });
  assert.equal(remuxPlan[0].engine, 'iMPlayer Remux');
  assert.equal(remuxPlan[0].transport, 'ffmpeg-remux');

  const universalPlan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/5512.ts',
    streamFormat: 'FFmpeg Universal',
    uaKey: 'implayer',
    sid: 'sess4',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: true,
  });
  assert.equal(universalPlan[0].engine, 'iMPlayer Universal');
  assert.equal(universalPlan[0].transport, 'ffmpeg-universal');

  const mkvPlan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/movie/demo/pass/9001.mkv',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess5',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
  });
  assert.equal(mkvPlan[0].engine, 'iMPlayer Remux');
  assert.equal(mkvPlan[0].isMp4Remux, true);
  assert.ok(mkvPlan[0].url.includes('out=mp4'));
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

test('buildImPlayerAttemptPlan prioritizes Direct-CDN-First for public HTTPS HLS and marks auto FFmpeg as codecFallbackOnly', () => {
  const plan = buildImPlayerAttemptPlan({
    rawUrl: 'https://aajtaklive-amd.akamaized.net/hls/live/2014416/aajtak/aajtaklive/live_720p/chunks.m3u8',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_direct',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
  });

  assert.equal(plan[0].transport, 'direct-hls');
  assert.equal(plan[0].url, 'https://aajtaklive-amd.akamaized.net/hls/live/2014416/aajtak/aajtaklive/live_720p/chunks.m3u8');
  assert.equal(plan[1].transport, 'proxy-hls');
  assert.ok(plan[1].url.includes('/api/radio/hls'));

  const autoFfmpegSteps = plan.filter((p) => p.transport === 'ffmpeg-remux' || p.transport === 'ffmpeg-universal');
  assert.ok(autoFfmpegSteps.length >= 2);
  for (const step of autoFfmpegSteps) {
    assert.equal(step.codecFallbackOnly, true);
  }

  // When host is cached as proxy-hls (CORS blocked), proxy-hls should go first
  const cachedProxyPlan = buildImPlayerAttemptPlan({
    rawUrl: 'https://corsblocked.example.com/live/stream.m3u8',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_cached',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: true,
    cachedTransport: 'proxy-hls',
  });
  assert.equal(cachedProxyPlan[0].transport, 'proxy-hls');
});

test('evaluateStallRecoveryAction escalates from nudge -> reconnect -> failover', () => {
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 2.0, recoveryCount: 0, isLive: true }), 'none');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 0, isLive: true }), 'nudge');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 1, isLive: true }), 'reconnect');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 4.5, recoveryCount: 2, isLive: true }), 'failover');
});
