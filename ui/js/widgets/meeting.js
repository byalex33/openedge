/* Meeting controls: appears when a call starts (a call app is using the microphone), with a
 * big mute button, camera and leave where the app has a shortcut for them, a call timer,
 * and your next meeting from the Calendar widget's links.
 * Data: feed:call (Rust, Windows only). Mute can be the system microphone (works with every
 * app, but the call app does not show it as muted) or the app's own shortcut.
 */
Widgets.meeting = {
  name: "Meeting controls",
  description: "Shows during calls: big mute, camera and leave buttons, call timer and the next meeting.",
  icon: "phone",
  defaultWidth: 420, minWidth: 320, maxWidth: 800,
  defaultEnabled: false,
  options: [
    { key: "onlyInCalls", label: "Only show during calls", type: "toggle", default: true, help: "The panel stays hidden, and the other widgets use its space, until a call starts." },
    { key: "muteWith", label: "Mute button", type: "select", choices: [["system", "System mic"], ["app", "Call app"]], default: "system",
      help: "System mic mutes your microphone in Windows: it works with every app, but the app still shows you unmuted. Call app sends the app's own shortcut (Zoom, Teams, Webex, Google Meet), which briefly brings its window to the front." },
    { key: "how", type: "note", html: "openedge sees a call when Zoom, Teams, Webex, Slack, Skype or a browser uses your microphone (Discord has its own widget). Leave needs two taps. Camera and leave buttons use the app's keyboard shortcuts: Zoom (Alt+V, Alt+Q, then confirm on your main screen), Teams (Ctrl+Shift+O, Ctrl+Shift+H), Webex and Google Meet (camera only). Next meeting comes from the Calendar widget's links." },
  ],

  mount(el, o, env) {
    el.classList.add("meetw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Meeting<span class="capp"></span><span class="ctime mono"></span></div><div class="mbody"></div><div class="mnext"></div>`;
    const body = el.querySelector(".mbody"), q = s => el.querySelector(s);
    let call = null, next = null, busy = false, appMuted = false, armed = false, sig = "";

    const btn = (k, label, icon, on, extra = "") => `<button type="button" class="btn mbtn ${on ? "on" : ""} ${extra}" data-k="${k}">${icon}<span>${label}</span></button>`;
    const I = {
      mic: `<svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="slash" d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      cam: `<svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="3"/><path d="M16 10l6-3v10l-6-3z"/><path class="slash" d="M3 3l18 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      leave: `<svg viewBox="0 0 24 24"><path d="M3 15c5-5 13-5 18 0l-2.5 2.5-3.5-1.5v-2.5a10 10 0 0 0-6 0V16l-3.5 1.5z"/></svg>`,
    };

    function draw() {
      const c = call || {};
      if (env.setVisible) env.setVisible(!o.onlyInCalls || !!c.active || env.preview);
      q(".capp").textContent = c.active ? c.app : "";
      if (!c.supported && Feed.isApp) { body.innerHTML = `<div class="empty-state"><b>Windows only</b><p>Call detection reads which app uses the microphone in Windows.</p></div>`; return drawNext(); }
      if (!c.active) {
        q(".ctime").textContent = "";
        body.innerHTML = `<div class="empty-state"><b>No call</b><p>Join a call in Zoom, Teams, Meet or another app and the controls show up here.</p></div>`;
        return drawNext();
      }
      const muted = o.muteWith === "app" && c.canAppMute ? appMuted : !!c.micMuted;
      body.innerHTML = `${btn("mute", muted ? "Unmute" : "Mute", I.mic, muted, "big")}
        <div class="mrow">${c.canCamera ? btn("camera", c.camInUse ? "Camera off" : "Camera on", I.cam, !c.camInUse) : ""}${c.canLeave ? btn("leave", armed ? "Tap again" : "Leave", I.leave, false, "danger") : ""}</div>
        <div class="mhint">${o.muteWith === "app" && c.canAppMute ? `Mute uses ${esc(c.app)}'s shortcut.` : "Mute is the Windows microphone mute."}</div>`;
      body.querySelectorAll("[data-k]").forEach(b => b.onclick = () => act(b.dataset.k));
      tick();
      drawNext();
    }
    function tick() { if (call && call.active && call.since) q(".ctime").textContent = Feed.fmt.dur((Date.now() - call.since) / 1000).replace(/^(\d+):/, (m, mm) => mm >= 60 ? `${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, "0")}:` : m); }
    function drawNext() {
      q(".mnext").innerHTML = next ? `<div class="item"><span class="pip" style="background:${next.color}"></span><div class="grow"><div class="t1">${esc(next.summary || "Meeting")}</div><div class="t2">Next · ${next.start.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}${next.start > Date.now() ? ` · in ${Feed.fmt.until(+next.start)}` : " · now"}</div></div></div>` : "";
    }

    async function act(k) {
      if (env.preview || busy || !call) return;
      // Leave needs a second tap within 3 s (Teams hangs up at once).
      if (k === "leave" && !armed) { armed = true; draw(); setTimeout(() => { if (armed) { armed = false; draw(); } }, 3000); return; }
      if (k === "leave") armed = false;
      busy = true;
      try {
        if (k === "mute" && !(o.muteWith === "app" && call.canAppMute)) await Feed.invoke("call_control", { action: "mute_system", app: call.app });
        else { await Feed.invoke("call_control", { action: k, app: call.app }); if (k === "mute") { appMuted = !appMuted; draw(); } }
      } catch (e) { q(".mhint") && (q(".mhint").textContent = String(e.message || e)); }
      busy = false;
    }

    // Next meeting from the Calendar widget's iCal links (shared, cached fetch).
    async function loadNext() {
      if (!window.ICS) return;
      const s = await Store.load().catch(() => null), urls = String(((s && s.widgets.calendar) || {}).icsUrls || "").split(/\s+/).map(u => u.replace(/^webcal:/i, "https:")).filter(u => /^https:\/\//i.test(u));
      const from = new Date(Date.now() - 30 * 60e3), to = new Date(Date.now() + 2 * 864e5), all = [];
      await Promise.all(urls.map(async (u, i) => { try { ICS.parse(await Feed.text(u, { ttl: 600 }), ["var(--primary)", "var(--chart-4)", "var(--chart-3)"][i % 3]).forEach(e => all.push(...ICS.expand(e, from, to))); } catch (e) { /* skip */ } }));
      next = all.filter(e => !e.allDay && +e.start > Date.now() - 10 * 60e3).sort((a, b) => a.start - b.start)[0] || null;
      drawNext();
    }

    // Rebuild the buttons only when something they show changes: a button replaced between
    // press and release would lose the tap.
    env.on("feed:call", c => {
      call = c || {};
      if (!call.active) appMuted = false;
      const k = JSON.stringify([call.supported, call.active, call.app, call.micMuted, call.camInUse, call.canCamera, call.canLeave, call.canAppMute]);
      if (k !== sig) { sig = k; draw(); }
    });
    env.every(1000, tick);
    env.every(5 * 60e3, loadNext);
    loadNext();
    if (!call) draw();
  },
};
