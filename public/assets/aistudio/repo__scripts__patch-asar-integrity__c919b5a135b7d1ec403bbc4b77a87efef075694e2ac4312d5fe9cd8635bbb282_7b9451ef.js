// Patch the ELECTRONASAR integrity resource of a copy of the packaged exe, so we can learn
// which byte range Electron 44 hashes (experiment for the ASAR Integrity Violation).
// Usage: node scripts/patch-asar-integrity.js <srcExe> <dstExe> <appAsarHash> [defaultAppHash]
const fs = require('fs');
const path = require('path');
const { NtExecutable, NtExecutableResource } = require('resedit');

const [src, dst, appHash, defaultHash] = process.argv.slice(2);
if (!src || !dst || !appHash) {
  console.error('usage: node scripts/patch-asar-integrity.js <srcExe> <dstExe> <appAsarHash> [defaultAppHash]');
  process.exit(2);
}

const buffer = fs.readFileSync(src);
const executable = NtExecutable.from(buffer, { ignoreCert: true });
const resource = NtExecutableResource.from(executable);

const entries = resource.entries.filter((e) => String(e.type).toUpperCase() !== 'INTEGRITY');
const lang = resource.entries.find((e) => e.lang)?.lang ?? 1033;
const codepage = resource.entries.find((e) => e.codepage)?.codepage ?? 1200;
const list = [{ file: 'resources\\app.asar', alg: 'SHA256', value: appHash }];
if (defaultHash) list.push({ file: 'resources\\default_app.asar', alg: 'SHA256', value: defaultHash });
entries.push({ type: 'INTEGRITY', id: 'ELECTRONASAR', bin: Buffer.from(JSON.stringify(list)), lang, codepage });
resource.entries.length = 0;
for (const e of entries) resource.entries.push(e);
resource.outputResource(executable);
fs.writeFileSync(dst, Buffer.from(executable.generate()));
console.log('patched:', path.basename(dst), 'app.asar hash ->', appHash);
