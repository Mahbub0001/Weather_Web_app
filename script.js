/* ============================================================
   SkyCast – Dynamic Animated Weather App
   Powered by WeatherAPI.com
   Features: live weather, 24h hourly + 3-day forecast, geolocation,
   air quality, sun/moon astronomy, °C/°F toggle, dark/light theme,
   autocomplete search, recent-search chips, dynamic animated
   backgrounds & weather particle effects.
   ============================================================ */

const API_KEY = "a7f2c4de49c24511a35173503252501";
const BASE = "https://api.weatherapi.com/v1";

// ---- State ----------------------------------------------------
let unit = localStorage.getItem("sc_unit") || "c";       // 'c' | 'f'
let lastData = null;                                       // last forecast response
const POPULAR = ["London", "New York", "Tokyo", "Dubai", "Sydney"];

// ---- DOM refs -------------------------------------------------
const $ = (id) => document.getElementById(id);
const input = $("location");
const goBtn = $("checkWeather");
const btnText = goBtn.querySelector(".btn-text");
const btnSpinner = goBtn.querySelector(".btn-spinner");
const suggestionsEl = $("suggestions");
const chipsEl = $("chips");

// ============================================================
//  INIT
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  // restore theme
  if (localStorage.getItem("sc_theme") === "dark") {
    document.body.classList.add("dark-mode");
    $("themeIcon").textContent = "☀️";
  }
  // restore unit label
  $("unitToggle").textContent = unit === "c" ? "°C" : "°F";

  renderChips();

  // ambient background animation at start
  applyWeatherTheme({ code: 1000, isDay: isDaytime() });

  // try to load the last searched city or geolocate
  const last = localStorage.getItem("sc_lastCity");
  if (last) {
    input.value = last;
    fetchWeather(last);
  }
});

// ============================================================
//  EVENTS
// ============================================================
goBtn.addEventListener("click", () => {
  const loc = input.value.trim();
  if (!loc) return showError("Please enter a location!");
  fetchWeather(loc);
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    hideSuggestions();
    const loc = input.value.trim();
    if (loc) fetchWeather(loc);
  }
});

// Autocomplete (debounced) using WeatherAPI search endpoint
let suggestTimer = null;
input.addEventListener("input", () => {
  const q = input.value.trim();
  clearTimeout(suggestTimer);
  if (q.length < 3) return hideSuggestions();
  suggestTimer = setTimeout(() => fetchSuggestions(q), 300);
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrap")) hideSuggestions();
});

$("themeToggle").addEventListener("click", toggleTheme);
$("unitToggle").addEventListener("click", toggleUnit);
$("geoBtn").addEventListener("click", useGeolocation);

// ============================================================
//  FETCHERS
// ============================================================
async function fetchWeather(query) {
  setLoading(true);
  hideSuggestions();
  try {
    const url = `${BASE}/forecast.json?key=${API_KEY}&q=${encodeURIComponent(query)}&days=3&aqi=yes&alerts=yes`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) {
      showError("Location not found! Please enter a valid location.");
    } else {
      lastData = data;
      renderWeather(data);
      saveRecent(data.location.name);
      localStorage.setItem("sc_lastCity", data.location.name);
    }
  } catch (err) {
    showError("Failed to fetch weather data. Please try again later.");
  } finally {
    setLoading(false);
  }
}

async function fetchSuggestions(q) {
  try {
    const res = await fetch(`${BASE}/search.json?key=${API_KEY}&q=${encodeURIComponent(q)}`);
    const list = await res.json();
    if (!Array.isArray(list) || list.length === 0) return hideSuggestions();
    suggestionsEl.innerHTML = "";
    list.slice(0, 6).forEach((item) => {
      const div = document.createElement("div");
      div.textContent = `${item.name}, ${item.region ? item.region + ", " : ""}${item.country}`;
      div.addEventListener("click", () => {
        input.value = item.name;
        hideSuggestions();
        fetchWeather(item.name);
      });
      suggestionsEl.appendChild(div);
    });
    suggestionsEl.classList.remove("hidden");
  } catch {
    hideSuggestions();
  }
}

