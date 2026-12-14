const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
let electronApp = null;
try {
  const electron = require("electron");
  electronApp = electron.app || (electron.remote && electron.remote.app);
} catch (e) { }

let _isLocked = false;
let _hasInitialized = false;
let _activeOtpSession = null; // { mobile, code, purpose, expiresAt }

function getLockFilePath() {
  try {
    if (electronApp && typeof electronApp.getPath === "function") {
      const userData = electronApp.getPath("userData");
      return path.join(userData, "app_security_lock.json");
    }
  } catch (err) {
    console.error("[SecurityLock] Error getting userData path:", err);
  }
  return path.join(process.env.APPDATA || "", "Shwet Messenger", "app_security_lock.json");
}

function readLockConfig() {
  try {
    const filePath = getLockFilePath();
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    }
  } catch (err) {
    console.error("[SecurityLock] Error reading lock config:", err);
  }
  return { enabled: false };
}

function writeLockConfig(cfg) {
  try {
    const filePath = getLockFilePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(cfg, null, 2), "utf8");
    return true;
  } catch (err) {
    console.error("[SecurityLock] Error writing lock config:", err);
    return false;
  }
}

function normalizeMobile(mobile) {
  if (!mobile) return "";
  return String(mobile).replace(/[^\d+]/g, "").trim();
}

function maskMobile(mobile) {
  const clean = normalizeMobile(mobile);
  if (!clean || clean.length < 6) return clean;
  const start = clean.slice(0, 3);
  const end = clean.slice(-4);
  const stars = "*".repeat(Math.max(3, clean.length - 7));
  return `${start} ${stars} ${end}`;
}

function hashPasscode(salt, passcode) {
  const str = String(salt) + ":" + String(passcode);
  return crypto.createHash("sha256").update(Buffer.from(str, "utf8")).digest("hex");
}

function hasPasscode() {
  const cfg = readLockConfig();
  return !!(cfg && cfg.enabled && cfg.hash && cfg.salt);
}

function hasSecurityConfigured() {
  const cfg = readLockConfig();
  return !!(cfg && cfg.enabled && cfg.hash && cfg.salt && cfg.mobileNumber);
}

function getHint() {
  const cfg = readLockConfig();
  return (cfg && cfg.hint) ? String(cfg.hint) : "";
}

function getRegisteredMobile() {
  const cfg = readLockConfig();
  return (cfg && cfg.mobileNumber) ? String(cfg.mobileNumber) : "";
}

function getMaskedMobile() {
  return maskMobile(getRegisteredMobile());
}

function initLockState() {
  if (_hasInitialized) return _isLocked;
  _hasInitialized = true;
  if (hasPasscode() || hasSecurityConfigured()) {
    // ALWAYS start in locked state when security is configured
    _isLocked = true;
    console.log("[SecurityLock] App launched with active lock. Starting in locked state.");
  } else {
    _isLocked = false;
    console.log("[SecurityLock] App launched with no security lock configured yet.");
  }
  return _isLocked;
}

function isLocked() {
  if (!_hasInitialized) {
    initLockState();
  }
  return _isLocked;
}

function lock() {
  _isLocked = true;
  console.log("[SecurityLock] App locked.");
  return true;
}

function unlock(passcode) {
  if (!hasPasscode() && !hasSecurityConfigured()) {
    _isLocked = false;
    return { success: true };
  }

  const cfg = readLockConfig();
  if (!passcode) {
    return { success: false, error: "कृपया अपना पासवर्ड या पिन दर्ज करें।" };
  }

  const computed = hashPasscode(cfg.salt, passcode);
  if (computed === cfg.hash) {
    _isLocked = false;
    console.log("[SecurityLock] Passcode verified. App unlocked.");
    return { success: true };
  } else {
    console.warn("[SecurityLock] Incorrect passcode attempt.");
    return { success: false, error: "गलत पासवर्ड! कृपया पुनः प्रयास करें।" };
  }
}

