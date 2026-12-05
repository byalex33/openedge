/* AI usage: how much of your Claude Code and Codex limits you have used, and when they reset.
 * Reads the sign-ins those CLIs already keep on this PC (read-only), the way CodexBar does.
 * The endpoints are not public APIs, so this can break when the providers change them.
 */
Widgets.ai = {
  name: "AI usage",
  description: "Claude Code and Codex limits: session and weekly use, and reset times.",
  icon: "spark",
  defaultWidth: 440, minWidth: 340, maxWidth: 800,
  defaultEnabled: false,
  options: [
    { key: "claude", label: "Claude Code", type: "toggle", default: true },
    { key: "codex", label: "Codex", type: "toggle", default: true },
    { key: "aiNote", type: "note", html: "Uses the sign-ins of the <b>claude</b> and <b>codex</b> command-line tools on this PC. openedge only reads them and never refreshes or sends them anywhere else. Idea and method from <b>CodexBar</b> by Peter Steinberger (MIT)." },
  ],

  mount(el, o, env) {
    el.classList.add("aiw");
    el.innerHTML = `<div class="label"><span class="dot"></span>AI usage</div><div class="provs"></div>`;
    const box = el.querySelector(".provs");
    const color = u => u >= 90 ? "var(--destructive)" : u >= 70 ? "var(--chart-5)" : "var(--primary)";
    async function load() {
      let res;
      try { res = await Feed.invoke("ai_usage"); }
      catch (e) { box.innerHTML = `<div class="empty-state"><b>Usage unavailable</b><p>${esc(e.message || e)}</p></div>`; return; }
      const ps = res.providers.filter(p => o[p.id] !== false);
      box.innerHTML = ps.map(p => `
        <div class="prov">
          <div class="ph"><b>${esc(p.name)}</b>${p.plan ? `<span class="plan">${esc(p.plan)}</span>` : ""}</div>
          ${p.status === "ok" ? (p.windows || []).map(w => `
            <div class="win"><div class="wl"><span>${esc(w.label)}</span><span class="mono">${Math.round(w.used)}%</span></div>
              <div class="wbar"><i style="width:${Math.min(100, w.used)}%;background:${color(w.used)}"></i></div>
              <div class="wr">${w.resetsAt ? `Resets in ${Feed.fmt.until(w.resetsAt)}` : ""}</div></div>`).join("") || `<p class="pm">No limits reported.</p>`
            : `<p class="pm ${p.status}">${esc(p.message || p.status)}</p>`}
        </div>`).join("") || `<div class="empty-state"><b>Nothing to show</b><p>Turn on Claude Code or Codex in Settings.</p></div>`;
    }
    load();
    env.every(2 * 60 * 1000, load);
  },
};
