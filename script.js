// ========== CONFIG ==========
const API_KEY = "4391938bc19b817d07b3954ef9ac3848";
const DEFAULT_CITY = "Ankara";

// ========== DOM ELEMENTS ==========
const sky = document.getElementById("sky");
const effectsContainer = document.getElementById("effects-container");
const fogContainer = document.getElementById("fog-container");
const starsContainer = document.getElementById("stars-container");
const sunEl = document.getElementById("sun");
const moonEl = document.getElementById("moon");
const lightningEl = document.getElementById("lightning");
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const cityNameEl = document.getElementById("city-name");
const tempEl = document.getElementById("temp");
const descEl = document.getElementById("weather-desc");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");
const feelsLikeEl = document.getElementById("feels-like");
const forecastListEl = document.getElementById("forecast-list");
const hourlyForecastEl = document.getElementById("hourly-forecast");
const cityHistoryEl = document.getElementById("city-history");
const weatherInfoEl = document.querySelector(".weather-info");
const weatherCardEl = document.querySelector(".weather-card");

// ========== STATE ==========
let isNight = false;
let lightningInterval = null;
let isCelsius = true; // Default to Celsius
let currentWeatherData = null;
let currentForecastData = null; // Store for unit toggling
let searchHistory = [];
let weatherMap = null;
let mapMarker = null;
let currentTheme = localStorage.getItem('weather_theme') || 'auto';
let currentCoords = null; // Store coordinates for prayer/pollen

// ========== CITY HISTORY ==========
function loadHistory() {
  const stored = localStorage.getItem("weather_city_history");
  if (stored) {
    searchHistory = JSON.parse(stored);
  }
}

function saveHistory() {
  localStorage.setItem("weather_city_history", JSON.stringify(searchHistory));
}

function addToHistory(city) {
  const normalizedCity = city.trim().toLowerCase();
  // Remove if exists to put at the top
  searchHistory = searchHistory.filter(c => c.toLowerCase() !== normalizedCity);
  searchHistory.unshift(city); // Add to beginning
  if (searchHistory.length > 5) searchHistory.pop(); // Keep only 5
  saveHistory();
  renderHistory();
}

function removeFromHistory(city, event) {
  if (event) event.stopPropagation(); // Prevent triggering search
  searchHistory = searchHistory.filter(c => c.toLowerCase() !== city.toLowerCase());
  saveHistory();
  renderHistory();
  if (searchHistory.length === 0) {
    cityHistoryEl.classList.add("hidden");
  } else {
    // Keep focus on input if clicking delete so dropdown stays open seamlessly
    cityInput.focus();
  }
}

function renderHistory() {
  cityHistoryEl.innerHTML = "";
  if (searchHistory.length === 0) return;

  searchHistory.forEach(city => {
    const item = document.createElement("div");
    item.className = "history-item";

    const nameSpan = document.createElement("span");
    nameSpan.className = "history-item-name";
    nameSpan.textContent = city;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "history-delete-btn";
    deleteBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
    deleteBtn.onclick = (e) => removeFromHistory(city, e);

    item.appendChild(nameSpan);
    item.appendChild(deleteBtn);

    // Search city on click
    item.onclick = (e) => {
      if (e.target.closest('.history-delete-btn')) return;
      cityInput.value = city;
      cityHistoryEl.classList.add("hidden");
      fetchWeather(city);
    };

    cityHistoryEl.appendChild(item);
  });
}

// Initialize history
loadHistory();
renderHistory();

// ========== INIT UI EVENTS ==========
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city) fetchWeather(city);
});

cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const city = cityInput.value.trim();
    if (city) {
      fetchWeather(city);
      cityInput.blur();
    }
  }
});

// Show history on focus
cityInput.addEventListener("focus", () => {
  if (searchHistory.length > 0) {
    renderHistory();
    cityHistoryEl.classList.remove("hidden");
  }
});

// Hide history when clicking outside
document.addEventListener("click", (e) => {
  if (!cityInput.contains(e.target) && !cityHistoryEl.contains(e.target)) {
    cityHistoryEl.classList.add("hidden");
  }
});

// Load default city
fetchWeather(DEFAULT_CITY);

// ========== UNIT TOGGLE ==========
const unitToggleBtn = document.getElementById("unit-toggle");
const tempUnitEl = document.getElementById("temp-unit");

