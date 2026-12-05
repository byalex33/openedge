/* Rain radar: RainViewer's past radar frames over a Natural Earth base map, looping.
 * Used by the Clock & weather flip view and by ambient mode.
 * RainViewer serves tiles up to zoom 7 on its free API. Natural Earth is public domain.
 */
window.RainRadar = (() => {
  const T = 256;
  const proj = (lat, lon, z) => {
    const n = 2 ** z, r = lat * Math.PI / 180;
    return [(lon + 180) / 360 * n * T, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * T];
  };
  // TopoJSON (world-atlas, Natural Earth 1:50m) to a flat list of [lon, lat] rings.
  let land = null;
  async function countries() {
    if (land) return land;
    const t = await Feed.json("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json", { ttl: 30 * 86400 });
    const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
    const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
    const ring = idx => idx.flatMap((i, k) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return k ? a.slice(1) : a; });
    const out = [];
    for (const g of t.objects.countries.geometries) {
      if (g.type === "Polygon") g.arcs.forEach(r => out.push(ring(r)));
      else if (g.type === "MultiPolygon") g.arcs.forEach(p => p.forEach(r => out.push(ring(r))));
    }
    return (land = out);
  }
  const hhmm = t => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  function mount(el, { lat, lon, zoom = 7 }) {
    zoom = Math.min(7, Math.max(3, zoom));
    el.classList.add("rr");
    el.innerHTML = `<div class="rr-base"></div><div class="rr-rain"></div><div class="rr-home"></div>
      <div class="rr-meta"><span class="rr-time">Loading radar…</span><span class="rr-bar"></span></div>
      <div class="rr-attr">Radar: RainViewer · Map: Natural Earth</div>`;
    const base = el.querySelector(".rr-base"), rain = el.querySelector(".rr-rain");
    let frames = [], host = "", idx = 0, timer = null, refresh = null, dead = false, size = "";

    // Lay out the tiles that cover the element, centred on home.
    function layer(url) {
      const w = el.clientWidth, h = el.clientHeight, n = 2 ** zoom, [cx, cy] = proj(lat, lon, zoom);
      const ox = cx - w / 2, oy = cy - h / 2, div = document.createElement("div");
      div.className = "rr-layer";
      for (let y = Math.floor(oy / T); y <= Math.floor((oy + h) / T); y++) {
        if (y < 0 || y >= n) continue;
        for (let x = Math.floor(ox / T); x <= Math.floor((ox + w) / T); x++) {
          const img = new Image();
          img.decoding = "async"; img.draggable = false; img.alt = "";
          img.src = url(((x % n) + n) % n, y);
          img.style.left = (x * T - ox) + "px"; img.style.top = (y * T - oy) + "px";
          div.appendChild(img);
        }
      }
      return div;
    }

    // Base map: Natural Earth country shapes (public domain) drawn on a canvas in the same
    // Web Mercator projection as the radar tiles. Downloaded once and cached.
    async function drawBase() {
      const land = await countries().catch(() => null);
      if (dead || !land) return;
      const w = el.clientWidth, h = el.clientHeight, [cx, cy] = proj(lat, lon, zoom);
      const c = document.createElement("canvas"), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = w * dpr; c.height = h * dpr; c.style.width = w + "px"; c.style.height = h + "px";
      const g = c.getContext("2d"), css = getComputedStyle(el);
      g.scale(dpr, dpr);
      g.fillStyle = css.getPropertyValue("--rr-land").trim() || "#171b21";
      g.strokeStyle = css.getPropertyValue("--rr-border").trim() || "#2c333d";
      g.lineWidth = 1;
      g.beginPath();
      for (const ring of land) {
        ring.forEach(([lo, la], i) => { const [x, y] = proj(la, lo, zoom); i ? g.lineTo(x - cx + w / 2, y - cy + h / 2) : g.moveTo(x - cx + w / 2, y - cy + h / 2); });
        g.closePath();
      }
      g.fill("evenodd"); g.stroke();
      base.innerHTML = ""; base.appendChild(c);
    }
    function drawRain() {
      rain.innerHTML = "";
      frames.forEach(f => {
        const d = layer((x, y) => `${host}${f.path}/256/${zoom}/${x}/${y}/2/1_1.png`);
        rain.appendChild(d);
      });
      el.querySelector(".rr-bar").innerHTML = frames.map(() => "<i></i>").join("");
      show(frames.length - 1);
    }
    function show(i) {
      idx = i;
      [...rain.children].forEach((d, j) => d.classList.toggle("on", j === i));
      [...el.querySelectorAll(".rr-bar i")].forEach((b, j) => b.classList.toggle("on", j <= i));
      const f = frames[i];
      if (f) el.querySelector(".rr-time").textContent = `${hhmm(f.time)}${i === frames.length - 1 ? " · latest" : ""}`;
    }
    function loop() {
      clearTimeout(timer);
      if (dead || !frames.length) return;
      const next = (idx + 1) % frames.length;
      show(next);
      timer = setTimeout(loop, next === frames.length - 1 ? 2000 : 500);
    }
    async function load() {
      try {
        const m = await Feed.json("https://api.rainviewer.com/public/weather-maps.json", { ttl: 300 });
        if (dead) return;
        host = m.host; frames = (m.radar && m.radar.past) || [];
        clearTimeout(timer); drawRain(); timer = setTimeout(loop, 1500);
      } catch (e) {
        el.querySelector(".rr-time").textContent = "Radar unavailable";
      }
    }

    const ro = new ResizeObserver(() => {
      const s = `${el.clientWidth}x${el.clientHeight}`;
      if (!el.clientWidth || s === size) return;
      size = s; drawBase(); if (frames.length) drawRain();
    });
    ro.observe(el);
    load();
    refresh = setInterval(load, 10 * 60 * 1000);
    return () => { dead = true; clearTimeout(timer); clearInterval(refresh); ro.disconnect(); };
  }

  return { mount };
})();
