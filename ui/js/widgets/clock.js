/* Clock & weather: local time plus Open-Meteo forecast (demo forecast until wired in). */
Widgets.clock = {
  name: "Clock & weather",
  description: "Big clock, date, current weather and the next hours.",
  icon: "clock",
  defaultWidth: 440, minWidth: 340, maxWidth: 800,
  options: [
    { key: "place", label: "Place name", type: "text", default: "London" },
    { key: "hour24", label: "24-hour clock", type: "toggle", default: true },
    { key: "showSeconds", label: "Seconds", type: "toggle", default: true },
    { key: "showWeather", label: "Weather", type: "toggle", default: true },
    { key: "tempUnit", label: "Temperature", type: "select", choices: [["C", "°C"], ["F", "°F"]], default: "C" },
    { key: "hours", label: "Forecast hours", type: "range", min: 3, max: 6, step: 1, default: 5 },
  ],

  mount(el, o, env) {
    const T = c => o.tempUnit === "F" ? Math.round(c * 9 / 5 + 32) : c;
    const cloud = `<svg viewBox="0 0 64 64"><path d="M18 48h28a11 11 0 0 0 0-22 15 15 0 0 0-28 5 8.5 8.5 0 0 0 0 17z" fill="var(--muted-foreground)"/></svg>`;
    const rain = `<svg viewBox="0 0 64 64"><path d="M18 40h28a11 11 0 0 0 0-22 15 15 0 0 0-28 5 8.5 8.5 0 0 0 0 17z" fill="var(--muted-foreground)"/><path d="M22 46l-3 8M34 46l-3 8M46 46l-3 8" stroke="var(--chart-4)" stroke-width="4" stroke-linecap="round"/></svg>`;
    const hours = [[cloud, 6], [cloud, 6], [rain, 5], [rain, 4], [cloud, 4], [cloud, 3]].slice(0, o.hours);
    const now = new Date().getHours();
    el.innerHTML = `
      <div class="label"><span class="dot"></span>${esc(o.place) || "Local time"}</div>
      <div class="clock"><span class="hm"></span>${o.showSeconds ? `<span class="sec"></span>` : ""}</div>
      <div class="date"></div>
      ${o.showWeather ? `
      <div class="wx-now">
        <svg viewBox="0 0 64 64"><circle cx="24" cy="24" r="10" fill="var(--chart-5)"/><path d="M20 48h26a10 10 0 0 0 0-20 14 14 0 0 0-26 4 8 8 0 0 0 0 16z" fill="var(--foreground)"/></svg>
        <div class="t">${T(7)}°</div><div class="d">Partly cloudy<br>H ${T(9)}° &middot; L ${T(3)}°</div>
      </div>
      <div class="hourly">${hours.map(([ic, tp], i) => `<div class="hour"><div class="h">${String((now + i + 1) % 24).padStart(2, "0")}:00</div>${ic}<div class="ht">${T(tp)}°</div></div>`).join("")}</div>` : ""}`;
    const tick = () => {
      const d = new Date();
      el.querySelector(".hm").textContent = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: !o.hour24 }).replace(/\s?[ap]m$/i, "");
      if (o.showSeconds) el.querySelector(".sec").textContent = String(d.getSeconds()).padStart(2, "0");
      el.querySelector(".date").textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    };
    env.every(1000, tick); tick();
  },
};
