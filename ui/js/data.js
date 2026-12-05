/* Data layer shared by every widget.
 *
 * In the app, live feeds come from Rust as events (feed:system, feed:network, feed:idle,
 * feed:media, feed:discord) and network calls go through the fetch_text command (no CORS,
 * shared cache). In a plain browser (design preview), demo.js plays the same payloads so
 * widgets have one code path. Add ?demo=empty to the URL to see every empty state.
 */
window.Feed = (() => {
  const tauri = window.__TAURI__;
  const subs = {}, last = {}, started = {};
  const memo = new Map();   // browser-side fetch cache

  function push(name, v) {
    // Album art is only sent when the track changes: keep it across ticks.
    if (name === "feed:media" && v && v.art === undefined && last[name] && last[name].artKey === v.artKey) v = { ...v, art: last[name].art };
    last[name] = v;
    (subs[name] || []).forEach(cb => { try { cb(v); } catch (e) { console.error(name, e); } });
  }

  function start(name) {
    if (started[name]) return;
    started[name] = true;
    if (tauri) {
      tauri.event.listen(name, e => push(name, e.payload));
      tauri.core.invoke("feed_last", { name }).then(v => { if (v != null && !(name in last)) push(name, v); }).catch(() => {});
    } else if (window.Demo) {
      Demo.feed(name, v => push(name, v));
    }
  }

  /** Subscribe to a feed. The latest payload (if any) is delivered at once. Returns an unsubscribe. */
  function on(name, cb) {
    (subs[name] = subs[name] || []).push(cb);
    start(name);
    if (name in last) { try { cb(last[name]); } catch (e) { console.error(name, e); } }
    return () => { subs[name] = (subs[name] || []).filter(f => f !== cb); };
  }

  /** GET/POST text. ttl = seconds to reuse an earlier answer. Throws on HTTP errors. */
  async function text(url, { ttl = 300, method, headers = {}, body } = {}) {
    if (method && method.toUpperCase() !== "GET") ttl = 0;   // never reuse an answer to a POST/PUT
    if (tauri) {
      const r = await tauri.core.invoke("fetch_text", { req: { url, method, headers, body, cache: ttl } });
      if (r.status >= 400) throw new Error(`HTTP ${r.status}`);
      return r.text;
    }
    const key = `${method || "GET"} ${url} ${body || ""}`, hit = memo.get(key);
    if (ttl > 0 && hit && Date.now() - hit.t < ttl * 1000) return hit.v;
    const r = await fetch(url, { method, headers, body });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const v = await r.text();
    memo.set(key, { t: Date.now(), v });
    return v;
  }
  const json = async (url, opts) => JSON.parse(await text(url, opts));

  /** Call a Rust command (demo answers in the browser). */
  const invoke = (cmd, args = {}) => tauri ? tauri.core.invoke(cmd, args) : (window.Demo ? Demo.invoke(cmd, args) : Promise.reject(new Error("no app")));

  /** Only https links leave the dashboard; anything else becomes "". */
  const safeUrl = u => { try { const x = new URL(u); return x.protocol === "https:" ? x.href : ""; } catch { return ""; } };
  const openUrl = u => {
    const url = safeUrl(u);
    if (!url) return;
    if (tauri) tauri.core.invoke("plugin:opener|open_url", { url }).catch(e => console.warn(e));
    else window.open(url, "_blank", "noopener");
  };

  // Shared helpers for widgets.
  const fmt = {
    bytes: b => b == null ? "--" : b < 1024 ? `${b | 0} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(1)} GB`,
    rate: b => b == null ? "--" : b < 125000 ? `${(b * 8 / 1000).toFixed(0)} kb/s` : `${(b * 8 / 1e6).toFixed(b < 1.25e6 ? 1 : 0)} Mb/s`,
    dur: s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; },
    until: ms => {
      const m = Math.round((ms - Date.now()) / 60000);
      if (m < 1) return "now";
      if (m < 60) return `${m} min`;
      const h = Math.floor(m / 60);
      return h < 48 ? `${h} h ${m % 60} min` : `${Math.floor(h / 24)} d ${h % 24} h`;
    },
    ago: iso => {
      const s = (Date.now() - new Date(iso)) / 1000;
      return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
    },
  };

  return { on, text, json, invoke, safeUrl, openUrl, fmt, isApp: !!tauri, demo: new URLSearchParams(location.search).get("demo") };
})();
