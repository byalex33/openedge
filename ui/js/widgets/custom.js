/* Custom data: up to six tiles, each one value read from any JSON URL.
 * One line per tile in settings:  Label | URL | path | format | unit
 *   path    dot / bracket path into the JSON, e.g. data.items[0].price or $["temp c"]
 *   format  number (default), gauge:0-100, spark, or text
 * Plain GET only, no tokens (anything that needs a key should get its own widget).
 */
Widgets.custom = {
  name: "Custom data",
  description: "Numbers, gauges and sparklines from any JSON URL you choose.",
  icon: "braces",
  defaultWidth: 440, minWidth: 300, maxWidth: 1000,
  defaultEnabled: false,
  options: [
    { key: "title", label: "Title", type: "text", default: "Custom data" },
    { key: "items", label: "Tiles", type: "textarea", default: "",
      help: "One per line: Label | URL | path | format | unit. Format is number, gauge:MIN-MAX, spark or text. Example: BTC | https://api.coinbase.com/v2/prices/BTC-USD/spot | data.amount | spark | $" },
    { key: "refresh", label: "Refresh every", type: "range", min: 10, max: 600, step: 10, default: 60, unit: "s" },
  ],

  mount(el, o, env) {
    el.classList.add("cusw");
    el.innerHTML = `<div class="label"><span class="dot"></span>${esc(o.title || "Custom data")}</div><div class="ctiles"></div>`;
    const box = el.querySelector(".ctiles");
    const tiles = String(o.items || "").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")).slice(0, 6).map(line => {
      const [label = "", url = "", path = "", format = "number", unit = ""] = line.split("|").map(x => x.trim());
      return { label, url: url.replace(/^webcal:/i, "https:"), path, format: format.toLowerCase(), unit, value: null, err: "", hist: [] };
    });
    if (!tiles.length) {
      box.innerHTML = `<div class="empty-state"><b>Add a data source</b><p>In Settings, add one line per tile: a label, a JSON URL, the path to the value and how to show it.</p></div>`;
      return;
    }

    // "a.b[0]['c d']" -> ["a","b",0,"c d"]; no eval.
    const parsePath = p => {
      const out = [], re = /\[\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(-?\d+))\s*\]|\.?([^.[\]]+)/g;
      let m;
      for (const src = String(p).replace(/^\$\.?/, ""); (m = re.exec(src));) out.push(m[1] ?? m[2] ?? (m[3] != null ? +m[3] : m[4]));
      return out;
    };
    const pick = (obj, p) => parsePath(p).reduce((v, k) => v == null ? v : typeof k === "number" && Array.isArray(v) ? v.at(k) : v[k], obj);
    const num = v => typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !isNaN(+v) ? +v : null;
    const fmtNum = v => Math.abs(v) >= 1e6 ? v.toLocaleString("en-GB", { notation: "compact", maximumFractionDigits: 2 })
      : v.toLocaleString("en-GB", { maximumFractionDigits: Math.abs(v) < 10 ? 3 : Math.abs(v) < 1000 ? 2 : 0 });

    function draw() {
      box.style.setProperty("--n", tiles.length);
      box.innerHTML = tiles.map(t => {
        const n = num(t.value), bad = t.err || (t.value == null);
        let body;
        if (bad) body = `<div class="cv err">${esc(t.err || "Loading…")}</div>`;
        else if (t.format === "text" || n == null) body = `<div class="cv txt">${esc(typeof t.value === "object" ? JSON.stringify(t.value) : t.value)}</div>`;
        else if (t.format.startsWith("gauge")) {
          const [lo, hi] = (t.format.split(":")[1] || "0-100").split(/(?<=\d)-/).map(Number);
          const f = Math.max(0, Math.min(1, (n - lo) / ((hi - lo) || 1)));
          body = `<div class="cg"><svg viewBox="0 0 120 70"><path d="M10 64a50 50 0 0 1 100 0" class="gt"/><path d="M10 64a50 50 0 0 1 100 0" class="gv" style="stroke-dasharray:${(f * 157).toFixed(1)} 200"/></svg><div class="cv">${fmtNum(n)}<small>${esc(t.unit)}</small></div></div>`;
        } else {
          let spark = "";
          if (t.format === "spark" && t.hist.length > 1) {
            const lo = Math.min(...t.hist), hi = Math.max(...t.hist), r = hi - lo || 1;
            const pts = t.hist.map((v, i) => `${(i / (t.hist.length - 1) * 200).toFixed(1)},${(48 - (v - lo) / r * 44).toFixed(1)}`).join(" ");
            spark = `<svg class="cs" viewBox="0 0 200 50" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`;
          }
          const pre = /^[$£€¥]$/.test(t.unit);   // currency symbols go in front
          body = `<div class="cv">${pre ? esc(t.unit) : ""}${fmtNum(n)}<small>${pre ? "" : esc(t.unit)}</small></div>${spark}`;
        }
        return `<div class="ctile"><div class="k">${esc(t.label || "Value")}</div>${body}</div>`;
      }).join("");
    }

    async function load() {
      await Promise.all(tiles.map(async t => {
        if (!/^https?:\/\//i.test(t.url)) { t.err = "Needs an http(s) URL"; return; }
        try {
          // Cache a little less than the refresh time so every tick is a fresh answer.
          const v = pick(await Feed.json(t.url, { ttl: Math.max(5, (o.refresh || 60) - 5) }), t.path);
          if (v === undefined) throw new Error(`No "${t.path}" in the answer`);
          t.value = v; t.err = "";
          const n = num(v);
          if (n != null) { t.hist.push(n); if (t.hist.length > 60) t.hist.shift(); }
        } catch (e) { t.err = String(e.message || e).slice(0, 80); }
      }));
      draw();
    }
    draw();
    load();
    env.every(Math.max(10, o.refresh || 60) * 1000, load);
  },
};
