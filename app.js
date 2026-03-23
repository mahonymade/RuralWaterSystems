const ACCEPTABLE_MIN = 0.2;
const ACCEPTABLE_MAX = 4.0;

const stations = [
  {
    id: "ASR-01",
    name: "Amritsar North",
    coords: [31.665, 74.872],
    location: "Amritsar",
    sensorHealth: "Online",
    readings: {
      hourly: [0.35, 0.41, 0.39, 0.46, 0.43, 0.38, 0.29, 0.26],
      daily: [0.42, 0.47, 0.4, 0.39, 0.44, 0.51, 0.48],
      weekly: [0.47, 0.46, 0.49, 0.5],
      monthly: [0.52, 0.48, 0.54, 0.5, 0.46, 0.49]
    }
  },
  {
    id: "LDH-02",
    name: "Ludhiana West",
    coords: [30.901, 75.857],
    location: "Ludhiana",
    sensorHealth: "Online",
    readings: {
      hourly: [0.16, 0.18, 0.15, 0.22, 0.21, 0.19, 0.17, 0.2],
      daily: [0.19, 0.24, 0.21, 0.2, 0.18, 0.23, 0.22],
      weekly: [0.2, 0.23, 0.19, 0.21],
      monthly: [0.25, 0.24, 0.22, 0.2, 0.21, 0.23]
    }
  },
  {
    id: "JLD-03",
    name: "Jalandhar Central",
    coords: [31.326, 75.576],
    location: "Jalandhar",
    sensorHealth: "Online",
    readings: {
      hourly: [3.9, 4.2, 4.4, 4.1, 3.8, 3.7, 4.05, 3.95],
      daily: [3.8, 4.1, 4.3, 3.9, 4.0, 4.2, 4.1],
      weekly: [3.9, 4.1, 4.0, 4.2],
      monthly: [3.7, 3.9, 4.0, 4.1, 4.2, 3.95]
    }
  },
  {
    id: "PTL-04",
    name: "Patiala South",
    coords: [30.339, 76.386],
    location: "Patiala",
    sensorHealth: "Online",
    readings: {
      hourly: [1.2, 1.1, 1.18, 1.15, 1.08, 1.04, 1.09, 1.12],
      daily: [1.06, 1.1, 1.08, 1.14, 1.12, 1.09, 1.13],
      weekly: [1.07, 1.1, 1.12, 1.09],
      monthly: [1.15, 1.14, 1.1, 1.08, 1.12, 1.09]
    }
  }
];

const rangeMeta = {
  hourly: { labels: ["-7h", "-6h", "-5h", "-4h", "-3h", "-2h", "-1h", "Now"], title: "Hourly" },
  daily: { labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], title: "Daily" },
  weekly: { labels: ["Wk 1", "Wk 2", "Wk 3", "Wk 4"], title: "Weekly" },
  monthly: { labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], title: "Monthly" }
};

let selectedRange = "hourly";
let selectedStationId = stations[0].id;
let chartRef = null;
const markerByStation = new Map();

function avg(values) {
  const total = values.reduce((sum, n) => sum + n, 0);
  return total / values.length;
}

function formatMg(value) {
  return `${value.toFixed(2)} mg/L`;
}

function getLatest(station) {
  const values = station.readings.hourly;
  return values[values.length - 1];
}

function get24hAverage(station) {
  return avg(station.readings.hourly);
}

function getRangeState(value) {
  if (value < ACCEPTABLE_MIN) {
    return { status: "Low", cssStatus: "low", flag: "Below acceptable range" };
  }
  if (value > ACCEPTABLE_MAX) {
    return { status: "High", cssStatus: "high", flag: "Above acceptable range" };
  }
  return { status: "Normal", cssStatus: "normal", flag: "Within acceptable range" };
}

function stationCardTemplate(station) {
  const latest = getLatest(station);
  const average24h = get24hAverage(station);
  const state = getRangeState(latest);
  const alertClass = state.cssStatus === "normal" ? "" : `alert-${state.cssStatus}`;
  const flagClass = state.cssStatus === "normal" ? "flag-normal" : "flag-alert";
  const isActive = selectedStationId === station.id ? "active" : "";

  return `
    <article class="station-card ${alertClass} ${isActive}" data-station-id="${station.id}" tabindex="0" role="button" aria-label="Open details for ${station.name}">
      <div class="station-title">
        <strong>${station.name}</strong>
        <span class="status-pill status-${state.cssStatus}">${state.status}</span>
      </div>
      <p class="summary-line">Avg 24h: <strong>${formatMg(average24h)}</strong></p>
      <p class="summary-line">Latest: <strong>${formatMg(latest)}</strong></p>
      <p class="summary-line flag-text ${flagClass}">Flag: ${state.flag}</p>
      <p class="summary-line">Health: ${station.sensorHealth}</p>
    </article>
  `;
}

