/* Motorsport: the next F1 weekend (sessions in your time, countdown, race-day weather at the
 * circuit), championship standings, live order during a session, and other series from iCal.
 * Data: Jolpica (Ergast-compatible F1 API), OpenF1 (live timing), Open-Meteo (weather).
 */
Widgets.motorsport = {
  name: "Motorsport",
  description: "Next F1 weekend with countdown and weather, standings, live order, other series.",
  icon: "flag",
  defaultWidth: 520, minWidth: 400, maxWidth: 900,
  defaultEnabled: false,
  options: [
    { key: "tab", label: "Start on", type: "select", choices: [["next", "Next race"], ["standings", "Standings"], ["series", "Other series"]], default: "next" },
    { key: "rows", label: "Standings rows", type: "range", min: 3, max: 10, step: 1, default: 6 },
    { key: "showWeather", label: "Race-day weather", type: "toggle", default: true },
    { key: "tempUnit", label: "Temperature", type: "select", choices: [["C", "°C"], ["F", "°F"]], default: "C" },
    { key: "icsUrls", label: "Other series (iCal)", type: "textarea", default: "", help: "iCal links for MotoGP, WEC, IndyCar, F2 and others, one per line. Use any public calendar you trust." },
  ],

  mount(el, o, env) {
    const API = "https://api.jolpi.ca/ergast/f1";
    const T = c => Math.round(o.tempUnit === "F" ? c * 9 / 5 + 32 : c);
    let tab = o.tab, race = null, standings = null, live = null, series = null, wx = null, err = "";
    el.classList.add("f1w");
    el.innerHTML = `<div class="label"><span class="dot"></span>Motorsport<span class="livetag" hidden>LIVE</span></div>
      <div class="tabs">${[["next", "Next race"], ["standings", "Standings"], ["series", "Series"]].map(([k, l]) => `<button type="button" data-t="${k}">${l}</button>`).join("")}</div>
      <div class="f1body"></div>`;
    const body = el.querySelector(".f1body");
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });

    const when = (d, t) => new Date(`${d}T${t || "12:00:00Z"}`);
    const fmtDay = d => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const fmtTime = d => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const countdown = ms => {
      const s = Math.max(0, Math.floor((ms - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
      return d ? `${d}d ${h}h ${String(m).padStart(2, "0")}m` : `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
    };
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;

    function sessions(r) {
      const list = [["FirstPractice", "Practice 1"], ["SecondPractice", "Practice 2"], ["ThirdPractice", "Practice 3"], ["SprintQualifying", "Sprint quali"], ["SprintShootout", "Sprint quali"], ["Sprint", "Sprint"], ["Qualifying", "Qualifying"]]
        .filter(([k]) => r[k]).map(([k, name]) => ({ name, at: when(r[k].date, r[k].time) }));
      list.push({ name: "Race", at: when(r.date, r.time), race: true });
      return list.sort((a, b) => a.at - b.at);
    }

    function draw() {
      el.querySelectorAll("[data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
      el.querySelector(".livetag").hidden = !live;
      if (tab === "next") {
        if (live) return drawLive();
        if (err && !race) return body.innerHTML = empty("F1 data unavailable", err);
        if (race === null) return body.innerHTML = empty("Loading…", "");
        if (race === false) return body.innerHTML = empty("Season over", "The next calendar appears here when it is published.");
        const ss = sessions(race), next = ss.find(s => +s.at + 2 * 3600e3 > Date.now()) || ss[ss.length - 1];
        const loc = race.Circuit.Location;
        body.innerHTML = `
          <div class="gp"><div class="gpn">${esc(race.raceName.replace(" Grand Prix", " GP"))}</div><div class="gpc">Round ${esc(race.round)} · ${esc(race.Circuit.circuitName)} · ${esc(loc.locality)}</div></div>
          <div class="cd"><span class="cdl">${esc(next.name)}${next.at < Date.now() ? " · on now" : " in"}</span><span class="cdv mono">${next.at < Date.now() ? "LIVE" : countdown(+next.at)}</span></div>
          <div class="sess">${ss.map(s => `<div class="se ${s === next ? "next" : ""} ${+s.at + 2 * 3600e3 < Date.now() ? "past" : ""}"><span>${esc(s.name)}</span><span class="mono">${fmtDay(s.at)} · ${fmtTime(s.at)}</span></div>`).join("")}</div>
          ${o.showWeather && wx ? `<div class="f1wx">${WX.icon(wx.code)}<div><b>${T(wx.max)}°</b> · ${esc(WX.text(wx.code))}<br><span>${wx.rain != null ? `${wx.rain}% chance of rain on race day` : "Race-day forecast"}</span></div></div>` : ""}`;
      } else if (tab === "standings") {
        if (!standings) return body.innerHTML = empty(err ? "Standings unavailable" : "Loading…", err);
        const [d, c] = standings;
        body.innerHTML = `<div class="std"><div><div class="sh">Drivers</div>${d.slice(0, o.rows).map(x => `<div class="sr"><span class="pos">${esc(x.position)}</span><span class="nm">${esc(x.Driver.code || x.Driver.familyName)}</span><span class="tm">${esc((x.Constructors[0] || {}).name || "")}</span><span class="pt mono">${esc(x.points)}</span></div>`).join("")}</div>
          <div><div class="sh">Teams</div>${c.slice(0, o.rows).map(x => `<div class="sr"><span class="pos">${esc(x.position)}</span><span class="nm">${esc(x.Constructor.name)}</span><span class="pt mono">${esc(x.points)}</span></div>`).join("")}</div></div>`;
      } else {
        if (!o.icsUrls.trim()) return body.innerHTML = empty("Add other series", "Paste iCal links for MotoGP, WEC, IndyCar or any other series in Settings.");
        if (!series) return body.innerHTML = empty("Loading…", "");
        body.innerHTML = series.length ? `<div class="list">${series.slice(0, 5).map(e => `<div class="item"><span class="pip" style="background:${e.color}"></span><div class="grow"><div class="t1">${esc(e.summary || "Event")}</div><div class="t2">${esc(e.location || "")}</div></div><div class="side">${fmtDay(e.start)}${e.allDay ? "" : " · " + fmtTime(e.start)}</div></div>`).join("")}</div>`
          : empty("Nothing coming up", "No events in the next 60 days.");
      }
    }

    function drawLive() {
      const rows = live.order.slice(0, 10);
      body.innerHTML = `<div class="gp"><div class="gpn">${esc(live.name)}</div><div class="gpc">${esc(live.where)} · live order from OpenF1</div></div>
        <div class="liveorder">${rows.map(r => `<div class="lr"><span class="pos">${r.pos}</span><i class="tc" style="background:#${esc(r.colour || "888")}"></i><span class="nm">${esc(r.code)}</span><span class="gap mono">${esc(r.gap)}</span></div>`).join("")}</div>`;
    }

    async function loadRace() {
      try {
        const r = (await Feed.json(`${API}/current/next.json`, { ttl: 1800 })).MRData.RaceTable.Races[0];
        race = r || false; err = "";
        if (r && o.showWeather) {
          const d = r.date, days = (new Date(d) - Date.now()) / 864e5;
          if (days < 15 && days > -1) {
            const w = await Feed.json(`https://api.open-meteo.com/v1/forecast?latitude=${r.Circuit.Location.lat}&longitude=${r.Circuit.Location.long}&daily=weather_code,temperature_2m_max,precipitation_probability_max&timezone=auto&start_date=${d}&end_date=${d}`, { ttl: 3600 }).catch(() => null);
            if (w && w.daily) wx = { code: w.daily.weather_code[0], max: w.daily.temperature_2m_max[0], rain: w.daily.precipitation_probability_max[0] };
          }
        }
      } catch (e) { err = e.message; if (race === null) race = null; }
      draw();
    }
    async function loadStandings() {
      try {
        const [d, c] = await Promise.all([Feed.json(`${API}/current/driverStandings.json`, { ttl: 3600 }), Feed.json(`${API}/current/constructorStandings.json`, { ttl: 3600 })]);
        standings = [d.MRData.StandingsTable.StandingsLists[0].DriverStandings, c.MRData.StandingsTable.StandingsLists[0].ConstructorStandings];
      } catch (e) { err = e.message; }
      draw();
    }
    async function loadSeries() {
      const urls = o.icsUrls.split(/\s+/).map(u => u.replace(/^webcal:/i, "https:")).filter(u => /^https:\/\//i.test(u));
      if (!urls.length) return;
      const COLORS = ["var(--primary)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)", "var(--chart-2)"], all = [];
      const from = new Date(), to = new Date(Date.now() + 60 * 864e5);
      await Promise.all(urls.map(async (u, i) => {
        try { ICS.parse(await Feed.text(u, { ttl: 3600 }), COLORS[i % COLORS.length]).forEach(e => all.push(...ICS.expand(e, from, to))); } catch (e) { /* skip a broken feed */ }
      }));
      series = all.sort((a, b) => a.start - b.start);
      draw();
    }
    // Live order: only while an OpenF1 session is running.
    async function loadLive() {
      try {
        const [s] = await Feed.json("https://api.openf1.org/v1/sessions?session_key=latest", { ttl: 60 });
        const on = s && Date.now() > new Date(s.date_start) - 5 * 60e3 && Date.now() < +new Date(s.date_end) + 10 * 60e3;
        if (!on) { if (live) { live = null; draw(); } return; }
        const since = new Date(Date.now() - 10 * 60e3).toISOString();
        const [drivers, pos, ints] = await Promise.all([
          Feed.json(`https://api.openf1.org/v1/drivers?session_key=${s.session_key}`, { ttl: 600 }),
          Feed.json(`https://api.openf1.org/v1/position?session_key=${s.session_key}&date>=${since}`, { ttl: 8 }),
          Feed.json(`https://api.openf1.org/v1/intervals?session_key=${s.session_key}&date>=${since}`, { ttl: 8 }).catch(() => []),
        ]);
        const latest = (arr, key) => { const m = {}; for (const x of arr) m[x.driver_number] = x[key]; return m; };
        const p = latest(pos, "position"), gap = latest(ints, "gap_to_leader"), dmap = Object.fromEntries(drivers.map(d => [d.driver_number, d]));
        const order = Object.entries(p).map(([n, pos]) => ({ pos, code: (dmap[n] || {}).name_acronym || n, colour: (dmap[n] || {}).team_colour, gap: pos === 1 ? "Leader" : gap[n] == null ? "" : typeof gap[n] === "number" ? `+${gap[n].toFixed(1)}` : String(gap[n]) })).sort((a, b) => a.pos - b.pos);
        live = order.length ? { name: `${s.circuit_short_name} · ${s.session_name}`, where: s.country_name || "", order } : null;
      } catch (e) { live = null; }
      draw();
    }

    loadRace(); loadStandings(); loadSeries(); loadLive();
    env.every(30 * 60 * 1000, () => { loadRace(); loadStandings(); loadSeries(); });
    env.every(15000, loadLive);
    env.every(1000, () => { if (tab === "next" && race && !live) { const v = el.querySelector(".cdv"); if (v && v.textContent !== "LIVE") draw(); } });
  },
};
