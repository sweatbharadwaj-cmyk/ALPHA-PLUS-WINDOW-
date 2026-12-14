/**
 * S.TV+ Weather Bar & Rotating Celestial Globe
 * - Open-Meteo multi-city batch forecast + IP location
 * - 3D rotating Sun/Moon globe on canvas with surface texture and specular highlight
 * - Clouds drifting horizontally
 * - 15s current place, then 2s each for Indian/Bihar cities (Munger returns every third)
 * - Google Indian holiday calendar festival ticker
 */

const CITIES = [
  "Munger", "Delhi", "Mumbai", "Kolkata", "Munger", "Chennai", "Bengaluru", "Hyderabad",
  "Munger", "Ahmedabad", "Pune", "Jaipur", "Munger", "Lucknow", "Varanasi", "Jodhpur",
  "Munger", "Patna", "Gaya", "Bhagalpur", "Munger", "Muzaffarpur", "Darbhanga", "Purnia",
  "Munger", "Begusarai"
];

const CITY_COORDS = [
  [25.37, 86.47], [28.61, 77.21], [19.08, 72.88], [22.57, 88.36], [25.37, 86.47], [13.08, 80.27],
  [12.97, 77.59], [17.39, 78.49], [25.37, 86.47], [23.02, 72.57], [18.52, 73.86], [26.91, 75.79],
  [25.37, 86.47], [26.85, 80.95], [25.32, 82.97], [26.24, 73.02], [25.37, 86.47], [25.59, 85.14],
  [24.79, 85.00], [25.25, 86.98], [25.37, 86.47], [26.12, 85.39], [26.15, 85.90], [25.78, 87.47],
  [25.37, 86.47], [25.42, 86.13]
];

const WMO_CODES = {
  0: "Clear Sky",
  1: "Mainly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing Rime Fog",
  51: "Light Drizzle",
  53: "Moderate Drizzle",
  55: "Dense Drizzle",
  61: "Slight Rain",
  63: "Moderate Rain",
  65: "Heavy Rain",
  71: "Slight Snow",
  73: "Moderate Snow",
  75: "Heavy Snow",
  80: "Slight Rain Showers",
  81: "Moderate Showers",
  82: "Violent Rain Showers",
  95: "Thunderstorm",
  96: "Thunderstorm with Slight Hail",
  99: "Thunderstorm with Heavy Hail"
};

let localPlace = "Munger (Bihar)";
let localWeather = { temp: 29, feels: 31, wind: 6, humidity: 62, code: 0, isDay: true };
let cityData = [];
let festivalItems = [];

