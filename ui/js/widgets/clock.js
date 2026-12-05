/* Clock & weather: digital, analog or both, with the Open-Meteo forecast, a "rain in N min"
 * note from the 15-minute forecast, and a rain radar on the back (tap Radar to flip).
 */
window.WX = (() => {
  const sun = `<circle cx="32" cy="32" r="12" fill="var(--chart-5)"/><g stroke="var(--chart-5)" stroke-width="4" stroke-linecap="round"><path d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.2 4.2M46.2 46.2l4.2 4.2M13.6 50.4l4.2-4.2M46.2 17.8l4.2-4.2"/></g>`;
  const moon = `<path d="M40 10a22 22 0 1 0 14 34A18 18 0 0 1 40 10z" fill="var(--chart-3)"/>`;
  const cloud = (y = 0, c = "var(--muted-foreground)") => `<path transform="translate(0 ${y})" d="M18 48h28a11 11 0 0 0 0-22 15 15 0 0 0-28 5 8.5 8.5 0 0 0 0 17z" fill="${c}"/>`;
  const drops = c => `<path d="M22 50l-3 8M34 50l-3 8M46 50l-3 8" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
  const ICON = {
    clear: d => d ? sun : moon,
    partly: d => `<g transform="translate(-8 -8) scale(.8)">${d ? sun : moon}</g>${cloud(4, "var(--foreground)")}`,
    cloud: () => cloud(),
    fog: () => `${cloud(-6)}<path d="M12 50h40M18 58h28" stroke="var(--muted-foreground)" stroke-width="4" stroke-linecap="round"/>`,
    rain: () => cloud(-6) + drops("var(--chart-4)"),
    snow: () => `${cloud(-6)}<g fill="var(--foreground)"><circle cx="22" cy="54" r="3"/><circle cx="34" cy="58" r="3"/><circle cx="46" cy="54" r="3"/></g>`,
    storm: () => `${cloud(-6)}<path d="M34 42l-8 12h8l-4 10 12-14h-8l4-8z" fill="var(--chart-5)"/>`,
  };
  const kind = c => c === 0 ? "clear" : c <= 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" : c <= 67 || (c >= 80 && c <= 82) ? "rain" : c <= 77 || c === 85 || c === 86 ? "snow" : c >= 95 ? "storm" : "cloud";
  const TEXT = { clear: ["Clear", "Clear"], partly: ["Partly cloudy", "Partly cloudy"], cloud: ["Cloudy", "Cloudy"], fog: ["Fog", "Fog"], rain: ["Rain", "Rain"], snow: ["Snow", "Snow"], storm: ["Thunderstorm", "Thunderstorm"] };
  const icon = (code, day = true) => `<svg viewBox="0 0 64 64">${ICON[kind(code)](day)}</svg>`;
  const text = code => {
    if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
    if ([80, 81, 82].includes(code)) return "Showers";
    if (code === 1) return "Mostly clear";
    return TEXT[kind(code)][0];
  };
  return { icon, text, kind };
})();

Widgets.clock = {
  name: "Clock & weather",
  description: "Digital or analog clock, date, weather, the next hours and a rain radar.",
  icon: "clock",
  defaultWidth: 440, minWidth: 340, maxWidth: 800,
  options: [
    { key: "place", label: "Place name", type: "text", default: "London" },
    { key: "lat", label: "Latitude", type: "number", step: 0.0001, default: 51.5074 },
    { key: "lon", label: "Longitude", type: "number", step: 0.0001, default: -0.1278 },
    { key: "style", label: "Clock style", type: "select", choices: [["digital", "Digital"], ["analog", "Analog"], ["both", "Both"]], default: "digital" },
    { key: "hour24", label: "24-hour clock", type: "toggle", default: true },
    { key: "showSeconds", label: "Seconds", type: "toggle", default: true },
    { key: "showWeather", label: "Weather", type: "toggle", default: true },
    { key: "tempUnit", label: "Temperature", type: "select", choices: [["C", "°C"], ["F", "°F"]], default: "C" },
    { key: "hours", label: "Forecast hours", type: "range", min: 3, max: 6, step: 1, default: 5 },
    { key: "radar", label: "Rain radar", type: "toggle", default: true, help: "Adds a Radar button that flips the panel to a looping rain radar." },
  ],

  mount(el, o, env) {
    const T = c => Math.round(o.tempUnit === "F" ? c * 9 / 5 + 32 : c);
    const analog = s => `<svg class="analog" viewBox="-100 -100 200 200" style="width:${s}px;height:${s}px">
      <circle r="96" class="face"/>${Array.from({ length: 12 }, (_, i) => `<line class="tick${i % 3 ? "" : " major"}" y1="-86" y2="${i % 3 ? -78 : -72}" transform="rotate(${i * 30})"/>`).join("")}
      <line class="hand h" y1="8" y2="-46"/><line class="hand m" y1="10" y2="-70"/>${o.showSeconds ? `<line class="hand s" y1="14" y2="-80"/>` : ""}<circle r="5" class="pin"/></svg>`;
    const digital = `<div class="clock"><span class="hm"></span>${o.showSeconds ? `<span class="sec"></span>` : ""}</div>`;
    const face = o.style === "analog" ? `<div class="clock-row">${analog(210)}</div>`
      : o.style === "both" ? `<div class="clock-row both">${analog(132)}<div>${digital}</div></div>` : digital;

    el.classList.add("clockw");
    el.innerHTML = `
      <div class="front">
        <div class="label"><span class="dot"></span>${esc(o.place) || "Local time"}
          ${o.radar ? `<button class="chip-btn flip" type="button">Radar</button>` : ""}</div>
        ${face}
        <div class="date"></div>
        ${o.showWeather ? `<div class="wx"><div class="wx-now"><div class="note">Loading weather…</div></div><div class="rain-note"></div><div class="hourly"></div></div>` : ""}
      </div>
      ${o.radar ? `<div class="back"><div class="label"><span class="dot"></span>Rain radar<button class="chip-btn unflip" type="button">Back</button></div><div class="radar-box"></div></div>` : ""}`;

    const q = s => el.querySelector(s);
    const tick = () => {
      const d = new Date();
      if (q(".hm")) q(".hm").textContent = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: !o.hour24 }).replace(/\s?[ap]m$/i, "");
      if (q(".sec")) q(".sec").textContent = String(d.getSeconds()).padStart(2, "0");
      const a = q(".analog");
      if (a) {
        const s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
        a.querySelector(".h").setAttribute("transform", `rotate(${h * 30})`);
        a.querySelector(".m").setAttribute("transform", `rotate(${m * 6})`);
        if (o.showSeconds) a.querySelector(".s").setAttribute("transform", `rotate(${s * 6})`);
      }
      q(".date").textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    };
    env.every(1000, tick); tick();

    // Weather (Open-Meteo, no key). Refreshed every 10 minutes.
    async function weather() {
      if (!o.showWeather) return;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${+o.lat}&longitude=${+o.lon}` +
        `&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min` +
        `&minutely_15=precipitation&forecast_minutely_15=12&forecast_hours=${+o.hours + 1}&forecast_days=1&timezone=auto`;
      try {
        const w = await Feed.json(url, { ttl: 600 });
        const c = w.current;
        q(".wx-now").innerHTML = `${WX.icon(c.weather_code, c.is_day)}<div class="t">${T(c.temperature_2m)}°</div>
          <div class="d">${WX.text(c.weather_code)}<br>H ${T(w.daily.temperature_2m_max[0])}° &middot; L ${T(w.daily.temperature_2m_min[0])}°</div>`;
        // Next hours: skip the hour we are in.
        const nowH = new Date(c.time).getHours();
        const hrs = w.hourly.time.map((t, i) => ({ t: new Date(t), temp: w.hourly.temperature_2m[i], code: w.hourly.weather_code[i], day: w.hourly.is_day[i] }))
          .filter(h => h.t > new Date(c.time) && h.t.getHours() !== nowH).slice(0, o.hours);
        q(".hourly").innerHTML = hrs.map(h => `<div class="hour"><div class="h">${String(h.t.getHours()).padStart(2, "0")}:00</div>${WX.icon(h.code, h.day)}<div class="ht">${T(h.temp)}°</div></div>`).join("");
        // Rain in the next 3 hours, 15-minute steps.
        const p = (w.minutely_15 && w.minutely_15.precipitation) || [], times = (w.minutely_15 && w.minutely_15.time) || [];
        const wet = v => v >= 0.1, mins = i => Math.max(0, Math.round((new Date(times[i]) - Date.now()) / 60000));
        let note = "";
        if (p.length) {
          if (wet(p[0])) { const i = p.findIndex(v => !wet(v)); note = i > 0 ? `Rain easing in about ${mins(i)} min` : "Rain for the next few hours"; }
          else { const i = p.findIndex(wet); note = i > 0 ? `Rain likely in about ${mins(i)} min` : "Dry for the next 3 hours"; }
        }
        q(".rain-note").textContent = note;
        q(".rain-note").classList.toggle("wet", /Rain/.test(note));
      } catch (e) {
        q(".wx-now").innerHTML = `<div class="note">Weather unavailable (${esc(e.message)})</div>`;
      }
    }
    weather(); env.every(10 * 60 * 1000, weather);

    // Flip to the radar; it comes back by itself after 45 s.
    let radar = null, back = null;
    const flip = on => {
      el.classList.toggle("flipped", on);
      clearTimeout(back);
      if (on) {
        if (!radar) radar = RainRadar.mount(q(".radar-box"), { lat: +o.lat, lon: +o.lon, zoom: 7 });
        back = setTimeout(() => flip(false), 45000);
      }
    };
    if (o.radar) { q(".flip").onclick = () => flip(true); q(".unflip").onclick = () => flip(false); }
    return () => { clearTimeout(back); if (radar) radar(); };
  },
};