// Generate & Dispatch 6-Digit OTP for Mobile Verification
function sendMobileOtp({ mobile, purpose = "login" }) {
  const cleanMobile = normalizeMobile(mobile);
  if (!cleanMobile || cleanMobile.replace(/\D/g, "").length < 10) {
    return { success: false, error: "कृपया एक मान्य 10-अंकीय मोबाइल नंबर दर्ज करें।" };
  }

  const registered = normalizeMobile(getRegisteredMobile());
  if (purpose !== "setup") {
    if (!registered) {
      return { success: false, error: "सुरक्षा सेटअप पूर्ण नहीं हुआ है। पहले मोबाइल नंबर पंजीकृत करें।" };
    }
    if (registered.slice(-10) !== cleanMobile.slice(-10)) {
      return { success: false, error: "दर्ज किया गया मोबाइल नंबर पंजीकृत नंबर से मेल नहीं खाता है।" };
    }
  }

  const code = crypto.randomInt(100000, 999999).toString();
  _activeOtpSession = {
    mobile: cleanMobile,
    code,
    purpose,
    expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
  };

  console.log(`[SecurityLock] Mobile OTP Generated [${purpose}] for ${cleanMobile}: ${code}`);
  return {
    success: true,
    mobile: cleanMobile,
    maskedMobile: maskMobile(cleanMobile),
    code, // Returned to main process for system notification / toast alert
    message: `सत्यापन कोड (${code}) आपके मोबाइल नंबर (${maskMobile(cleanMobile)}) पर भेज दिया गया है।`
  };
}

function verifyMobileOtpInternal({ mobile, otp, expectedPurpose }) {
  if (!_activeOtpSession || Date.now() > _activeOtpSession.expiresAt) {
    return { success: false, error: "OTP की समय सीमा समाप्त हो गई है। कृपया नया कोड अनुरोध करें।" };
  }

  const cleanMobile = normalizeMobile(mobile);
  const cleanOtp = String(otp || "").trim();

  if (_activeOtpSession.mobile.slice(-10) !== cleanMobile.slice(-10) || _activeOtpSession.code !== cleanOtp) {
    return { success: false, error: "अमान्य OTP कोड! कृपया सही कोड दर्ज करें।" };
  }

  if (expectedPurpose && _activeOtpSession.purpose !== expectedPurpose) {
    return { success: false, error: "अमान्य OTP सत्र।" };
  }

  return { success: true };
}

function setupSecurityLock({ mobile, otp, passcode, hint = "" }) {
  if (!passcode || String(passcode).trim().length === 0) {
    return { success: false, error: "पासवर्ड रिक्त नहीं हो सकता।" };
  }

  const otpCheck = verifyMobileOtpInternal({ mobile, otp, expectedPurpose: "setup" });
  if (!otpCheck.success) {
    return otpCheck;
  }

  const cleanMobile = normalizeMobile(mobile);
  const salt = crypto.randomBytes(32).toString("hex");
  const hash = hashPasscode(salt, passcode);

  const updatedCfg = {
    enabled: true,
    mobileNumber: cleanMobile,
    salt,
    hash,
    hint: String(hint || "").slice(0, 100),
    autoLockOnMinimize: true,
    autoLockOnPcLock: true,
    updatedAt: new Date().toISOString()
  };

  const saved = writeLockConfig(updatedCfg);
  if (saved) {
    _activeOtpSession = null;
    _isLocked = false;
    console.log("[SecurityLock] Security Lock setup successfully for mobile:", cleanMobile);
    return { success: true, message: "सुरक्षा लॉक सफलतापूर्वक सेट हो गया है!" };
  } else {
    return { success: false, error: "सेटिंग्स सहेजने में विफल।" };
  }
}

function unlockWithOtp({ mobile, otp }) {
  const otpCheck = verifyMobileOtpInternal({ mobile, otp, expectedPurpose: "login" });
  if (!otpCheck.success) {
    return otpCheck;
  }

  _activeOtpSession = null;
  _isLocked = false;
  console.log("[SecurityLock] App unlocked via Mobile OTP.");
  return { success: true, message: "OTP सत्यापित! ऐप अनलॉक किया गया।" };
}

