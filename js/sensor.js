

(function (global) {
  "use strict";

  class VirtualTemperatureSensor {
    constructor(options = {}) {
      this.sensorId = options.sensorId || "TEMP-LAB-01";
      this.minTemp = Number.isFinite(options.minTemp) ? options.minTemp : 20.0;
      this.maxTemp = Number.isFinite(options.maxTemp) ? options.maxTemp : 40.0;
      this.thresholdC = Number.isFinite(options.thresholdC) ? options.thresholdC : 35.0;
      this.initialTemp = Number.isFinite(options.initialTemp) ? options.initialTemp : 26.8;

      this.currentTemp = this.initialTemp;
      this.tick = 0;
      this.heatPulseSteps = 0;
    }

    /** Reset sensor state back to ambient baseline. */
    reset() {
      this.currentTemp = this.initialTemp;
      this.tick = 0;
      this.heatPulseSteps = 0;
    }

    /** Resume from the last stored temperature after a page reload. */
    syncFromLastReading(lastReading) {
      if (lastReading && Number.isFinite(Number(lastReading.temperature_c))) {
        this.currentTemp = Number(lastReading.temperature_c);
        this.tick = Number(lastReading.id) || 0;
      }
    }

    /** Temporarily apply a simulated lab heat source to cross > 35.0 °C. */
    triggerHeatPulse(steps = 5) {
      this.heatPulseSteps = Math.max(this.heatPulseSteps, steps);
    }

    /** Format a Date object into local ISO-like timestamp (YYYY-MM-DDTHH:MM:SS). */
    _formatTimestamp(date) {
      const pad = (n) => String(n).padStart(2, "0");
      const yyyy = date.getFullYear();
      const mm = pad(date.getMonth() + 1);
      const dd = pad(date.getDate());
      const hh = pad(date.getHours());
      const mi = pad(date.getMinutes());
      const ss = pad(date.getSeconds());
      return {
        iso: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        displayTime: `${hh}:${mi}:${ss}`,
      };
    }

    /** Generate one simulated, timestamped temperature reading. */
    read(nextId) {
      const previous = this.currentTemp;
      this.tick += 1;

      const wave = Math.sin(this.tick * 0.34) * 1.45;
      const noise = Math.random() * 1.8 - 0.85;
      let nextTemp;

      if (this.heatPulseSteps > 0) {
        // Simulated lab heater pushes the reading smoothly above 35 °C
        const heatDelta = 1.8 + Math.random() * 1.1;
        this.heatPulseSteps -= 1;
        nextTemp = previous + heatDelta;
      } else {
        // Drifting equilibrium creates realistic heating/cooling laboratory curves
        const equilibrium = 29.2 + Math.sin(this.tick * 0.14) * 5.8;
        const drift = (equilibrium - previous) * 0.24;
        nextTemp = previous + drift + wave * 0.45 + noise;
      }

      // Clamp strictly within realistic sensor operating range [20.0, 40.0]
      nextTemp = Math.max(this.minTemp, Math.min(this.maxTemp, nextTemp));
      nextTemp = Math.round(nextTemp * 100) / 100;
      const deltaC = Math.round((nextTemp - previous) * 100) / 100;

      this.currentTemp = nextTemp;

      const status = nextTemp > this.thresholdC ? "ALERT" : "NORMAL";
      const { iso, displayTime } = this._formatTimestamp(new Date());

      return {
        id: nextId,
        sensor_id: this.sensorId,
        temperature_c: nextTemp,
        delta_c: deltaC,
        threshold_c: this.thresholdC,
        status,
        timestamp: iso,
        display_time: displayTime,
      };
    }
  }

  global.VirtualTemperatureSensor = VirtualTemperatureSensor;
})(window);