function useGeolocation() {
  if (!navigator.geolocation) return showError("Geolocation is not supported by your browser.");
  const geoBtn = $("geoBtn");
  geoBtn.textContent = "…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      geoBtn.textContent = "📍";
      fetchWeather(`${pos.coords.latitude},${pos.coords.longitude}`);
    },
    () => {
      geoBtn.textContent = "📍";
      showError("Unable to get your location. Please allow location access.");
    },
    { timeout: 10000 }
  );
}

// ============================================================
//  RENDER
// ============================================================
function renderWeather(data) {
  $("errorMessage").classList.add("hidden");
  const result = $("result");
  result.classList.remove("hidden");

  const cur = data.current;
  const loc = data.location;
  const day = data.forecast.forecastday[0];

  // Header
  $("locationName").textContent = `${loc.name}, ${loc.country}`;
  $("localTime").textContent = formatLocalTime(loc.localtime);
  $("conditionIcon").src = "https:" + cur.condition.icon;
  $("conditionIcon").alt = cur.condition.text;
  $("condition").textContent = cur.condition.text;

  // Temp
  updateTempDisplay();

  // Stats
  $("humidity").textContent = cur.humidity + "%";
  $("wind").textContent = cur.wind_kph;
  $("windDir").textContent = cur.wind_dir;
  $("pressure").textContent = cur.pressure_mb;
  $("uv").textContent = cur.uv;
  $("visibility").textContent = cur.vis_km;

  // Air quality
  renderAQI(cur.air_quality);

  // Astronomy
  $("sunrise").textContent = day.astro.sunrise;
  $("sunset").textContent = day.astro.sunset;
  $("moonPhase").textContent = day.astro.moon_phase;
  $("moonIcon").textContent = moonEmoji(day.astro.moon_phase);

  // Forecasts
  renderHourly(data);
  renderDaily(data);

  // Dynamic theme based on condition
  applyWeatherTheme({ code: cur.condition.code, isDay: cur.is_day === 1 });
}

function updateTempDisplay() {
  if (!lastData) return;
  const cur = lastData.current;
  const t = unit === "c" ? cur.temp_c : cur.temp_f;
  const feels = unit === "c" ? cur.feelslike_c : cur.feelslike_f;
  $("temperature").textContent = Math.round(t);
  $("tempUnit").textContent = unit === "c" ? "°C" : "°F";
  $("feelsLike").textContent = `Feels like ${Math.round(feels)}°`;
}

function renderAQI(aq) {
  if (!aq) return;
  const idx = aq["us-epa-index"] || 1;                     // 1..6
  const labels = ["", "Good", "Moderate", "Unhealthy (Sensitive)", "Unhealthy", "Very Unhealthy", "Hazardous"];
  const colors = ["", "#43c463", "#f6c344", "#ff9f43", "#ee5253", "#8e44ad", "#7e1e1e"];
  $("aqiBadge").textContent = labels[idx];
  $("aqiBadge").style.background = colors[idx];
  $("aqiFill").style.width = (idx / 6 * 100) + "%";
  $("aqiFill").style.background = colors[idx];
  $("aqiDetail").textContent =
    `PM2.5: ${aq.pm2_5.toFixed(1)} µg/m³ · PM10: ${aq.pm10.toFixed(1)} · O₃: ${aq.o3.toFixed(1)}`;
}

function renderHourly(data) {
  const wrap = $("hourly");
  wrap.innerHTML = "";
  const nowEpoch = data.location.localtime_epoch;
  // gather next 24 hours across day 0 and day 1
  const hours = [];
  data.forecast.forecastday.forEach((d) => hours.push(...d.hour));
  const upcoming = hours.filter((h) => h.time_epoch >= nowEpoch - 3600).slice(0, 24);

  upcoming.forEach((h, i) => {
    const card = document.createElement("div");
    card.className = "hour-card";
    card.style.animationDelay = (i * 0.03) + "s";
    const t = unit === "c" ? h.temp_c : h.temp_f;
    const hr = new Date(h.time_epoch * 1000).toLocaleTimeString([], { hour: "2-digit" });
    card.innerHTML = `
      <span class="hour-time">${hr}</span>
      <img src="https:${h.condition.icon}" alt="${h.condition.text}">
      <span class="hour-temp">${Math.round(t)}°</span>
      <span class="hour-rain">💧${h.chance_of_rain}%</span>`;
    wrap.appendChild(card);
  });
}

