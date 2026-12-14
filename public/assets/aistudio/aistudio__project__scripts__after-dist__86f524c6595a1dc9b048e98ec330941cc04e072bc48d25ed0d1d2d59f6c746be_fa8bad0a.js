// Runs automatically after `npm run dist` (npm's post<script> convention).
//
// 1. Every OLD "Shwet Messenger Setup <version>.exe" in the usual places
//    (Desktop, Downloads, the repo root) goes to the Recycle Bin, so a stale
//    installer can't be double-clicked by mistake again.
// 2. The new installer is put on the Desktop — the one place to find it.
// 3. The new version is installed over the existing one (silent; Windows asks
//    once for admin permission because the app lives in Program Files).
//    Set MM_NO_AUTOINSTALL=1 to skip this step.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const version = require(path.join(root, "package.json")).version;
const productName = require(path.join(root, "package.json")).productName || "Shwett Plus";
const newName = `${productName} Setup ${version}.exe`;
const built = path.join(root, "dist", newName);
if (!fs.existsSync(built)) {
  console.error("after-dist: built installer not found:", built);
  process.exit(0);
}

const home = os.homedir();
const desktop = path.join(home, "Desktop");
const places = [
  desktop,
  path.join(home, "OneDrive", "Desktop"),
  path.join(process.env.PUBLIC || "C:\\Users\\Public", "Desktop"),
  path.join(home, "Downloads"),
  root,
];

function toRecycleBin(file) {
  const ps = `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile('${file.replace(/'/g, "''")}', 'OnlyErrorDialogs', 'SendToRecycleBin')`;
  execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { stdio: "ignore" });
}

for (const dir of places) {
  let entries = [];
  try { entries = fs.readdirSync(dir); } catch { continue; }
  for (const name of entries) {
    if (!/^(Shwet Messenger|Shwett Plus) Setup .+\.exe$/i.test(name)) continue;
    if (dir === root && name === newName) continue; // the copy kept next to the project files
    if (dir === desktop && name === newName) continue;
    const file = path.join(dir, name);
    try { toRecycleBin(file); console.log("after-dist: old installer → Recycle Bin:", file); }
    catch (err) { console.warn("after-dist: could not remove", file, err.message); }
  }
}

// Record this installer's SHA-256 as trusted: the app's in-app updater only
// runs an installer whose hash is listed here, so a look-alike
// "Shwet Messenger Setup x.y.z.exe" dropped somewhere can't be launched by it.
try {
  const crypto = require("crypto");
  const sha256 = crypto.createHash("sha256").update(fs.readFileSync(built)).digest("hex");
  const trustDir = path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "Shwet Messenger");
  const trustFile = path.join(trustDir, "trusted-installers.json");
  let trusted = {};
  try { trusted = JSON.parse(fs.readFileSync(trustFile, "utf8")); } catch { }
  trusted[version] = sha256;
  fs.mkdirSync(trustDir, { recursive: true });
  fs.writeFileSync(trustFile, JSON.stringify(trusted, null, 2));
  console.log("after-dist: trusted installer hash recorded:", version, sha256.slice(0, 16) + "…");
} catch (err) {
  console.warn("after-dist: could not record installer hash:", err.message);
}

// A copy next to the project's own files as well (to hand to someone else).
try {
  fs.copyFileSync(built, path.join(root, newName));
  console.log("after-dist: installer copied to project folder:", path.join(root, newName));
} catch (err) {
  console.warn("after-dist: could not copy installer to project folder:", err.message);
}

try {
  fs.copyFileSync(built, path.join(desktop, newName));
  console.log("after-dist: new installer on Desktop:", newName);
} catch (err) {
  console.warn("after-dist: could not copy installer to Desktop:", err.message);
}

if (process.env.MM_NO_AUTOINSTALL === "1") process.exit(0);
try {
  const ps = [
    // Ask the running app to close cleanly first (it flushes every app's
    // storage — killing it mid-write is what logged WhatsApp & co. out).
    // Force only if it is still running after 15 s.
    "$exe = (Get-Process -Name 'Shwett Plus' -ErrorAction SilentlyContinue | Select-Object -First 1).Path;",
    "if ($exe) { Start-Process -FilePath $exe -ArgumentList '--quit-app'; for ($i = 0; $i -lt 30 -and (Get-Process -Name 'Shwett Plus' -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 } }",
    "Get-Process -Name 'Shwet Messenger','Shwett Plus' -ErrorAction SilentlyContinue | Stop-Process -Force;",
    "Start-Sleep -Seconds 2;",
    `$p = Start-Process -FilePath '${built.replace(/'/g, "''")}' -ArgumentList '/S','/allusers' -Verb RunAs -Wait -PassThru;`,
    "exit $p.ExitCode",
  ].join(" ");
  execFileSync("powershell.exe", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
  console.log(`after-dist: ${productName} ${version} installed.`);
  // Relaunch the freshly-installed app (as the normal user, not elevated) so the
  // update is visible immediately on the taskbar/desktop without the user
  // reopening it — otherwise they keep seeing the old, still-open version.
  try {
    const relaunch = [
      "$a = Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object DisplayName -like 'Shwett*' | Select-Object -First 1;",
      "if ($a -and $a.DisplayIcon) { $dir = Split-Path $a.DisplayIcon; $exe = Join-Path $dir '" + productName.replace(/'/g, "''") + ".exe'; if (Test-Path $exe) { Start-Process -FilePath $exe } }",
    ].join(" ");
    execFileSync("powershell.exe", ["-NoProfile", "-Command", relaunch], { stdio: "ignore" });
    console.log("after-dist: relaunched the updated app.");
  } catch { /* non-fatal: the shortcut still works */ }
} catch (err) {
  console.warn("after-dist: automatic install did not complete (permission declined?). Run the installer on the Desktop.");
}