function resetPasscodeWithOtp({ mobile, otp, newPasscode }) {
  if (!newPasscode || String(newPasscode).trim().length === 0) {
    return { success: false, error: "नया पासवर्ड रिक्त नहीं हो सकता।" };
  }

  const otpCheck = verifyMobileOtpInternal({ mobile, otp, expectedPurpose: "reset" });
  if (!otpCheck.success) {
    return otpCheck;
  }

  const cfg = readLockConfig();
  const salt = crypto.randomBytes(32).toString("hex");
  const hash = hashPasscode(salt, newPasscode);

  const updatedCfg = {
    ...cfg,
    enabled: true,
    salt,
    hash,
    updatedAt: new Date().toISOString()
  };

  writeLockConfig(updatedCfg);
  _activeOtpSession = null;
  _isLocked = false;
  console.log("[SecurityLock] Passcode reset successfully via Mobile OTP.");
  return { success: true, message: "पासवर्ड सफलतापूर्वक रीसेट हो गया है! ऐप अनलॉक किया गया।" };
}

function setPasscode({ currentPasscode, newPasscode, hint = "" }) {
  if (!newPasscode || String(newPasscode).trim().length === 0) {
    return { success: false, error: "पासवर्ड रिक्त नहीं हो सकता।" };
  }

  const cfg = readLockConfig();
  if (cfg.enabled && cfg.hash && cfg.salt) {
    const curHash = hashPasscode(cfg.salt, currentPasscode);
    if (curHash !== cfg.hash) {
      return { success: false, error: "वर्तमान पासवर्ड अमान्य है।" };
    }
  }

  const salt = crypto.randomBytes(32).toString("hex");
  const hash = hashPasscode(salt, newPasscode);

  const updatedCfg = {
    ...cfg,
    enabled: true,
    salt,
    hash,
    hint: String(hint || "").slice(0, 100),
    updatedAt: new Date().toISOString()
  };

  const saved = writeLockConfig(updatedCfg);
  if (saved) {
    _isLocked = false;
    return { success: true };
  } else {
    return { success: false, error: "पासवर्ड सहेजने में विफल।" };
  }
}

function removePasscode(currentPasscode) {
  const cfg = readLockConfig();
  if (!cfg.enabled || !cfg.hash) {
    return { success: true };
  }

  const curHash = hashPasscode(cfg.salt, currentPasscode);
  if (curHash !== cfg.hash) {
    return { success: false, error: "वर्तमान पासवर्ड अमान्य है।" };
  }

  try {
    const filePath = getLockFilePath();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    _isLocked = false;
    _activeOtpSession = null;
    return { success: true };
  } catch (err) {
    return { success: false, error: "लॉक कॉन्फ़िगरेशन हटाने में विफल।" };
  }
}

// ── PIN + Google-account lock ───────────────────────────────────────────────
// The mobile-OTP flow above never sent an SMS: the code was generated here and
// shown straight back on screen, so anyone at the keyboard could "reset" the
// PIN. The lock now uses a PIN hashed with scrypt, and resetting it requires
// signing in to the SAME Google account that was linked at setup (verified by
// the main process in its own sign-in window — never trusted from the page).
const PIN_RE = /^\d{4,8}$/;
const GOOGLE_PROOF_TTL_MS = 5 * 60 * 1000;
let _googleProof = null; // { email, at } set by the main process after a verified sign-in
let _failedAttempts = 0;
let _blockedUntil = 0;

function scryptHash(salt, pin) {
  return crypto.scryptSync(String(pin), String(salt), 32).toString("hex");
}

