// electron-builder custom signer: Authenticode-signs every exe/dll it asks about with the
// "Shwett Plus" code-signing certificate (signing/ShwettPlus_codesign.pfx, password in
// signing/pfx_password.txt — both are git-ignored). Uses PowerShell's Set-AuthenticodeSignature,
// so it needs no extra tools and no symlink privilege. A timestamp is added so the signature
// stays valid after the certificate's own validity period.
//
// The certificate is self-signed: Windows shows "Shwett Plus / Shwet Kumar" as the publisher only
// on a PC that trusts ShwettPlus_codesign.cer (Trusted Publishers). Nothing here changes any
// Windows trust setting.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const pfx = path.join(root, "signing", "ShwettPlus_codesign.pfx");
const pwFile = path.join(root, "signing", "pfx_password.txt");

exports.default = async function sign(configuration) {
  const file = configuration.path;
  if (!file || !fs.existsSync(pfx) || !fs.existsSync(pwFile)) {
    console.warn("sign.js: certificate missing — leaving unsigned:", file);
    return;
  }
  const ps = [
    "$ErrorActionPreference='Stop';",
    "$cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($env:SIGN_PFX, $env:SIGN_PW, [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::DefaultKeySet);",
    "$r = Set-AuthenticodeSignature -LiteralPath $env:SIGN_TARGET -Certificate $cert -HashAlgorithm SHA256 -TimestampServer 'http://timestamp.digicert.com';",
    "if ($r.Status -ne 'Valid' -and $r.Status -ne 'UnknownError') { Write-Error ('sign status: ' + $r.Status + ' ' + $r.StatusMessage) }",
  ].join(" ");
  // Use the full path: the bare "pwsh.exe" under WindowsApps is a Store app-execution alias and
  // spawning it from Node fails with EPERM on this machine. Windows PowerShell 5.1 always exists.
  const psExe = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  // A build shell started from PowerShell 7 exports its own PSModulePath. Windows PowerShell 5.1
  // would then load PS7's type data and fail with "extended type data ... AuditToString is already
  // present", which made every signature attempt fail. Give 5.1 only its own module folders.
  const psModulePath = [
    path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "Modules"),
    path.join(process.env.ProgramFiles || "C:\\Program Files", "WindowsPowerShell", "Modules"),
    path.join(process.env.USERPROFILE || "", "Documents", "WindowsPowerShell", "Modules"),
  ].join(";");
  const env = {
    ...process.env,
    PSModulePath: psModulePath,
    SIGN_PFX: pfx,
    SIGN_PW: fs.readFileSync(pwFile, "utf8").trim(),
    SIGN_TARGET: file,
  };
  try {
    execFileSync(psExe, ["-NoProfile", "-NonInteractive", "-Command", ps], { env, stdio: "pipe" });
    console.log("sign.js: signed", path.basename(file));
  } catch (err) {
    // A failed signature must never produce a broken installer: say so and carry on unsigned.
    console.warn("sign.js: could not sign", path.basename(file), "-", String((err.stderr || err.message || err)).slice(0, 300));
  }
};
