import test from 'node:test';
import assert from 'node:assert/strict';
import { IMPLAYER_USER_AGENTS } from './iptvLogic';
import {
  buildImPlayerAttemptPlan,
  evaluateStallRecoveryAction,
  getHlsLiveProfile,
  getMpegtsBufferProfile,
  resolveFfmpegQualityKey,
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

test('getMpegtsBufferProfile uses fast sub-second KB byte stash buffers to prevent live TS micro-stutter', () => {
  for (const mode of ['Low Latency', 'Small (1.5s)', 'Anti-Freeze Balanced', 'Big (8s)', 'Extra Big (15s)']) {
    const profile = getMpegtsBufferProfile(mode);
    assert.equal(profile.enableStashBuffer, true);
    assert.ok(profile.stashInitialSize >= 96 * 1024, `Expected >= 96KB stash, got ${profile.stashInitialSize}`);
    assert.equal(profile.autoCleanupSourceBuffer, true);
  }
  assert.equal(getMpegtsBufferProfile('Anti-Freeze Balanced').stashInitialSize, 128 * 1024);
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

test('buildImPlayerAttemptPlan opens Xtream live DIRECTLY in unified iMPlayer without switching engines or Shaka', () => {
  const plan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/4421.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess1',
    zap: 3,
    hlsSupported: true,
    mpegtsSupported: true,
  });

  // Every single step belongs strictly to unified iMPlayer (zero Shaka, zero secondary player names!)
  for (const step of plan) {
    assert.equal(step.engine, 'iMPlayer');
  }
  // Xtream live starts DIRECTLY on zero-CPU video-copy + AAC remux so AC-3/Dolby channels never fail & switch!
  assert.equal(plan[0].transport, 'ffmpeg-remux');
  assert.ok(plan[0].url.includes('/api/iptv/remux') && plan[0].url.includes('mode=remux'));
  assert.ok(plan.some((p) => p.transport === 'ffmpeg-universal' && p.url.includes('mode=universal')));
  assert.ok(plan.some((p) => p.transport === 'proxy-hls' && p.url.includes('4421.m3u8')));
  assert.ok(plan.some((p) => p.transport === 'proxy-ts' && p.url.includes('/api/radio/stream')));
});

test('buildImPlayerAttemptPlan remuxes MKV VOD directly to MP4 inside unified iMPlayer', () => {
  const mkvPlan = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/movie/demo/pass/9001.mkv',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess5',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
  });
  assert.equal(mkvPlan[0].engine, 'iMPlayer');
  assert.equal(mkvPlan[0].transport, 'ffmpeg-remux');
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

  assert.equal(plan[0].engine, 'iMPlayer');
  assert.equal(plan[0].transport, 'direct-hls');
  assert.equal(plan[0].url, 'http://myiptv.example.com:8080/live/demo/pass/7788.m3u8');
  assert.equal(plan[1].engine, 'iMPlayer');
  assert.equal(plan[1].transport, 'direct-ts');
  assert.equal(plan[1].url, 'http://myiptv.example.com:8080/live/demo/pass/7788.ts');
});

test('buildImPlayerAttemptPlan routes Auto 4K/Xtream to smart PMT remux first and honors explicit quality presets via universal transcode', () => {
  const planAuto4k = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/9988.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_4k',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
    is4kHint: true,
    browserSupportsHevc: false,
  });

  // Auto quality uses smart server PMT inspection (instant direct-copy-all for fake-4K H.264, automatic transcode for true HEVC!)
  assert.equal(planAuto4k[0].engine, 'iMPlayer');
  assert.equal(planAuto4k[0].transport, 'ffmpeg-remux');
  assert.equal(planAuto4k[1].transport, 'ffmpeg-universal');
  assert.equal(planAuto4k[1].codecFallbackOnly, false);

  // Explicit quality selection (4K / 2K / 1080p / 720p / 480p) routes straight to universal scaler at Attempt #1
  const planExplicit4k = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/9988.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_4k_q',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: true,
    qualityPreset: '4K (2160p)',
  });
  assert.equal(planExplicit4k[0].transport, 'ffmpeg-universal');
  assert.ok(planExplicit4k[0].url.includes('q=4k'));
});

