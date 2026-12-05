/* Stream: OBS scene switcher with thumbnails, LIVE / REC state, uptime, bitrate and dropped
 * frames, start / stop buttons, plus Twitch viewers and chat.
 * OBS: obs-websocket v5 (built into OBS 28+, Tools › WebSocket Server Settings). The page
 * talks to it directly; Rust only answers the password challenge (obs_auth).
 * Twitch chat is read anonymously over Twitch's IRC socket; viewers need a Twitch app.
 */
Widgets.stream = {
  name: "Stream",
  description: "OBS scenes with thumbnails, LIVE and REC, bitrate, dropped frames, Twitch viewers and chat.",
  icon: "broadcast",
  defaultWidth: 640, minWidth: 440, maxWidth: 1400,
  defaultEnabled: false,
  options: [
    { key: "obsNote", type: "note", html: "In OBS open <b>Tools › WebSocket Server Settings</b>, tick <b>Enable WebSocket server</b>, and copy the port and password here." },
    { key: "obsHost", label: "OBS address", type: "text", default: "localhost:4455", help: "host:port of the OBS WebSocket server. Use localhost when OBS runs on this PC." },
    { key: "obsPassword", label: "OBS password", type: "secret", secret: "obs_password", help: "Stored in the Windows Credential Manager, never in the settings file." },
    { key: "thumbs", label: "Scene thumbnails", type: "toggle", default: true },
    { key: "twitchChannel", label: "Twitch channel", type: "text", default: "", help: "Your channel name, for chat and viewer count. Leave empty to hide both." },
    { key: "chat", label: "Show chat", type: "toggle", default: true },
    { key: "twitchNote", type: "note", html: "<b>Viewer count</b> needs a free Twitch app: on <b>dev.twitch.tv/console</b> register an application (redirect <code>http://localhost</code>, category <i>Application Integration</i>), then paste its Client ID and a new Client Secret below. Chat works without it." },
    { key: "twitchClientId", label: "Twitch Client ID", type: "text", default: "" },
    { key: "twitchSecret", label: "Twitch Client Secret", type: "secret", secret: "twitch_client_secret", help: "Stored in the Windows Credential Manager." },
  ],

  mount(el, o, env) {
    el.classList.add("obsw");
    el.innerHTML = `<div class="label"><span class="dot"></span>Stream<span class="badges"><b class="bdg live">LIVE</b><b class="bdg rec">REC</b></span><span class="up mono"></span></div>
      <div class="obsbody"></div>`;
    const body = el.querySelector(".obsbody");
    const q = s => el.querySelector(s);
    let ws = null, closed = false, authFail = false, retry = 1000, reqId = 0, pending = {}, timers = [], demo = false;
    let st = { conn: "connecting", msg: "", scenes: [], current: "", stream: {}, rec: {}, kbps: null, drop: null, thumbs: {}, viewers: null, chat: [] };
    let lastBytes = null, armed = null, thumbI = 0;

    const empty = (t, p) => `<div class="empty-state"><b>${esc(t)}</b><p>${esc(p)}</p></div>`;
    const tc = ms => { const s = Math.floor((ms || 0) / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

    function layout() {
      body.innerHTML = `<div class="scenes"></div>
        <div class="obsstats">
          <div class="chip"><div class="k">Bitrate</div><div class="v kb">--</div></div>
          <div class="chip"><div class="k">Dropped</div><div class="v dr">--</div></div>
          <div class="chip"><div class="k">Viewers</div><div class="v vw">--</div></div>
        </div>
        <div class="obsctl"><button class="btn obtn" data-a="stream">Go live</button><button class="btn obtn" data-a="rec">Record</button></div>
        ${o.chat && (o.twitchChannel || demo) ? `<div class="chat"></div>` : ""}`;
      body.querySelectorAll("[data-a]").forEach(b => b.onclick = () => act(b.dataset.a, b));
    }

    function draw() {
      if (st.conn !== "ready") {
        q(".badges").style.display = "none"; q(".up").textContent = "";
        body.innerHTML = st.conn === "connecting" ? empty("Connecting to OBS…", `Looking for OBS at ${o.obsHost}.`)
          : st.conn === "preview" ? empty("Stream", "Connects to OBS on the dashboard.")
          : empty("OBS not connected", st.msg || "Open OBS and turn on its WebSocket server.");
        return;
      }
      if (!q(".scenes")) layout();
      q(".badges").style.display = "";
      q(".bdg.live").classList.toggle("on", !!st.stream.outputActive);
      q(".bdg.rec").classList.toggle("on", !!st.rec.outputActive);
      q(".up").textContent = st.stream.outputActive ? tc(st.stream.outputDuration) : st.rec.outputActive ? tc(st.rec.outputDuration) : "";
      q(".scenes").innerHTML = st.scenes.slice(0, 8).map(n => `<button type="button" class="scene ${n === st.current ? "on" : ""}" data-s="${esc(n)}">
        ${o.thumbs && st.thumbs[n] ? `<img src="${esc(st.thumbs[n])}" alt="">` : `<i></i>`}<span>${esc(n)}</span></button>`).join("");
      q(".scenes").querySelectorAll("[data-s]").forEach(b => b.onclick = () => { if (!env.preview) req("SetCurrentProgramScene", { sceneName: b.dataset.s }); });
      q(".kb").innerHTML = st.kbps == null ? "--" : `${st.kbps >= 1000 ? (st.kbps / 1000).toFixed(1) : Math.round(st.kbps)} <small>${st.kbps >= 1000 ? "Mb/s" : "kb/s"}</small>`;
      q(".dr").innerHTML = st.drop == null ? "--" : `${st.drop.toFixed(1)} <small>%</small>`;
      q(".dr").classList.toggle("warn", (st.drop || 0) > 1);
      q(".vw").textContent = st.viewers == null ? "--" : st.viewers.toLocaleString("en-GB");
      const sb = q('[data-a="stream"]'), rb = q('[data-a="rec"]');
      sb.textContent = armed === "stream" ? "Tap again" : st.stream.outputActive ? "End stream" : "Go live";
      sb.classList.toggle("on", !!st.stream.outputActive);
      rb.textContent = armed === "rec" ? "Tap again" : st.rec.outputActive ? "Stop recording" : "Record";
      rb.classList.toggle("on", !!st.rec.outputActive);
      const ch = q(".chat");
      if (ch) ch.innerHTML = st.chat.slice(-6).map(m => `<div class="cm"><b style="color:${esc(m.color || "var(--primary)")}">${esc(m.user)}</b> ${esc(m.text)}</div>`).join("") || `<div class="cm muted">Chat is quiet.</div>`;
    }

    // Start / stop need two taps within 3 s, so a brushed screen never ends a stream.
    function act(a, b) {
      if (env.preview) return;
      if (armed !== a) { armed = a; draw(); setTimeout(() => { if (armed === a) { armed = null; draw(); } }, 3000); return; }
      armed = null;
      if (demo) { (a === "stream" ? st.stream : st.rec).outputActive = !(a === "stream" ? st.stream : st.rec).outputActive; return draw(); }
      req(a === "stream" ? "ToggleStream" : "ToggleRecord").then(poll);
    }

    function req(requestType, requestData) {
      if (!ws || ws.readyState !== 1) return Promise.reject(new Error("not connected"));
      const requestId = String(++reqId);
      ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
      return new Promise((res, rej) => { pending[requestId] = { res, rej }; setTimeout(() => { if (pending[requestId]) { delete pending[requestId]; rej(new Error("timeout")); } }, 5000); });
    }

    async function poll() {
      try {
        const [s, r] = await Promise.all([req("GetStreamStatus"), req("GetRecordStatus")]);
        st.stream = s; st.rec = r;
        if (s.outputActive && lastBytes) {
          const dt = (Date.now() - lastBytes.t) / 1000;
          if (dt > 0) st.kbps = Math.max(0, (s.outputBytes - lastBytes.b) * 8 / 1000 / dt);
        } else if (!s.outputActive) st.kbps = null;
        lastBytes = s.outputActive ? { t: Date.now(), b: s.outputBytes } : null;
        st.drop = s.outputActive && s.outputTotalFrames ? s.outputSkippedFrames / s.outputTotalFrames * 100 : null;
        draw();
      } catch (e) { /* the socket handler reconnects */ }
    }
    async function loadScenes() {
      try {
        const r = await req("GetSceneList");
        st.scenes = r.scenes.slice().sort((a, b) => b.sceneIndex - a.sceneIndex).map(x => x.sceneName);   // OBS lists them bottom-up
        st.current = r.currentProgramSceneName; draw();
      } catch (e) { /* ignore */ }
    }
    // One thumbnail every 2 s: the live scene every other time, the rest in turn.
    async function thumb() {
      if (!o.thumbs || !st.scenes.length) return;
      const name = thumbI++ % 2 === 0 ? st.current : st.scenes[(thumbI >> 1) % st.scenes.length];
      try { st.thumbs[name] = (await req("GetSourceScreenshot", { sourceName: name, imageFormat: "jpg", imageWidth: 240, imageCompressionQuality: 55 })).imageData; draw(); }
      catch (e) { /* scene may be gone */ }
    }

    function connect() {
      if (closed) return;
      st.conn = st.conn === "ready" ? "connecting" : st.conn;
      const host = String(o.obsHost || "localhost:4455").replace(/^wss?:\/\//, "");
      try { ws = new WebSocket(`ws://${host}`, "obswebsocket.json"); } catch (e) { st.conn = "error"; st.msg = "The OBS address is not valid."; return draw(); }
      ws.onmessage = async ev => {
        const m = JSON.parse(ev.data);
        if (m.op === 0) {   // Hello
          let authentication;
          if (m.d.authentication) {
            try { authentication = await Feed.invoke("obs_auth", { salt: m.d.authentication.salt, challenge: m.d.authentication.challenge }); }
            catch (e) { st.conn = "error"; st.msg = String(e.message || e); authFail = true; ws.close(); return draw(); }
          }
          ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, authentication, eventSubscriptions: 1 | 4 | 64 } }));   // General, Scenes, Outputs
        } else if (m.op === 2) {   // Identified
          st.conn = "ready"; retry = 1000; layout(); loadScenes(); poll();
        } else if (m.op === 7) {
          const p = pending[m.d.requestId]; if (!p) return; delete pending[m.d.requestId];
          m.d.requestStatus.result ? p.res(m.d.responseData || {}) : p.rej(new Error(m.d.requestStatus.comment || "OBS error"));
        } else if (m.op === 5) {
          const t = m.d.eventType;
          if (t === "CurrentProgramSceneChanged") { st.current = m.d.eventData.sceneName; draw(); }
          else if (t === "SceneListChanged" || t === "SceneNameChanged" || t === "SceneCreated" || t === "SceneRemoved") loadScenes();
          else if (t === "StreamStateChanged" || t === "RecordStateChanged") poll();
        }
      };
      ws.onclose = e => {
        ws = null;
        Object.values(pending).forEach(p => p.rej(new Error("closed"))); pending = {};
        if (closed) return;
        // Password missing or wrong: try again every 15 s, so a newly saved password is picked up.
        if (e.code === 4009 || authFail) {
          if (e.code === 4009) { st.conn = "error"; st.msg = "OBS rejected the password. Check it in Settings › Stream."; }
          authFail = false; draw(); return setTimeout(connect, 15000);
        }
        if (!Feed.isApp && !demo) return startDemo();
        st.conn = "error"; st.msg = `Cannot reach OBS at ${o.obsHost}. Is OBS open with its WebSocket server on?`; draw();
        setTimeout(connect, retry); retry = Math.min(30000, retry * 2);
      };
    }

    // Browser preview with no OBS running: show what it looks like.
    function startDemo() {
      demo = true; st.conn = "ready";
      const shot = (h1, h2) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><defs><linearGradient id="g"><stop offset="0" stop-color="${h1}"/><stop offset="1" stop-color="${h2}"/></linearGradient></defs><rect width="160" height="90" fill="url(#g)"/><rect x="96" y="44" width="56" height="38" rx="4" fill="#000" opacity=".35"/></svg>`);
      st.scenes = ["Starting soon", "Gameplay", "Just chatting", "BRB", "Ending"];
      st.current = "Gameplay";
      st.thumbs = Object.fromEntries(st.scenes.map((n, i) => [n, shot(["#1b1640", "#0f3d2e", "#3d1630", "#222", "#16203d"][i], ["#7a5cff", "#3ee6a0", "#ff8fc7", "#555", "#5ab8ff"][i])]));
      st.stream = { outputActive: true, outputDuration: 5025000 }; st.rec = { outputActive: false };
      st.viewers = 184; st.kbps = 6020; st.drop = 0.2;
      st.chat = [{ user: "maya", text: "that clutch was unreal", color: "#ff8fc7" }, { user: "jonno", text: "gg", color: "#5ab8ff" }, { user: "Pixel", text: "what keyboard is that?", color: "#c6f36b" }];
      layout(); draw();
      timers.push(setInterval(() => {
        if (st.stream.outputActive) st.stream.outputDuration += 1000;
        st.kbps = 5800 + Math.random() * 500; st.viewers += Math.round((Math.random() - .45) * 3);
        draw();
      }, 1000));
      body.addEventListener("click", e => { const s = e.target.closest("[data-s]"); if (s) { st.current = s.dataset.s; draw(); } });
    }

    // Twitch chat over the anonymous IRC socket (read-only, no account needed).
    let irc = null;
    function chat() {
      const ch = String(o.twitchChannel || "").trim().toLowerCase().replace(/^#/, "");
      if (!o.chat || !ch || closed) return;
      irc = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      irc.onopen = () => { irc.send("CAP REQ :twitch.tv/tags"); irc.send("PASS SCHMOOPIIE"); irc.send(`NICK justinfan${Math.floor(Math.random() * 80000 + 1000)}`); irc.send(`JOIN #${ch}`); };
      irc.onmessage = e => {
        for (const line of e.data.split("\r\n")) {
          if (line.startsWith("PING")) { irc.send("PONG :tmi.twitch.tv"); continue; }
          const m = line.match(/^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\S+ :(.*)$/);
          if (!m) continue;
          const tags = Object.fromEntries((m[1] || "").split(";").map(t => t.split("=")));
          st.chat.push({ user: tags["display-name"] || m[2], color: /^#[0-9a-f]{6}$/i.test(tags.color || "") ? tags.color : "", text: m[3].slice(0, 200) });
          if (st.chat.length > 30) st.chat.shift();
        }
        if (st.conn === "ready") draw();
      };
      irc.onclose = () => { irc = null; if (!closed) setTimeout(chat, 10000); };
    }

    async function viewers() {
      if (!Feed.isApp || !o.twitchChannel) return;
      try { const r = await Feed.invoke("twitch_stream"); st.viewers = r.state === "live" ? r.viewers : null; if (st.conn === "ready") draw(); }
      catch (e) { /* keep the last value */ }
    }

    if (env.preview) { st.conn = "preview"; draw(); return; }
    draw();
    connect(); chat(); viewers();
    env.every(2000, () => { if (!demo && st.conn === "ready") { poll(); thumb(); } });
    env.every(60000, viewers);
    return () => { closed = true; timers.forEach(clearInterval); if (ws) ws.close(); if (irc) irc.close(); };
  },
};
