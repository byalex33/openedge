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
| **Stream** | OBS scenes with thumbnails, LIVE and REC, uptime, bitrate, dropped frames, go-live and record buttons (two taps), Twitch viewers and chat. | OBS WebSocket, Twitch |
| **Ticker** | Watchlist of stocks, indices and crypto with sparklines and day change, a scrolling tape, and a bigger chart on tap. | Yahoo Finance, CoinGecko |
| **Smart lights** | Scenes, on/off, brightness and a colour wheel for Philips Hue, Nanoleaf, LIFX and Govee. No Home Assistant needed. | Hue bridge, Nanoleaf, LIFX, Govee |
| **Pi-hole** | Queries today, % blocked, blocklist size, top blocked domains, and a pause button. | Pi-hole v6 or v5 |
| **Slack** | Unread counts for the channels you pick, and Focus / Lunch / In a call status buttons. | Slack API |
| **Meeting controls** | Appears when a call starts: big mute, camera and leave buttons, call timer, next meeting. | Windows (mic in use), app shortcuts |
| **Custom data** | Up to six numbers, gauges or sparklines from any JSON URL. | any JSON URL |

![More widgets](docs/widgets-more.png)

![Stream, Ticker, Smart lights and Pi-hole](docs/widgets-stream.png)

![Meeting controls, Slack, Custom data and Ticker](docs/widgets-desk.png)

Each widget can be switched on or off, reordered and resized. Each one has its own options. When a source is missing, a widget says what to set up instead of showing made-up data.

**Ambient mode** (Settings › Display): after a set number of minutes with no keyboard, mouse or touch input on the PC, the Edge shows a big clock or the rain radar. The first tap only wakes it. It does not change the screen's hardware brightness.

![Ambient mode](docs/ambient.png)

## Settings

![Settings](docs/settings.png)

Open Settings from the tray icon, by launching the app a second time, or by pressing and holding anywhere on the dashboard for about a second and tapping the gear.

- **Layout**: a live preview of the Edge. Drag rows (or use the arrows) to reorder, use the switch to show or hide a widget, and the slider to set its width.
- **Widget pages**: options for each widget, such as home location and range for the radar, 12 or 24 hour clock, °C or °F, and calendar links.
- **Display**: which monitor to use (Auto finds the Edge by its shape), start with Windows, hide the cursor, theme, accent colour, panel gap, a night dim schedule and ambient mode.
- **Tokens** (GitHub, Discord, OBS, Twitch, Pi-hole, Slack, LIFX, Govee, and the Hue and Nanoleaf pairing keys) are saved in the Windows Credential Manager, never in the settings file.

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
- **OBS:** in OBS open *Tools › WebSocket Server Settings*, turn the server on, and copy the port and password into Settings › Stream. The password stays in the Credential Manager; only the login answer is worked out in the app.
- **Twitch:** chat needs only your channel name. For the viewer count, register an app at [dev.twitch.tv/console](https://dev.twitch.tv/console) and paste its Client ID and Client Secret.
- **Smart lights:** for Hue, enter the bridge's IP address, press the bridge button and tap *Pair*. For Nanoleaf, enter its IP address, hold the power button for 5 to 7 seconds and tap *Pair*. For LIFX, paste a personal access token. For Govee, paste the API key from the Govee Home app. Hue and Nanoleaf addresses must be on your home network.
- **Pi-hole:** enter its address and your web password (v6) or API token (v5).
- **Slack:** make an app at [api.slack.com/apps](https://api.slack.com/apps), add the user token scopes listed in Settings › Slack, install it to your workspace and paste the `xoxp-` user token. Slack has no official per-channel unread count, so openedge counts new messages since you last read each channel.
- **Meeting controls:** nothing to set up. openedge sees a call when Zoom, Teams, Webex, Slack, Skype or a browser uses the microphone (Discord has its own widget). Mute is the Windows microphone mute by default (the call app does not show it); camera and leave use the app's own shortcuts.
- **Ticker:** stock prices come from the Yahoo Finance chart endpoint, which is not a public API and can change. Crypto comes from CoinGecko's free API.

## Install

Download the latest installer from [Releases](https://github.com/byalex33/openedge/releases), then run the `.exe` or `.msi`. Builds of every commit are also on the **Actions** tab (artifact `openedge-windows`).

## Updates

openedge checks GitHub Releases shortly after it starts and every 6 hours. When there is a newer version it downloads it in the background and shows **Update ready · tap to install** on the dashboard. One tap installs it and restarts the app. You can also check and install from Settings › About, or turn off the background download there.

Updates are signed: the app only installs files signed with the project's private key.

**Publishing an update (maintainers):**

1. Raise `version` in `src-tauri/tauri.conf.json` (and `package.json`, `src-tauri/Cargo.toml`).
2. Push to `main`.

The GitHub Actions build sees a version with no `v<version>` tag yet, builds and signs the installers, and publishes the release with `latest.json`. This needs two repository secrets: `TAURI_SIGNING_PRIVATE_KEY` (the contents of the private key file made by `npx tauri signer generate`) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Without them, the build still runs but publishes nothing.

## Build from source

You need [Rust](https://rustup.rs), [Node.js](https://nodejs.org) and, on Windows, the [Tauri prerequisites](https://tauri.app/start/prerequisites/) (WebView2 ships with Windows 11).

```bash
npm install
npm run dev      # run the app with live reload
npm run build    # make the Windows installers in src-tauri/target/release/bundle (no updater files, no key needed)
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
  src/lan.rs           requests to devices on your home network only
  src/obs.rs           OBS WebSocket login answer
  src/twitch.rs        Twitch viewer count
  src/pihole.rs        Pi-hole v6 / v5
  src/slack.rs         Slack unread counts and status
  src/lights.rs        Hue, Nanoleaf, LIFX, Govee
  src/meeting.rs       call detection and mic mute (feed:call)
  src/updater.rs       update check, download and install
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

All seventeen widgets are built. The Windows-only parts (media session, volume, idle time, sensors, Discord pipe, call detection, mic mute, app shortcuts) compile for Windows but are not yet tested on a real Xeneon Edge, and the OBS, Pi-hole, smart light and Slack widgets have only run against demo data so far. See [tobuild.md](tobuild.md).

## Credits

- Map data © OpenStreetMap contributors (ODbL), via Overpass. Radar base map from [Natural Earth](https://www.naturalearthdata.com) (public domain).
- Flight data from [adsb.lol](https://adsb.lol) and [adsb.fi](https://adsb.fi). Weather from [Open-Meteo](https://open-meteo.com). Rain radar from [RainViewer](https://www.rainviewer.com).
- F1 data from [Jolpica](https://github.com/jolpica/jolpica-f1) and [OpenF1](https://openf1.org).
- Crypto prices from [CoinGecko](https://www.coingecko.com). Stock prices from Yahoo Finance.
- The AI usage widget reads limits the same way as [CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger (MIT).
- Theme: Mint by tweakcn. Aircraft icons are original drawings.

Not affiliated with Corsair. XENEON is a trademark of Corsair.
