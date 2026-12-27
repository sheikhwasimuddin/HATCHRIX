

(function () {
  "use strict";

  const MIN_TEMP = 20.0;
  const MAX_TEMP = 40.0;
  const THRESHOLD_C = 35.0;
  const MAX_CHART_POINTS = 40;

  const sensor = new window.VirtualTemperatureSensor({
    sensorId: "TEMP-LAB-01",
    minTemp: MIN_TEMP,
    maxTemp: MAX_TEMP,
    thresholdC: THRESHOLD_C,
    initialTemp: 26.8,
  });

  const storage = new window.SensorStorage(THRESHOLD_C);

  let monitoring = false;
  let intervalSeconds = 2.5;
  let intervalTimer = null;
  let currentFilter = "all";
  let lastAddedId = null;
  let chart = null;
  let toastTimer = null;

  // Resume sensor baseline smoothly from last saved reading
  const existing = storage.getAll();
  if (existing.length > 0) {
    sensor.syncFromLastReading(existing[existing.length - 1]);
  }

  // DOM References
  const el = {
    sensorIdLabel: document.getElementById("sensorIdLabel"),
    storageModeLabel: document.getElementById("storageModeLabel"),
    headerStatusPill: document.getElementById("headerStatusPill"),
    headerStatusText: document.getElementById("headerStatusText"),
    exportBtn: document.getElementById("exportBtn"),
    themeToggle: document.getElementById("themeToggle"),

    startBtn: document.getElementById("startBtn"),
    stopBtn: document.getElementById("stopBtn"),
    resetBtn: document.getElementById("resetBtn"),
    heatPulseBtn: document.getElementById("heatPulseBtn"),
    intervalBtns: Array.from(document.querySelectorAll(".seg-btn")),

    alertBanner: document.getElementById("alertBanner"),
    alertTitle: document.getElementById("alertTitle"),
    alertDesc: document.getElementById("alertDesc"),
    alertMeta: document.getElementById("alertMeta"),
    emergencyDialog: document.getElementById("emergencyDialog"),
    emergencyTemperature: document.getElementById("emergencyTemperature"),
    emergencyCancelBtn: document.getElementById("emergencyCancelBtn"),

    currentCard: document.getElementById("currentCard"),
    currentValue: document.getElementById("currentValue"),
    currentDelta: document.getElementById("currentDelta"),
    currentAdvisory: document.getElementById("currentAdvisory"),
    currentTimestamp: document.getElementById("currentTimestamp"),
    scaleFill: document.getElementById("scaleFill"),
    scaleMarker: document.getElementById("scaleMarker"),

    minValue: document.getElementById("minValue"),
    minMeta: document.getElementById("minMeta"),
    maxValue: document.getElementById("maxValue"),
    maxMeta: document.getElementById("maxMeta"),
    avgValue: document.getElementById("avgValue"),
    avgMeta: document.getElementById("avgMeta"),

    chartCanvas: document.getElementById("temperatureChart"),
    chartEmpty: document.getElementById("chartEmpty"),

    ratioLabel: document.getElementById("ratioLabel"),
    ratioNormal: document.getElementById("ratioNormal"),
    ratioAlert: document.getElementById("ratioAlert"),
    normalCount: document.getElementById("normalCount"),
    alertCount: document.getElementById("alertCount"),
    pipelineDiagram: document.getElementById("pipelineDiagram"),
    specInterval: document.getElementById("specInterval"),
    specTotal: document.getElementById("specTotal"),

    tableCountChip: document.getElementById("tableCountChip"),
    filterTabs: Array.from(document.querySelectorAll(".filter-tab")),
    readingsTableBody: document.getElementById("readingsTableBody"),
    toast: document.getElementById("toast"),
  };

  /* --------------------------------------------------------------------------
     Theme Helpers
     -------------------------------------------------------------------------- */
  function readCssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("hatchrix-theme", theme);
    } catch (_) {}
    if (chart) updateChartTheme();
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem("hatchrix-theme") || "light";
    } catch (_) {}
    applyTheme(saved);
  }

  /* --------------------------------------------------------------------------
     Toast Notification
     -------------------------------------------------------------------------- */
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
    }, 2600);
  }

  /* --------------------------------------------------------------------------
     Chart.js Custom 35.0°C Threshold Reference & Alert Band Plugin
     -------------------------------------------------------------------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const thresholdPlugin = {
    id: "hatchrixThreshold",
    beforeDatasetsDraw(chartInstance) {
      const { ctx, chartArea, scales } = chartInstance;
      if (!chartArea || !scales.y) return;

      const yThr = scales.y.getPixelForValue(THRESHOLD_C);
      ctx.save();
      ctx.fillStyle = readCssVar("--alert-soft");
      ctx.fillRect(
        chartArea.left,
        chartArea.top,
        chartArea.right - chartArea.left,
        Math.max(0, yThr - chartArea.top)
      );
      ctx.restore();
    },
    afterDatasetsDraw(chartInstance) {
      const { ctx, chartArea, scales } = chartInstance;
      if (!chartArea || !scales.y) return;

      const yThr = scales.y.getPixelForValue(THRESHOLD_C);
      const alertBright = readCssVar("--alert-bright");
      const surface = readCssVar("--surface");

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = alertBright;
      ctx.moveTo(chartArea.left, yThr);
      ctx.lineTo(chartArea.right, yThr);
      ctx.stroke();
      ctx.setLineDash([]);

      const label = `THRESHOLD ${THRESHOLD_C.toFixed(1)} °C`;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const textWidth = ctx.measureText(label).width;
      const padX = 7;
      const boxW = textWidth + padX * 2;
      const boxH = 18;
      const boxX = chartArea.left + 8;
      const boxY = Math.max(chartArea.top + 6, yThr - boxH - 6);

      ctx.fillStyle = surface;
      ctx.strokeStyle = alertBright;
      ctx.lineWidth = 1;
      roundRect(ctx, boxX, boxY, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = alertBright;
      ctx.textBaseline = "middle";
      ctx.fillText(label, boxX + padX, boxY + boxH / 2 + 0.5);
      ctx.restore();
    },
  };

  function createChart() {
    if (typeof Chart === "undefined") {
      console.error("Chart.js failed to load from vendor/chart.umd.min.js");
      return;
    }

    const ctx = el.chartCanvas.getContext("2d");

    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "Temperature (°C)",
            data: [],
            borderWidth: 2.25,
            tension: 0.34,
            fill: true,
            pointRadius: 3.4,
            pointHoverRadius: 5.5,
            pointBorderWidth: 1.8,
            segment: {
              borderColor: (segCtx) =>
                segCtx.p1.parsed.y > THRESHOLD_C
                  ? readCssVar("--alert-bright")
                  : readCssVar("--accent-bright"),
            },
            backgroundColor: (bgCtx) => {
              const { chartArea, ctx: gCtx } = bgCtx.chart;
              if (!chartArea) return "transparent";
              const gradient = gCtx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
              const isDark = document.documentElement.getAttribute("data-theme") === "dark";
              gradient.addColorStop(
                0,
                isDark ? "rgba(68, 181, 165, 0.22)" : "rgba(31, 122, 110, 0.16)"
              );
              gradient.addColorStop(1, "rgba(31, 122, 110, 0.0)");
              return gradient;
            },
            borderColor: () => readCssVar("--accent-bright"),
            pointBackgroundColor: (pCtx) =>
              pCtx.parsed?.y > THRESHOLD_C ? readCssVar("--alert-bright") : readCssVar("--surface"),
            pointBorderColor: (pCtx) =>
              pCtx.parsed?.y > THRESHOLD_C ? readCssVar("--surface") : readCssVar("--accent-bright"),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 320, easing: "easeOutQuart" },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: () => readCssVar("--text"),
            titleColor: () => readCssVar("--surface"),
            bodyColor: () => readCssVar("--surface"),
            padding: 11,
            cornerRadius: 8,
            displayColors: false,
            titleFont: { family: '"JetBrains Mono", monospace', size: 11, weight: "600" },
            bodyFont: { family: '"Plus Jakarta Sans", sans-serif', size: 12 },
            callbacks: {
              title: (items) => {
                if (!items.length) return "";
                const slice = storage.getAll().slice(-MAX_CHART_POINTS);
                const sample = slice[items[0].dataIndex];
                return sample ? `${sample.display_time} · ${sample.sensor_id}` : items[0].label;
              },
              label: (item) => {
                const val = Number(item.parsed.y);
                const status = val > THRESHOLD_C ? "WARNING (> 35.0°C)" : "Normal";
                return `${val.toFixed(2)} °C  —  ${status}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: () => readCssVar("--border") },
            ticks: {
              color: () => readCssVar("--text-muted"),
              font: { family: '"JetBrains Mono", monospace', size: 10.5 },
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 8,
            },
          },
          y: {
            min: 18,
            max: 42,
            border: { display: false },
            grid: { color: () => readCssVar("--border"), lineWidth: 1 },
            ticks: {
              color: () => readCssVar("--text-muted"),
              font: { family: '"JetBrains Mono", monospace', size: 10.5 },
              stepSize: 4,
              callback: (v) => `${v}°`,
            },
          },
        },
      },
      plugins: [thresholdPlugin],
    });
  }

  function updateChartTheme() {
    if (!chart) return;
    chart.options.scales.x.border.color = readCssVar("--border");
    chart.options.scales.x.ticks.color = readCssVar("--text-muted");
    chart.options.scales.y.grid.color = readCssVar("--border");
    chart.options.scales.y.ticks.color = readCssVar("--text-muted");
    chart.update("none");
  }

  function syncChart(readings) {
    if (!chart) return;
    const slice = readings.slice(-MAX_CHART_POINTS);
    el.chartEmpty.classList.toggle("hidden", slice.length > 0);
    chart.data.labels = slice.map((r) => r.display_time);
    chart.data.datasets[0].data = slice.map((r) => r.temperature_c);
    chart.update();
  }

  /* --------------------------------------------------------------------------
     UI Rendering
     -------------------------------------------------------------------------- */
  function renderControls() {
    el.startBtn.disabled = monitoring;
    el.stopBtn.disabled = !monitoring;
    el.pipelineDiagram.classList.toggle("live", monitoring);
    el.specInterval.textContent = `Every ${intervalSeconds.toFixed(1)} s`;
    el.storageModeLabel.textContent = monitoring ? "Live Sampling" : "Local Storage Active";

    el.intervalBtns.forEach((btn) => {
      const val = parseFloat(btn.dataset.interval);
      btn.classList.toggle("active", Math.abs(val - intervalSeconds) < 0.05);
    });
  }

  function renderStatusAndBanner(stats) {
    const current = stats.current;
    const isAlert = current && current.temperature_c > THRESHOLD_C;
    const isApproaching = current && !isAlert && current.temperature_c >= THRESHOLD_C - 3.0;

    el.headerStatusPill.classList.remove("standby", "normal", "alert");
    el.alertBanner.classList.remove("standby", "normal", "approaching", "alert");
    el.currentCard.classList.remove("is-alert", "is-approaching");

    if (!current) {
      el.headerStatusPill.classList.add("standby");
      el.headerStatusText.textContent = monitoring ? "Starting…" : "Standby";
      el.alertBanner.classList.add("standby");
      el.alertTitle.textContent = "System Ready · Monitoring Standby";
      el.alertDesc.innerHTML = `Press <strong>Start Monitoring</strong> to stream simulated temperature readings from <span class="mono">${sensor.sensorId}</span>. Threshold is set at <span class="mono">${THRESHOLD_C.toFixed(1)}°C</span>.`;
      el.alertMeta.textContent = `THR ${THRESHOLD_C.toFixed(1)} °C`;
      return;
    }

    const temp = current.temperature_c;
    if (isAlert) {
      const excess = (temp - THRESHOLD_C).toFixed(2);
      el.headerStatusPill.classList.add("alert");
      el.headerStatusText.textContent = monitoring ? "Live · Alert" : "Paused · Alert";
      el.alertBanner.classList.add("alert");
      el.currentCard.classList.add("is-alert");
      el.alertTitle.textContent = `High Temperature Warning — Exceeded ${THRESHOLD_C.toFixed(1)}°C Threshold`;
      el.alertDesc.textContent = `Latest reading of ${temp.toFixed(2)}°C is +${excess}°C above the safe laboratory limit at ${current.display_time}.`;
      el.alertMeta.textContent = `+${excess} °C OVER`;
    } else if (isApproaching) {
      const margin = (THRESHOLD_C - temp).toFixed(2);
      el.headerStatusPill.classList.add("normal");
      el.headerStatusText.textContent = monitoring ? "Live · Normal" : "Paused · Normal";
      el.alertBanner.classList.add("approaching");
      el.currentCard.classList.add("is-approaching");
      el.alertTitle.textContent = "Normal Status · Approaching Threshold";
      el.alertDesc.textContent = `Current temperature (${temp.toFixed(2)}°C) remains below ${THRESHOLD_C.toFixed(1)}°C, with ${margin}°C of headroom remaining.`;
      el.alertMeta.textContent = `-${margin} °C MARGIN`;
    } else {
      const margin = (THRESHOLD_C - temp).toFixed(2);
      el.headerStatusPill.classList.add("normal");
      el.headerStatusText.textContent = monitoring ? "Live · Normal" : "Paused · Normal";
      el.alertBanner.classList.add("normal");
      el.alertTitle.textContent = "Normal Operating Status";
      el.alertDesc.textContent = `Laboratory reading (${temp.toFixed(2)}°C) is safely below the ${THRESHOLD_C.toFixed(1)}°C threshold at ${current.display_time}.`;
      el.alertMeta.textContent = `-${margin} °C MARGIN`;
    }
  }

  function renderMetrics(stats) {
    const { current, min, max, avg, count, alert_count, normal_count } = stats;

    if (current) {
      el.currentCard.classList.remove("is-empty");
      const temp = current.temperature_c;
      const pct = Math.max(0, Math.min(100, ((temp - MIN_TEMP) / (MAX_TEMP - MIN_TEMP)) * 100));
      el.currentValue.textContent = temp.toFixed(2);
      el.currentTimestamp.textContent = current.display_time;
      el.scaleFill.style.width = `${pct.toFixed(1)}%`;
      el.scaleMarker.style.left = `${pct.toFixed(1)}%`;
      el.scaleMarker.classList.add("visible");

      const delta = Number(current.delta_c || 0);
      el.currentDelta.classList.remove("neutral", "up", "down");
      if (delta > 0.005) {
        el.currentDelta.textContent = `▲ +${delta.toFixed(2)}°`;
        el.currentDelta.classList.add("up");
      } else if (delta < -0.005) {
        el.currentDelta.textContent = `▼ ${delta.toFixed(2)}°`;
        el.currentDelta.classList.add("down");
      } else {
        el.currentDelta.textContent = "0.00°";
        el.currentDelta.classList.add("neutral");
      }

      if (temp > THRESHOLD_C) {
        el.currentAdvisory.textContent = `Above ${THRESHOLD_C.toFixed(1)}°C warning limit`;
      } else if (temp >= THRESHOLD_C - 3.0) {
        el.currentAdvisory.textContent = `Within ${(THRESHOLD_C - temp).toFixed(1)}°C of threshold`;
      } else {
        el.currentAdvisory.textContent = "Stable laboratory baseline";
      }
    } else {
      el.currentCard.classList.add("is-empty");
      el.currentValue.textContent = "--.--";
      el.currentTimestamp.textContent = "--:--:--";
      el.currentDelta.textContent = "—";
      el.currentDelta.className = "delta-badge neutral mono";
      el.currentAdvisory.textContent = "Awaiting first reading";
      el.scaleFill.style.width = "0%";
      el.scaleMarker.style.left = "0%";
      el.scaleMarker.classList.remove("visible");
    }

    const minCard = el.minValue.closest(".kpi-card");
    const maxCard = el.maxValue.closest(".kpi-card");
    const avgCard = el.avgValue.closest(".kpi-card");

    if (min) {
      minCard.classList.remove("is-empty");
      el.minValue.textContent = min.value.toFixed(2);
      el.minMeta.textContent = `Recorded at ${min.display_time}`;
    } else {
      minCard.classList.add("is-empty");
      el.minValue.textContent = "--.--";
      el.minMeta.textContent = "No samples recorded";
    }

    if (max) {
      maxCard.classList.remove("is-empty");
      el.maxValue.textContent = max.value.toFixed(2);
      el.maxMeta.textContent =
        max.value > THRESHOLD_C
          ? `Peak alert at ${max.display_time}`
          : `Recorded at ${max.display_time}`;
    } else {
      maxCard.classList.add("is-empty");
      el.maxValue.textContent = "--.--";
      el.maxMeta.textContent = "No samples recorded";
    }

    if (avg !== null && avg !== undefined) {
      avgCard.classList.remove("is-empty");
      el.avgValue.textContent = Number(avg).toFixed(2);
      el.avgMeta.textContent = `${count} ${count === 1 ? "sample" : "samples"} · ${alert_count} ${
        alert_count === 1 ? "alert" : "alerts"
      }`;
    } else {
      avgCard.classList.add("is-empty");
      el.avgValue.textContent = "--.--";
      el.avgMeta.textContent = "0 samples · 0 alerts";
    }

    el.normalCount.textContent = String(normal_count || 0);
    el.alertCount.textContent = String(alert_count || 0);
    el.ratioLabel.textContent = `${normal_count || 0} / ${count || 0}`;
    el.specTotal.textContent = `${count || 0} ${count === 1 ? "reading" : "readings"}`;
    el.tableCountChip.textContent = String(count || 0);

    if (count > 0) {
      el.ratioNormal.style.width = `${((normal_count / count) * 100).toFixed(1)}%`;
      el.ratioAlert.style.width = `${((alert_count / count) * 100).toFixed(1)}%`;
    } else {
      el.ratioNormal.style.width = "0%";
      el.ratioAlert.style.width = "0%";
    }
  }

  function renderTable(readings) {
    const filtered = readings
      .filter((r) => (currentFilter === "alert" ? r.status === "ALERT" : true))
      .slice()
      .reverse();

    if (filtered.length === 0) {
      const msg =
        currentFilter === "alert" && readings.length > 0
          ? "No threshold alerts recorded in this session yet."
          : "No temperature readings stored yet. Click <strong>Start Monitoring</strong> to begin capturing data.";
      el.readingsTableBody.innerHTML = `<tr class="table-empty-row"><td colspan="6">${msg}</td></tr>`;
      return;
    }

    el.readingsTableBody.innerHTML = filtered
      .map((r) => {
        const isAlert = r.status === "ALERT";
        const isNew = r.id === lastAddedId;
        const delta = Number(r.delta_c || 0);
        const deltaClass = delta > 0.005 ? "delta-up" : delta < -0.005 ? "delta-down" : "delta-flat";
        const deltaStr = `${delta > 0 ? "+" : ""}${delta.toFixed(2)}°`;
        const rowClass = [isAlert ? "row-alert" : "", isNew ? "row-new" : ""].filter(Boolean).join(" ");
        const formattedTs = r.timestamp ? r.timestamp.replace("T", " ") : r.display_time;

        return `
          <tr class="${rowClass}">
            <td class="mono">${String(r.id).padStart(3, "0")}</td>
            <td class="mono">${formattedTs}</td>
            <td class="mono">${r.sensor_id}</td>
            <td class="num mono"><strong>${Number(r.temperature_c).toFixed(2)}</strong> °C</td>
            <td class="num mono ${deltaClass}">${deltaStr}</td>
            <td class="right">
              <span class="row-badge ${isAlert ? "alert" : "normal"}">${isAlert ? "ALERT" : "NORMAL"}</span>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAll() {
    const readings = storage.getAll();
    const stats = storage.computeStats();
    el.sensorIdLabel.textContent = sensor.sensorId;
    renderControls();
    renderStatusAndBanner(stats);
    renderMetrics(stats);
    syncChart(readings);
    renderTable(readings);
  }

  /* --------------------------------------------------------------------------
     Monitoring Lifecycle
     -------------------------------------------------------------------------- */
  function sampleOnce() {
    const previousTemp = sensor.currentTemp;
    const reading = sensor.read(storage.peekNextId());
    storage.add(reading);
    lastAddedId = reading.id;
    renderAll();

    if (previousTemp <= THRESHOLD_C && reading.temperature_c > THRESHOLD_C) {
      el.emergencyTemperature.textContent = `${reading.temperature_c.toFixed(2)}°C`;
      el.emergencyDialog.showModal();
    }
  }

  function startMonitoring() {
    if (monitoring) return;
    monitoring = true;
    sampleOnce(); // Immediate reading for responsive feedback
    intervalTimer = setInterval(sampleOnce, intervalSeconds * 1000);
    renderControls();
    showToast("Monitoring started — generating live readings");
  }

  function stopMonitoring(silent = false) {
    if (!monitoring && !intervalTimer) return;
    monitoring = false;
    clearInterval(intervalTimer);
    intervalTimer = null;
    renderAll();
    if (!silent) showToast("Monitoring paused");
  }

  function resetData() {
    stopMonitoring(true);
    storage.clear();
    sensor.reset();
    lastAddedId = null;
    renderAll();
    showToast("Stored readings cleared and sensor reset");
  }

  function setIntervalSeconds(seconds) {
    intervalSeconds = Math.max(2.0, Math.min(3.0, Number(seconds)));
    if (monitoring) {
      clearInterval(intervalTimer);
      intervalTimer = setInterval(sampleOnce, intervalSeconds * 1000);
    }
    renderControls();
    showToast(`Sampling interval set to ${intervalSeconds.toFixed(1)}s`);
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    el.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(current === "light" ? "dark" : "light");
    });

    el.startBtn.addEventListener("click", startMonitoring);
    el.stopBtn.addEventListener("click", () => stopMonitoring(false));
    el.resetBtn.addEventListener("click", resetData);
    el.emergencyCancelBtn.addEventListener("click", () => el.emergencyDialog.close());

    el.heatPulseBtn.addEventListener("click", () => {
      sensor.triggerHeatPulse(5);
      showToast(
        monitoring
          ? "Heat source applied — temperature rising above 35°C"
          : "Heat pulse queued — press Start Monitoring to observe"
      );
    });

    el.exportBtn.addEventListener("click", () => {
      if (storage.getAll().length === 0) {
        showToast("No readings to export yet");
        return;
      }
      storage.downloadCsv();
      showToast("CSV lab log downloaded");
    });

    el.intervalBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        setIntervalSeconds(parseFloat(btn.dataset.interval));
      });
    });

    el.filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        currentFilter = tab.dataset.filter;
        el.filterTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", String(active));
        });
        renderTable(storage.getAll());
      });
    });
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function init() {
    initTheme();
    createChart();
    bindEvents();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