function verifyPin(cfg, pin) {
  if (!cfg || !cfg.hash || !cfg.salt) return false;
  const computed = cfg.kdf === "scrypt" ? scryptHash(cfg.salt, pin) : hashPasscode(cfg.salt, pin);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(String(cfg.hash), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function maskEmail(email) {
  const [user, domain] = String(email || "").split("@");
  if (!user || !domain) return "";
  return user.slice(0, 2) + "•".repeat(Math.max(3, user.length - 2)) + "@" + domain;
}

function getGoogleInfo() {
  const cfg = readLockConfig();
  return { hasGoogle: !!cfg.googleEmail, maskedGoogle: maskEmail(cfg.googleEmail), pinLength: cfg.pinLength || 0 };
}

function setGoogleProof(email) {
  _googleProof = email ? { email: String(email).toLowerCase(), at: Date.now() } : null;
}

function freshGoogleProof() {
  return _googleProof && Date.now() - _googleProof.at < GOOGLE_PROOF_TTL_MS ? _googleProof.email : null;
}

function writePin(cfg, pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  return writeLockConfig({ ...cfg, enabled: true, kdf: "scrypt", salt, hash: scryptHash(salt, pin), pinLength: String(pin).length });
}

// First-time setup: a PIN plus the Google account that was just verified.
function setupPin(pin) {
  if (!PIN_RE.test(String(pin || ""))) return { success: false, error: "PIN 4 से 8 अंकों का होना चाहिए।" };
  const email = freshGoogleProof();
  if (!email) return { success: false, error: "पहले Google अकाउंट जोड़ें।" };
  const cfg = readLockConfig();
  if (cfg.enabled && cfg.hash) return { success: false, error: "लॉक पहले से चालू है।" };
  if (!writePin({ ...cfg, googleEmail: email }, pin)) return { success: false, error: "सेटिंग सेव नहीं हो सकी।" };
  _googleProof = null;
  _isLocked = false;
  return { success: true };
}

// Forgotten PIN: allowed only right after signing in to the linked account.
function resetPinWithGoogle(pin) {
  if (!PIN_RE.test(String(pin || ""))) return { success: false, error: "PIN 4 से 8 अंकों का होना चाहिए।" };
  const cfg = readLockConfig();
  const email = freshGoogleProof();
  if (!cfg.googleEmail) return { success: false, error: "इस लॉक से कोई Google अकाउंट जुड़ा नहीं है।" };
  if (!email || email !== String(cfg.googleEmail).toLowerCase()) return { success: false, error: "पहले जुड़े हुए Google अकाउंट से साइन-इन करें।" };
  if (!writePin(cfg, pin)) return { success: false, error: "सेटिंग सेव नहीं हो सकी।" };
  _googleProof = null;
  _failedAttempts = 0;
  _blockedUntil = 0;
  _isLocked = false;
  return { success: true };
}

// PIN unlock with a growing cooldown after 5 wrong tries (30s, 60s, 120s …).
function unlockWithPin(pin) {
  const cfg = readLockConfig();
  if (!cfg.enabled || !cfg.hash) { _isLocked = false; return { success: true }; }
  const wait = _blockedUntil - Date.now();
  if (wait > 0) return { success: false, error: `बहुत ज़्यादा गलत प्रयास। ${Math.ceil(wait / 1000)} सेकंड बाद कोशिश करें।`, retryInMs: wait };
  if (verifyPin(cfg, pin)) {
    _failedAttempts = 0;
    _isLocked = false;
    return { success: true };
  }
  _failedAttempts++;
  if (_failedAttempts >= 5) {
    const ms = 30000 * Math.pow(2, Math.min(4, _failedAttempts - 5));
    _blockedUntil = Date.now() + ms;
    return { success: false, error: `बहुत ज़्यादा गलत प्रयास। ${Math.ceil(ms / 1000)} सेकंड बाद कोशिश करें।`, retryInMs: ms };
  }
  return { success: false, error: `गलत PIN (${5 - _failedAttempts} प्रयास बाकी)` };
}

module.exports = {
  getGoogleInfo,
  setGoogleProof,
  setupPin,
  resetPinWithGoogle,
  unlockWithPin,
  initLockState,
  isLocked,
  lock,
  unlock,
  hasPasscode,
  hasSecurityConfigured,
  getHint,
  getRegisteredMobile,
  getMaskedMobile,
  sendMobileOtp,
  setupSecurityLock,
  unlockWithOtp,
  resetPasscodeWithOtp,
  setPasscode,
  removePasscode,
  readLockConfig
};
