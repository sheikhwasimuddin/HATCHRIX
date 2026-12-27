# Virtual Sensor Monitoring & Real-Time Data Dashboard

**Assessment:** HATCHRIX Software-Based IoT & Data Monitoring Assessment  
**Candidate:** Sheikh Wasimuddin  
**Architecture:** Pure HTML5, CSS3, and Vanilla JavaScript (zero backend / no physical hardware required)

A refined, instrument-grade web dashboard simulating a digital Physics laboratory temperature probe (`TEMP-LAB-01`). It generates realistic timestamped readings every **2–3 seconds** between **20.0 °C and 40.0 °C**, processes statistics in real time, raises visual alerts above **35.0 °C**, stores history persistently in browser `localStorage`, and plots live trends using Chart.js.

---

## Key Features

- **Virtual Temperature Sensor (`js/sensor.js`)**
  - Smooth bounded thermal drift simulation (20.0 °C – 40.0 °C) combining sinusoidal heating/cooling drift with controlled noise.
  - Configurable sampling interval: **2.0 s**, **2.5 s** (default), or **3.0 s**.
  - Optional **Simulate Heat** pulse button to smoothly raise the probe above 35.0 °C for testing the alert workflow on demand.
  - ISO-8601 local timestamp attached to every generated reading.
- **Real-Time Data Processing (`js/storage.js`)**
  - Live calculation of **Current**, **Minimum**, **Maximum**, and **Average** temperature (°C).
  - Tracks total readings, normal vs. alert distribution ratio, and delta (`Δ°C`) from the previous sample.
- **Classy Interactive Dashboard (`index.html`, `css/styles.css`, `js/dashboard.js`)**
  - Precision horizontal thermal range gauge (20°C–40°C) with a marked 35.0°C threshold tick.
  - Live-updating **Chart.js** spline graph with dashed **35.0 °C threshold reference**, subtle high-temperature band, color-coded alert markers, and hover tooltips.
  - **Start Monitoring**, **Stop Monitoring**, and **Reset Data** controls.
  - Light theme (*Alabaster Instrument*, default) and Dark theme (*Obsidian Lab*) toggle.
- **Alert System**
  - Safe threshold set at **35.0 °C**.
  - Displays a calm **Normal Operating Status** banner at or below 35.0 °C (with an advisory cue when approaching within 3 °C).
  - Triggers a crisp **High Temperature Warning** banner, red header pill, red chart markers, and highlighted log rows whenever temperature exceeds **35.0 °C**.
  - On each crossing from at-or-below to above **35.0 °C**, opens a screen-wide flashing red emergency dialog with the current reading. **Cancel Alert** (or Escape) dismisses the dialog while monitoring continues; reduced-motion settings disable the flashing.
- **Persistent Data Storage & Export**
  - Saves every reading in browser `localStorage` so history survives page refreshes.
  - Filterable reading history log (**All Readings** / **Alerts Only**).
  - One-click **Export CSV** download and complete **Reset Data** clearing.
  - Offline-ready: Chart.js is bundled locally inside `vendor/chart.umd.min.js`.

---

## Technologies Used

- **HTML5** — Semantic structure and accessible live status regions
- **CSS3** — Custom design tokens, responsive CSS Grid/Flexbox, Light/Dark themes
- **JavaScript (ES6+)** — Modular virtual sensor, statistics processor, storage manager, and UI controller
- **Chart.js v4.4.7** (local bundle in `vendor/chart.umd.min.js`) — Real-time line chart and custom threshold plugin
- **Browser `localStorage` API** — Client-side data persistence

---

## Project Structure

```text
Sheikh_Wasimuddin_IoT_Assessment/
├── index.html                  # Main dashboard entry point
├── css/
│   └── styles.css              # Design system (Light & Dark themes)
├── js/
│   ├── sensor.js               # VirtualTemperatureSensor simulator module
│   ├── storage.js              # localStorage persistence, stats & CSV export
│   └── dashboard.js            # UI controller, Chart.js graph & alert logic
├── vendor/
│   └── chart.umd.min.js        # Local offline copy of Chart.js 4.4.7
├── screenshots/                # Dashboard verification screenshots
├── README.md                   # Project overview and run instructions
├── DATA_FLOW.md                # Architecture & data flow explanation
└── SUBMISSION_CHECKLIST.md     # Deliverables checklist
```

---

## How to Run (Step-by-Step)

Because this project uses pure HTML, CSS, and JavaScript, **no installation or server setup is required**.

1. Extract or open the folder `Sheikh_Wasimuddin_IoT_Assessment`.
2. Double-click **`index.html`** to open it in any modern browser (Chrome, Edge, Firefox, Safari).
3. Click **Start Monitoring** to begin generating simulated temperature readings every 2.5 seconds.
4. *(Optional)* Switch the sampling interval between **2.0s**, **2.5s**, and **3.0s**.
5. *(Optional)* Click **Simulate Heat** while monitoring to smoothly push the temperature above **35.0 °C** and observe the warning banner, red chart segments, and highlighted log entries.
6. Click **Stop Monitoring** to pause sampling at any time.
7. Click **Export CSV** to download all recorded readings, or **Reset Data** to clear stored history and return to standby.

*(Optional local server command if preferred: `python -m http.server 8000` and open `http://localhost:8000`.)*

---

## Known Limitations & Honest Notes

- **Client-Side Storage Only:** Readings are persisted in browser `localStorage` (capped at the latest 500 readings). Data is tied to the specific browser/origin and is not synced to a remote database or cloud service.
- **Software-Simulated Probe:** No physical hardware (ESP32/Arduino/DS18B20) or external MQTT/Firebase broker is connected, as this is a software-only prototype.
- **Single Virtual Sensor:** The dashboard currently monitors one simulated probe (`TEMP-LAB-01`). Multi-sensor support can be added easily by instantiating multiple `VirtualTemperatureSensor` objects.
- **Visual/Text Alerts Only:** Alerts are displayed on the dashboard without audible alarms, email, or SMS notifications.
- **Optional External Fonts:** Google Fonts (`Plus Jakarta Sans` and `JetBrains Mono`) load when internet is available; if offline, the dashboard cleanly falls back to system sans-serif and monospace fonts while Chart.js continues working offline.
- **Manual Demo Video:** The 2–3 minute screen recording must be captured manually using a screen recorder before final submission.
