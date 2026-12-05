/* Slack: unread counts for the channels you pick and one-tap status buttons
 * (Focus also snoozes notifications). Uses a user token from your own Slack app.
 */
Widgets.slack = {
  name: "Slack",
  description: "Unread counts for your channels and status buttons: Focus, Lunch, In a call.",
  icon: "chat",
  defaultWidth: 420, minWidth: 320, maxWidth: 800,
  defaultEnabled: false,
  options: [
    { key: "setup", type: "note", html: `<b>One-time setup:</b><ol>
      <li>On <b>api.slack.com/apps</b> choose <b>Create New App › From scratch</b> and pick your workspace.</li>
      <li>In <b>OAuth &amp; Permissions › User Token Scopes</b> add <code>channels:read</code>, <code>groups:read</code>, <code>im:read</code>, <code>channels:history</code>, <code>groups:history</code>, <code>im:history</code>, <code>users.profile:read</code>, <code>users.profile:write</code>, <code>dnd:read</code>, <code>dnd:write</code>.</li>
      <li>Tap <b>Install to Workspace</b> and paste the <b>User OAuth Token</b> (starts with <code>xoxp-</code>) below.</li></ol>` },
    { key: "token", label: "User token", type: "secret", secret: "slack_token", help: "Stored in the Windows Credential Manager, never in the settings file." },
    { key: "channels", label: "Channels", type: "textarea", default: "", help: "Channel names (or channel / DM ids), one per line, up to 8." },
    { key: "minutes", label: "Status lasts", type: "range", min: 15, max: 240, step: 15, default: 60, unit: "min" },
  ],

  mount(el, o, env) {
    el.classList.add("slw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Slack<span class="slst"></span></div><div class="list slist"></div>
      <div class="slbtns">${[["focus", "Focus"], ["lunch", "Lunch"], ["call", "In a call"], ["clear", "Clear"]].map(([k, l]) => `<button type="button" class="btn slb" data-p="${k}">${l}</button>`).join("")}</div>`;
    const list = el.querySelector(".slist"), st = el.querySelector(".slst");
    let d = null, err = "";
    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;
    const PRE = { ":headphones:": "focus", ":sandwich:": "lunch", ":telephone_receiver:": "call" };

    function draw() {
      const btns = el.querySelector(".slbtns");
      btns.style.display = d && d.state === "ok" ? "" : "none";
      if (err && !d) return list.innerHTML = empty("Slack unavailable", err);
      if (!d) return list.innerHTML = empty("Loading…", "");
      if (d.state === "no_token") return list.innerHTML = empty("Add a Slack token", "Make a Slack app with a user token and paste it in Settings › Slack.");
      const cur = PRE[(d.status && d.status.emoji) || ""] || "";
      st.textContent = d.status && d.status.text ? d.status.text + (d.snooze ? " · snoozed" : "") : d.snooze ? "Snoozed" : "";
      btns.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === cur));
      list.innerHTML = (d.channels || []).map(c => `<div class="item"><div class="grow"><div class="t1">${esc(c.name)}</div>${c.error ? `<div class="t2">${esc(c.error)}</div>` : ""}</div>
        <span class="unr ${c.mention ? "men" : ""} ${c.unread ? "" : "zero"}">${c.unread == null ? "–" : c.unread >= 100 ? "99+" : c.unread}</span></div>`).join("")
        || empty("Pick channels", "Add channel names in Settings to see their unread counts.");
      if (err) list.insertAdjacentHTML("beforeend", `<p class="pm error">${esc(err)}</p>`);
    }
    el.querySelectorAll("[data-p]").forEach(b => b.onclick = async () => {
      if (env.preview) return;
      b.disabled = true;
      try { await Feed.invoke("slack_status", { preset: b.dataset.p, minutes: o.minutes || 60 }); await load(true); }
      catch (e) { err = String(e.message || e); draw(); }
      b.disabled = false;
    });
    let wait = 0;
    async function load(fresh) {
      try { d = await Feed.invoke("slack_summary", { fresh: !!fresh }); err = ""; } catch (e) { err = String(e.message || e); }
      draw();
    }
    draw(); load(false);
    env.every(15000, () => { wait += 15; if ((d && d.state === "no_token") || wait >= 120) { wait = 0; load(d && d.state === "no_token"); } });
  },
};