unitToggleBtn.addEventListener("click", () => {
  isCelsius = !isCelsius;
  unitToggleBtn.textContent = isCelsius ? "°F" : "°C";
  tempUnitEl.textContent = isCelsius ? "°C" : "°F";

  // Re-render data if available
  if (currentWeatherData) updateUI(currentWeatherData);
  if (currentForecastData) {
    renderForecast(currentForecastData);
    renderHourlyForecast(currentForecastData);
  }
});

function displayTemp(tempC) {
  if (isCelsius) return Math.round(tempC);
  return Math.round((tempC * 9 / 5) + 32);
}

// ========== CLOCK ==========
const clockTimeEl = document.getElementById("clock-time");
const clockDateEl = document.getElementById("clock-date");

function updateClock() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const mins = String(now.getMinutes()).padStart(2, "0");
  const secs = String(now.getSeconds()).padStart(2, "0");
  clockTimeEl.textContent = `${hours}:${mins}:${secs}`;

  const gunler = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  const aylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  clockDateEl.textContent = `${now.getDate()} ${aylar[now.getMonth()]} ${now.getFullYear()}, ${gunler[now.getDay()]}`;
}

updateClock();
setInterval(updateClock, 1000);

// ========== API ==========
function fetchWeather(city) {
  // Add fade out animation
  weatherInfoEl.classList.add("fade-out");
  forecastListEl.classList.add("fade-out");
  hourlyForecastEl.classList.add("fade-out");

  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&lang=tr&appid=${API_KEY}`;

  fetch(url)
    .then(res => {
      if (!res.ok) throw new Error("Şehir bulunamadı");
      return res.json();
    })
    .then(data => {
      updateUI(data);
      const weatherMain = data.weather[0].main;
      const weatherId = data.weather[0].id;

      // Determine day/night using sunrise & sunset
      const now = data.dt;
      const sunrise = data.sys.sunrise;
      const sunset = data.sys.sunset;
      isNight = now < sunrise || now > sunset;

      applyWeather(weatherMain, weatherId);

      // Fetch 3-day forecast
      fetchForecast(city);

      // Fetch air quality using coordinates
      fetchAirQuality(data.coord.lat, data.coord.lon);

      // Fetch UV Index using coordinates
      fetchUVIndex(data.coord.lat, data.coord.lon);

      // Fetch Prayer Times using coordinates
      currentCoords = { lat: data.coord.lat, lon: data.coord.lon };
      fetchPrayerTimes(data.coord.lat, data.coord.lon);

      // Fetch Pollen Data using coordinates
      fetchPollenData(data.coord.lat, data.coord.lon);

      // Pass current weather to hourly (for active block fallback)
      currentWeatherData = data;

      // Update Map
      updateMap(data.coord.lat, data.coord.lon, data.name);

      // Save to history on success
      addToHistory(data.name);
      cityHistoryEl.classList.add("hidden");
    })
    .catch(() => {
      showToast("Geçerli bir şehir girin!");
      // Revert animation on error
      weatherInfoEl.classList.remove("fade-out");
      forecastListEl.classList.remove("fade-out");
      hourlyForecastEl.classList.remove("fade-out");
    });
}

// ========== AIR QUALITY ==========
const aqiBarEl = document.getElementById("aqi-bar");
const aqiLabelEl = document.getElementById("aqi-label");
const aqiDetailsEl = document.getElementById("aqi-details");

function fetchAirQuality(lat, lon) {
  const url = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (!data.list || !data.list[0]) return;
      const aqi = data.list[0].main.aqi; // 1-5
      const components = data.list[0].components;

      const levels = [
        { label: "İyi", color: "#4ade80", width: 20 },
        { label: "Orta", color: "#facc15", width: 40 },
        { label: "Hassas Gruplar", color: "#fb923c", width: 60 },
        { label: "Sağlıksız", color: "#f87171", width: 80 },
        { label: "Tehlikeli", color: "#dc2626", width: 100 }
      ];

      const level = levels[aqi - 1] || levels[0];

      aqiBarEl.style.width = level.width + "%";
      aqiBarEl.style.background = `linear-gradient(90deg, ${level.color}, ${level.color}dd)`;
      aqiBarEl.style.boxShadow = `0 0 8px ${level.color}66`;
      aqiLabelEl.textContent = level.label;
      aqiLabelEl.style.color = level.color;
      aqiDetailsEl.textContent = `PM2.5: ${components.pm2_5.toFixed(1)} · PM10: ${components.pm10.toFixed(1)} · CO: ${components.co.toFixed(0)}`;
    })
    .catch(() => { });
}

// ========== UV INDEX ==========
const uvBarEl = document.getElementById("uv-bar");
const uvLabelEl = document.getElementById("uv-label");
const uvDetailsEl = document.getElementById("uv-details");

function fetchUVIndex(lat, lon) {
  // Direct UV endpoint or OneCall
  const url = `https://api.openweathermap.org/data/2.5/uvi?lat=${lat}&lon=${lon}&appid=${API_KEY}`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      const uvi = data.value;

      // Calculate level based on EPA standards
      let level = { label: "Düşük", color: "#4ade80", width: 20 };
      if (uvi >= 3 && uvi < 6) level = { label: "Orta", color: "#facc15", width: 40 };
      else if (uvi >= 6 && uvi < 8) level = { label: "Yüksek", color: "#fb923c", width: 60 };
      else if (uvi >= 8 && uvi < 11) level = { label: "Ç. Yüksek", color: "#f87171", width: 80 };
      else if (uvi >= 11) level = { label: "Tehlikeli", color: "#dc2626", width: 100 };

      // Make the width proportional to max 11 for better visual mapping
      const pWidth = Math.min((uvi / 11) * 100, 100);

      uvBarEl.style.width = pWidth + "%";
      uvBarEl.style.background = `linear-gradient(90deg, ${level.color}, ${level.color}dd)`;
      uvBarEl.style.boxShadow = `0 0 8px ${level.color}66`;
      uvLabelEl.textContent = level.label;
      uvLabelEl.style.color = level.color;
      uvDetailsEl.textContent = `İndeks: ${uvi.toFixed(1)}`;
    })
    .catch(() => { });
}

