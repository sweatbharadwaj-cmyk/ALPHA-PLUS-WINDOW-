import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectMpegTsBuffer } from './mpegtsCodecProbe';

function buildSyntheticTs(streamEntries: Array<{ streamType: number; pid: number }>): Uint8Array {
  const pktSize = 188;
  const buf = new Uint8Array(pktSize * 3);

  // Packet 0: PAT (PID 0x0000) mapping Program 1 -> PMT PID 0x0100
  buf[0] = 0x47;
  buf[1] = 0x40; // PUSI=1, PID=0
  buf[2] = 0x00;
  buf[3] = 0x10; // payload only
  buf[4] = 0x00; // pointer_field = 0
  buf[5] = 0x00; // table_id = 0x00 (PAT)
  const patSectionLen = 5 + 4 + 4; // header(5) + 1 program(4) + CRC(4)
  buf[6] = 0xb0 | ((patSectionLen >> 8) & 0x0f);
  buf[7] = patSectionLen & 0xff;
  buf[13] = 0x00;
  buf[14] = 0x01; // program 1
  buf[15] = 0xe1; // PMT PID = 0x0100
  buf[16] = 0x00;

  // Packet 1: PMT (PID 0x0100)
  const p1 = pktSize;
  buf[p1 + 0] = 0x47;
  buf[p1 + 1] = 0x41; // PUSI=1, PID=0x0100
  buf[p1 + 2] = 0x00;
  buf[p1 + 3] = 0x10;
  buf[p1 + 4] = 0x00; // pointer_field
  buf[p1 + 5] = 0x02; // table_id = 0x02 (PMT)
  const esBytes = streamEntries.length * 5;
  const pmtSectionLen = 9 + esBytes + 4;
  buf[p1 + 6] = 0xb0 | ((pmtSectionLen >> 8) & 0x0f);
  buf[p1 + 7] = pmtSectionLen & 0xff;
  buf[p1 + 15] = 0xf0;
  buf[p1 + 16] = 0x00; // program_info_length = 0
  let pos = p1 + 17;
  for (const s of streamEntries) {
    buf[pos] = s.streamType;
    buf[pos + 1] = 0xe0 | ((s.pid >> 8) & 0x1f);
    buf[pos + 2] = s.pid & 0xff;
    buf[pos + 3] = 0xf0;
    buf[pos + 4] = 0x00; // es_info_length = 0
    pos += 5;
  }

  // Packet 2: Dummy sync packet so 3-packet sync detection succeeds
  buf[pktSize * 2] = 0x47;
  buf[pktSize * 2 + 1] = 0x1f;
  buf[pktSize * 2 + 2] = 0xff;
  buf[pktSize * 2 + 3] = 0x10;

  return buf;
}

test('inspectMpegTsBuffer selects copy-all for native H.264 + AAC live streams', () => {
  const ts = buildSyntheticTs([
    { streamType: 0x1b, pid: 0x0101 }, // H.264
    { streamType: 0x0f, pid: 0x0102 }, // ADTS AAC
  ]);
  const res = inspectMpegTsBuffer(ts);
  assert.equal(res.isValidTs, true);
  assert.equal(res.videoCodec, 'h264');
  assert.equal(res.audioCodec, 'aac');
  assert.equal(res.decision, 'copy-all');
});

test('inspectMpegTsBuffer selects copy-video-aac-audio for H.264 + Dolby AC-3 / MP2 streams', () => {
  const tsAc3 = buildSyntheticTs([
    { streamType: 0x1b, pid: 0x0101 }, // H.264
    { streamType: 0x81, pid: 0x0102 }, // AC-3
  ]);
  const resAc3 = inspectMpegTsBuffer(tsAc3);
  assert.equal(resAc3.isValidTs, true);
  assert.equal(resAc3.videoCodec, 'h264');
  assert.equal(resAc3.audioCodec, 'ac3');
  assert.equal(resAc3.decision, 'copy-video-aac-audio');

  const tsMp2 = buildSyntheticTs([
    { streamType: 0x1b, pid: 0x0101 },
    { streamType: 0x04, pid: 0x0102 }, // MP2
  ]);
  assert.equal(inspectMpegTsBuffer(tsMp2).decision, 'copy-video-aac-audio');
});

test('inspectMpegTsBuffer automatically selects transcode-h264-aac for HEVC (H.265) and MPEG-2 channels', () => {
  const tsHevc = buildSyntheticTs([
    { streamType: 0x24, pid: 0x0101 }, // HEVC
    { streamType: 0x0f, pid: 0x0102 }, // AAC
  ]);
  const resHevc = inspectMpegTsBuffer(tsHevc);
  assert.equal(resHevc.videoCodec, 'hevc');
  assert.equal(resHevc.decision, 'transcode-h264-aac');

  const tsMpeg2 = buildSyntheticTs([
    { streamType: 0x02, pid: 0x0101 }, // MPEG-2
    { streamType: 0x03, pid: 0x0102 }, // MP1/MP2
  ]);
  const resMpeg2 = inspectMpegTsBuffer(tsMpeg2);
  assert.equal(resMpeg2.videoCodec, 'mpeg2');
  assert.equal(resMpeg2.decision, 'transcode-h264-aac');
});

test('inspectMpegTsBuffer detects disguised HLS playlists and invalid HTML/empty bodies', () => {
  const hls = new TextEncoder().encode('#EXTM3U\n#EXT-X-VERSION:3\n');
  const resHls = inspectMpegTsBuffer(hls);
  assert.equal(resHls.isValidTs, false);
  assert.equal(resHls.isHlsText, true);

  const html = new TextEncoder().encode('<html><body>503 Service Unavailable</body></html>');
  const resHtml = inspectMpegTsBuffer(html);
  assert.equal(resHtml.isValidTs, false);
  assert.equal(resHtml.isHlsText, false);
});
