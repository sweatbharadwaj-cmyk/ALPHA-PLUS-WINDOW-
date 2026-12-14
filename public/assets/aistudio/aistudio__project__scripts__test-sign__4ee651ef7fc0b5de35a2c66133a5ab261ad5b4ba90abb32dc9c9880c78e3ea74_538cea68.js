// Verify the custom signer works with the certificate in signing/.
// Usage: node scripts/test-sign.js [file]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const signer = require('./sign.js');

const root = path.join(__dirname, '..');
const target = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(process.env.TEMP, 'shwett-sign-test.dll');

if (!fs.existsSync(target)) {
  fs.copyFileSync(path.join(root, 'dist', 'win-unpacked', 'ffmpeg.dll'), target);
  console.log('copied ffmpeg.dll ->', target);
}

(async () => {
  await signer.default({ path: target });
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const env = {
    ...process.env,
    PSModulePath: [
      path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'Modules'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'WindowsPowerShell', 'Modules'),
      path.join(process.env.USERPROFILE || '', 'Documents', 'WindowsPowerShell', 'Modules'),
    ].join(';'),
  };
  const out = execFileSync(exe, [
    '-NoProfile', '-NonInteractive', '-Command',
    `$s = Get-AuthenticodeSignature -LiteralPath '${target.replace(/'/g, "''")}'; "$($s.Status)|$($s.SignerCertificate.Subject)"`,
  ], { encoding: 'utf8', env }).trim();
  console.log('signature:', out);
})();