function renderDaily(data) {
  const wrap = $("daily");
  wrap.innerHTML = "";
  data.forecast.forecastday.forEach((d, i) => {
    const card = document.createElement("div");
    card.className = "day-card";
    card.style.animationDelay = (i * 0.08) + "s";
    const max = unit === "c" ? d.day.maxtemp_c : d.day.maxtemp_f;
    const min = unit === "c" ? d.day.mintemp_c : d.day.mintemp_f;
    const name = i === 0 ? "Today" : new Date(d.date).toLocaleDateString([], { weekday: "long" });
    card.innerHTML = `
      <span class="day-name">${name}</span>
      <img src="https:${d.day.condition.icon}" alt="${d.day.condition.text}">
      <span class="day-rain">💧${d.day.daily_chance_of_rain}%</span>
      <span class="day-temps">${Math.round(max)}° <span class="lo">${Math.round(min)}°</span></span>`;
    wrap.appendChild(card);
  });
}

// ============================================================
//  DYNAMIC THEME / WEATHER FX
// ============================================================
function applyWeatherTheme({ code, isDay }) {
  const body = document.body;
  body.classList.remove("cond-clear", "cond-clouds", "cond-rain", "cond-snow", "cond-storm", "cond-mist", "cond-night");

  let cls = "cond-clear";
  if (!isDay) cls = "cond-night";
  if (code === 1000 && isDay) cls = "cond-clear";
  else if ([1003, 1006, 1009].includes(code)) cls = "cond-clouds";
  else if ([1030, 1135, 1147].includes(code)) cls = "cond-mist";
  else if ([1063,1150,1153,1180,1183,1186,1189,1192,1195,1240,1243,1246,1063].includes(code)) cls = "cond-rain";
  else if ([1066,1069,1114,1117,1210,1213,1216,1219,1222,1225,1255,1258,1279,1282].includes(code)) cls = "cond-snow";
  else if ([1087,1273,1276,1087].includes(code)) cls = "cond-storm";

  // night overrides keep dark sky but allow precipitation FX
  body.classList.add(cls);
  renderFX(cls, isDay);
}

function renderFX(cls, isDay) {
  const fx = $("weatherFx");
  fx.innerHTML = "";

  if (cls === "cond-rain" || cls === "cond-storm") {
    for (let i = 0; i < 60; i++) {
      const d = document.createElement("div");
      d.className = "drop";
      d.style.left = Math.random() * 100 + "vw";
      d.style.animationDuration = (0.5 + Math.random() * 0.6) + "s";
      d.style.animationDelay = Math.random() * 2 + "s";
      d.style.opacity = 0.3 + Math.random() * 0.5;
      fx.appendChild(d);
    }
    if (cls === "cond-storm") {
      const bolt = document.createElement("div");
      bolt.className = "bolt";
      fx.appendChild(bolt);
    }
  } else if (cls === "cond-snow") {
    const flakes = ["❄", "❅", "❆"];
    for (let i = 0; i < 45; i++) {
      const f = document.createElement("div");
      f.className = "flake";
      f.textContent = flakes[Math.floor(Math.random() * flakes.length)];
      f.style.left = Math.random() * 100 + "vw";
      f.style.fontSize = (10 + Math.random() * 16) + "px";
      f.style.animationDuration = (5 + Math.random() * 6) + "s";
      f.style.animationDelay = Math.random() * 5 + "s";
      fx.appendChild(f);
    }
  } else if (cls === "cond-clouds" || cls === "cond-mist") {
    for (let i = 0; i < 5; i++) {
      const c = document.createElement("div");
      c.className = "cloud";
      const w = 80 + Math.random() * 120;
      c.style.width = w + "px";
      c.style.height = (w * 0.4) + "px";
      c.style.top = (5 + Math.random() * 50) + "vh";
      c.style.animationDuration = (30 + Math.random() * 40) + "s";
      c.style.animationDelay = -Math.random() * 40 + "s";
      c.style.opacity = 0.4 + Math.random() * 0.4;
      fx.appendChild(c);
    }
  } else if (cls === "cond-clear" && isDay) {
    const sun = document.createElement("div");
    sun.className = "sunbeam";
    fx.appendChild(sun);
  } else if (cls === "cond-night") {
    // twinkling stars
    for (let i = 0; i < 50; i++) {
      const s = document.createElement("div");
      s.className = "flake";
      s.textContent = "·";
      s.style.left = Math.random() * 100 + "vw";
      s.style.top = Math.random() * 100 + "vh";
      s.style.color = "#fff";
      s.style.fontSize = (8 + Math.random() * 14) + "px";
      s.style.animation = "pulse " + (1.5 + Math.random() * 2.5) + "s ease-in-out infinite";
      s.style.position = "absolute";
      fx.appendChild(s);
    }
  }
}

