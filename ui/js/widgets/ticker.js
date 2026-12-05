/* Ticker: a watchlist of stocks, indices and crypto with sparklines and day change, and an
 * optional scrolling tape. Tap a row for a bigger chart (1D / 5D / 1M / 1Y).
 * Data: Yahoo Finance chart endpoint (not a public API, app only: it has no CORS) for stocks,
 * CoinGecko (free, no key) for crypto. Prices can be delayed; not for trading.
 */
Widgets.ticker = {
  name: "Ticker",
  description: "Watchlist of stocks and crypto with sparklines, a ticker tape and a bigger chart on tap.",
  icon: "trend",
  defaultWidth: 460, minWidth: 340, maxWidth: 1200,
  defaultEnabled: false,
  options: [
    { key: "stocks", label: "Stocks and indices", type: "textarea", default: "^GSPC\nAAPL\nNVDA\nMSFT",
      help: "Yahoo Finance symbols, one per line: AAPL, ^GSPC (S&P 500), ^FTSE, VUSA.L, EURUSD=X." },
    { key: "crypto", label: "Crypto", type: "textarea", default: "bitcoin\nethereum",
      help: "CoinGecko ids, one per line (the last part of the coin's coingecko.com address)." },
    { key: "currency", label: "Crypto currency", type: "select", choices: [["usd", "USD"], ["gbp", "GBP"], ["eur", "EUR"]], default: "usd" },
    { key: "tape", label: "Scrolling tape", type: "toggle", default: true },
    { key: "note", type: "note", html: "Stock prices come from the Yahoo Finance chart endpoint, which is not a public API and can change. Prices can be delayed. Not financial advice." },
  ],

  mount(el, o, env) {
    el.classList.add("tkw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Ticker<span class="tkstate"></span></div>
      ${o.tape ? `<div class="tape"><div class="tape-in"></div></div>` : ""}<div class="tklist"></div><div class="tkbig" hidden></div>`;
    const list = el.querySelector(".tklist"), big = el.querySelector(".tkbig"), tape = el.querySelector(".tape-in");
    const lines = s => String(s || "").split(/[\n,]+/).map(x => x.trim()).filter(Boolean).slice(0, 10);
    const stocks = lines(o.stocks), coins = lines(o.crypto).map(c => c.toLowerCase());
    const CUR = { usd: "$", gbp: "£", eur: "€" };
    let rows = {}, sel = null, range = "1d", demo = false;

    if (!stocks.length && !coins.length) {
      list.innerHTML = `<div class="empty-state"><b>Add symbols</b><p>Add stock symbols or CoinGecko coin ids in Settings.</p></div>`;
      return;
    }

    const fmtP = (v, cur = "") => v == null ? "--" : cur + v.toLocaleString("en-GB", { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 });
    const spark = (pts, w = 120, h = 36, cls = "") => {
      const v = (pts || []).filter(x => x != null);
      if (v.length < 2) return "";
      const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
      const p = v.map((x, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (x - lo) / r * (h - 4)).toFixed(1)}`).join(" ");
      return `<svg class="tks ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${p}"/></svg>`;
    };

    // Browser preview: Yahoo has no CORS, so make a believable random walk instead.
    const fake = (sym, n = 78) => {
      let seed = [...sym].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000, v = 50 + seed;
      const pts = Array.from({ length: n }, () => (seed = (seed * 9301 + 49297) % 233280, v *= 1 + (seed / 233280 - 0.495) * 0.01));
      return { name: sym, price: pts[pts.length - 1], prev: pts[0], pts, cur: sym.startsWith("^") ? "" : "$" };
    };

    async function yahoo(sym, rng = "1d") {
      const iv = { "1d": "5m", "5d": "30m", "1mo": "1d", "1y": "1wk" }[rng];
      const j = await Feed.json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${rng}&interval=${iv}`, { ttl: 50 });
      const r = j.chart && j.chart.result && j.chart.result[0];
      if (!r) throw new Error("unknown symbol");
      const m = r.meta, pts = ((r.indicators.quote[0] || {}).close || []).filter(x => x != null);
      const cur = { USD: "$", GBP: "£", GBp: "", EUR: "€", JPY: "¥" }[m.currency] ?? "";
      return { name: m.shortName || m.symbol, price: m.regularMarketPrice, prev: rng === "1d" ? (m.chartPreviousClose ?? m.previousClose) : pts[0], pts, cur: m.instrumentType === "INDEX" ? "" : cur, suffix: m.currency === "GBp" ? "p" : "" };
    }

    async function load() {
      await Promise.all(stocks.map(async s => {
        try { rows[s] = { ...(await yahoo(s)), sym: s }; demo = false; }
        catch (e) { rows[s] = Feed.isApp ? { sym: s, err: "No data" } : { ...fake(s), sym: s }; if (!Feed.isApp) demo = true; }
      }));
      if (coins.length) {
        try {
          const cur = o.currency || "usd";
          const j = await Feed.json(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=${cur}&ids=${coins.map(encodeURIComponent).join(",")}&sparkline=true&price_change_percentage=24h`, { ttl: 110 });
          for (const c of j) rows["c:" + c.id] = { sym: c.symbol.toUpperCase(), name: c.name, price: c.current_price, change: c.price_change_percentage_24h, pts: (c.sparkline_in_7d || {}).price, cur: CUR[cur], coin: c.id, wk: true };
          for (const id of coins) if (!rows["c:" + id]) rows["c:" + id] = { sym: id, err: "Unknown coin id" };
        } catch (e) { for (const id of coins) if (!rows["c:" + id] || rows["c:" + id].err) rows["c:" + id] = { sym: id, err: "CoinGecko busy, retrying" }; }
      }
      draw();
    }

    const pct = r => r.change != null ? r.change : r.prev ? (r.price - r.prev) / r.prev * 100 : null;
    function draw() {
      const all = [...stocks.map(s => rows[s]), ...coins.map(c => rows["c:" + c])].filter(Boolean);
      el.querySelector(".tkstate").textContent = demo ? "demo prices" : "";
      list.innerHTML = all.map((r, i) => {
        const c = pct(r), dir = c == null ? "" : c >= 0 ? "up" : "down";
        return `<div class="tkr ${dir}" data-i="${i}"><div class="tkn"><b>${esc(r.sym.replace(/^\^/, ""))}</b><span>${esc(r.err || r.name || "")}</span></div>
          ${r.err ? "" : spark(r.wk ? (r.pts || []).slice(-24) : r.pts)}
          <div class="tkp"><b class="mono">${r.err ? "--" : fmtP(r.price, r.cur) + (r.suffix || "")}</b><span class="mono">${c == null ? "" : `${c >= 0 ? "+" : ""}${c.toFixed(2)}%`}</span></div></div>`;
      }).join("");
      if (tape) {
        const t = all.filter(r => !r.err).map(r => { const c = pct(r); return `<span class="${c >= 0 ? "up" : "down"}"><b>${esc(r.sym.replace(/^\^/, ""))}</b> ${fmtP(r.price, r.cur)} ${c == null ? "" : (c >= 0 ? "▲" : "▼") + Math.abs(c).toFixed(2) + "%"}</span>`; }).join("");
        tape.innerHTML = t + t;   // twice, for a seamless loop
        tape.style.animationDuration = Math.max(20, all.length * 6) + "s";
      }
      list.querySelectorAll(".tkr").forEach(row => row.onclick = () => { sel = all[+row.dataset.i]; if (!sel.err) openBig(); });
    }

    async function openBig() {
      big.hidden = false;
      const r = sel, ranges = r.coin ? [["1", "1D"], ["7", "7D"], ["30", "1M"], ["365", "1Y"]] : [["1d", "1D"], ["5d", "5D"], ["1mo", "1M"], ["1y", "1Y"]];
      if (!ranges.some(([k]) => k === range)) range = ranges[0][0];
      big.innerHTML = `<div class="tkbh"><div><b>${esc(r.sym.replace(/^\^/, ""))}</b> <span>${esc(r.name || "")}</span></div><button type="button" class="chip-btn" data-x>Close</button></div>
        <div class="tkbp mono">${fmtP(r.price, r.cur)}</div><div class="tkbc">Loading…</div>
        <div class="tabs">${ranges.map(([k, l]) => `<button type="button" data-r="${k}" class="${k === range ? "on" : ""}">${l}</button>`).join("")}</div>`;
      big.querySelector("[data-x]").onclick = () => { big.hidden = true; sel = null; };
      big.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { range = b.dataset.r; openBig(); });
      let pts;
      try {
        if (r.coin) pts = (await Feed.json(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(r.coin)}/market_chart?vs_currency=${o.currency || "usd"}&days=${range}`, { ttl: 300 })).prices.map(p => p[1]);
        else pts = Feed.isApp || !demo ? (await yahoo(r.sym, range)).pts : fake(r.sym + range, 90).pts;
      } catch (e) { pts = Feed.isApp ? null : fake(r.sym + range, 90).pts; }
      if (sel !== r) return;
      const box = big.querySelector(".tkbc");
      if (!pts || pts.length < 2) { box.textContent = "No chart data"; return; }
      const up = pts[pts.length - 1] >= pts[0];
      box.innerHTML = spark(pts, 600, 220, up ? "up" : "down") + `<div class="tkbr mono ${up ? "up" : "down"}">${up ? "+" : ""}${((pts[pts.length - 1] - pts[0]) / pts[0] * 100).toFixed(2)}% · low ${fmtP(Math.min(...pts), r.cur)} · high ${fmtP(Math.max(...pts), r.cur)}</div>`;
    }

    load();
    env.every(60 * 1000, load);
  },
};
