// Validate the per-file integrity blocks that electron-builder stored in app.asar's header.
// Usage: node scripts/check-asar-integrity.js <path-to-app.asar>
const crypto = require('crypto');
const fs = require('fs');
const { readAsarHeader } = require('app-builder-lib/out/asar/asar.js');

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/check-asar-integrity.js <app.asar>'); process.exit(2); }

(async () => {
  const { header } = await readAsarHeader(file);
  const root = JSON.parse(header);
  const dataStart = await (async () => {
    // header pickle: [4][pickleSize][stringLen][jsonBytes] -> content starts after aligned json
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    const jsonLen = buf.readUInt32LE(12);
    fs.closeSync(fd);
    // Content starts at 8 + headerPickleSize (json length + 4-byte length prefix, padded).
    return 8 + buf.readUInt32LE(4);
  })();

  const fd = fs.openSync(file, 'r');
  const checked = [];
  const bad = [];
  const walk = (node, name) => {
    if (node.files) { for (const [k, v] of Object.entries(node.files)) walk(v, name ? name + '/' + k : k); return; }
    if (!node.integrity || node.unpacked) return;
    const { algorithm, hash, blockSize } = node.integrity;
    const size = node.size || 0;
    const pos = dataStart + Number(node.offset);
    const whole = crypto.createHash(algorithm.toLowerCase());
    const buf = Buffer.allocUnsafe(size);
    fs.readSync(fd, buf, 0, size, pos);
    whole.update(buf);
    const actualWhole = whole.digest('hex');
    checked.push(name);
    if (actualWhole !== hash) bad.push({ name, kind: 'file', expected: hash, actual: actualWhole });
    if (blockSize > 0) {
      const blocks = node.integrity.blocks || [];
      for (let i = 0; i < blocks.length; i++) {
        const slice = buf.slice(i * blockSize, Math.min((i + 1) * blockSize, size));
        const h = crypto.createHash(algorithm.toLowerCase()).update(slice).digest('hex');
        if (h !== blocks[i]) { bad.push({ name, kind: 'block ' + i, expected: blocks[i], actual: h }); break; }
      }
    }
  };
  walk(root, '');
  fs.closeSync(fd);
  console.log('files with integrity:', checked.length);
  console.log('mismatches:', bad.length);
  for (const b of bad.slice(0, 20)) console.log(' BAD', b.name, b.kind, 'expected', b.expected, 'actual', b.actual);
  process.exit(bad.length ? 1 : 0);
})();
