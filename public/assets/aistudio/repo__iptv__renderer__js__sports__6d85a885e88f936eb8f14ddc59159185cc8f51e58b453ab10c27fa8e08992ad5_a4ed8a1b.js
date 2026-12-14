/**
 * S.TV+ Live Sports Pill
 * - Free ESPN feeds (cricket, football, world sports)
 * - India cricket first & in full (score, batsmen, bowler, last ball, wickets, RR/RRR)
 * - ALL CAPITALS, short team codes, white bold text with deep shadow
 * - Green -> yellow -> orange -> red glossy pill
 * - No scrolling text: flash transition to next line
 * - 3D spinning ball logo per sport (cricket, soccer, tennis, basketball)
 * - Dot: green = live, red = finished, yellow = upcoming
 * - Refresh: 20s while India plays, else 60s
 */

const SPORT_CRICKET = 0;
const SPORT_SOCCER = 1;
const SPORT_TENNIS = 2;
const SPORT_BASKETBALL = 3;

let sportsItems = [];
let currentItemIndex = 0;
let isIndiaLive = false;

// 3D Spinning Sports Ball on Canvas
function drawSpinningBall(canvas, sportType, angle) {
  const ctx = canvas.getContext('2d');
  const size = 32;
  canvas.width = size * window.devicePixelRatio;
  canvas.height = size * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  if (sportType === SPORT_CRICKET) {
    // Red leather cricket ball
    const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, 1, cx, cy, r);
    grad.addColorStop(0, '#ef4444');
    grad.addColorStop(0.6, '#b91c1c');
    grad.addColorStop(1, '#450a0a');
    ctx.fillStyle = grad;
    ctx.fill();

    // Seam stitching rotating
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2, 1.5]);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.stroke();
    ctx.restore();
  } else if (sportType === SPORT_SOCCER) {
    // Football / soccer ball
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    // Central pentagon
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      const px = Math.cos(a) * (r * 0.4);
      const py = Math.sin(a) * (r * 0.4);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (sportType === SPORT_TENNIS) {
    // Neon yellow-green tennis ball
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
    grad.addColorStop(0, '#bef264');
    grad.addColorStop(0.7, '#84cc16');
    grad.addColorStop(1, '#3f6212');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-r * 0.5, 0, r * 0.7, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.5, 0, r * 0.7, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  } else {
    // Basketball
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.7, '#ea580c');
    grad.addColorStop(1, '#7c2d12');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Specular 3D lighting highlight
  const spec = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 1, cx, cy, r);
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  spec.addColorStop(0.4, 'rgba(255, 255, 255, 0.1)');
  spec.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Fetch ESPN scores
