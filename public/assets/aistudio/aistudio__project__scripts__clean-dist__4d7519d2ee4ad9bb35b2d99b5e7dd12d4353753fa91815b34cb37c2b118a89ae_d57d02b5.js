// Runs automatically before `npm run dist` (npm's pre<script> convention).
// electron-builder doesn't remove previous installer artifacts on its own, so
// old "Shwet Messenger Setup <old-version>.exe" files pile up in dist/ next
// to the new one — clear them out first so dist/ only ever holds the current
// build.
const fs = require("fs");
const path = require("path");

const distDir = path.join(__dirname, "..", "dist");

if (fs.existsSync(distDir)) {
  for (const file of fs.readdirSync(distDir)) {
    if (/\.exe$/i.test(file) || /\.exe\.blockmap$/i.test(file) || /^latest.*\.yml$/i.test(file)) {
      fs.unlinkSync(path.join(distDir, file));
      console.log("Removed old installer artifact:", file);
    }
  }
}