// ============================================================
//  TOGGLES
// ============================================================
function toggleTheme() {
  const dark = document.body.classList.toggle("dark-mode");
  $("themeIcon").textContent = dark ? "☀️" : "🌙";
  localStorage.setItem("sc_theme", dark ? "dark" : "light");
}

function toggleUnit() {
  unit = unit === "c" ? "f" : "c";
  localStorage.setItem("sc_unit", unit);
  $("unitToggle").textContent = unit === "c" ? "°C" : "°F";
  if (lastData) {
    updateTempDisplay();
    renderHourly(lastData);
    renderDaily(lastData);
  }
}

// ============================================================
//  RECENT SEARCHES / CHIPS
// ============================================================
function getRecent() {
  try { return JSON.parse(localStorage.getItem("sc_recent")) || []; }
  catch { return []; }
}
function saveRecent(city) {
  let recent = getRecent().filter((c) => c.toLowerCase() !== city.toLowerCase());
  recent.unshift(city);
  recent = recent.slice(0, 5);
  localStorage.setItem("sc_recent", JSON.stringify(recent));
  renderChips();
}
function renderChips() {
  const recent = getRecent();
  const list = recent.length ? recent : POPULAR;
  const label = recent.length ? "Recent" : "Popular";
  chipsEl.innerHTML = `<span class="chip" style="background:transparent;border:none;color:var(--muted);cursor:default;">${label}:</span>`;
  list.forEach((city) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = city;
    chip.addEventListener("click", () => { input.value = city; fetchWeather(city); });
    chipsEl.appendChild(chip);
  });
}

// ============================================================
//  HELPERS
// ============================================================
function setLoading(loading) {
  btnText.classList.toggle("hidden", loading);
  btnSpinner.classList.toggle("hidden", !loading);
  goBtn.disabled = loading;
}

function showError(msg) {
  const e = $("errorMessage");
  e.textContent = msg;
  e.classList.remove("hidden");
  // re-trigger shake animation
  e.style.animation = "none";
  void e.offsetWidth;
  e.style.animation = "shake 0.4s";
}

function hideSuggestions() { suggestionsEl.classList.add("hidden"); }

function formatLocalTime(localtime) {
  try {
    const d = new Date(localtime.replace(" ", "T"));
    return d.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
  } catch { return localtime; }
}

function isDaytime() {
  const h = new Date().getHours();
  return h >= 6 && h < 19;
}

function moonEmoji(phase) {
  const map = {
    "New Moon": "🌑", "Waxing Crescent": "🌒", "First Quarter": "🌓",
    "Waxing Gibbous": "🌔", "Full Moon": "🌕", "Waning Gibbous": "🌖",
    "Last Quarter": "🌗", "Waning Crescent": "🌘",
  };
  return map[phase] || "🌙";
}
