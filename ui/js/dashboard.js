/* Dashboard shell: builds the stage from settings, mounts widgets, scales 2560x720 to the window,
 * and opens Settings on a 1.2 s press-and-hold anywhere on the screen.
 */
(() => {
  const canvas = document.querySelector(".canvas");
  const stage = document.querySelector(".stage");
  const dim = document.querySelector(".night-dim");
  let mounted = [];   // { destroy, timers }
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
    for (const m of mounted) { m.timers.forEach(clearInterval); try { m.destroy && m.destroy(); } catch (e) { console.error(e); } }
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
    stage.style.gridTemplateColumns = items.map(l => `minmax(0, ${l.width}fr)`).join(" ");

    for (const l of items) {
      const el = document.createElement("section");
      el.className = "panel";
      el.dataset.widget = l.id;
      stage.appendChild(el);
      const timers = [];
      const env = { every: (ms, fn) => timers.push(setInterval(fn, ms)) };
      let destroy;
      try { destroy = Widgets[l.id].mount(el, s.widgets[l.id], env); }
      catch (e) { console.error(l.id, e); el.innerHTML = `<div class="label">${Widgets[l.id].name}</div><div class="note">Widget error: ${e.message}</div>`; }
      mounted.push({ destroy, timers });
    }
    applyDim();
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
  const preview = new URLSearchParams(location.search).has("preview");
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

  Store.load().then(build);
  Store.onChange(build);
  window.__dashboard = { rebuild: () => Store.load().then(build), apply: s => build(Store.merge(s)) };
})();
