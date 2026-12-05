/* Settings window: layout editor with live preview, per-widget options, display and about.
 * Every change autosaves (debounced) and is pushed straight into the preview iframe.
 */
(async () => {
  let s = await Store.load();
  const $ = (q, r = document) => r.querySelector(q);
  const content = $("#content"), nav = $("#nav"), saved = $("#saved");

  const ICON = {
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12 18 6"/>',
    gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    network: '<path d="M7 17V7M4 10l3-3 3 3M17 7v10M14 14l3 3 3-3"/>',
    voice: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
    github: '<path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    braces: '<path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    broadcast: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    layout: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 6v12M15 6v12"/>',
    display: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  };
  const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  // Theme cards: [id, name, line, background, card, accent, accent 2, font]
  const THEMES = [
    ["mint", "Mint Night", "Pure black, mint green, calm.", "#000", "#0f1110", "#3ee6a0", "#5ab8ff", "Outfit"],
    ["bubblegum", "Midnight Bubblegum", "Deep purple, pink and lilac, puffy cards.", "#120f24", "#1c1835", "#ff8fc7", "#b79cff", "Nunito"],
    ["arcade", "Soft Arcade", "Black with soft pink and cyan neon.", "#07070d", "#10101c", "#ff5fd2", "#4ff0ff", "Fredoka"],
    ["bento", "Bento Candy", "Tight tiles, lime, pink and sky.", "#101114", "#1a1c22", "#c6f36b", "#ffa3d1", "DM Sans"],
    ["clay", "Squishy Clay", "Soft cards pressed out of clay.", "#1b1d24", "#1f222a", "#8fb8ff", "#ff9f8f", "Varela Round"],
  ];
  const ACCENTS = [["theme", "conic-gradient(#3ee6a0, #ff8fc7, #4ff0ff, #c6f36b, #8fb8ff, #3ee6a0)"], ["mint", "oklch(0.8545 0.1675 159.6564)"], ["sky", "oklch(0.8104 0.1216 228.4326)"],
    ["amber", "oklch(0.8257 0.14 70)"], ["rose", "oklch(0.78 0.15 5)"], ["violet", "oklch(0.76 0.15 300)"]];

  /* ---------- saving + preview ---------- */
  let saveTimer, lastLocal = 0, previewQueued = false;
  const iframe = () => $("#preview-frame");
  function pushPreview() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(() => {
      previewQueued = false;
      const f = iframe();
      if (f && f.contentWindow && f.contentWindow.__dashboard) f.contentWindow.__dashboard.apply(s);
    });
  }
  function changed() {
    lastLocal = Date.now();
    document.documentElement.dataset.theme = s.general.theme;
    document.documentElement.dataset.accent = s.general.accent;
    pushPreview();
    saved.classList.add("busy"); saved.lastChild.textContent = "Saving…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try { await Store.save(s); saved.classList.remove("busy"); saved.lastChild.textContent = "All changes saved"; }
      catch (e) { saved.lastChild.textContent = "Save failed: " + e; }
    }, 300);
  }

  /* ---------- generic form controls ---------- */
  const toggle = (checked, attrs = "") => `<label class="switch"><input type="checkbox" ${checked ? "checked" : ""} ${attrs}><i></i></label>`;
  function field(o, value, path) {
    const id = `f-${path.join("-")}`;
    let ctl;
    if (o.type === "toggle") ctl = toggle(value, `data-path="${path.join(".")}" data-type="toggle" id="${id}"`);
    else if (o.type === "range") ctl = `<input type="range" min="${o.min}" max="${o.max}" step="${o.step}" value="${value}" data-path="${path.join(".")}" data-type="number" id="${id}">
      <output>${value}${o.unit ? " " + o.unit : ""}</output>`;
    else if (o.type === "number") ctl = `<input class="text" style="max-width:200px" type="number" step="${o.step || 1}" value="${value}" data-path="${path.join(".")}" data-type="number" id="${id}">`;
    else if (o.type === "select" && o.choices.length <= 3) ctl = `<div class="seg" data-path="${path.join(".")}">${o.choices.map(([v, l]) =>
      `<button type="button" data-v="${esc(v)}" class="${v === value ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
    else if (o.type === "select") ctl = `<select class="text" data-path="${path.join(".")}" data-type="text" id="${id}">${o.choices.map(([v, l]) =>
      `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    else if (o.type === "textarea") ctl = `<textarea class="text" data-path="${path.join(".")}" data-type="text" id="${id}" spellcheck="false">${esc(value)}</textarea>`;
    else if (o.type === "secret") return `<div class="field"><label><b>${esc(o.label)}</b>${o.help ? `<small>${esc(o.help)}</small>` : ""}</label>
      <div class="ctl secret" data-secret="${esc(o.secret)}"><input class="text" type="password" autocomplete="off" spellcheck="false" placeholder="${Feed.isApp ? "Paste to replace" : "Saved only in the app"}">
      <button type="button" class="btn-s" data-secret-save>Save</button><button type="button" class="btn-s danger" data-secret-clear>Remove</button>
      <span class="secret-state">…</span></div></div>`;
    else if (o.type === "action") return `<div class="field"><label><b>${esc(o.label)}</b>${o.help ? `<small>${esc(o.help)}</small>` : ""}</label>
      <div class="ctl secret" data-action='${esc(JSON.stringify({ command: o.command, args: o.args || {}, unpair: o.unpair || "" }))}' ${o.secret ? `data-secret="${esc(o.secret)}"` : ""}>
      <button type="button" class="btn-s" data-action-run>Pair</button>${o.unpair ? `<button type="button" class="btn-s danger" data-action-undo>Remove</button>` : ""}
      <span class="secret-state">…</span></div></div>`;
    else if (o.type === "note") return `<div class="field note-field"><div class="note-box">${o.html}</div></div>`;
    else if (o.type === "time") ctl = `<input class="text" style="max-width:140px" type="time" value="${esc(value)}" data-path="${path.join(".")}" data-type="text" id="${id}">`;
    else ctl = `<input class="text" type="text" value="${esc(value)}" data-path="${path.join(".")}" data-type="text" id="${id}">`;
    return `<div class="field"><label for="${id}"><b>${esc(o.label)}</b>${o.help ? `<small>${esc(o.help)}</small>` : ""}</label><div class="ctl">${ctl}</div></div>`;
  }
  const getPath = p => p.split(".").reduce((o, k) => o[k], s);
  const setPath = (p, v) => { const ks = p.split("."), last = ks.pop(); ks.reduce((o, k) => o[k], s)[last] = v; };

  /* ---------- layout helpers ---------- */
  function pxWidths() {
    const on = s.layout.filter(l => l.enabled);
    const avail = 2560 - 48 - s.general.gap * Math.max(0, on.length - 1);
    const sum = on.reduce((a, l) => a + l.width, 0) || 1;
    return on.map(l => ({ id: l.id, px: Math.round(l.width / sum * avail), w: l.width }));
  }
  function renderBar() {
    $("#bar").innerHTML = pxWidths().map(p => `<div style="flex-grow:${p.w}" title="${Widgets[p.id].name}">${Widgets[p.id].name} · ${p.px}px</div>`).join("")
      || `<div style="flex-grow:1">Nothing enabled</div>`;
  }
  function renderRows() {
    const px = Object.fromEntries(pxWidths().map(p => [p.id, p.px]));
    $("#rows").innerHTML = s.layout.map((l, i) => {
      const w = Widgets[l.id];
      return `<div class="wrow ${l.enabled ? "" : "disabled"}" draggable="true" data-i="${i}">
        <div class="handle" title="Drag to reorder"><button type="button" data-move="-1" aria-label="Move left">${svg("up")}</button><button type="button" data-move="1" aria-label="Move right">${svg("down")}</button></div>
        <div class="wicon">${svg(w.icon)}</div>
        <div class="wname"><b>${esc(w.name)}</b><a href="#w-${l.id}">Options</a><p>${esc(w.description)}</p></div>
        <div class="wwidth"><input type="range" min="${w.minWidth}" max="${w.maxWidth}" step="10" value="${l.width}" data-width="${i}" aria-label="${esc(w.name)} width" ${l.enabled ? "" : "disabled"}>
          <span>${l.enabled ? px[l.id] + "px" : "hidden"}</span></div>
        ${toggle(l.enabled, `data-enable="${i}" aria-label="Show ${esc(w.name)}"`)}
      </div>`;
    }).join("");
  }
  function renderNav() {
    const on = Object.fromEntries(s.layout.map(l => [l.id, l.enabled]));
    nav.innerHTML = `<a href="#layout">${svg("layout")}Layout</a>
      <div class="nav-h">Widgets</div>
      ${s.layout.map(l => `<a href="#w-${l.id}">${svg(Widgets[l.id].icon)}${esc(Widgets[l.id].name)}${on[l.id] ? "" : `<span class="off">off</span>`}</a>`).join("")}
      <div class="nav-h">App</div>
      <a href="#display">${svg("display")}Display</a><a href="#about">${svg("info")}About</a>`;
  }
  function refreshLayoutUI() {
    renderRows(); renderBar(); renderNav();
    for (const l of s.layout) {
      const p = $(`#w-${l.id} .pill`);
      if (p) { p.textContent = l.enabled ? "On dashboard" : "Hidden"; p.classList.toggle("off", !l.enabled); }
    }
  }

  /* ---------- page ---------- */
  async function render() {
    const monitors = await Store.listMonitors().catch(() => []);
    const g = s.general;
    content.innerHTML = `
      <section class="s" id="layout">
        <h1>Layout</h1>
        <p class="lead">Drag widgets to reorder them, switch them on or off, and set their width. The dashboard always fills the full 2560 × 720 screen, so widths share the space.</p>
        <div class="preview"><iframe id="preview-frame" src="index.html?preview" title="Live preview"></iframe><span class="tag">LIVE PREVIEW · 2560 × 720</span></div>
        <div class="bar" id="bar"></div>
        <div class="rows" id="rows"></div>
      </section>

      ${s.layout.map(l => {
        const w = Widgets[l.id];
        return `<section class="s" id="w-${l.id}">
          <div class="whead"><h2><span class="wicon">${svg(w.icon)}</span>${esc(w.name)}</h2><span class="pill"></span></div>
          <p class="lead">${esc(w.description)}</p>
          <div class="card">${(w.options || []).map(o => field(o, s.widgets[l.id][o.key], ["widgets", l.id, o.key])).join("")}</div>
        </section>`;
      }).join("")}

      <section class="s" id="display">
        <h2>Display</h2>
        <p class="lead">Which screen the dashboard uses, how it starts, and how it looks.</p>
        <div class="card">
          ${field({ label: "Dashboard screen", type: "select", help: "Auto finds the XENEON EDGE by name or by its 2560 × 720 size.",
            choices: [["auto", "Auto: XENEON EDGE"], ...monitors.map(m => [m.name, `${m.name} · ${m.width} × ${m.height}${m.primary ? " · main" : ""}`])] }, g.monitor, ["general", "monitor"])}
          ${field({ label: "Start with Windows", type: "toggle" }, g.startWithWindows, ["general", "startWithWindows"])}
          ${field({ label: "Hide cursor on the Edge", type: "toggle", help: "The mouse pointer disappears while it is over the dashboard." }, g.hideCursor, ["general", "hideCursor"])}
          <div class="field theme-field"><label><b>Theme</b><small>Colours, shapes and fonts for the dashboard and this window.</small></label>
            <div class="themes">${THEMES.map(([k, n, line, bg, card, a1, a2, font]) => `<button type="button" class="theme-card ${g.theme === k ? "on" : ""}" data-theme-pick="${k}" aria-pressed="${g.theme === k}">
              <span class="tc-preview" style="background:${bg}"><i style="background:${card}"><b style="background:${a1}"></b><b style="background:${a2}"></b></i><i style="background:${card}"><em style="color:${a1};font-family:'${font}'">06:33</em></i></span>
              <span class="tc-name" style="font-family:'${font}'">${n}</span><span class="tc-line">${line}</span></button>`).join("")}</div></div>
          <div class="field"><label><b>Accent colour</b><small>The first swatch keeps the accent of the theme.</small></label>
            <div class="ctl swatches">${ACCENTS.map(([k, c]) => `<button type="button" data-accent="${k}" class="${g.accent === k ? "on" : ""}" style="background:${c}" aria-label="${k === "theme" ? "Theme accent" : k}"></button>`).join("")}</div></div>
          ${field({ label: "Space between panels", type: "range", min: 8, max: 32, step: 2, unit: "px" }, g.gap, ["general", "gap"])}
          ${field({ label: "Dim at night", type: "toggle" }, g.nightDim, ["general", "nightDim"])}
          ${field({ label: "Dim from", type: "time" }, g.dimFrom, ["general", "dimFrom"])}
          ${field({ label: "Dim until", type: "time" }, g.dimTo, ["general", "dimTo"])}
          ${field({ label: "Dim amount", type: "range", min: 10, max: 90, step: 5, unit: "%" }, g.dimLevel, ["general", "dimLevel"])}
          ${field({ label: "Ambient mode", type: "toggle", help: "When nobody has used this PC for a while (keyboard, mouse or touch), the Edge shows a big clock or the rain radar. Tap to wake. This does not change the screen's hardware brightness." }, g.ambient, ["general", "ambient"])}
          ${field({ label: "Start after", type: "range", min: 1, max: 60, step: 1, unit: "min" }, g.ambientMinutes, ["general", "ambientMinutes"])}
          ${field({ label: "Ambient shows", type: "select", choices: [["clock", "Big clock"], ["radar", "Rain radar"]] }, g.ambientShow, ["general", "ambientShow"])}
          ${field({ label: "Ambient dim", type: "range", min: 0, max: 80, step: 5, unit: "%" }, g.ambientDim, ["general", "ambientDim"])}
        </div>
      </section>

      <section class="s" id="about">
        <h2>About</h2>
        <div class="card">
          <div class="field"><label><b>Updates</b><small>openedge checks GitHub for a new version after it starts and every 6 hours. Installing restarts the app.</small></label>
            <div class="ctl secret" id="upd"><button type="button" class="btn-s" id="upd-check">Check now</button><button type="button" class="btn-s" id="upd-install" hidden>Install</button><span class="secret-state" id="upd-state">…</span></div></div>
          ${field({ label: "Download updates automatically", type: "toggle", help: "New versions download in the background. They only install when you tap Install here or on the dashboard." }, g.autoUpdate, ["general", "autoUpdate"])}
          <p class="credits"><span id="ver">openedge</span> · ${Store.isApp ? "desktop app" : "browser preview"}<br>
          Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> ·
          Flights from <a href="https://adsb.lol" target="_blank" rel="noopener">adsb.lol</a> / <a href="https://adsb.fi" target="_blank" rel="noopener">adsb.fi</a> ·
          Weather by <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a> ·
          Radar by <a href="https://www.rainviewer.com" target="_blank" rel="noopener">RainViewer</a> · Radar map from <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> ·
          F1 data from <a href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noopener">Jolpica</a> and <a href="https://openf1.org" target="_blank" rel="noopener">OpenF1</a> ·
          AI usage reading based on <a href="https://github.com/steipete/CodexBar" target="_blank" rel="noopener">CodexBar</a> (MIT) ·
          Crypto prices by <a href="https://www.coingecko.com" target="_blank" rel="noopener">CoinGecko</a> · Stock prices from Yahoo Finance</p>
          <div style="display:flex;gap:12px;margin-top:18px">
            ${Store.isApp ? "" : `<a class="btn-s" href="index.html" target="_blank" style="text-decoration:none">Open dashboard</a>`}
            <button type="button" class="btn-s danger" id="reset">Reset all settings</button>
          </div>
        </div>
      </section>`;
    refreshLayoutUI();
    document.querySelectorAll("[data-secret]").forEach(secretState);
    updates();
    iframe().addEventListener("load", () => iframe().contentWindow.__dashboard && iframe().contentWindow.__dashboard.apply(s));
    document.documentElement.dataset.theme = g.theme;
    document.documentElement.dataset.accent = g.accent;
  }

  /* ---------- updates ---------- */
  let updUnsub = null;
  function updates() {
    Feed.invoke("app_version").then(v => { $("#ver").textContent = "openedge " + v; }).catch(() => { $("#ver").textContent = "openedge"; });
    const st = $("#upd-state"), inst = $("#upd-install");
    const show = u => {
      u = u || {};
      inst.hidden = !["available", "ready", "error"].includes(u.state) || !u.version;
      st.classList.toggle("ok", u.state === "none");
      st.textContent = u.state === "none" ? `Up to date (${u.current || ""})`
        : u.state === "available" ? `Version ${u.version} is available`
        : u.state === "downloading" ? `Downloading ${u.version}${u.progress != null ? ` · ${Math.round(u.progress * 100)}%` : "…"}`
        : u.state === "ready" ? `Version ${u.version} is downloaded and ready`
        : u.state === "installing" ? `Installing ${u.version}…`
        : u.state === "error" ? `Update problem: ${u.message || "unknown"}`
        : u.state === "unknown" ? `Could not check (${u.current || ""}): ${u.message || "offline?"}` : "Not checked yet";
    };
    if (updUnsub) updUnsub();
    updUnsub = Feed.on("feed:update", show);
    $("#upd-check").onclick = async () => { st.textContent = "Checking…"; try { show(await Feed.invoke("update_check")); } catch (e) { st.textContent = "Could not check: " + (e.message || e); } };
    inst.onclick = async () => { st.textContent = "Starting update…"; try { await Feed.invoke("update_install"); } catch (e) { st.textContent = "Update failed: " + (e.message || e); } };
  }

  /* ---------- secrets: kept in the OS credential store, never in settings ---------- */
  async function secretState(box) {
    const st = box.querySelector(".secret-state");
    const paired = box.dataset.action != null;
    try { const has = await Feed.invoke("secret_has", { name: box.dataset.secret }); st.textContent = has ? (paired ? "Paired" : "Saved") : (paired ? "Not paired" : "Not set"); st.classList.toggle("ok", !!has); }
    catch (e) { st.textContent = "Unavailable"; }
  }
  content.addEventListener("click", async e => {
    const run = e.target.closest("[data-action-run]"), undo = e.target.closest("[data-action-undo]");
    if (run || undo) {
      const box = e.target.closest("[data-action]"), a = JSON.parse(box.dataset.action), st = box.querySelector(".secret-state");
      clearTimeout(saveTimer); await Store.save(s).catch(() => {});   // the address must be saved before pairing
      st.textContent = run ? "Pairing…" : "…";
      try { st.textContent = await Feed.invoke(run ? a.command : a.unpair, a.args); st.classList.toggle("ok", !!run); }
      catch (err) { st.textContent = String(err.message || err); st.classList.remove("ok"); }
      if (box.dataset.secret) setTimeout(() => secretState(box), 2500);
      return;
    }
    const save = e.target.closest("[data-secret-save]"), clear = e.target.closest("[data-secret-clear]");
    if (!save && !clear) return;
    const box = e.target.closest("[data-secret]"), input = box.querySelector("input");
    const value = save ? input.value.trim() : "";
    if (save && !value) return input.focus();
    try { await Feed.invoke(save ? "secret_set" : "secret_clear", save ? { name: box.dataset.secret, value } : { name: box.dataset.secret }); input.value = ""; }
    catch (err) { box.querySelector(".secret-state").textContent = String(err); return; }
    secretState(box);
  });

  /* ---------- events (delegated, so re-renders keep working) ---------- */
  content.addEventListener("input", e => {
    const t = e.target;
    if (t.dataset.width != null) {
      s.layout[+t.dataset.width].width = +t.value;
      const px = Object.fromEntries(pxWidths().map(p => [p.id, p.px]));
      document.querySelectorAll("[data-width]").forEach(r => { const l = s.layout[+r.dataset.width]; r.nextElementSibling.textContent = l.enabled ? px[l.id] + "px" : "hidden"; });
      renderBar(); return changed();
    }
    if (!t.dataset.path) return;
    const v = t.dataset.type === "toggle" ? t.checked : t.dataset.type === "number" ? +t.value : t.value;
    setPath(t.dataset.path, v);
    const out = t.parentElement.querySelector("output");
    if (out) { const unit = out.textContent.split(" ")[1]; out.textContent = v + (unit ? " " + unit : ""); }
    if (t.dataset.path === "general.gap") renderBar();
    changed();
  });
  content.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.enable != null) { s.layout[+t.dataset.enable].enabled = t.checked; refreshLayoutUI(); changed(); }
  });
  content.addEventListener("click", async e => {
    const seg = e.target.closest(".seg button");
    if (seg) {
      const box = seg.parentElement; box.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === seg));
      setPath(box.dataset.path, seg.dataset.v); return changed();
    }
    const tp = e.target.closest("[data-theme-pick]");
    if (tp) {
      s.general.theme = tp.dataset.themePick;
      document.querySelectorAll(".theme-card").forEach(b => { b.classList.toggle("on", b === tp); b.setAttribute("aria-pressed", b === tp); });
      return changed();
    }
    const sw = e.target.closest("[data-accent]");
    if (sw && sw.tagName === "BUTTON") {
      s.general.accent = sw.dataset.accent;
      document.querySelectorAll(".swatches button").forEach(b => b.classList.toggle("on", b === sw)); return changed();
    }
    const mv = e.target.closest("[data-move]");
    if (mv) {
      const i = +mv.closest(".wrow").dataset.i, j = i + +mv.dataset.move;
      if (j < 0 || j >= s.layout.length) return;
      [s.layout[i], s.layout[j]] = [s.layout[j], s.layout[i]]; refreshLayoutUI(); return changed();
    }
    if (e.target.id === "reset" && confirm("Reset every setting to its default?")) {
      s = Store.defaults(); await render(); changed();
    }
  });

  // Drag to reorder
  let dragFrom = null;
  content.addEventListener("dragstart", e => { const r = e.target.closest(".wrow"); if (!r) return; dragFrom = +r.dataset.i; r.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
  content.addEventListener("dragend", () => { document.querySelectorAll(".wrow").forEach(r => r.classList.remove("dragging", "over")); });
  content.addEventListener("dragover", e => { const r = e.target.closest(".wrow"); if (!r || dragFrom == null) return; e.preventDefault();
    document.querySelectorAll(".wrow").forEach(x => x.classList.toggle("over", x === r)); });
  content.addEventListener("drop", e => {
    const r = e.target.closest(".wrow"); if (!r || dragFrom == null) return; e.preventDefault();
    const to = +r.dataset.i, [item] = s.layout.splice(dragFrom, 1); s.layout.splice(to, 0, item); dragFrom = null;
    refreshLayoutUI(); changed();
  });

  // Highlight the nav item for the section in view
  $("#main").addEventListener("scroll", () => {
    let cur = "layout";
    document.querySelectorAll("section.s").forEach(sec => { if (sec.getBoundingClientRect().top < 160) cur = sec.id; });
    nav.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + cur));
  });

  // Keep in sync if settings change elsewhere (another window, the tray)
  Store.onChange(n => { if (Date.now() - lastLocal > 1500 && JSON.stringify(n) !== JSON.stringify(s)) { s = n; render(); } });

  await render();
  nav.querySelector("a").classList.add("on");
})();