function renderStationCards() {
  const container = document.getElementById("stationCards");
  container.innerHTML = stations.map(stationCardTemplate).join("");

  container.querySelectorAll(".station-card").forEach((card) => {
    const stationId = card.getAttribute("data-station-id");
    card.addEventListener("click", () => selectStation(stationId));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectStation(stationId);
      }
    });
  });
}

function popupHtml(station) {
  const latest = getLatest(station);
  const average24h = get24hAverage(station);
  const state = getRangeState(latest);
  const flagClass = state.cssStatus === "normal" ? "flag-normal" : "flag-alert";

  return `
    <div class="map-popup">
      <div><strong>${station.name}</strong></div>
      <div>Avg 24h: ${formatMg(average24h)}</div>
      <div>Latest: ${formatMg(latest)}</div>
      <div class="flag-text ${flagClass}">Flag: ${state.flag}</div>
    </div>
  `;
}

function makeMarkerIcon(station) {
  const latest = getLatest(station);
  const state = getRangeState(latest);
  const color = state.cssStatus === "normal" ? "#2e7d32" : "#d00000";
  return L.divIcon({
    className: "custom-marker",
    html: `<span style="display:inline-block;width:14px;height:14px;border-radius:999px;background:${color};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,0.2);"></span>`,
    iconSize: [14, 14]
  });
}

function initMap() {
  const map = L.map("map").setView([31.0, 75.4], 7); // Punjab region
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  stations.forEach((station) => {
    const marker = L.marker(station.coords, { icon: makeMarkerIcon(station) }).addTo(map);
    marker.bindPopup(popupHtml(station));
    marker.on("click", () => selectStation(station.id));
    markerByStation.set(station.id, marker);
  });
}

function renderSelectedStation() {
  const station = stations.find((s) => s.id === selectedStationId);
  const latest = getLatest(station);
  const average24h = get24hAverage(station);
  const state = getRangeState(latest);
  const alertClass = state.cssStatus === "normal" ? "" : "value-alert";
  const direction = state.cssStatus === "normal" ? "Within range" : state.flag;

  const detailEl = document.getElementById("selectedStation");
  detailEl.innerHTML = `
    <div class="row"><strong>${station.name}</strong> (${station.id}) - ${station.location}</div>
    <div class="row">Sensor Health: <strong>${station.sensorHealth}</strong></div>
    <div class="row">Latest Chlorine: <span class="${alertClass}">${formatMg(latest)}</span></div>
    <div class="row">Avg 24h Chlorine: <strong>${formatMg(average24h)}</strong></div>
    <div class="row">Range Check: <span class="${alertClass}">${direction}</span> (Acceptable: 0.2-4.0 mg/L)</div>
    <div class="row">Viewing: <strong>${rangeMeta[selectedRange].title}</strong> trend</div>
  `;
}

function renderChart() {
  const station = stations.find((s) => s.id === selectedStationId);
  const dataValues = station.readings[selectedRange];
  const labels = rangeMeta[selectedRange].labels;

  if (chartRef) {
    chartRef.destroy();
  }

  const ctx = document.getElementById("chlorineChart");
  chartRef = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: `${station.name} Chlorine (${rangeMeta[selectedRange].title})`,
          data: dataValues,
          borderColor: "#0f4c81",
          backgroundColor: "rgba(15, 76, 129, 0.2)",
          borderWidth: 2,
          tension: 0.25,
          fill: true,
          pointRadius: 3
        },
        {
          label: "Min Acceptable (0.2)",
          data: new Array(dataValues.length).fill(ACCEPTABLE_MIN),
          borderColor: "#9d0208",
          borderDash: [5, 5],
          pointRadius: 0
        },
        {
          label: "Max Acceptable (4.0)",
          data: new Array(dataValues.length).fill(ACCEPTABLE_MAX),
          borderColor: "#9d0208",
          borderDash: [5, 5],
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom"
        }
      },
      scales: {
        y: {
          title: {
            display: true,
            text: "mg/L"
          }
        }
      }
    }
  });
}

function syncMarkerPopup() {
  const marker = markerByStation.get(selectedStationId);
  if (marker) {
    marker.openPopup();
  }
}

function selectStation(stationId) {
  selectedStationId = stationId;
  renderStationCards();
  renderSelectedStation();
  renderChart();
  syncMarkerPopup();
}

function setupRangeToggles() {
  document.querySelectorAll(".toggle-btn").forEach((button) => {
    button.addEventListener("click", () => {
      selectedRange = button.getAttribute("data-range");
      document.querySelectorAll(".toggle-btn").forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");
      renderSelectedStation();
      renderChart();
    });
  });
}

function init() {
  initMap();
  renderStationCards();
  renderSelectedStation();
  setupRangeToggles();
  renderChart();
}

init();
