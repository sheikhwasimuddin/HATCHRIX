

(function (global) {
  "use strict";

  const STORAGE_KEY = "hatchrix_iot_readings_v1";
  const MAX_STORED_READINGS = 500;

  class SensorStorage {
    constructor(thresholdC = 35.0) {
      this.thresholdC = thresholdC;
      this.readings = this._load();
      this.nextId = this.readings.length
        ? Math.max(...this.readings.map((r) => Number(r.id) || 0)) + 1
        : 1;
    }

    _load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        console.warn("Could not read localStorage:", err);
        return [];
      }
    }

    _persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.readings));
      } catch (err) {
        console.warn("Could not save to localStorage:", err);
      }
    }

    /** Return the next auto-incrementing reading ID. */
    peekNextId() {
      return this.nextId;
    }

    /** Save a reading and trim oldest entries only beyond MAX_STORED_READINGS. */
    add(reading) {
      this.readings.push(reading);
      if (this.readings.length > MAX_STORED_READINGS) {
        this.readings = this.readings.slice(-MAX_STORED_READINGS);
      }
      this.nextId = (Number(reading.id) || this.nextId) + 1;
      this._persist();
      return reading;
    }

    /** Return all stored readings in chronological order. */
    getAll() {
      return this.readings.slice();
    }

    /** Clear all stored readings and reset the sequence ID. */
    clear() {
      this.readings = [];
      this.nextId = 1;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
    }

    /** Compute live minimum, maximum, average, latest, and alert statistics. */
    computeStats() {
      const count = this.readings.length;
      if (count === 0) {
        return {
          count: 0,
          normal_count: 0,
          alert_count: 0,
          current: null,
          min: null,
          max: null,
          avg: null,
        };
      }

      let sum = 0;
      let alertCount = 0;
      let minReading = this.readings[0];
      let maxReading = this.readings[0];

      for (let i = 0; i < count; i += 1) {
        const r = this.readings[i];
        const temp = Number(r.temperature_c);
        sum += temp;
        if (temp > this.thresholdC) {
          alertCount += 1;
        }
        if (temp < Number(minReading.temperature_c)) {
          minReading = r;
        }
        if (temp > Number(maxReading.temperature_c)) {
          maxReading = r;
        }
      }

      return {
        count,
        normal_count: count - alertCount,
        alert_count: alertCount,
        current: this.readings[count - 1],
        min: {
          value: Number(minReading.temperature_c),
          display_time: minReading.display_time,
          timestamp: minReading.timestamp,
        },
        max: {
          value: Number(maxReading.temperature_c),
          display_time: maxReading.display_time,
          timestamp: maxReading.timestamp,
        },
        avg: Math.round((sum / count) * 100) / 100,
      };
    }

    /** Trigger a browser download of all stored readings as a CSV file. */
    downloadCsv() {
      const headers = [
        "ID",
        "Timestamp",
        "Sensor ID",
        "Temperature (°C)",
        "Delta (°C)",
        "Threshold (°C)",
        "Status",
      ];

      const rows = this.readings.map((r) => [
        r.id,
        r.timestamp,
        r.sensor_id,
        Number(r.temperature_c).toFixed(2),
        `${Number(r.delta_c) > 0 ? "+" : ""}${Number(r.delta_c).toFixed(2)}`,
        Number(r.threshold_c).toFixed(2),
        r.status,
      ]);

      const csvContent = [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\r\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "");
      link.href = url;
      link.download = `hatchrix_temp_log_${stamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  }

  global.SensorStorage = SensorStorage;
})(window);
