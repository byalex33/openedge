/* Dashboard shell: builds the stage from settings, mounts widgets, scales 2560x720 to the window,
 * and opens Settings on a 1.2 s press-and-hold anywhere on the screen.
 */
(() => {
  const canvas = document.querySelector(".canvas");
  const stage = document.querySelector(".stage");
  const dim = document.querySelector(".night-dim");
  const preview = new URLSearchParams(location.search).has("preview");
  let mounted = [];   // { destroy, timers, unsubs }
  let settings;

  // Scale the fixed canvas to the window (handles Windows display scaling and the settings preview).
  const fit = () => {
    const s = Math.min(innerWidth / 2560, innerHeight / 720);
    canvas.style.transform = `scale(${s})`;
    canvas.style.left = ((innerWidth - 2560 * s) / 2) + "px";
    canvas.style.top = ((innerHeight - 720 * s) / 2) + "px";
  };
  addEventListener("resize", fit); fit();

  function unmountAll() {
    for (const m of mounted) { m.timers.forEach(clearInterval); m.unsubs.forEach(u => u()); try { m.destroy && m.destroy(); } catch (e) { console.error(e); } }
    mounted = [];
    stage.innerHTML = "";
  }

  function build(s) {
    settings = s;
    unmountAll();
    document.documentElement.dataset.theme = s.general.theme;
    document.documentElement.dataset.accent = s.general.accent;
    document.body.classList.toggle("hide-cursor", !!s.general.hideCursor && Store.isApp);
    stage.style.gap = s.general.gap + "px";

    const items = s.layout.filter(l => l.enabled && Widgets[l.id]);
    stage.classList.toggle("empty", !items.length);
    if (!items.length) { stage.textContent = "No widgets enabled. Hold anywhere to open Settings."; return; }
    // Widgets can hide themselves (Meeting controls outside calls); the rest share the space.
    const hidden = new Set();
    const relayout = () => {
      const shown = items.filter(l => !hidden.has(l.id));
      stage.style.gridTemplateColumns = shown.map(l => `minmax(0, ${l.width}fr)`).join(" ") || "1fr";
      stage.querySelectorAll(".panel").forEach(p => { p.style.display = hidden.has(p.dataset.widget) ? "none" : ""; });
    };
    relayout();

    for (const l of items) {
      const el = document.createElement("section");
      el.className = "panel";
      el.dataset.widget = l.id;
      stage.appendChild(el);
      const timers = [], unsubs = [];
      const env = {
        every: (ms, fn) => timers.push(setInterval(fn, ms)),
        on: (feed, cb) => unsubs.push(Feed.on(feed, cb)),
        general: s.general, preview,
        setVisible: v => { if (hidden.has(l.id) === !v) return; v ? hidden.delete(l.id) : hidden.add(l.id); relayout(); },
      };
      let destroy;
      try { destroy = Widgets[l.id].mount(el, s.widgets[l.id], env); }
      catch (e) { console.error(l.id, e); el.innerHTML = `<div class="label">${Widgets[l.id].name}</div><div class="note">Widget error: ${e.message}</div>`; }
      mounted.push({ destroy, timers, unsubs });
    }
    applyDim();
    Ambient.configure(s);
  }

  // Night dim: a black overlay between dimFrom and dimTo.
  function applyDim() {
    const g = settings && settings.general;
    if (!g || !g.nightDim) { dim.style.opacity = 0; return; }
    const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const now = new Date(), n = now.getHours() * 60 + now.getMinutes(), a = mins(g.dimFrom), b = mins(g.dimTo);
    const on = a < b ? n >= a && n < b : n >= a || n < b;
    dim.style.opacity = on ? g.dimLevel / 100 : 0;
  }
  setInterval(applyDim, 30000);

  // Press and hold anywhere for 1.2 s to show the settings button (not in the settings preview).
  const gear = document.querySelector(".gear"), ring = document.querySelector(".hold-ring");
  let holdTimer, hideTimer;
  const cancelHold = () => { clearTimeout(holdTimer); ring.classList.remove("on"); };
  if (!preview) {
    addEventListener("pointerdown", e => {
      if (e.target.closest(".gear")) return;
      const r = canvas.getBoundingClientRect(), s = r.width / 2560;
      ring.style.left = (e.clientX - r.left) / s + "px"; ring.style.top = (e.clientY - r.top) / s + "px";
      ring.classList.add("on");
      holdTimer = setTimeout(() => {
        ring.classList.remove("on"); gear.classList.add("show");
        clearTimeout(hideTimer); hideTimer = setTimeout(() => gear.classList.remove("show"), 5000);
      }, 1200);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(t => addEventListener(t, cancelHold));
    addEventListener("pointermove", e => { if (e.pressure === 0) cancelHold(); });
    gear.onclick = () => { gear.classList.remove("show"); Store.openSettings(); };
  }

  /* Ambient mode: after N minutes with no input, show a big clock or the rain radar under a
   * dim layer. The first tap only wakes the screen (it never reaches a widget).
   * Idle time comes from Windows (any keyboard, mouse or touch input on the PC). */
  const Ambient = (() => {
    const box = document.querySelector(".ambient");
    let cfg = null, on = false, snoozed = false, unsub = null, timer = null, radar = null;
    const hide = () => {
      on = false; box.classList.remove("on"); clearInterval(timer);
      if (radar) { radar(); radar = null; }
      box.innerHTML = "";
    };
    const show = () => {
      on = true; box.classList.add("on");
      box.style.setProperty("--amb-dim", (cfg.general.ambientDim || 0) / 100);
      const c = cfg.widgets.clock || {};
      if (cfg.general.ambientShow === "radar" && window.RainRadar) {
        box.innerHTML = `<div class="amb-radar"></div><div class="amb-time mini"></div>`;
        radar = RainRadar.mount(box.querySelector(".amb-radar"), { lat: +c.lat || 51.5074, lon: +c.lon || -0.1278, zoom: 7 });
      } else {
        box.innerHTML = `<div class="amb-time"></div><div class="amb-date"></div>`;
      }
      const tick = () => {
        const d = new Date();
        box.querySelector(".amb-time").textContent = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: c.hour24 === false }).replace(/\s?[ap]m$/i, "");
        const dt = box.querySelector(".amb-date");
        if (dt) dt.textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
      };
      tick(); timer = setInterval(tick, 1000);
    };
    box.addEventListener("pointerdown", e => { e.stopPropagation(); e.preventDefault(); snoozed = true; hide(); }, true);
    // Never cover the call controls: no ambient mode while a call is running.
    let inCall = false;
    Feed.on("feed:call", c => { inCall = !!(c && c.active); if (inCall && on) hide(); });
    return {
      configure(s) {
        cfg = s;
        if (unsub) { unsub(); unsub = null; }
        if (on) hide();
        if (preview || !s.general.ambient) return;
        const limit = Math.max(1, +s.general.ambientMinutes || 10) * 60;
        unsub = Feed.on("feed:idle", secs => {
          if (secs < limit) snoozed = false;
          if (!on && !snoozed && !inCall && secs >= limit) show();
          else if (on && secs < 5 && !Feed.isApp) hide();   // browser preview: any input wakes it
        });
      },
    };
  })();

  /* Updates: a small pill when a new version is downloading or ready; tap to install. */
  const pill = document.querySelector(".update-pill");
  let upd = null;
  if (!preview) Feed.on("feed:update", u => {
    upd = u || {};
    const show = ["available", "downloading", "ready", "installing", "error"].includes(upd.state) && upd.version;
    pill.hidden = !show;
    if (!show) return;
    pill.className = "update-pill " + upd.state;
    pill.textContent = upd.state === "ready" ? `Update ${upd.version} ready · tap to install`
      : upd.state === "downloading" ? `Downloading update ${upd.version}${upd.progress != null ? ` · ${Math.round(upd.progress * 100)}%` : "…"}`
      : upd.state === "installing" ? `Installing ${upd.version}…`
      : upd.state === "error" ? `Update failed · tap to retry`
      : `Update ${upd.version} available · tap to install`;
  });
  pill.addEventListener("click", () => {
    if (!upd || ["downloading", "installing"].includes(upd.state)) return;
    pill.textContent = "Starting update…";
    Feed.invoke("update_install").catch(e => { pill.textContent = "Update failed: " + (e.message || e); });
  });

  Store.load().then(build);
  Store.onChange(build);
  window.__dashboard = { rebuild: () => Store.load().then(build), apply: s => build(Store.merge(s)) };
})();
