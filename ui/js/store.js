/* Settings store shared by the dashboard and the settings window.
 * In the Tauri app, settings live in settings.json in the app config folder (Rust side) and
 * changes are broadcast as a "settings-changed" event. In a plain browser (design preview),
 * it falls back to localStorage + BroadcastChannel so both pages still stay in sync.
 */
window.Widgets = window.Widgets || {};   // widget files register themselves here
window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

window.Store = (() => {
  const tauri = window.__TAURI__;
  const KEY = "openedge-settings";
  const bc = "BroadcastChannel" in window ? new BroadcastChannel(KEY) : null;

  const GENERAL = {
    monitor: "auto",          // "auto" finds the XENEON EDGE, or a monitor name from list_monitors
    startWithWindows: true,
    hideCursor: true,
    theme: "mint",            // mint | bubblegum | arcade | bento | clay (css/theme.css)
    accent: "theme",          // "theme" keeps the theme's own accent colour
    gap: 20,
    nightDim: false, dimFrom: "23:00", dimTo: "07:00", dimLevel: 60,
    ambient: false, ambientMinutes: 10, ambientShow: "clock", ambientDim: 40,   // ambient mode (idle screen)
    autoUpdate: true,         // download new releases in the background; install on tap
  };

  const clone = o => JSON.parse(JSON.stringify(o));
  const order = () => Object.keys(window.Widgets);

  function defaults() {
    const widgets = {}, layout = [];
    for (const id of order()) {
      const w = Widgets[id];
      layout.push({ id, enabled: w.defaultEnabled !== false, width: w.defaultWidth });
      widgets[id] = Object.fromEntries((w.options || []).filter(o => o.key).map(o => [o.key, o.default]));
    }
    return { version: 1, general: clone(GENERAL), layout, widgets };
  }

  // Saved settings over defaults; unknown widgets dropped, new widgets added (disabled) at the end.
  function merge(saved) {
    const d = defaults();
    if (!saved || typeof saved !== "object") return d;
    const out = { version: 1, general: { ...d.general, ...(saved.general || {}) }, layout: [], widgets: {} };
    const seen = new Set();
    for (const item of saved.layout || []) {
      if (!Widgets[item.id] || seen.has(item.id)) continue;
      seen.add(item.id);
      out.layout.push({ id: item.id, enabled: !!item.enabled, width: +item.width || Widgets[item.id].defaultWidth });
    }
    for (const item of d.layout) if (!seen.has(item.id)) out.layout.push({ ...item, enabled: false });
    for (const id of order()) out.widgets[id] = { ...d.widgets[id], ...((saved.widgets || {})[id] || {}) };
    return out;
  }

  async function load() {
    let raw = null;
    try {
      raw = tauri ? await tauri.core.invoke("get_settings") : JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) { console.warn("settings load failed, using defaults", e); }
    return merge(raw);
  }

  async function save(s) {
    localStorage.setItem(KEY, JSON.stringify(s));     // also feeds the preview iframe in Settings
    bc && bc.postMessage(s);
    if (tauri) return tauri.core.invoke("save_settings", { settings: s });
  }

  function onChange(cb) {
    if (tauri) return tauri.event.listen("settings-changed", e => cb(merge(e.payload)));
    if (bc) bc.onmessage = e => cb(merge(e.data));
    window.addEventListener("storage", e => { if (e.key === KEY) cb(merge(JSON.parse(e.newValue || "null"))); });
  }

  const openSettings = () => tauri ? tauri.core.invoke("open_settings") : window.open("settings.html", "edge-settings");
  const listMonitors = async () => tauri ? tauri.core.invoke("list_monitors") : [];

  return { load, save, onChange, defaults, merge, openSettings, listMonitors, isApp: !!tauri };
})();
