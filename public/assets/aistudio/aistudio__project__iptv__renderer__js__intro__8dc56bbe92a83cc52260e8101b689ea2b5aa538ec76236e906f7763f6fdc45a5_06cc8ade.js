/**
 * S.TV+ Windows Opening Animation
 * Recreates Android StvIntro Canvas Animation:
 * "S" -> "." -> "TV" in rainbow gradient -> "+" rises from behind V and zooms over the screen
 * Signature: "Made by Shwett Kumar (Munger, Bihar)" on a glass plate in script font
 * Total Duration: 3450 ms (< 3.5 s)
 */

window.startIntroAnimation = function(onComplete) {
  const overlay = document.getElementById('intro-overlay');
  const canvas = document.getElementById('intro-canvas');
  if (!overlay || !canvas) {
    if (onComplete) onComplete();
    return;
  }

  const ctx = canvas.getContext('2d');
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const t0 = performance.now();
  const TOTAL_DURATION = 3450; // ms

  function ease(x) {
    x = Math.max(0, Math.min(1, x));
    return 1 - (1 - x) * (1 - x) * (1 - x);
  }

  function back(x) {
    x = Math.max(0, Math.min(1, x));
    return 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2);
  }

  function getHueColor(deg, alpha) {
    const h = ((deg % 360) + 360) % 360;
    return `hsla(${h}, 90%, 65%, ${alpha})`;
  }

  let animFrameId;

  function render(now) {
    const elapsed = now - t0;
    const t = elapsed / 1000;

    if (elapsed >= TOTAL_DURATION) {
      overlay.style.opacity = '0';
      setTimeout(() => {
        overlay.style.display = 'none';
        cancelAnimationFrame(animFrameId);
        if (onComplete) onComplete();
      }, 300);
      return;
    }

    ctx.clearRect(0, 0, width, height);

    // Dynamic background: Plum -> Magenta -> Orange zoom
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#1c051a');
    bgGrad.addColorStop(0.35, '#5c0b41');
    bgGrad.addColorStop(0.7, '#a3223f');
    bgGrad.addColorStop(1, '#db5017');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Font setup
    ctx.save();
    const deg = t * 75;
    const fontSize = Math.min(width * 0.16, height * 0.32);
    ctx.font = `900 ${fontSize}px sans-serif`;

    const textS = "S";
    const textDot = ".";
    const textTV = "TV";

    const wS = ctx.measureText(textS).width;
    const wDot = ctx.measureText(textDot).width;
    const wTV = ctx.measureText(textTV).width;
    const tw = wS + wDot + wTV;

    const x0 = (width - tw) / 2;
    const by = height * 0.54;

    const ks = back(t / 0.6);
    const kd = ease((t - 0.55) / 0.3);
    const kt = ease((t - 0.9) / 0.7);
    const kp = ease((t - 1.7) / 0.6);
    const kz = ease((t - 2.5) / 1.1);

    const wordScale = 1 + 0.45 * kz;

    // Rainbow text gradient
    const rainbow = ctx.createLinearGradient(x0, by - fontSize, x0 + tw, by);
    rainbow.addColorStop(0, getHueColor(deg, 1));
    rainbow.addColorStop(0.33, getHueColor(deg + 80, 1));
    rainbow.addColorStop(0.66, getHueColor(deg + 160, 1));
    rainbow.addColorStop(1, getHueColor(deg + 240, 1));

    // Global word scaling
    ctx.save();
    ctx.translate(width / 2, by - fontSize * 0.35);
    ctx.scale(wordScale, wordScale);
    ctx.translate(-width / 2, -(by - fontSize * 0.35));

    // Letter "S"
    if (ks > 0) {
      ctx.save();
      const cxS = x0 + wS / 2;
      const cyS = by - fontSize * 0.35;
      ctx.translate(cxS, cyS);
      ctx.scale(ks, ks);
      ctx.translate(-cxS, -cyS);

      ctx.fillStyle = rainbow;
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillText(textS, x0, by);
      ctx.restore();
    }

    // Dot "."
    if (kd > 0) {
      ctx.save();
      const dotOffsetY = -fontSize * 0.25 * (1 - kd);
      ctx.fillStyle = rainbow;
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillText(textDot, x0 + wS, by + dotOffsetY);
      ctx.restore();
    }

    // Letters "TV"
    if (kt > 0) {
      ctx.save();
      const tvSlideX = -wTV * 0.5 * (1 - kt);
      ctx.fillStyle = rainbow;
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillText(textTV, x0 + wS + wDot + tvSlideX, by);
      ctx.restore();
    }

    // Neon "+" rising from behind TV and zooming over window
    if (kp > 0 && kz < 1) {
      const cx = x0 + tw - wTV * 0.16;
      const cy = by - fontSize * 0.65;
      const rise = fontSize * 0.32 * kp;
      const r = fontSize * 0.32 * (0.4 + 0.6 * kp) * (1 + 14 * kz * kz);
      const py = cy - rise * (1 - kz);

      ctx.save();
      ctx.lineWidth = Math.max(4, r * 0.45);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 25;

      // Draw Plus
      ctx.beginPath();
      ctx.moveTo(cx - r, py);
      ctx.lineTo(cx + r, py);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, py - r);
      ctx.lineTo(cx, py + r);
      ctx.stroke();

      // White core
      ctx.lineWidth = Math.max(2, r * 0.18);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(cx - r, py);
      ctx.lineTo(cx + r, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, py - r);
      ctx.lineTo(cx, py + r);
      ctx.stroke();

      ctx.restore();
    }

    ctx.restore(); // end global word scaling
    ctx.restore();

    // Signature in bottom-right corner: script font on glass plate
    const ka = ease((t - 1.0) / 0.7);
    if (ka > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ka);

      const sigText = "Made by Shwett Kumar (Munger, Bihar)";
      ctx.font = "italic 700 16px 'Brush Script MT', 'Segoe Script', cursive, sans-serif";
      const sigWidth = ctx.measureText(sigText).width;
      const plateW = sigWidth + 36;
      const plateH = 38;
      const plateX = width - plateW - 28;
      const plateY = height - plateH - 24;

      // Glass plate background
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;

      // Rounded rect plate
      ctx.beginPath();
      ctx.roundRect(plateX, plateY, plateW, plateH, 19);
      ctx.fill();
      ctx.stroke();

      // Script text
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.fillText(sigText, plateX + 18, plateY + 24);

      ctx.restore();
    }

    animFrameId = requestAnimationFrame(render);
  }

  animFrameId = requestAnimationFrame(render);
};
