# openedge

A fast, config-driven touch dashboard for the **Corsair XENEON EDGE** (14.5", 2560×720). No iCUE needed.

![Dashboard](docs/dashboard.png)

Built with [Tauri 2](https://tauri.app): a small Rust app that opens one borderless window on the Edge and a normal settings window on your main screen. The UI is plain HTML, CSS and JS with no build step.

## Widgets

| Widget | What it shows | Data |
| --- | --- | --- |
| **Overhead** | Radar of aircraft near home with type-accurate icons (A380 to F-35), routes, a faint OpenStreetMap outline and a details list. | adsb.lol or adsb.fi, Overpass |
| **System** | CPU and GPU load and temperature, load history, RAM and GPU power. | Windows, NVIDIA NVML, LibreHardwareMonitor |
| **Now playing** | Album art, track, progress, big touch controls and the master volume. | Windows media session |
| **Clock & weather** | Digital, analog or both; weather, the next hours, "rain in N min", and a rain radar on the back. | Open-Meteo, RainViewer |
| **Calendar** | Your next events from Google or Outlook iCal links. | iCal |
| **Network** | Ping, live download and upload speed, one-minute graph. | this PC |
| **Discord voice** | Who is in your voice channel, who is talking, mute and deafen. | Discord desktop app (local RPC) |
| **GitHub** | Activity (reviews, your PRs, CI), Inbox (notifications, mark done), Stats (contributions, stars). | GitHub API |
| **AI usage** | Claude Code and Codex session and weekly limits, with reset times. | the claude and codex CLI sign-ins |
| **Motorsport** | Next F1 weekend in your time zone with countdown and circuit weather, standings, live order during sessions, other series from iCal. | Jolpica, OpenF1, Open-Meteo |

![More widgets](docs/widgets-more.png)

Each widget can be switched on or off, reordered and resized. Each one has its own options. When a source is missing, a widget says what to set up instead of showing made-up data.

**Ambient mode** (Settings › Display): after a set number of minutes with no keyboard, mouse or touch input on the PC, the Edge shows a big clock or the rain radar. The first tap only wakes it. It does not change the screen's hardware brightness.

![Ambient mode](docs/ambient.png)

## Settings

![Settings](docs/settings.png)

Open Settings from the tray icon, by launching the app a second time, or by pressing and holding anywhere on the dashboard for about a second and tapping the gear.

- **Layout**: a live preview of the Edge. Drag rows (or use the arrows) to reorder, use the switch to show or hide a widget, and the slider to set its width.
- **Widget pages**: options for each widget, such as home location and range for the radar, 12 or 24 hour clock, °C or °F, and calendar links.
- **Display**: which monitor to use (Auto finds the Edge by its shape), start with Windows, hide the cursor, theme, accent colour, panel gap, a night dim schedule and ambient mode.
- **Tokens** (GitHub token, Discord client secret) are saved in the Windows Credential Manager, never in the settings file.

Changes save straight away and the dashboard updates live. Settings are stored as JSON in `%APPDATA%\dev.openedge.app\settings.json`.

## Setting up the data sources

- **Temperatures and AMD/Intel GPUs:** run [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) and turn on *Options › Remote Web Server* (port 8085). CPU load, RAM and NVIDIA GPU load work without it.
- **Discord voice:** Discord only lets its local voice API talk to apps you made and test yourself.
  1. Make a *New Application* at [discord.com/developers/applications](https://discord.com/developers/applications).
  2. In *OAuth2*, add the redirect `http://localhost`.
  3. In *App Testers*, add your own account and accept the invite.
  4. Paste the Client ID and Client Secret in Settings › Discord voice, and keep the Discord app open. Discord asks you to authorize once.
- **GitHub:** make a classic personal access token with the `repo` (or `public_repo`) and `notifications` scopes and paste it in Settings › GitHub.
- **AI usage:** sign in once with the `claude` and `codex` command-line tools on the same PC. openedge reads their saved sign-ins and never refreshes or changes them. These usage endpoints are not public APIs and can change without notice.
- **Calendar and other motorsport series:** paste private or public iCal links.

## Install

Download the latest installer from the **Actions** tab (artifact `openedge-windows`) or from Releases, then run the `.exe` or `.msi`.

## Build from source

You need [Rust](https://rustup.rs), [Node.js](https://nodejs.org) and, on Windows, the [Tauri prerequisites](https://tauri.app/start/prerequisites/) (WebView2 ships with Windows 11).

```bash
npm install
npm run dev      # run the app with live reload
npm run build    # make the Windows installers in src-tauri/target/release/bundle
```

To work on the UI in a normal browser, without Rust:

```bash
npm run preview  # then open http://localhost:8765 and http://localhost:8765/settings.html
```

In the browser the settings are kept in `localStorage`, the two tabs stay in sync, and the live feeds play demo data. Add `?demo=empty` to the dashboard URL to see the empty states.

## Project layout

```
ui/                    front end (served as-is)
  index.html           the dashboard
  settings.html        the settings window
  css/                 Mint theme tokens, dashboard and settings styles
  js/store.js          settings store and widget registry
  js/data.js           Feed: live events, fetch through Rust, helpers
  js/demo.js           demo payloads for the browser preview only
  js/radar.js          rain radar (RainViewer over Natural Earth)
  js/dashboard.js      builds the layout from settings, ambient mode
  js/widgets/*.js      one file per widget: options schema + mount()
src-tauri/             Rust back end
  src/lib.rs           windows, tray, monitor placement, commands
  src/settings.rs      settings file load/save
  src/sensors.rs       CPU, RAM, GPU, network, ping, idle (feed:system, feed:network, feed:idle)
  src/media.rs         Windows media session and volume (feed:media)
  src/discord.rs       Discord local RPC voice (feed:discord)
  src/github.rs        GitHub summary
  src/ai.rs            Claude Code and Codex usage
  src/http.rs          fetch_text: the UI's network access, with cache
  src/secrets.rs       tokens in the OS credential store
```

### Adding a widget

Create `ui/js/widgets/<id>.js` that registers itself:

```js
Widgets.myWidget = {
  name: "My widget",
  description: "One line for the settings page.",
  icon: "<svg>…</svg>",
  defaultWidth: 400, minWidth: 300, maxWidth: 800,
  options: [
    { key: "label", label: "Label", type: "text", default: "Hello" },
  ],
  mount(el, opts, env) {
    el.innerHTML = `<div class="label"><span class="dot"></span>${esc(opts.label)}</div>`;
    env.every(60000, async () => { const data = await Feed.json("https://example.com/api", { ttl: 60 }); });
    env.on("feed:system", s => { /* live CPU, GPU, RAM */ });
  },
};
```

`env.every` and `env.on` clean up by themselves when the dashboard rebuilds. Escape any text from the network with `esc()` before you put it in HTML.

Add a `<script>` tag for it in `index.html` and `settings.html`. The settings form is built from `options` automatically, and new widgets start switched off.

## Status

All ten widgets read live data. The Windows-only parts (media session, volume, idle time, sensors, Discord pipe) compile for Windows but are not yet tested on a real Xeneon Edge. See [tobuild.md](tobuild.md).

## Credits

- Map data © OpenStreetMap contributors (ODbL), via Overpass. Radar base map from [Natural Earth](https://www.naturalearthdata.com) (public domain).
- Flight data from [adsb.lol](https://adsb.lol) and [adsb.fi](https://adsb.fi). Weather from [Open-Meteo](https://open-meteo.com). Rain radar from [RainViewer](https://www.rainviewer.com).
- F1 data from [Jolpica](https://github.com/jolpica/jolpica-f1) and [OpenF1](https://openf1.org).
- The AI usage widget reads limits the same way as [CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger (MIT).
- Theme: Mint by tweakcn. Aircraft icons are original drawings.

Not affiliated with Corsair. XENEON is a trademark of Corsair.