// ========== MAP INTEGRATION ==========
function updateMap(lat, lon, cityName) {
  // If map not initialized yet, initialize it
  if (!weatherMap) {
    weatherMap = L.map('weather-map', {
      zoomControl: false // Disable default zoom for cleaner look
    }).setView([lat, lon], 10);

    // Add modern styled map tiles (CartoDB Positron)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(weatherMap);

    // Add re-centered zoom control
    L.control.zoom({ position: 'bottomright' }).addTo(weatherMap);
  } else {
    // If already exists, just pan to new location
    weatherMap.setView([lat, lon], 10);
  }

  // Update or create marker
  if (mapMarker) {
    mapMarker.setLatLng([lat, lon]);
  } else {
    mapMarker = L.marker([lat, lon]).addTo(weatherMap);
  }

  // Invalidate size to prevent rendering issues when card appears
  setTimeout(() => weatherMap.invalidateSize(), 100);
}

// ========== TOAST ==========
const toastEl = document.getElementById("toast");
let toastTimeout = null;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 3000);
}

// ========== UPDATE UI ==========
function updateUI(data) {
  cityNameEl.textContent = data.name;
  tempEl.textContent = displayTemp(data.main.temp);
  descEl.textContent = data.weather[0].description;
  humidityEl.textContent = data.main.humidity + "%";
  windEl.textContent = (data.wind.speed * 3.6).toFixed(1) + " km/s";
  feelsLikeEl.textContent = displayTemp(data.main.feels_like) + (isCelsius ? "°C" : "°F");

  // Update Sunrise/Sunset
  // Convert API's UNIX timestamp and timezone offset to city-local time in HH:MM format
  function formatSunTime(timestamp, timezoneOffset) {
    const d = new Date((timestamp + timezoneOffset) * 1000);
    const h = d.getUTCHours().toString().padStart(2, '0');
    const m = d.getUTCMinutes().toString().padStart(2, '0');
    return `${h}:${m}`;
  }

  document.getElementById("sunrise-time").textContent = formatSunTime(data.sys.sunrise, data.timezone);
  document.getElementById("sunset-time").textContent = formatSunTime(data.sys.sunset, data.timezone);

  // Update Wind Direction Arrow
  const windDirIcon = document.getElementById("wind-dir");
  if (windDirIcon && data.wind.deg !== undefined) {
    windDirIcon.style.transform = `rotate(${data.wind.deg}deg)`;
  }

  // Apply fade-in animation
  weatherInfoEl.classList.remove("fade-out");
  weatherInfoEl.classList.add("fade-in");
  setTimeout(() => weatherInfoEl.classList.remove("fade-in"), 400);
}

