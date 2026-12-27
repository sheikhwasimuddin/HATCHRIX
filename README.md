# HATCHRIX Virtual Temperature Monitor

A browser-based dashboard for monitoring a simulated laboratory temperature sensor. It generates readings in real time, visualizes temperature trends, records history locally, and warns when the safe temperature limit is crossed.

> **This is a software simulation.** It does not connect to a physical sensor, control laboratory equipment, or send alerts outside the browser.

## Features

- Simulated `TEMP-LAB-01` readings from **20.0 °C to 40.0 °C**.
- Adjustable sampling interval: **2.0 s**, **2.5 s** (default), or **3.0 s**.
- Live current, minimum, maximum, and average readings, plus a trend chart and history table.
- **35.0 °C** alert threshold, with status indicators and highlighted alert readings.
- On a crossing from **at or below 35.0 °C** to **above 35.0 °C**, a full-screen emergency dialog appears over a flashing red screen. Select **Cancel Alert** or press **Escape** to dismiss it; monitoring continues. The dialog appears again if the temperature later drops to or below the threshold and crosses it again.
- **Simulate Heat** control for trying the alert workflow.
- Light and dark themes, alert-only history filtering, and CSV export.
- Local browser storage for up to the latest **500 readings**.
- Responsive layout; Chart.js is bundled locally. Google Fonts are optional and fall back to system fonts when offline.

## Run the dashboard

No package installation or build step is required. For reliable browser storage, serve the project folder locally:

1. Open a terminal in the project directory.
2. Start a local web server:

   ```powershell
   py -m http.server 8000
   ```

   If `py` is not available, use `python -m http.server 8000`.
3. Open [http://localhost:8000](http://localhost:8000) in a modern browser.
4. Select **Start Monitoring**.
5. To try the emergency alert, select **Simulate Heat** while monitoring and allow the readings to cross 35.0 °C.
6. Stop the server with `Ctrl+C` in the terminal when finished.

You can also open `index.html` directly, but browser behavior for local-file storage can vary. The local server option is recommended.

## Using the dashboard

| Control | What it does |
| --- | --- |
| **Start Monitoring** | Starts sampling and immediately records a reading. |
| **Stop Monitoring** | Pauses sampling without deleting recorded readings. |
| **Reset Data** | Stops sampling, clears stored readings, and resets the simulated sensor. |
| **Interval** | Changes the time between readings while monitoring. |
| **Simulate Heat** | Applies a short simulated heat pulse to the sensor. |
| **Alerts Only** | Filters the history table to readings above the threshold. |
| **Export CSV** | Downloads the readings currently retained in browser storage. |
| **Theme button** | Switches between light and dark themes. |

The emergency dialog is a visual warning only. Dismissing it does not stop monitoring, and this prototype does not provide an emergency shutdown or physical safety response.

## Data and privacy

- Readings are saved in the current browser's `localStorage` under `hatchrix_iot_readings_v1`.
- Storage is limited to the latest 500 readings. Data is specific to the browser and site origin; it is not uploaded to a server or shared between browsers.
- **Reset Data** removes the saved readings for this dashboard. Clearing browser site data also removes them.
- CSV export includes reading ID, timestamp, sensor ID, temperature, change, threshold, and status.

## Project layout

```text
.
|-- index.html                 # Dashboard structure and controls
|-- css/
|   `-- styles.css             # Themes, responsive layout, charts, and alert styles
|-- js/
|   |-- sensor.js              # Simulated temperature sensor
|   |-- storage.js             # Local persistence, statistics, and CSV export
|   `-- dashboard.js           # Dashboard rendering, chart, and alert behavior
|-- vendor/
|   `-- chart.umd.min.js       # Local Chart.js bundle
|-- screenshots/               # Example dashboard screenshots
|-- DATA_FLOW.md               # Detailed data flow and processing notes
`-- README.md
```

## Implementation notes

- The sensor simulation combines a drifting temperature equilibrium with small random variations and clamps output to the configured sensor range.
- The dashboard refreshes its chart and metrics as readings arrive. The chart displays up to the latest 40 points.
- Readings at exactly **35.0 °C** are normal; readings **greater than 35.0 °C** are alerts.
- The emergency screen uses the browser's native modal dialog behavior. Its flashing effect is disabled when the operating system requests reduced motion.

## Limitations

- There is one simulated sensor and no physical hardware or external data source.
- Storage and notifications are browser-local; there is no server, account, remote backup, audible alarm, email, or SMS.
- Simulated values are for demonstration and should not be used for real-world monitoring or safety decisions.
