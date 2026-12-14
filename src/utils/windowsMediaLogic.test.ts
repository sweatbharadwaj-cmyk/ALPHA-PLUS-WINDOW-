import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WindowsMediaFile,
  convertSrtToVtt,
  extractUniqueFolders,
  filterWindowsMedia,
  formatBytes,
  isSupportedMediaFile,
} from './windowsMediaLogic';

test('isSupportedMediaFile recognizes Windows video and audio extensions accurately', () => {
  assert.equal(isSupportedMediaFile('movie.mp4', 'video'), true);
  assert.equal(isSupportedMediaFile('series.mkv', 'video'), true);
  assert.equal(isSupportedMediaFile('song.mp3', 'video'), false);
  assert.equal(isSupportedMediaFile('song.flac', 'audio'), true);
  assert.equal(isSupportedMediaFile('clip.mp4', 'audio'), false);
});

test('formatBytes formats sizes cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024 * 1024 * 42.5), '42.5 MB');
  assert.equal(formatBytes(1024 * 1024 * 1024 * 1.8), '1.8 GB');
});

test('extractUniqueFolders and filterWindowsMedia filter and sort cleanly', () => {
  const files: WindowsMediaFile[] = [
    {
      id: '1',
      name: 'Zebra Clip',
      folder: 'Videos',
      ext: 'MP4',
      size: 500,
      modifiedAt: 100,
      kind: 'video',
      streamUrl: '/api/local-media/stream?p=1',
      source: 'windows-disk',
    },
    {
      id: '2',
      name: 'Alpha Movie',
      folder: 'Downloads',
      ext: 'MKV',
      size: 2000,
      modifiedAt: 300,
      kind: 'video',
      streamUrl: '/api/local-media/stream?p=2',
      source: 'windows-disk',
    },
  ];

  assert.deepEqual(extractUniqueFolders(files), ['All Folders', 'Downloads', 'Videos']);
  assert.equal(filterWindowsMedia(files, 'Downloads', '', 'recent').length, 1);
  assert.equal(filterWindowsMedia(files, 'All Folders', 'alpha', 'recent')[0].id, '2');
  assert.equal(filterWindowsMedia(files, 'All Folders', '', 'name')[0].id, '2');
  assert.equal(filterWindowsMedia(files, 'All Folders', '', 'size')[0].id, '2');
});

test('convertSrtToVtt adds WEBVTT header and converts comma timestamps', () => {
  const srt = '1\n00:00:01,500 --> 00:00:04,250\nHello Windows\n';
  const vtt = convertSrtToVtt(srt);
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('00:00:01.500 --> 00:00:04.250'));
});