// ========== FORECAST ==========
function fetchForecast(city) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=metric&lang=tr&appid=${API_KEY}`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (data.cod !== "200") return;
      currentForecastData = data.list; // Save for unit toggling
      renderForecast(currentForecastData);
      renderHourlyForecast(currentForecastData);
    })
    .catch(() => { });
}

function renderForecast(list) {
  // Group forecast items by day (skip today)
  const today = new Date().toDateString();
  const days = {};

  list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const dayKey = date.toDateString();
    if (dayKey === today) return; // skip today

    if (!days[dayKey]) {
      days[dayKey] = {
        date: date,
        temps: [],
        weather: item.weather[0],
        descriptions: []
      };
    }
    days[dayKey].temps.push(item.main.temp);
    days[dayKey].descriptions.push(item.weather[0].description);
    // Use the midday forecast for icon/description if available
    const hour = date.getHours();
    if (hour >= 11 && hour <= 15) {
      days[dayKey].weather = item.weather[0];
    }
  });

  const dayKeys = Object.keys(days).slice(0, 3); // Next 3 days only
  forecastListEl.innerHTML = "";

  dayKeys.forEach((key, index) => {
    const day = days[key];
    const maxTempC = Math.max(...day.temps);
    const minTempC = Math.min(...day.temps);

    const maxTemp = displayTemp(maxTempC);
    const minTemp = displayTemp(minTempC);

    const emoji = getWeatherEmoji(day.weather.main, day.weather.id);
    const dayName = getDayName(day.date);

    const card = document.createElement("div");
    card.className = "forecast-day";
    card.innerHTML = `
      <div class="forecast-icon">${emoji}</div>
      <div class="forecast-day-name">${dayName}</div>
      <div class="forecast-day-desc">${day.weather.description}</div>
      <div class="forecast-temp">
        <span class="forecast-temp-high">${maxTemp}°</span>
        <span class="forecast-temp-low">${minTemp}°</span>
      </div>
    `;
    forecastListEl.appendChild(card);
  });

  // Apply fade-in animation
  forecastListEl.classList.remove("fade-out");
  forecastListEl.classList.add("fade-in");
  setTimeout(() => forecastListEl.classList.remove("fade-in"), 400);
}

function getWeatherEmoji(main, id) {
  const emojis = {
    "Clear": "☀️",
    "Clouds": id <= 802 ? "⛅" : "☁️",
    "Rain": "🌧️",
    "Drizzle": "🌦️",
    "Thunderstorm": "⛈️",
    "Snow": "❄️",
    "Mist": "🌫️",
    "Fog": "🌫️",
    "Haze": "🌫️",
    "Smoke": "💨",
    "Dust": "💨",
    "Sand": "💨",
    "Tornado": "🌪️"
  };
  return emojis[main] || "🌤️";
}

function getDayName(date) {
  const days = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (date.toDateString() === tomorrow.toDateString()) return "Yarın";
  return days[date.getDay()];
}

// ========== HOURLY FORECAST ==========
function renderHourlyForecast(list) {
  hourlyForecastEl.innerHTML = "";
  const now = new Date();
  const currentHour = now.getHours();
  const todayStr = now.toDateString();

  // Define time blocks with friendly labels
  const timeBlocks = [
    { start: 0, end: 3, label: "Gece", icon: "🌙", hour: "00:00" },
    { start: 3, end: 6, label: "Gece", icon: "🌙", hour: "03:00" },
    { start: 6, end: 9, label: "Sabah", icon: "🌅", hour: "06:00" },
    { start: 9, end: 12, label: "Öğleden Önce", icon: "☀️", hour: "09:00" },
    { start: 12, end: 15, label: "Öğle", icon: "☀️", hour: "12:00" },
    { start: 15, end: 18, label: "Öğleden Sonra", icon: "🌤️", hour: "15:00" },
    { start: 18, end: 21, label: "Akşam", icon: "🌇", hour: "18:00" },
    { start: 21, end: 24, label: "Gece", icon: "🌙", hour: "21:00" }
  ];

  // Map API data to today's time blocks only
  const relevantItems = list.filter(item => {
    const d = new Date(item.dt * 1000);
    return d.toDateString() === todayStr;
  });

  // Build blocks for remaining hours of today
  const blocks = [];

  timeBlocks.forEach(block => {
    // Only show current and future blocks for today
    if (block.end <= currentHour) return;

    const isActive = currentHour >= block.start && currentHour < block.end;

    // Find matching API item
    const match = relevantItems.find(item => {
      const d = new Date(item.dt * 1000);
      return d.getHours() === block.start;
    });

    if (match) {
      const pop = Math.round((match.pop || 0) * 100);
      blocks.push({
        label: block.label,
        periodIcon: block.icon,
        hour: block.hour,
        temp: displayTemp(match.main.temp),
        emoji: getWeatherEmoji(match.weather[0].main, match.weather[0].id),
        desc: match.weather[0].description,
        pop: pop,
        active: isActive
      });
    } else if (isActive && currentWeatherData) {
      // Use current weather data for the active block (API doesn't include current slot)
      blocks.push({
        label: block.label,
        periodIcon: block.icon,
        hour: block.hour,
        temp: displayTemp(currentWeatherData.main.temp),
        emoji: getWeatherEmoji(currentWeatherData.weather[0].main, currentWeatherData.weather[0].id),
        desc: currentWeatherData.weather[0].description,
        pop: 0,
        active: true
      });
    }
  });

  blocks.forEach(b => {
    const el = document.createElement("div");
    el.className = "hourly-block" + (b.active ? " active" : "");
    const popHtml = b.pop > 0 ? `<span class="hourly-pop">💧${b.pop}%</span>` : '';
    el.innerHTML = `
      <div class="hourly-time-info">
        <span class="hourly-period">${b.label}</span>
        <span class="hourly-hour">${b.hour}</span>
      </div>
      <span class="hourly-emoji">${b.emoji}</span>
      <span class="hourly-temp">${b.temp}°</span>
      ${popHtml}
      <span class="hourly-desc">${b.desc}</span>
      ${b.active ? '<span class="hourly-now-badge">Şimdi</span>' : ''}
    `;
    hourlyForecastEl.appendChild(el);
  });

  // Apply fade-in animation
  hourlyForecastEl.classList.remove("fade-out");
  hourlyForecastEl.classList.add("fade-in");
  setTimeout(() => hourlyForecastEl.classList.remove("fade-in"), 400);
}

// ========== CLEAR EFFECTS ==========
function clearAllEffects() {
  effectsContainer.innerHTML = "";
  fogContainer.innerHTML = "";
  starsContainer.innerHTML = "";
  sunEl.classList.add("hidden");
  moonEl.classList.add("hidden");

  // Remove all sky classes
  sky.className = "sky";

  // Apply theme-specific sky override
  if (currentTheme === 'dark') {
    sky.classList.add('sky-theme-dark');
  } else if (currentTheme === 'warm') {
    sky.classList.add('sky-theme-warm');
  }

  // Remove any rainbow
  document.querySelectorAll(".rainbow").forEach(r => r.remove());

  // Stop lightning interval
  if (lightningInterval) {
    clearInterval(lightningInterval);
    lightningInterval = null;
  }
}

// ========== APPLY WEATHER ==========
function applyWeather(weatherMain, weatherId) {
  clearAllEffects();

  const timeOfDay = isNight ? "night" : "day";

  switch (weatherMain) {
    case "Clear":
      sky.classList.add(`sky-clear-${timeOfDay}`);
      if (isNight) {
        showMoon();
        createStars(120);
      } else {
        showSun();
        createClouds(2, false, "small");
      }
      break;

    case "Clouds":
      sky.classList.add(`sky-clouds-${timeOfDay}`);
      if (isNight) {
        showMoon();
        createStars(40);
      }
      // Few clouds vs overcast
      if (weatherId === 801 || weatherId === 802) {
        createClouds(5, false);
        if (!isNight) showSun();
      } else {
        createClouds(9, false);
      }
      break;

    case "Rain":
      sky.classList.add(`sky-rain-${timeOfDay}`);
      createClouds(7, true);
      createRain(120);
      if (isNight) {
        showMoon();
        createStars(15);
      }
      break;

    case "Drizzle":
      sky.classList.add(`sky-drizzle-${timeOfDay}`);
      createClouds(5, false);
      createDrizzle(60);
      if (isNight) {
        showMoon();
        createStars(25);
      }
      break;

    case "Thunderstorm":
      sky.classList.add(`sky-thunder-${timeOfDay}`);
      createClouds(10, true);
      createRain(150);
      startLightning();
      if (isNight) createStars(5);
      break;

    case "Snow":
      sky.classList.add(`sky-snow-${timeOfDay}`);
      createClouds(5, false);
      createSnow(80);
      if (isNight) {
        showMoon();
        createStars(50);
      }
      break;

    case "Mist":
    case "Fog":
    case "Haze":
    case "Smoke":
      sky.classList.add(`sky-fog-${timeOfDay}`);
      createFog();
      createClouds(3, false);
      if (isNight) {
        showMoon();
        createStars(20);
      }
      break;

    default:
      // Dust, Sand, Ash, Squall, Tornado vb.
      sky.classList.add(`sky-clouds-${timeOfDay}`);
      createClouds(6, true);
      if (isNight) {
        showMoon();
        createStars(10);
      }
      break;
  }

  // Rainbow: sometimes appears after rain clears (drizzle condition with clearing)
  if (weatherMain === "Drizzle" && !isNight) {
    setTimeout(() => createRainbow(), 2000);
  }
}

// ========== SUN & MOON ==========
function showSun() {
  sunEl.classList.remove("hidden");
}

function showMoon() {
  moonEl.classList.remove("hidden");
}

// ========== STARS ==========
function createStars(count) {
  for (let i = 0; i < count; i++) {
    const star = document.createElement("div");
    star.className = "star" + (Math.random() > 0.85 ? " large" : "");
    star.style.left = Math.random() * 100 + "%";
    star.style.top = Math.random() * 60 + "%";
    star.style.setProperty("--twinkle-duration", (2 + Math.random() * 4) + "s");
    star.style.animationDelay = Math.random() * 5 + "s";
    starsContainer.appendChild(star);
  }
}

// ========== CLOUDS ==========
function createClouds(count, dark, forceSize) {
  const sizes = ["small", "medium", "large"];
  for (let i = 0; i < count; i++) {
    const cloud = document.createElement("div");
    const size = forceSize || sizes[Math.floor(Math.random() * sizes.length)];
    cloud.className = `cloud ${size}${dark ? " dark" : ""}`;
    cloud.style.top = (5 + Math.random() * 35) + "%";
    cloud.style.setProperty("--cloud-speed", (35 + Math.random() * 50) + "s");
    cloud.style.animationDelay = -(Math.random() * 50) + "s";
    cloud.style.opacity = 0.8 + Math.random() * 0.2;
    effectsContainer.appendChild(cloud);
  }
}

// ========== RAIN ==========
function createRain(count) {
  for (let i = 0; i < count; i++) {
    const drop = document.createElement("div");
    drop.className = "raindrop";
    drop.style.left = Math.random() * 100 + "vw";
    drop.style.height = (10 + Math.random() * 20) + "px";
    drop.style.setProperty("--rain-speed", (0.3 + Math.random() * 0.5) + "s");
    drop.style.animationDelay = Math.random() * 2 + "s";
    drop.style.opacity = 0.3 + Math.random() * 0.5;
    effectsContainer.appendChild(drop);
  }
}

// ========== DRIZZLE ==========
function createDrizzle(count) {
  for (let i = 0; i < count; i++) {
    const drop = document.createElement("div");
    drop.className = "drizzle-drop";
    drop.style.left = Math.random() * 100 + "vw";
    drop.style.setProperty("--drizzle-speed", (1 + Math.random() * 1.5) + "s");
    drop.style.animationDelay = Math.random() * 3 + "s";
    drop.style.opacity = 0.2 + Math.random() * 0.4;
    effectsContainer.appendChild(drop);
  }
}

// ========== SNOW ==========
function createSnow(count) {
  for (let i = 0; i < count; i++) {
    const flake = document.createElement("div");
    flake.className = "snowflake";
    const size = 3 + Math.random() * 7;
    flake.style.width = size + "px";
    flake.style.height = size + "px";
    flake.style.left = Math.random() * 100 + "vw";
    flake.style.setProperty("--snow-speed", (4 + Math.random() * 8) + "s");
    flake.style.animationDelay = Math.random() * 8 + "s";
    flake.style.opacity = 0.5 + Math.random() * 0.5;
    effectsContainer.appendChild(flake);
  }
}

// ========== LIGHTNING ==========
function startLightning() {
  const flash = () => {
    lightningEl.classList.add("flash");
    setTimeout(() => lightningEl.classList.remove("flash"), 300);
  };

  // Random flashes
  lightningInterval = setInterval(() => {
    if (Math.random() > 0.5) flash();
  }, 3000 + Math.random() * 4000);

  // Initial flash
  setTimeout(flash, 1500);
}

// ========== FOG ==========
function createFog() {
  for (let i = 1; i <= 3; i++) {
    const layer = document.createElement("div");
    layer.className = `fog-layer fog-${i}`;
    layer.style.setProperty("--fog-speed", (15 + i * 8) + "s");
    layer.style.top = (i * 15) + "%";
    fogContainer.appendChild(layer);
  }
}

// ========== RAINBOW ==========
function createRainbow() {
  const rainbow = document.createElement("div");
  rainbow.className = "rainbow";
  document.body.appendChild(rainbow);
}

// ========== THEME SYSTEM ==========
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeDropdown = document.getElementById('theme-dropdown');

function applyTheme(theme) {
  currentTheme = theme;
  localStorage.setItem('weather_theme', theme);
  document.body.classList.remove('theme-dark', 'theme-warm');

  if (theme === 'dark') {
    document.body.classList.add('theme-dark');
  } else if (theme === 'warm') {
    document.body.classList.add('theme-warm');
  }

  // Update active indicator in dropdown
  document.querySelectorAll('.theme-option').forEach(opt => {
    opt.classList.toggle('active', opt.dataset.theme === theme);
  });

  // Re-apply weather effects if switching to/from auto
  if (currentWeatherData) {
    const weatherMain = currentWeatherData.weather[0].main;
    const weatherId = currentWeatherData.weather[0].id;
    applyWeather(weatherMain, weatherId);
  }
}

// Toggle dropdown
themeToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  themeDropdown.classList.toggle('hidden');
});

// Theme selection
document.querySelectorAll('.theme-option').forEach(opt => {
  opt.addEventListener('click', (e) => {
    e.stopPropagation();
    applyTheme(opt.dataset.theme);
    themeDropdown.classList.add('hidden');
  });
});

// Close dropdown on outside click
document.addEventListener('click', (e) => {
  if (!themeToggleBtn.contains(e.target) && !themeDropdown.contains(e.target)) {
    themeDropdown.classList.add('hidden');
  }
});

// Apply saved theme on load
applyTheme(currentTheme);

// ========== PRAYER TIMES ==========
function fetchPrayerTimes(lat, lon) {
  const today = new Date();
  const dateStr = `${today.getDate()}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
  const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${lat}&longitude=${lon}&method=13`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (data.code !== 200 || !data.data) return;
      renderPrayerTimes(data.data.timings);
    })
    .catch(() => {
      document.getElementById('prayer-widget').style.display = 'none';
    });
}

function renderPrayerTimes(timings) {
  const widget = document.getElementById('prayer-widget');
  widget.style.display = '';

  const prayers = [
    { key: 'Fajr', label: 'İmsak', icon: '🌑' },
    { key: 'Sunrise', label: 'Güneş', icon: '🌅' },
    { key: 'Dhuhr', label: 'Öğle', icon: '☀️' },
    { key: 'Asr', label: 'İkindi', icon: '🌤️' },
    { key: 'Maghrib', label: 'Akşam', icon: '🌇' },
    { key: 'Isha', label: 'Yatsı', icon: '🌙' }
  ];

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // Find next prayer
  let nextPrayerKey = null;
  for (const p of prayers) {
    const t = timings[p.key];
    if (!t) continue;
    const [h, m] = t.split(':').map(Number);
    const prayerMinutes = h * 60 + m;
    if (prayerMinutes > currentMinutes) {
      nextPrayerKey = p.key;
      break;
    }
  }

  const grid = document.getElementById('prayer-grid');
  grid.innerHTML = '';

  prayers.forEach(p => {
    const time = timings[p.key];
    if (!time) return;
    const isNext = p.key === nextPrayerKey;
    const el = document.createElement('div');
    el.className = 'prayer-time' + (isNext ? ' next-prayer' : '');
    el.innerHTML = `
      <span class="prayer-icon">${p.icon}</span>
      <span class="prayer-label">${p.label}</span>
      <span class="prayer-value">${time}</span>
      ${isNext ? '<span class="prayer-next-badge">Sıradaki</span>' : ''}
    `;
    grid.appendChild(el);
  });
}

// ========== POLLEN / ALLERGY ==========
function fetchPollenData(lat, lon) {
  // Use hourly API to get today's peak values for better accuracy
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=birch_pollen,grass_pollen,alder_pollen,mugwort_pollen,olive_pollen,ragweed_pollen&forecast_days=1`;

  fetch(url)
    .then(res => res.json())
    .then(data => {
      if (!data.hourly) {
        document.getElementById('pollen-section').style.display = 'none';
        return;
      }
      // Calculate daily peak for each pollen type
      const peaks = {};
      const pollenKeys = ['birch_pollen', 'grass_pollen', 'alder_pollen', 'mugwort_pollen', 'olive_pollen', 'ragweed_pollen'];
      pollenKeys.forEach(key => {
        const vals = data.hourly[key];
        if (vals && vals.length > 0) {
          peaks[key] = Math.max(...vals.filter(v => v !== null));
        } else {
          peaks[key] = null;
        }
      });
      renderPollenData(peaks);
    })
    .catch(() => {
      document.getElementById('pollen-section').style.display = 'none';
    });
}

