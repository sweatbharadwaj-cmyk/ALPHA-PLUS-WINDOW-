const fs = require("fs");
const { app } = require("electron");
const path = require("path");

const SETTINGS_PATH = path.join(app.getPath("userData"), "settings.json");

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
    }
  } catch (e) {
    console.error("Failed to load settings:", e);
  }
  return {};
}

function saveSettings(settings) {
  try {
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to save settings:", e);
  }
}

function get(key) {
  const settings = loadSettings();
  if (key === "offerNotificationShown" && settings[key] === undefined) {
    return true;
  }
  return settings[key];
}

function set(key, value) {
  const settings = loadSettings();
  settings[key] = value;
  saveSettings(settings);
}

module.exports = { get, set };
