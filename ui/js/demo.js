/* Demo data for the browser preview only (never loaded in the app's data path: Feed uses it
 * only when window.__TAURI__ is missing). Payloads match the Rust shapes exactly.
 * ?demo=empty plays the "nothing set up / no data" payloads instead.
 */
window.Demo = (() => {
  if (window.__TAURI__) return null;
  const empty = new URLSearchParams(location.search).get("demo") === "empty";
  const walk = (v, lo, hi, s) => Math.max(lo, Math.min(hi, v + (Math.random() - .5) * s));
  const loops = {};
  const every = (name, ms, fn, cb) => { cb(fn()); loops[name] = setInterval(() => cb(fn()), ms); };

  const art = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fc7"/><stop offset=".55" stop-color="#7a5cff"/><stop offset="1" stop-color="#1b1640"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="140" cy="62" r="26" fill="#ffe3f1" opacity=".85"/><path d="M0 150 Q50 110 100 140 T200 125 V200 H0Z" fill="#120f24" opacity=".7"/></svg>`);

  let cpu = 34, gpu = 71, ram = 18.4, down = 2.2e6, up = 3e5, ping = 14, pos = 72, playing = true, vol = 0.62;
  let idleSince = Date.now();
  ["pointerdown", "pointermove", "keydown", "wheel"].forEach(t => addEventListener(t, () => { idleSince = Date.now(); }, { passive: true }));
  let discord = { mute: false, deaf: false };
  const callStart = Date.now() - 754000;
  let call = { micMuted: false, cam: true }, blocking = "enabled", blockUntil = 0, slackStatus = { text: "", emoji: "" };
  const lights = [
    { vendor: "hue", id: "1", name: "Living room", on: true, bri: 72, color: true },
    { vendor: "hue", id: "2", name: "Desk", on: true, bri: 100, color: true },
    { vendor: "nanoleaf", id: "panels", name: "Shapes", on: false, bri: 40, color: true },
    { vendor: "lifx", id: "id:d073d5", name: "Bedroom lamp", on: false, bri: 30, color: true },
    { vendor: "govee", id: "H6159|AA:BB", name: "TV backlight", on: null, bri: null, color: true },
  ];

  const FEEDS = {
    "feed:system": cb => every("system", 1000, () => {
      cpu = walk(cpu, 8, 95, 14); gpu = walk(gpu, 40, 99, 10); ram = walk(ram, 14, 26, 0.6);
      return empty
        ? { cpu, cpuTemp: null, gpu: null, gpuTemp: null, gpuPower: null, gpuName: null, ramUsed: ram * 2 ** 30, ramTotal: 32 * 2 ** 30, fps: null }
        : { cpu, cpuTemp: 42 + cpu * 0.35, gpu, gpuTemp: 48 + gpu * 0.25, gpuPower: 180 + gpu * 2, gpuName: "NVIDIA GeForce RTX 4080", ramUsed: ram * 2 ** 30, ramTotal: 32 * 2 ** 30, fps: Math.round(130 + Math.random() * 30) };
    }, cb),
    "feed:network": cb => every("network", 1000, () => {
      down = Math.max(4e4, walk(down, 4e4, 9e6, 2.4e6)); up = Math.max(1e4, walk(up, 1e4, 1.5e6, 3e5)); ping = walk(ping, 9, 40, 6);
      return { down, up, ping: empty ? null : ping, pingHost: "1.1.1.1" };
    }, cb),
    "feed:idle": cb => every("idle", 1000, () => Math.floor((Date.now() - idleSince) / 1000), cb),
    "feed:media": cb => every("media", 1000, () => {
      if (empty) return { available: false, title: "", artist: "", album: "", source: "", playing: false, position: 0, duration: 0, volume: 0.5, artKey: "" };
      if (playing) pos = (pos + 1) % 238;
      return { available: true, title: "Midnight Runway", artist: "Neon Atlas", album: "Night Shift", source: "Spotify", playing, position: pos, duration: 238, volume: vol, artKey: "demo", art };
    }, cb),
    "feed:call": cb => every("call", 1000, () => empty ? { supported: true, active: false, app: "", since: 0, camInUse: false, micMuted: false, canCamera: false, canLeave: false, canAppMute: false }
      : { supported: true, active: true, app: "Teams", since: callStart, camInUse: call.cam, micMuted: call.micMuted, canCamera: true, canLeave: true, canAppMute: true }, cb),
    "feed:update": cb => cb(new URLSearchParams(location.search).get("demo") === "update" ? { state: "ready", current: "0.1.0", version: "0.2.0", notes: "" } : { state: "none", current: "0.1.0" }),
    "feed:discord": cb => {
      if (empty) return cb({ state: "setup", message: "Add your Discord Client ID and Client Secret in Settings." });
      const people = [["1", "you", false], ["2", "maya", false], ["3", "jonno", true], ["4", "Pixel", false], ["5", "dee", false]];
      every("discord", 900, () => ({
        state: "ready", channel: "Squad · Ranked", mute: discord.mute, deaf: discord.deaf,
        members: people.map(([id, name, muted]) => ({ id, name, avatar: null, muted: id === "1" ? discord.mute : muted, deafened: id === "1" && discord.deaf, speaking: !muted && Math.random() < 0.35 })),
      }), cb);
      Demo._discord = cb;
    },
  };

  const now = Date.now(), iso = m => new Date(now - m * 60000).toISOString();
  const day = Array.from({ length: 371 }, (_, i) => { const r = Math.sin(i * 12.9898) * 43758.5453 % 1; return Math.max(0, Math.round((Math.abs(r) * 9) - (i % 7 === 0 ? 4 : 1))); });
  const INVOKE = {
    github_summary: () => empty ? { state: "no_token" } : {
      state: "ok", login: "octocat",
      review: [{ title: "Add rainfall nowcast to clock widget", number: 42, repo: "byalex33/openedge", url: "https://github.com/byalex33/openedge", draft: false, updated: iso(25) },
        { title: "Fix tray menu on second monitor", number: 17, repo: "friend/tray-kit", url: "https://github.com/", draft: false, updated: iso(190) }],
      mine: [{ title: "Discord voice widget", number: 44, repo: "byalex33/openedge", url: "https://github.com/byalex33/openedge", draft: true, updated: iso(12) }],
      notifications: [
        { id: "101", title: "CI failed on main: Build Windows installer", type: "CheckSuite", repo: "byalex33/openedge", reason: "ci_activity", updated: iso(8) },
        { id: "102", title: "Support for 2560x720 at 125%?", type: "Issue", repo: "byalex33/openedge", reason: "mention", updated: iso(55) },
        { id: "103", title: "v0.3.0", type: "Release", repo: "tauri-apps/tauri", reason: "subscribed", updated: iso(300) },
        { id: "104", title: "Review requested: tray-kit#17", type: "PullRequest", repo: "friend/tray-kit", reason: "review_requested", updated: iso(190) }],
      ci: [{ repo: "byalex33/openedge", status: "completed", conclusion: "success", workflow: "Build Windows installer", branch: "main", url: "https://github.com/byalex33/openedge/actions", updated: iso(20), stars: 128, forks: 9, issues: 4 },
        { repo: "friend/tray-kit", status: "in_progress", conclusion: null, workflow: "CI", branch: "fix-tray", url: "https://github.com/", updated: iso(3), stars: 41, forks: 3, issues: 2 }],
      calendar: { total: day.reduce((a, b) => a + b, 0), days: day },
    },
    github_mark_read: () => null,
    ai_usage: () => ({
      providers: empty
        ? [{ id: "claude", name: "Claude Code", status: "missing", message: "Sign in with the claude CLI on this PC." }, { id: "codex", name: "Codex", status: "missing", message: "Sign in with the codex CLI on this PC." }]
        : [{ id: "claude", name: "Claude Code", plan: "max", status: "ok", windows: [{ label: "Session · 5 h", used: 38, resetsAt: now + 2.6 * 3600e3 }, { label: "Week", used: 61, resetsAt: now + 3.2 * 86400e3 }, { label: "Week · Opus", used: 22, resetsAt: now + 3.2 * 86400e3 }] },
          { id: "codex", name: "Codex", plan: "plus", status: "ok", windows: [{ label: "Session · 5 h", used: 84, resetsAt: now + 41 * 60e3 }, { label: "Week", used: 47, resetsAt: now + 5.1 * 86400e3 }] }],
    }),
    media_control: ({ action, value }) => {
      if (action === "playpause") playing = !playing;
      if (action === "next" || action === "prev") pos = 0;
      if (action === "volume") vol = value;
      return null;
    },
    discord_set: ({ mute, deaf }) => { if (mute != null) discord.mute = mute; if (deaf != null) discord.deaf = deaf; return null; },
    app_version: () => "0.1.0",
    update_check: () => ({ state: "none", current: "0.1.0" }),
    update_install: () => { throw new Error("updates need the openedge app"); },
    obs_auth: () => { throw new Error("OBS asks for a password: that needs the openedge app"); },
    twitch_stream: () => ({ state: "live", viewers: 184 }),
    pihole_summary: () => {
      if (empty) return { state: "setup" };
      if (blocking === "disabled" && Date.now() > blockUntil) blocking = "enabled";
      return { state: "ok", version: 6, total: 48213, blocked: 9120, percent: 18.9, domains: 162874, clients: 14, blocking, timer: blocking === "disabled" ? Math.round((blockUntil - Date.now()) / 1000) : null,
        top: [{ domain: "telemetry.example-tv.com", count: 1842 }, { domain: "ads.tracker.net", count: 921 }, { domain: "metrics.app-cdn.io", count: 604 }, { domain: "pixel.adnet.com", count: 377 }] };
    },
    pihole_blocking: ({ enable, seconds }) => { blocking = enable ? "enabled" : "disabled"; blockUntil = Date.now() + (seconds || 300) * 1000; return {}; },
    slack_summary: () => empty ? { state: "no_token" } : { state: "ok", team: "Studio", user: "you", snooze: slackStatus.emoji === ":headphones:", status: slackStatus,
      channels: [{ id: "C1", name: "#general", unread: 3, mention: false }, { id: "C2", name: "#design", unread: 12, mention: true }, { id: "C3", name: "#releases", unread: 0 }, { id: "D1", name: "Direct message", unread: 1, mention: false }] },
    slack_status: ({ preset }) => { slackStatus = { focus: { text: "Focusing", emoji: ":headphones:" }, lunch: { text: "Lunch", emoji: ":sandwich:" }, call: { text: "In a call", emoji: ":telephone_receiver:" } }[preset] || { text: "", emoji: "" }; return null; },
    lights_list: () => empty ? { lights: [], scenes: [], errors: [], setup: true } : { lights, setup: false, errors: [],
      scenes: [{ vendor: "hue", id: "1:a", name: "Relax" }, { vendor: "hue", id: "1:b", name: "Concentrate" }, { vendor: "hue", id: "1:c", name: "Nightlight" }, { vendor: "nanoleaf", id: "Northern Lights", name: "Northern Lights" }, { vendor: "lifx", id: "s1", name: "Movie" }] },
    lights_set: ({ id, on, bri }) => { const l = lights.find(x => x.id === id); if (l) { if (on != null) l.on = on; if (bri != null) { l.bri = bri; l.on = true; } } return null; },
    lights_scene: () => null,
    lights_pair: () => { throw new Error("Pairing needs the openedge app"); },
    lights_unpair: () => "Removed.",
    call_control: ({ action }) => { if (action === "mute_system") call.micMuted = !call.micMuted; if (action === "camera") call.cam = !call.cam; return null; },
    secret_has: ({ name }) => localStorage.getItem("openedge-demo-secret-" + name) === "1",
    secret_set: ({ name, value }) => { value ? localStorage.setItem("openedge-demo-secret-" + name, "1") : localStorage.removeItem("openedge-demo-secret-" + name); return null; },
    secret_clear: ({ name }) => { localStorage.removeItem("openedge-demo-secret-" + name); return null; },
  };

  return {
    feed: (name, cb) => FEEDS[name] && FEEDS[name](cb),
    invoke: async (cmd, args) => {
      if (!INVOKE[cmd]) throw new Error(`${cmd} needs the openedge app`);
      return INVOKE[cmd](args || {});
    },
  };
})();