function getPollenLevel(value) {
  if (value === null || value === undefined || value < 0) return { label: 'Veri Yok', color: '#666', level: 0 };
  if (value < 1) return { label: 'Çok Düşük', color: '#86efac', level: 0 };
  if (value <= 5) return { label: 'Düşük', color: '#4ade80', level: 1 };
  if (value <= 20) return { label: 'Orta', color: '#facc15', level: 2 };
  if (value <= 50) return { label: 'Yüksek', color: '#fb923c', level: 3 };
  return { label: 'Çok Yüksek', color: '#f87171', level: 4 };
}

function renderPollenData(peaks) {
  const section = document.getElementById('pollen-section');
  section.style.display = '';

  const pollenTypes = [
    { key: 'grass_pollen', label: 'Çimen', icon: '🌾' },
    { key: 'birch_pollen', label: 'Huş', icon: '🌳' },
    { key: 'alder_pollen', label: 'Kızılağaç', icon: '🌲' },
    { key: 'mugwort_pollen', label: 'Pelin', icon: '🌿' },
    { key: 'olive_pollen', label: 'Zeytin', icon: '🫒' },
    { key: 'ragweed_pollen', label: 'Ambrosia', icon: '🌱' }
  ];

  // Calculate overall level from peaks
  const values = pollenTypes.map(p => peaks[p.key]).filter(v => v !== null && v !== undefined);
  const maxVal = values.length > 0 ? Math.max(...values) : 0;
  const overallLevel = getPollenLevel(maxVal);

  document.getElementById('pollen-label').textContent = overallLevel.label;
  document.getElementById('pollen-label').style.color = overallLevel.color;

  // Bar width (scale to max 100 grains/m³ for visual)
  const barWidth = values.length > 0 ? Math.min((maxVal / 100) * 100, 100) : 0;
  const pollenBar = document.getElementById('pollen-bar');
  pollenBar.style.width = Math.max(barWidth, 3) + '%';
  pollenBar.style.background = `linear-gradient(90deg, ${overallLevel.color}, ${overallLevel.color}dd)`;
  pollenBar.style.boxShadow = `0 0 8px ${overallLevel.color}66`;

  // Render individual pollen types
  const grid = document.getElementById('pollen-grid');
  grid.innerHTML = '';

  pollenTypes.forEach(p => {
    const val = peaks[p.key];
    if (val === null || val === undefined) return;
    const level = getPollenLevel(val);
    const el = document.createElement('div');
    el.className = 'pollen-item';
    el.innerHTML = `
      <span class="pollen-item-icon">${p.icon}</span>
      <span class="pollen-item-name">${p.label}</span>
      <span class="pollen-item-val">${val.toFixed(1)}</span>
      <span class="pollen-item-level" style="color:${level.color}">${level.label}</span>
    `;
    grid.appendChild(el);
  });
}