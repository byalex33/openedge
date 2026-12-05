/* Pi-hole: today's queries, how many were blocked, blocklist size, top blocked domains and a
 * "pause blocking" button. Works with Pi-hole v6 and v5 (Rust side, pihole_summary).
 */
Widgets.pihole = {
  name: "Pi-hole",
  description: "Queries, % blocked, top blocked domains and a pause button for your Pi-hole.",
  icon: "shield",
  defaultWidth: 400, minWidth: 320, maxWidth: 800,
  defaultEnabled: false,
  options: [
    { key: "host", label: "Pi-hole address", type: "text", default: "", help: "For example 192.168.1.2 or pi.hole. It must be on your home network." },
    { key: "password", label: "Password", type: "secret", secret: "pihole_password", help: "Pi-hole v6: your web password or an app password. v5: the API token from Settings › API. Stored in the Windows Credential Manager." },
    { key: "pauseMinutes", label: "Pause for", type: "range", min: 1, max: 60, step: 1, default: 5, unit: "min" },
  ],

  mount(el, o, env) {
    el.classList.add("phw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Pi-hole<span class="phst"></span></div><div class="phbody"></div>`;
    const body = el.querySelector(".phbody"), stEl = el.querySelector(".phst");
    let d = null, err = "", busy = false;
    const n = v => v == null ? "--" : Number(v).toLocaleString("en-GB");
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;

    function draw() {
      if (err && !d) { stEl.textContent = ""; return body.innerHTML = empty("Pi-hole unavailable", err); }
      if (!d) return body.innerHTML = empty("Loading…", "");
      if (d.state === "setup") return body.innerHTML = empty("Set up Pi-hole", "Enter your Pi-hole's address and password in Settings.");
      const on = d.blocking === "enabled";
      stEl.textContent = on ? "Blocking" : d.blocking === "disabled" ? (d.timer ? `Paused · ${Math.ceil(d.timer / 60)} min` : "Off") : "";
      stEl.className = "phst " + (on ? "on" : "off");
      const pct = +d.percent || 0;
      body.innerHTML = `
        <div class="phtop"><div class="phring" style="--p:${pct}"><b>${pct.toFixed(1)}<small>%</small></b><span>blocked</span></div>
          <div class="phnums"><div class="chip"><div class="k">Queries today</div><div class="v">${n(d.total)}</div></div>
            <div class="chip"><div class="k">Blocked</div><div class="v">${n(d.blocked)}</div></div>
            <div class="chip"><div class="k">On blocklist</div><div class="v">${n(d.domains)}</div></div></div></div>
        <div class="phlist">${(d.top || []).slice(0, 4).map(t => `<div class="sr"><span class="nm">${esc(t.domain)}</span><span class="pt mono">${n(t.count)}</span></div>`).join("")}</div>
        <button type="button" class="btn phbtn ${on ? "" : "on"}">${on ? `Pause ${o.pauseMinutes} min` : "Turn blocking on"}</button>`;
      body.querySelector(".phbtn").onclick = async () => {
        if (env.preview || busy) return;
        busy = true;
        try { await Feed.invoke("pihole_blocking", { enable: !on, seconds: (o.pauseMinutes || 5) * 60 }); await load(); }
        catch (e) { err = String(e.message || e); draw(); }
        busy = false;
      };
      if (err) body.insertAdjacentHTML("beforeend", `<p class="pm error">${esc(err)}</p>`);
    }
    async function load() {
      try { d = await Feed.invoke("pihole_summary"); err = ""; } catch (e) { err = String(e.message || e); }
      draw();
    }
    draw(); load();
    env.every(15000, load);
  },
};