// Init 3D sphere canvas
function initCelestialCanvas() {
  const canvas = document.getElementById('weather-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 48;
  canvas.width = size * window.devicePixelRatio;
  canvas.height = size * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  let rotation = 0;
  const clouds = [
    { x: -20, y: 14, speed: 0.25, r: 10 },
    { x: -50, y: 26, speed: 0.18, r: 14 }
  ];

  function drawGlobe() {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.42;

    const isDay = localWeather.isDay;

    // Draw Globe Sphere Base
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Base body gradient
    const baseGrad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    if (isDay) {
      baseGrad.addColorStop(0, '#fef08a');
      baseGrad.addColorStop(0.5, '#f59e0b');
      baseGrad.addColorStop(1, '#b45309');
    } else {
      baseGrad.addColorStop(0, '#f8fafc');
      baseGrad.addColorStop(0.4, '#94a3b8');
      baseGrad.addColorStop(1, '#334155');
    }
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // Rotating 3D Texture on axis
    rotation += 0.015;
    ctx.save();
    for (let i = -3; i <= 3; i++) {
      const offset = ((rotation + i * 0.6) % (Math.PI * 2));
      const stripeX = cx + Math.sin(offset) * r;
      const stripeWidth = Math.cos(offset) * r * 0.5;

      if (stripeWidth > 0) {
        ctx.fillStyle = isDay ? 'rgba(217, 119, 6, 0.22)' : 'rgba(51, 65, 85, 0.35)';
        ctx.beginPath();
        ctx.ellipse(stripeX, cy, Math.abs(stripeWidth), r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 3D Specular lighting highlight
    const specGrad = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 2, cx, cy, r);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    specGrad.addColorStop(0.3, 'rgba(255, 255, 255, 0.25)');
    specGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    specGrad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end clip

    // Drifting puffy clouds across (never orbit)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = 4;
    for (const c of clouds) {
      c.x += c.speed;
      if (c.x > size + 20) c.x = -40;

      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r * 0.7, 0, Math.PI * 2);
      ctx.arc(c.x + c.r * 0.5, c.y - c.r * 0.3, c.r * 0.8, 0, Math.PI * 2);
      ctx.arc(c.x + c.r, c.y, c.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    requestAnimationFrame(drawGlobe);
  }

  drawGlobe();
}

// Fetch user IP location
async function fetchIpLocation() {
  try {
    const res = await fetch('http://ip-api.com/json', { timeout: 8000 });
    const data = await res.json();
    if (data && data.city) {
      localPlace = data.city;
      fetchLocalWeather(data.lat, data.lon);
    } else {
      localPlace = "Munger";
      fetchLocalWeather(25.37, 86.47);
    }
  } catch (e) {
    localPlace = "Munger";
    fetchLocalWeather(25.37, 86.47);
  }
}

// Fetch Open-Meteo current weather
async function fetchLocalWeather(lat, lon) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
    if (data && data.current) {
      localWeather = {
        temp: Math.round(data.current.temperature_2m),
        feels: Math.round(data.current.apparent_temperature),
        wind: Math.round(data.current.wind_speed_10m),
        humidity: data.current.relative_humidity_2m,
        code: data.current.weather_code,
        isDay: data.current.is_day === 1
      };
    }
  } catch (e) {
    console.warn('Weather fetch error:', e);
  }
}

// Batch fetch cities of India and Bihar
async function fetchBatchCities() {
  try {
    const lats = CITY_COORDS.map(c => c[0]).join(',');
    const lons = CITY_COORDS.map(c => c[1]).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m&timezone=auto`;
    const res = await fetch(url);
    const dataList = await res.json();

    if (Array.isArray(dataList)) {
      cityData = dataList.map((item, idx) => ({
        city: CITIES[idx],
        temp: Math.round(item.current.temperature_2m),
        feels: Math.round(item.current.apparent_temperature),
        wind: Math.round(item.current.wind_speed_10m),
        humidity: item.current.relative_humidity_2m,
        code: item.current.weather_code,
        isDay: item.current.is_day === 1
      }));
    }
  } catch (e) {
    console.warn('Cities weather batch error:', e);
  }
}

// Google Indian Holiday Calendar parser
async function fetchFestivalCalendar() {
  try {
    const url = "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";
    const res = await fetch("/api/ics");
    const text = await res.text();
    const lines = text.split(/\r?\n/);

    const events = [];
    let curDate = null;

    for (const line of lines) {
      if (line.startsWith("DTSTART;VALUE=DATE:") || line.startsWith("DTSTART:")) {
        curDate = line.substring(line.length - 8);
      } else if (line.startsWith("SUMMARY:") && curDate) {
        const name = line.substring(8).trim().replace(/\\,/g, ",");
        events.push({ date: curDate, name });
        curDate = null;
      }
    }

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcoming = [];
    for (const ev of events) {
      if (ev.date.length === 8) {
        const y = parseInt(ev.date.slice(0, 4), 10);
        const m = parseInt(ev.date.slice(4, 6), 10) - 1;
        const d = parseInt(ev.date.slice(6, 8), 10);
        const evDate = new Date(y, m, d);
        const diffDays = Math.round((evDate - today) / (1000 * 60 * 60 * 24));

        if (diffDays >= 0 && diffDays <= 15) {
          upcoming.push({ days: diffDays, name: ev.name });
        }
      }
    }

    upcoming.sort((a, b) => a.days - b.days);
    festivalItems = upcoming;
  } catch (e) {
    console.warn('Festival calendar fetch error:', e);
    festivalItems = [
      { days: 0, name: "Diwali Festivities" },
      { days: 5, name: "Chhath Puja Special" },
      { days: 12, name: "Guru Nanak Jayanti" }
    ];
  }
}

// UI Ticker Loop
function startWeatherRotation() {
  const elTemp = document.getElementById('weather-temp');
  const elPlace = document.getElementById('weather-place');
  const elSky = document.getElementById('weather-sky');
  const elDetails = document.getElementById('weather-details');
  const elFestival = document.getElementById('weather-festival');
  const elTime = document.getElementById('weather-time');
  const elDate = document.getElementById('weather-date');

  function updateClock() {
    const now = new Date();
    if (elTime) elTime.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (elDate) elDate.textContent = now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  setInterval(updateClock, 1000);
  updateClock();

  // City rotation: 15s local, then 2s for each city in CITIES list
  const cycleTime = 15000 + 2000 * CITIES.length;

  setInterval(() => {
    const nowMs = performance.now();
    const t = nowMs % cycleTime;

    let currentItem = localWeather;
    let placeName = localPlace;

    if (t >= 15000 && cityData.length > 0) {
      const cityIdx = Math.floor((t - 15000) / 2000) % cityData.length;
      currentItem = cityData[cityIdx];
      placeName = currentItem.city;
    }

    if (elTemp) elTemp.textContent = `${currentItem.temp}°`;
    if (elPlace) elPlace.textContent = placeName;
    if (elSky) elSky.textContent = WMO_CODES[currentItem.code] || "Partly Cloudy";
    if (elDetails) {
      elDetails.textContent = `Feels: ${currentItem.feels}° • Humidity: ${currentItem.humidity}% • Wind: ${currentItem.wind} km/h`;
    }
  }, 1000);

  // Festival ticker rotation every 3.5s
  setInterval(() => {
    if (!elFestival) return;
    if (festivalItems.length === 0) {
      elFestival.textContent = "Welcome to S.TV+ • Shwett Kumar (Munger, Bihar)";
      return;
    }
    const idx = Math.floor(performance.now() / 3500) % festivalItems.length;
    const item = festivalItems[idx];
    if (item.days === 0) {
      elFestival.textContent = `🎉 Today: ${item.name}`;
    } else if (item.days === 1) {
      elFestival.textContent = `✨ Tomorrow: ${item.name}`;
    } else {
      elFestival.textContent = `🗓️ ${item.name} in ${item.days} days`;
    }
  }, 1000);
}

window.initWeatherBar = function() {
  initCelestialCanvas();
  fetchIpLocation();
  fetchBatchCities();
  fetchFestivalCalendar();
  startWeatherRotation();

  // Auto refresh every 15 mins
  setInterval(() => {
    fetchIpLocation();
    fetchBatchCities();
    fetchFestivalCalendar();
  }, 15 * 60 * 1000);
};
