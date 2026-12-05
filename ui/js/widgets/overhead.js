/* Overhead: live radar of aircraft near home from community ADS-B feeds (adsb.lol or adsb.fi),
 * routes from adsb.lol's route lookup, and a faint OpenStreetMap outline (motorways, main roads,
 * rivers) built once for the home location from Overpass and cached on disk.
 * The browser preview plays demo traffic.
 */
window.Basemap = (() => {
  const mem = {};
  const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
  /** Paths in radar units (198 = rangeKm) for lat/lon. Cached 30 days. */
  async function get(lat, lon, rangeKm) {
    const key = `${lat.toFixed(3)},${lon.toFixed(3)},${rangeKm}`;
    if (mem[key]) return mem[key];
    const b = window.RADAR_BASEMAP;
    if (b && rangeKm <= b.rangeKm && Math.hypot((b.center[0] - lat) * 111, (b.center[1] - lon) * 69) < 2) return (mem[key] = b);
    const dLat = rangeKm / 110.57, dLon = rangeKm / (111.32 * Math.cos(lat * Math.PI / 180));
    const bbox = [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map(v => v.toFixed(4)).join(",");
    const q = `[out:json][timeout:60];(way["highway"~"^(motorway|trunk)$"](${bbox});way["waterway"="river"](${bbox}););out geom;`;
    let data = null;
    for (const m of MIRRORS) {
      try { data = JSON.parse(await Feed.text(m, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, ttl: 30 * 86400 })); break; }
      catch (e) { console.warn("overpass", m, e.message); }
    }
    if (!data) return null;
    const k = 198 / rangeKm, cos = Math.cos(lat * Math.PI / 180);
    const out = { center: [lat, lon], rangeKm, motorway: "", trunk: "", river: "" };
    for (const w of data.elements || []) {
      if (!w.geometry) continue;
      const cls = w.tags.waterway ? "river" : w.tags.highway === "motorway" ? "motorway" : "trunk";
      let d = "", px = 1e9, py = 1e9;
      w.geometry.forEach((p, i) => {
        const x = (p.lon - lon) * 111.32 * cos * k, y = -(p.lat - lat) * 110.57 * k;
        if (i && Math.hypot(x - px, y - py) < 0.8) return;
        d += `${d && i ? " " : "M"}${x.toFixed(1)},${y.toFixed(1)}`; px = x; py = y;
      });
      out[cls] += d;
    }
    return (mem[key] = out);
  }
  return { get };
})();