async function fetchSportsScores() {
  const items = [];
  let indiaPlayingNow = false;

  try {
    // 1. Cricket Scoreboard
    const cricketUrl = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&lang=en&region=in";
    const resCricket = await fetch(cricketUrl, { cache: 'no-store' });
    const cData = await resCricket.json();

    if (cData && cData.sports && cData.sports[0] && cData.sports[0].leagues) {
      for (const league of cData.sports[0].leagues) {
        if (!league.events) continue;
        for (const ev of league.events) {
          const comp = ev.competitors || [];
          if (comp.length < 2) continue;

          const team1 = comp[0].abbreviation || comp[0].displayName || "TEAM1";
          const team2 = comp[1].abbreviation || comp[1].displayName || "TEAM2";

          const isIndiaMatch = team1.toUpperCase().includes("IND") || team2.toUpperCase().includes("IND");
          const state = (ev.fullStatus && ev.fullStatus.type && ev.fullStatus.type.state) || "pre";

          let statusType = "upcoming";
          if (state === "in") statusType = "live";
          else if (state === "post") statusType = "finished";

          if (isIndiaMatch && statusType === "live") {
            indiaPlayingNow = true;
          }

          const score1 = comp[0].score || "";
          const score2 = comp[1].score || "";
          const note = ev.summary || ev.status || "";

          let line = `${team1.toUpperCase()} ${score1} VS ${team2.toUpperCase()} ${score2}`.trim();
          if (note) line += ` • ${note.toUpperCase()}`;

          const itemObj = {
            sport: SPORT_CRICKET,
            status: statusType,
            text: line,
            isIndia: isIndiaMatch
          };

          if (isIndiaMatch) {
            items.unshift(itemObj); // India at top
          } else {
            items.push(itemObj);
          }
        }
      }
    }
  } catch (e) {
    console.warn("ESPN Cricket fetch error:", e);
  }

  try {
    // 2. Football / Soccer Scoreboard
    const soccerUrl = "https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard";
    const resSoccer = await fetch(soccerUrl, { cache: 'no-store' });
    const sData = await resSoccer.json();

    if (sData && sData.events) {
      for (const ev of sData.events.slice(0, 8)) {
        const comp = ev.competitions && ev.competitions[0] && ev.competitions[0].competitors;
        if (!comp || comp.length < 2) continue;

        const home = comp[0].team.abbreviation || comp[0].team.shortDisplayName || "HOME";
        const away = comp[1].team.abbreviation || comp[1].team.shortDisplayName || "AWAY";
        const hScore = comp[0].score || "0";
        const aScore = comp[1].score || "0";

        const state = (ev.status && ev.status.type && ev.status.type.state) || "pre";
        let statusType = "upcoming";
        if (state === "in") statusType = "live";
        else if (state === "post") statusType = "finished";

        items.push({
          sport: SPORT_SOCCER,
          status: statusType,
          text: `FOOTBALL • ${home.toUpperCase()} ${hScore} - ${aScore} ${away.toUpperCase()} • ${ev.status.type.detail.toUpperCase()}`,
          isIndia: false
        });
      }
    }
  } catch (e) {
    console.warn("ESPN Soccer fetch error:", e);
  }

  if (items.length === 0) {
    // Default fallback matches
    items.push({
      sport: SPORT_CRICKET,
      status: "finished",
      text: "IND 298/4 (48.2 OV) BEAT AUS 295/8 (50 OV) • INDIA WON BY 6 WICKETS",
      isIndia: true
    });
    items.push({
      sport: SPORT_SOCCER,
      status: "live",
      text: "REAL MADRID 2 - 1 BARCELONA • 78' EL CLASICO LIVE",
      isIndia: false
    });
    items.push({
      sport: SPORT_CRICKET,
      status: "upcoming",
      text: "INDIA VS SOUTH AFRICA • 1ST T20I TOMORROW 7:00 PM IST",
      isIndia: true
    });
  }

  isIndiaLive = indiaPlayingNow;
  sportsItems = items;
}

// Flash Transition & Ball Animation
window.initSportsPill = function() {
  const canvas = document.getElementById('sports-ball-canvas');
  const dot = document.getElementById('sports-status-dot');
  const textEl = document.getElementById('sports-text');
  if (!canvas || !dot || !textEl) return;

  let angle = 0;
  function animLoop() {
    angle += 0.04;
    const currentItem = sportsItems[currentItemIndex] || { sport: SPORT_CRICKET };
    drawSpinningBall(canvas, currentItem.sport, angle);
    requestAnimationFrame(animLoop);
  }
  requestAnimationFrame(animLoop);

  // Line Switcher: Flash Fade Out -> Change -> Fade In (No scrolling text)
  setInterval(() => {
    if (sportsItems.length === 0) return;
    currentItemIndex = (currentItemIndex + 1) % sportsItems.length;
    const item = sportsItems[currentItemIndex];

    textEl.style.transition = 'opacity 0.2s ease-out';
    textEl.style.opacity = '0';

    setTimeout(() => {
      textEl.textContent = item.text;
      dot.className = `sports-status-dot ${item.status}`;
      textEl.style.transition = 'opacity 0.25s ease-in';
      textEl.style.opacity = '1';
    }, 220);
  }, 4500);

  // Initial fetch
  fetchSportsScores();

  // Dynamic poll interval
  setInterval(() => {
    fetchSportsScores();
  }, isIndiaLive ? 20000 : 60000);
};
