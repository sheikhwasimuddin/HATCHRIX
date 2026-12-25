# Data Flow Explanation

This document explains how simulated temperature data is **generated, processed, stored, evaluated for alerts, and displayed** inside the HATCHRIX Virtual Sensor Monitoring Dashboard.

---

## Architecture Overview

```mermaid
flowchart LR
    A["Virtual Sensor<br/>(js/sensor.js)"] -->|"Reading object<br/>every 2.0–3.0s"| B["Data Processor & Store<br/>(js/storage.js)"]
    B -->|"Persist JSON array"| C[("Browser localStorage")]
    B -->|"Stats: min, max, avg,<br/>alert counts"| D["Dashboard Controller<br/>(js/dashboard.js)"]
    D --> E["Alert Engine<br/>(Threshold: 35.0 °C)"]
    D --> F["Chart.js Live Graph<br/>& KPI Cards"]
    D --> G["History Log Table<br/>& CSV Export"]
```

---

## Step-by-Step Pipeline

### 1. Virtual Sensor Data Generation (`js/sensor.js`)
- Clicking **Start Monitoring** starts a JavaScript interval timer (`setInterval`) set to **2.0 s**, **2.5 s** (default), or **3.0 s**.
- On each tick (plus immediately when started), `VirtualTemperatureSensor.read(nextId)` computes a realistic temperature using:
  - A gentle drifting equilibrium wave so the lab curve smoothly rises and falls over time.
  - Small bounded random variation representing minor probe measurement noise.
  - Optional heat-pulse steps when **Simulate Heat** is clicked to demonstrate crossing `35.0 °C`.
- Output is clamped strictly inside **[20.0 °C, 40.0 °C]**, rounded to 2 decimal places, and paired with:
  - Sequential `id`
  - `sensor_id` (`TEMP-LAB-01`)
  - `temperature_c` and `delta_c` (change vs. previous reading)
  - Local ISO-8601 `timestamp` and `HH:MM:SS` `display_time`
  - Threshold `status` (`NORMAL` if `≤ 35.0 °C`, `ALERT` if `> 35.0 °C`)

### 2. Storage & Real-Time Processing (`js/storage.js`)
- Each reading is appended to the in-memory list and serialized to browser **`localStorage`** under the key `hatchrix_iot_readings_v1` (retaining up to the latest 500 entries).
- `SensorStorage.computeStats()` iterates over the stored readings to compute:
  - **Current** reading (latest entry)
  - **Minimum** temperature and the exact time it occurred
  - **Maximum** temperature and the exact time it occurred
  - **Average** temperature across all recorded readings
  - **Normal vs. Alert counts** for the session distribution bar
- When the user clicks **Export CSV**, the stored array is serialized into a standards-compliant CSV file and downloaded directly in the browser.
- When the user clicks **Reset Data**, the interval stops, `localStorage` is cleared, and the sensor returns to its ambient baseline (`26.8 °C`).

### 3. Alert Evaluation & Live Visualisation (`js/dashboard.js`)
- The controller updates all dashboard views atomically after every reading:
  - **Alert Banner & Status Pill:** Evaluates `temperature_c > 35.0` to switch seamlessly between *Standby*, *Normal*, *Approaching* (32–35 °C advisory), and *High Temperature Warning* (> 35.0 °C).
  - **Hero Readout & Thermal Scale:** Updates the large tabular temperature display, delta badge, and animated position indicator along the 20°C–40°C scale.
  - **Chart.js Live Trend:** Plots up to the 40 most recent samples with a custom Canvas plugin rendering the dashed `35.0 °C` threshold reference line, tinted danger band, and red line segments/markers above the threshold.
  - **History Log Table:** Prepends the newest reading with full timestamp, sensor ID, delta, and status badge, supporting **All Readings** and **Alerts Only** filtering.
