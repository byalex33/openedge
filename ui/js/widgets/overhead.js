/* Overhead: live radar of aircraft near home. Demo traffic until the Rust ADS-B feed is wired in. */
Widgets.overhead = {
  name: "Overhead",
  description: "Radar of planes near home, with type icons and a faint OSM map.",
  icon: "radar",
  defaultWidth: 760, minWidth: 480, maxWidth: 1100,
  options: [
    { key: "lat", label: "Home latitude", type: "number", step: 0.0001, default: 51.5074 },
    { key: "lon", label: "Home longitude", type: "number", step: 0.0001, default: -0.1278 },
    { key: "rangeKm", label: "Radar range", type: "range", min: 10, max: 80, step: 5, unit: "km", default: 40 },
    { key: "listRows", label: "Flights in list", type: "range", min: 0, max: 5, step: 1, default: 4, help: "0 hides the list and gives the radar the full panel." },
    { key: "showMap", label: "Map outline", type: "toggle", default: true, help: "Faint roads and rivers from OpenStreetMap." },
    { key: "showLabels", label: "Callsigns on radar", type: "toggle", default: true },
    { key: "source", label: "ADS-B source", type: "select", choices: [["adsb.lol", "adsb.lol"], ["adsb.fi", "adsb.fi"]], default: "adsb.lol" },
  ],

  mount(el, o, env) {
    const { ICONS, iconFor } = AircraftIcons;
    const R = 198, SCALE = 0.62, range = o.rangeKm;
    const k = range / 40;   // demo traffic is authored for 40 km
    const flights = [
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
    ].map(([cs, icao, route, type, alt, spd, dist, brg, hdg, airline]) =>
      ({ cs, icao, route, type, alt, spd, dist: dist * k, brg, hdg, airline, kind: iconFor(icao) }));
    let selected = 0;

    const bm = window.RADAR_BASEMAP;
    const near = bm && Math.hypot((bm.center[0] - o.lat) * 111, (bm.center[1] - o.lon) * 69) < 2;
    const showMap = o.showMap && near;
    const bmScale = bm ? bm.rangeKm / range : 1;   // basemap paths are in radar units for its own range
    const r1 = Math.round(range / 3), r2 = Math.round(range * 2 / 3);

    el.classList.add("overhead");
    if (!o.showLabels) el.classList.add("no-labels");
    el.innerHTML = `
      <div class="label"><span class="dot"></span>Overhead &middot; <span class="mono">${range} km</span></div>
      <div class="radar-wrap">
        <div class="radar-col">
          <div class="scope">
            <div class="sweep"></div>
            <svg viewBox="-200 -200 400 400">
              <defs><radialGradient id="ovfade"><stop offset="0.72" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
                <mask id="ovmask"><circle r="200" fill="url(#ovfade)"/></mask></defs>
              ${showMap ? `<g mask="url(#ovmask)"><g transform="scale(${bmScale})">
                <path class="bm-trunk" d="${bm.trunk}"/><path class="bm-motorway" d="${bm.motorway}"/><path class="bm-river" d="${bm.river}"/></g></g>` : ""}
              <circle class="ring" r="66"/><circle class="ring" r="133"/><circle class="ring outer" r="198"/>
              <line class="axis" x1="-198" y1="0" x2="198" y2="0"/><line class="axis" x1="0" y1="-198" x2="0" y2="198"/>
              <text class="rlabel" x="4" y="-70">${r1}</text><text class="rlabel" x="4" y="-137">${r2}</text>
              <text class="rlabel" x="-5" y="-182">N</text>
              <circle class="home" r="5"/>
              <g class="planes"></g>
            </svg>
          </div>
          <div class="radar-meta"><span><b class="count">0</b> aircraft</span><span>Updated <b class="mono">2s</b> ago</span></div>
          ${showMap ? `<div class="attrib">Map data &copy; OpenStreetMap contributors</div>` : ""}
        </div>
        <div class="flights"></div>
      </div>`;

    const planesG = el.querySelector(".planes"), list = el.querySelector(".flights"), scope = el.querySelector(".scope");

    // Fit the scope to the panel; drop the list when there is no room for it.
    const fit = () => {
      const w = el.clientWidth - 60, h = el.clientHeight - 52 - 40 - 70;
      const showList = o.listRows > 0 && w - 300 > 220;
      list.style.display = showList ? "" : "none";
      const s = Math.max(200, Math.min(h, showList ? w - 24 - 230 : w, 520));
      scope.style.setProperty("--scope", s + "px");
    };
    const ro = new ResizeObserver(fit); ro.observe(el); fit();

    const pos = f => {
      const r = f.dist / range * R, a = (f.brg - 90) * Math.PI / 180;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    const select = i => { selected = i; render(); };

    planesG.innerHTML = flights.map((f, i) => `<g class="plane" data-i="${i}"><circle class="hit" r="18"/>
      <g class="ac ${f.kind}">${ICONS[f.kind].svg()}</g><text x="17" y="4">${f.cs}</text></g>`).join("");
    planesG.querySelectorAll(".plane").forEach(p => p.onclick = () => select(+p.dataset.i));

    function render() {
      [...planesG.children].forEach((g, i) => {
        const f = flights[i], [x, y] = pos(f);
        g.style.display = f.dist <= range ? "" : "none";
        g.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)})`);
        g.classList.toggle("sel", i === selected);
        g.querySelector(".ac").setAttribute("transform", `rotate(${ICONS[f.kind].noRotate ? 0 : f.hdg}) scale(${SCALE})`);
      });
      el.querySelector(".count").textContent = flights.filter(f => f.dist <= range).length;
      list.innerHTML = flights.filter(f => f.dist <= range).sort((a, b) => a.dist - b.dist).slice(0, o.listRows).map(f => {
        const i = flights.indexOf(f);
        return `<div class="flight ${i === selected ? "sel" : ""}" data-i="${i}">
          <div class="top"><span class="cs"><svg class="mini" viewBox="-24 -24 48 48"><g class="ac ${f.kind}">${ICONS[f.kind].svg()}</g></svg>${f.cs}</span>
          <span class="dist">${f.dist.toFixed(1)} km</span></div>
          <div class="route">${f.route}</div><div class="sub">${f.airline} &middot; ${f.type}</div>
          <div class="detail"><div>Type<b>${f.icao}</b></div><div>Alt<b>${f.alt.toLocaleString("en-GB")}</b></div><div>Speed<b>${f.spd} kt</b></div></div>
        </div>`;
      }).join("");
      list.querySelectorAll(".flight").forEach(d => d.onclick = () => select(+d.dataset.i));
    }

    env.every(2000, () => {
      for (const f of flights) {
        const a = (f.brg - 90) * Math.PI / 180, h = (f.hdg - 90) * Math.PI / 180, step = f.spd * 1.852 / 3600 * 2;
        const x = f.dist * Math.cos(a) + step * Math.cos(h), y = f.dist * Math.sin(a) + step * Math.sin(h);
        f.dist = Math.hypot(x, y); f.brg = (Math.atan2(y, x) * 180 / Math.PI + 90 + 360) % 360;
        if (f.dist > range * 0.98) { f.hdg = (f.hdg + 180) % 360; }
      }
      render();
    });
    render();
    return () => ro.disconnect();
  },
};
