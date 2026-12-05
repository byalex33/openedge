/* GitHub: three tabs. Activity = PRs waiting for your review, your open PRs and the CI state
 * of the repos you watch. Inbox = notifications with a Done button. Stats = your contribution
 * calendar and repo stars / issues. The token stays in the OS credential store (Rust side).
 */
Widgets.github = {
  name: "GitHub",
  description: "Review requests, your PRs, CI, notifications and contribution stats.",
  icon: "github",
  defaultWidth: 520, minWidth: 400, maxWidth: 900,
  defaultEnabled: false,
  options: [
    { key: "tokenNote", type: "note", html: `<b>Token:</b> on github.com open <b>Settings › Developer settings › Personal access tokens › Tokens (classic)</b> and make one with the <code>repo</code> and <code>notifications</code> scopes (<code>public_repo</code> is enough for public repos). Fine-grained tokens cannot read notifications.` },
    { key: "token", label: "Personal access token", type: "secret", secret: "github_token", help: "Stored in the Windows Credential Manager, never in the settings file." },
    { key: "repos", label: "Repos to watch", type: "textarea", default: "", help: "owner/name, one per line (up to 8). Shows their latest CI run and stars." },
    { key: "tab", label: "Start on", type: "select", choices: [["activity", "Activity"], ["inbox", "Inbox"], ["stats", "Stats"]], default: "activity" },
  ],

  mount(el, o, env) {
    el.classList.add("ghw");
    let tab = o.tab, data = null, err = "";
    el.innerHTML = `<div class="label"><span class="dot"></span>GitHub<span class="who mono"></span></div>
      <div class="tabs">${[["activity", "Activity"], ["inbox", "Inbox"], ["stats", "Stats"]].map(([k, l]) => `<button type="button" data-t="${k}">${l}<span class="cnt"></span></button>`).join("")}</div>
      <div class="list gl"></div>`;
    const list = el.querySelector(".gl");
    el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });

    const ago = iso => iso ? Feed.fmt.ago(iso) : "";
    const ciPip = c => c.status !== "completed" ? (c.status ? "run" : "") : c.conclusion === "success" ? "ok" : c.conclusion === "skipped" || c.conclusion === "neutral" ? "" : "bad";
    const typeIcon = t => ({ PullRequest: "PR", Issue: "IS", Release: "RL", CheckSuite: "CI", Discussion: "DI" }[t] || "•");
    const row = (pip, t1, t2, side, url, extra = "") => `<div class="item ${url ? "link" : ""}" ${url ? `data-url="${esc(url)}"` : ""}>${pip}<div class="grow"><div class="t1">${esc(t1)}</div><div class="t2">${esc(t2)}</div></div>${side ? `<div class="side">${esc(side)}</div>` : ""}${extra}</div>`;
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;

    function draw() {
      el.querySelectorAll("[data-t]").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
      if (err && !data) return list.innerHTML = empty("GitHub unavailable", err);
      if (!data) return list.innerHTML = empty("Loading…", "");
      if (data.state === "no_token") return list.innerHTML = empty("Add a GitHub token", "Paste a personal access token in Settings › GitHub to see your PRs and notifications.");
      el.querySelector(".who").textContent = data.login ? "@" + data.login : "";
      el.querySelector('[data-t="activity"] .cnt').textContent = data.review.length ? ` ${data.review.length}` : "";
      el.querySelector('[data-t="inbox"] .cnt').textContent = data.notifications.length ? ` ${data.notifications.length}` : "";
      let h = "";
      if (tab === "activity") {
        h += data.review.map(p => row(`<span class="tag rv">Review</span>`, p.title, `${p.repo} #${p.number}`, ago(p.updated), p.url)).join("");
        h += data.mine.map(p => row(`<span class="tag ${p.draft ? "dr" : "mn"}">${p.draft ? "Draft" : "Yours"}</span>`, p.title, `${p.repo} #${p.number}`, ago(p.updated), p.url)).join("");
        h += data.ci.map(c => row(`<span class="pip ${ciPip(c)}"></span>`, c.repo, [c.workflow, c.branch].filter(Boolean).join(" · ") || "No CI runs", ago(c.updated), c.url)).join("");
        list.innerHTML = h || empty("All clear", "No reviews waiting and no open PRs.");
      } else if (tab === "inbox") {
        list.innerHTML = data.notifications.map(n => row(`<span class="tag ib">${typeIcon(n.type)}</span>`, n.title, `${n.repo} · ${String(n.reason).replace(/_/g, " ")}`, ago(n.updated), "",
          `<button type="button" class="chip-btn done" data-id="${esc(n.id)}">Done</button>`)).join("") || empty("Inbox zero", "No unread notifications.");
      } else {
        const cal = data.calendar, days = cal ? cal.days.slice(-26 * 7) : [];
        const max = Math.max(1, ...days);
        const lvl = v => v === 0 ? 0 : Math.min(4, Math.ceil(v / max * 4));
        list.innerHTML = (cal ? `<div class="heat"><div class="hg">${days.map(v => `<i class="l${lvl(v)}"></i>`).join("")}</div>
          <div class="hs"><b>${cal.total.toLocaleString("en-GB")}</b> contributions in the last year</div></div>` : "") +
          data.ci.map(c => row(`<span class="pip ${ciPip(c)}"></span>`, c.repo, `★ ${c.stars ?? "-"} · ${c.forks ?? "-"} forks · ${c.issues ?? "-"} open issues`, "", c.url)).join("") ||
          empty("No stats yet", "Add repos to watch in Settings.");
      }
      list.querySelectorAll(".item.link").forEach(r => r.onclick = () => Feed.openUrl(r.dataset.url));
      list.querySelectorAll(".done").forEach(b => b.onclick = async e => {
        e.stopPropagation();
        b.disabled = true;
        try { await Feed.invoke("github_mark_read", { id: b.dataset.id }); data.notifications = data.notifications.filter(n => n.id !== b.dataset.id); draw(); }
        catch (x) { b.disabled = false; }
      });
    }

    let wait = 0;
    async function load(fresh) {
      try { data = await Feed.invoke("github_summary", { fresh: !!fresh }); err = ""; }
      catch (e) { err = String(e.message || e); }
      draw();
    }
    load(false);
    // Every 2 minutes; every 15 s while no token is set, so a new token shows up quickly.
    env.every(15000, () => { wait += 15; if ((data && data.state === "no_token") || wait >= 120) { wait = 0; load(data && data.state === "no_token"); } });
    draw();
  },
};
