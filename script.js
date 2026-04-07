const API_KEY = "e35014b29e73c03f66a2d68388472082";
let CITY = "Arapongas";
const UNITS = "metric";
const LANG = "pt_br";

const cityNameEl = document.getElementById("cityName");
const currentDateEl = document.getElementById("currentDate");
const currentTempEl = document.getElementById("currentTemp");
const currentIconEl = document.getElementById("currentIcon");
const currentDescriptionEl = document.getElementById("currentDescription");
const minTempEl = document.getElementById("minTemp");
const maxTempEl = document.getElementById("maxTemp");
const weekListEl = document.getElementById("weekList");
const hourlyListEl = document.getElementById("hourlyList");
const statusMessageEl = document.getElementById("statusMessage");

const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");

function capitalize(text = "") {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDatePtBR(date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
}

function formatHour(date) {
  return (
    new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date)
  );
}

function getDayLabel(date, index) {
  if (index === 0) return "Hoje";

  const label = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short"
  }).format(date);

  return label.replace(".", "").toUpperCase();
}

function iconURL(icon, big = false) {
  return `https://openweathermap.org/img/wn/${icon}${big ? "@4x" : "@2x"}.png`;
}

function setStatus(message, isError = false) {
  statusMessageEl.textContent = message;
  statusMessageEl.classList.toggle("error", isError);
}

async function fetchJSON(url) {
  const response = await fetch(url);
  const text = await response.text();

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    throw new Error(`${response.status} - ${data.message || "Erro desconhecido"}`);
  }

  return data;
}

async function loadWeather(city = CITY) {
  CITY = city;

  try {
    setStatus("Carregando clima...");

    const currentURL =
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${UNITS}&lang=${LANG}`;

    const forecastURL =
      `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${UNITS}&lang=${LANG}`;

    const [currentData, forecastData] = await Promise.all([
      fetchJSON(currentURL),
      fetchJSON(forecastURL)
    ]);

    renderCurrent(currentData);
    renderWeekly(forecastData.list);
    renderHourly(forecastData.list);

    setStatus("Atualizado com sucesso.");
  } catch (error) {
    console.error(error);
    setStatus("Cidade não encontrada ou erro ao carregar dados.", true);

    weekListEl.innerHTML = `<p class="empty-state">Sem dados dos próximos dias</p>`;
    hourlyListEl.innerHTML = `<p class="empty-state">Sem dados horários</p>`;
  }
}

function renderCurrent(data) {
  cityNameEl.textContent = data.name;
  currentDateEl.textContent = formatDatePtBR(new Date());

  currentTempEl.textContent = `${Math.round(data.main.temp)}°`;
  currentDescriptionEl.textContent = capitalize(data.weather[0].description);

  minTempEl.textContent = `${Math.round(data.main.temp_min)}°`;
  maxTempEl.textContent = `${Math.round(data.main.temp_max)}°`;

  currentIconEl.src = iconURL(data.weather[0].icon, true);
  currentIconEl.alt = data.weather[0].description;
}

function renderWeekly(forecastList) {
  const groupedByDate = new Map();

  forecastList.forEach(item => {
    const dateKey = item.dt_txt.split(" ")[0];

    if (!groupedByDate.has(dateKey)) {
      groupedByDate.set(dateKey, []);
    }

    groupedByDate.get(dateKey).push(item);
  });

  const days = [...groupedByDate.entries()]
    .slice(0, 5)
    .map(([dateKey, items], index) => {
      const temps = items.map(i => i.main.temp);
      const min = Math.round(Math.min(...temps));
      const max = Math.round(Math.max(...temps));

      const representative =
        items.find(i => i.dt_txt.includes("12:00:00")) ||
        items[Math.floor(items.length / 2)] ||
        items[0];

      return {
        label: getDayLabel(new Date(`${dateKey}T12:00:00`), index),
        min,
        max,
        icon: representative.weather[0].icon
      };
    });

  weekListEl.innerHTML = days
    .map(day => `
      <div class="week-item">
        <div class="week-day">${day.label}</div>

        <img
          class="week-icon"
          src="${iconURL(day.icon)}"
          alt="Ícone do clima"
        />

        <div class="week-min">MIN: ${day.min}°</div>
        <div class="week-max">MÁX: ${day.max}°</div>
      </div>
    `)
    .join("");
}

function renderHourly(forecastList) {
  const now = new Date();

  const today = now.toISOString().split("T")[0];

  // pega somente horários de hoje a partir das 18:00
  let todayAfter18 = forecastList.filter(item => {
    const itemDate = new Date(item.dt_txt.replace(" ", "T"));
    const dateKey = item.dt_txt.split(" ")[0];
    return dateKey === today && itemDate.getHours() >= 18;
  });

  // se não tiver mais horários hoje, mostra os próximos 6 horários disponíveis
  if (todayAfter18.length === 0) {
    todayAfter18 = forecastList.slice(0, 6);
  }

  const items = todayAfter18.slice(0, 6);

  if (!items.length) {
    hourlyListEl.innerHTML = `<p class="empty-state">Sem dados horários disponíveis</p>`;
    return;
  }

  const temps = items.map(item => Math.round(item.main.temp));
  const minTemp = Math.min(...temps);
  const maxTemp = Math.max(...temps);
  const range = Math.max(maxTemp - minTemp, 1);

  hourlyListEl.innerHTML = items
    .map(item => {
      const date = new Date(item.dt_txt.replace(" ", "T"));
      const temp = Math.round(item.main.temp);

      // posição do ponto dentro da barra
      const percent = ((temp - minTemp) / range) * 100;

      // probabilidade de chuva
      const pop = Math.round((item.pop || 0) * 100);

      return `
        <div class="hour-row">
          <div class="hour-time">${formatHour(date)}</div>

          <div class="hour-weather">
            <img src="${iconURL(item.weather[0].icon)}" alt="${item.weather[0].description}">
            <div class="hour-pop">${pop}%</div>
          </div>

          <div class="temp-min">${temp}°</div>

          <div class="temp-track">
            <div class="temp-dot" style="left: ${percent}%"></div>
          </div>

          <div class="temp-max">${temp}°</div>
        </div>
      `;
    })
    .join("");
}

searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city !== "") {
    loadWeather(city);
  }
});

cityInput.addEventListener("keypress", e => {
  if (e.key === "Enter") {
    const city = cityInput.value.trim();
    if (city !== "") {
      loadWeather(city);
    }
  }
});

loadWeather(CITY);