Widgets.overhead = {
  name: "Overhead",
  description: "Radar of planes near home, with type icons, routes and a faint OSM map.",
  icon: "radar",
  defaultWidth: 760, minWidth: 480, maxWidth: 1100,
  options: [
    { key: "lat", label: "Home latitude", type: "number", step: 0.0001, default: 51.5074 },
    { key: "lon", label: "Home longitude", type: "number", step: 0.0001, default: -0.1278 },
    { key: "rangeKm", label: "Radar range", type: "range", min: 10, max: 80, step: 5, unit: "km", default: 40 },
    { key: "listRows", label: "Flights in list", type: "range", min: 0, max: 5, step: 1, default: 4, help: "0 hides the list and gives the radar the full panel." },
    { key: "showMap", label: "Map outline", type: "toggle", default: true, help: "Faint roads and rivers from OpenStreetMap, downloaded once for your location." },
    { key: "showLabels", label: "Callsigns on radar", type: "toggle", default: true },
    { key: "source", label: "ADS-B source", type: "select", choices: [["adsb.lol", "adsb.lol"], ["adsb.fi", "adsb.fi"]], default: "adsb.lol" },
  ],

  mount(el, o, env) {
    const { ICONS, iconFor } = AircraftIcons;
    const R = 198, SCALE = 0.62, range = o.rangeKm, lat0 = +o.lat, lon0 = +o.lon;
    const routes = Widgets.overhead._routes = Widgets.overhead._routes || {};   // callsign -> { t, text }
    let flights = [], selected = null, updated = 0, error = "";

    el.classList.add("overhead");
    if (!o.showLabels) el.classList.add("no-labels");
    const r1 = Math.round(range / 3), r2 = Math.round(range * 2 / 3);
    el.innerHTML = `
      <div class="label"><span class="dot"></span>Overhead &middot; <span class="mono">${range} km</span></div>
      <div class="radar-wrap">
        <div class="radar-col">
          <div class="scope">
            <div class="sweep"></div>
            <svg viewBox="-200 -200 400 400">
              <defs><radialGradient id="ovfade"><stop offset="0.72" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
                <mask id="ovmask"><circle r="200" fill="url(#ovfade)"/></mask></defs>
              <g class="basemap" mask="url(#ovmask)"></g>
              <circle class="ring" r="66"/><circle class="ring" r="133"/><circle class="ring outer" r="198"/>
              <line class="axis" x1="-198" y1="0" x2="198" y2="0"/><line class="axis" x1="0" y1="-198" x2="0" y2="198"/>
              <text class="rlabel" x="4" y="-70">${r1}</text><text class="rlabel" x="4" y="-137">${r2}</text>
              <text class="rlabel" x="-5" y="-182">N</text>
              <circle class="home" r="5"/>
              <g class="planes"></g>
            </svg>
          </div>
          <div class="radar-meta"><span><b class="count">0</b> aircraft</span><span class="upd">Connecting…</span></div>
          ${o.showMap ? `<div class="attrib">Map data &copy; OpenStreetMap contributors &middot; ADS-B from ${esc(o.source)}</div>` : ""}
        </div>
        <div class="flights"></div>
      </div>`;

    const planesG = el.querySelector(".planes"), list = el.querySelector(".flights"), scope = el.querySelector(".scope");
    const fit = () => {
      const w = el.clientWidth - 60, h = el.clientHeight - 52 - 40 - 70;
      const showList = o.listRows > 0 && w - 300 > 220;
      list.style.display = showList ? "" : "none";
      const s = Math.max(200, Math.min(h, showList ? w - 24 - 230 : w, 520));
      scope.style.setProperty("--scope", s + "px");
    };
    const ro = new ResizeObserver(fit); ro.observe(el); fit();

    if (o.showMap) Basemap.get(lat0, lon0, range).then(bm => {
      if (!bm) return;
      el.querySelector(".basemap").innerHTML = `<g transform="scale(${bm.rangeKm / range})"><path class="bm-trunk" d="${bm.trunk}"/><path class="bm-motorway" d="${bm.motorway}"/><path class="bm-river" d="${bm.river}"/></g>`;
    });

    // Distance (km) and bearing from home.
    const geo = (lat, lon) => {
      const dy = (lat - lat0) * 110.57, dx = (lon - lon0) * 111.32 * Math.cos(lat0 * Math.PI / 180);
      return { dist: Math.hypot(dx, dy), brg: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360 };
    };
    const pos = f => { const r = f.dist / range * R, a = (f.brg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
    const select = id => { selected = id; render(); };

    function render() {
      const vis = flights.filter(f => f.dist <= range);
      if (selected == null || !vis.some(f => f.id === selected)) selected = vis.length ? vis.slice().sort((a, b) => a.dist - b.dist)[0].id : null;
      planesG.innerHTML = vis.map(f => {
        const [x, y] = pos(f);
        return `<g class="plane ${f.id === selected ? "sel" : ""}" data-id="${esc(f.id)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle class="hit" r="18"/>
          <g class="ac ${f.kind}" transform="rotate(${ICONS[f.kind].noRotate ? 0 : f.hdg || 0}) scale(${SCALE})">${ICONS[f.kind].svg()}</g><text x="17" y="4">${esc(f.cs)}</text></g>`;
      }).join("");
      planesG.querySelectorAll(".plane").forEach(p => p.onclick = () => select(p.dataset.id));
      el.querySelector(".count").textContent = vis.length;
      el.querySelector(".upd").innerHTML = error ? esc(error) : updated ? `Updated <b class="mono">${Math.max(0, Math.round((Date.now() - updated) / 1000))}s</b> ago` : "Connecting…";
      list.innerHTML = vis.slice().sort((a, b) => a.dist - b.dist).slice(0, o.listRows).map(f => `
        <div class="flight ${f.id === selected ? "sel" : ""}" data-id="${esc(f.id)}">
          <div class="top"><span class="cs"><svg class="mini" viewBox="-24 -24 48 48"><g class="ac ${f.kind}">${ICONS[f.kind].svg()}</g></svg>${esc(f.cs)}</span>
          <span class="dist">${f.dist.toFixed(1)} km</span></div>
          <div class="route">${esc(f.route || "Route unknown")}</div><div class="sub">${esc([f.op, f.type].filter(Boolean).join(" · "))}</div>
          <div class="detail"><div>Type<b>${esc(f.icao || "?")}</b></div><div>Alt<b>${f.alt == null ? "--" : f.alt === "ground" ? "GND" : f.alt.toLocaleString("en-GB")}</b></div><div>Speed<b>${f.spd == null ? "--" : Math.round(f.spd) + " kt"}</b></div></div>
        </div>`).join("") || (vis.length ? "" : `<div class="empty-state"><b>Quiet skies</b><p>No aircraft within ${range} km right now.</p></div>`);
      list.querySelectorAll(".flight").forEach(d => d.onclick = () => select(d.dataset.id));
    }

    // Routes for the nearest callsigns (adsb.lol route lookup, cached 30 min per callsign, batched once a minute).
    // adsb.lol asks clients to batch callsigns for at least 30 s; we ask at most once a minute.
    async function lookupRoutes(vis) {
      const st = Widgets.overhead;
      if (Date.now() - (st._routeAt || 0) < 60e3) return;
      const want = vis.filter(f => f.cs && !/^[A-Z]-?[A-Z0-9]{3,5}$/.test(f.cs) && !(routes[f.cs] && Date.now() - routes[f.cs].t < 1800e3)).slice(0, 8);
      if (!want.length) return;
      st._routeAt = Date.now();
      try {
        const res = JSON.parse(await Feed.text("https://api.adsb.lol/api/0/routeset", { method: "POST", ttl: 0, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planes: want.map(f => ({ callsign: f.cs, lat: f.lat, lng: f.lon })) }) }));
        for (const f of want) routes[f.cs] = { t: Date.now(), text: "" };
        for (const r of res || []) {
          const codes = (r._airport_codes_iata || r.airport_codes || "").split("-").filter(c => c && c !== "unknown");
          if (r.callsign && codes.length >= 2 && r.plausible !== false) routes[r.callsign] = { t: Date.now(), text: codes.join(" → ") };
        }
      } catch (e) { /* routes are a nice-to-have */ }
    }

    async function poll() {
      const nm = Math.ceil(range / 1.852) + 2;
      const url = o.source === "adsb.fi" ? `https://opendata.adsb.fi/api/v2/lat/${lat0}/lon/${lon0}/dist/${nm}` : `https://api.adsb.lol/v2/point/${lat0}/${lon0}/${nm}`;
      try {
        const d = await Feed.json(url, { ttl: 4 });
        const ac = d.ac || d.aircraft || [];
        flights = ac.filter(a => a.lat != null && a.lon != null).map(a => {
          const cs = (a.flight || "").trim() || a.r || a.hex.toUpperCase();
          return { id: a.hex, cs, icao: a.t, type: a.desc ? a.desc.replace(/\b([A-Z])([A-Z]+)\b/g, (_, x, y) => x + y.toLowerCase()) : a.t, op: a.ownOp || a.r || "",
            alt: a.alt_baro, spd: a.gs, hdg: a.track ?? a.true_heading ?? 0, lat: a.lat, lon: a.lon, kind: iconFor(a.t, a.category), ...geo(a.lat, a.lon) };
        });
        updated = Date.now(); error = "";
        const vis = flights.filter(f => f.dist <= range).sort((a, b) => a.dist - b.dist);
        await lookupRoutes(vis);
        for (const f of flights) f.route = routes[f.cs] && routes[f.cs].text;
      } catch (e) { error = `${o.source} unavailable`; }
      render();
    }

    if (Feed.isApp) { poll(); env.every(5000, poll); env.every(1000, () => { if (updated) el.querySelector(".upd").innerHTML = error ? esc(error) : `Updated <b class="mono">${Math.round((Date.now() - updated) / 1000)}s</b> ago`; }); }
    else demo();

    // Browser preview: authored traffic that flies around.
    function demo() {
      const k = range / 40;
      flights = [
        ["BAW283", "B789", "LHR → LAX", "Boeing 787-9", 31000, 468, 6.2, 58, 280, "British Airways"],
        ["NPAS15", "EC35", "Local patrol", "Airbus H135", 1400, 105, 4.1, 230, 40, "Police helicopter"],
        ["EZY45AB", "A20N", "LGW → AMS", "Airbus A320neo", 18500, 371, 14.8, 140, 75, "easyJet"],
        ["VIR3N", "A35K", "LHR → JFK", "Airbus A350-1000", 36000, 502, 21.5, 300, 290, "Virgin Atlantic"],
        ["RYR8KC", "B38M", "STN → DUB", "Boeing 737 MAX 8", 24000, 420, 27.9, 20, 300, "Ryanair"],
        ["UAE6", "A388", "DXB → LHR", "Airbus A380", 9800, 262, 33.4, 205, 330, "Emirates"],
        ["GBXYZ", "C172", "EGTR local", "Cessna 172", 2300, 98, 11.2, 330, 120, "Private"],
        ["BCY8KQ", "CRJ9", "LCY → DUB", "Bombardier CRJ900", 14000, 330, 17.6, 95, 285, "CityJet"],
        ["VJT612", "GLF6", "FAB → TEB", "Gulfstream G650", 41000, 488, 30.5, 265, 300, "VistaJet"],
        ["LOG6P", "AT76", "SOU → EDI", "ATR 72-600", 16000, 270, 24.8, 165, 350, "Loganair"],
        ["LGHTN1", "F35", "RAF Marham", "Lockheed F-35B", 12000, 440, 36.0, 45, 210, "Royal Air Force"],
      ].map(([cs, icao, route, type, alt, spd, dist, brg, hdg, op]) => ({ id: cs, cs, icao, route, type, alt, spd, dist: dist * k, brg, hdg, op, kind: iconFor(icao) }));
      updated = Date.now();
      env.every(2000, () => {
        for (const f of flights) {
          const a = (f.brg - 90) * Math.PI / 180, h = (f.hdg - 90) * Math.PI / 180, step = f.spd * 1.852 / 3600 * 2;
          const x = f.dist * Math.cos(a) + step * Math.cos(h), y = f.dist * Math.sin(a) + step * Math.sin(h);
          f.dist = Math.hypot(x, y); f.brg = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360;
          if (f.dist > range * 0.98) f.hdg = (f.hdg + 180) % 360;
        }
        updated = Date.now() - 2000; render();
      });
      render();
    }
    return () => ro.disconnect();
  },
};