test('buildImPlayerAttemptPlan prioritizes Direct-CDN-First for public HTTPS HLS without Shaka', () => {
  const plan = buildImPlayerAttemptPlan({
    rawUrl: 'https://aajtaklive-amd.akamaized.net/hls/live/2014416/aajtak/aajtaklive/live_720p/chunks.m3u8',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_direct',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
  });

  assert.equal(plan[0].engine, 'iMPlayer');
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

test('evaluateStallRecoveryAction stays calm on brief 5s jitter and escalates nudge -> reconnect -> failover only after 7.5s', () => {
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 5.0, recoveryCount: 0, isLive: true }), 'none');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 8.0, recoveryCount: 0, isLive: true }), 'nudge');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 8.0, recoveryCount: 1, isLive: true }), 'reconnect');
  assert.equal(evaluateStallRecoveryAction({ stallSeconds: 8.0, recoveryCount: 2, isLive: true }), 'failover');
});

test('buildImPlayerAttemptPlan routes DASH (.mpd) directly through iMPlayer (no Shaka) and supports Safari fMP4 fallback', () => {
  const dashPlan = buildImPlayerAttemptPlan({
    rawUrl: 'https://cdn.example.com/live/channel1/manifest.mpd',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_dash',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
  });
  assert.equal(dashPlan[0].engine, 'iMPlayer');
  assert.equal(dashPlan[0].transport, 'ffmpeg-universal');
  assert.ok(dashPlan[0].url.includes('out=ts'));

  const safariPlan = buildImPlayerAttemptPlan({
    rawUrl: 'https://cdn.example.com/live/channel2/index.m3u8',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_hls_safari',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: false,
  });
  const safariUniversal = safariPlan.find((p) => p.transport === 'ffmpeg-universal');
  assert.ok(safariUniversal);
  assert.equal(safariUniversal.engine, 'iMPlayer');
  assert.equal(safariUniversal.isMp4Remux, true);
  assert.ok(safariUniversal.url.includes('out=mp4'));
});

test('resolveFfmpegQualityKey maps 4K/2K/FHD/HD/SD presets and buildImPlayerAttemptPlan passes &q= to /api/iptv/remux', () => {
  assert.equal(resolveFfmpegQualityKey('Auto (Best)'), 'auto');
  assert.equal(resolveFfmpegQualityKey('4K (2160p)'), '4k');
  assert.equal(resolveFfmpegQualityKey('2K (1440p)'), '2k');
  assert.equal(resolveFfmpegQualityKey('1080p (FHD)'), '1080p');
  assert.equal(resolveFfmpegQualityKey('720p (HD)'), '720p');
  assert.equal(resolveFfmpegQualityKey('480p (SD)'), '480p');

  const plan4k = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/5512.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_q4k',
    zap: 1,
    hlsSupported: true,
    mpegtsSupported: true,
    is4kHint: true,
    qualityPreset: '4K (2160p)',
  });
  assert.ok(plan4k[0].url.includes('q=4k'), `Expected q=4k in ${plan4k[0].url}`);

  const plan2k = buildImPlayerAttemptPlan({
    rawUrl: 'http://myiptv.example.com:8080/live/demo/pass/5512.ts',
    streamFormat: 'Auto (Smart)',
    uaKey: 'implayer',
    sid: 'sess_q2k',
    zap: 2,
    hlsSupported: true,
    mpegtsSupported: true,
    is4kHint: true,
    qualityPreset: '2K (1440p)',
  });
  assert.ok(plan2k[0].url.includes('q=2k'), `Expected q=2k in ${plan2k[0].url}`);
});
