# To build

## Real data (done)

Every widget reads live data. The app shows what to set up (not demo data) when a source is missing.

- [x] **Data layer:** Rust keeps the latest value of each feed and sends it to the UI as a `feed:<name>` event; a small JS shim gives widgets one API. The browser preview keeps demo data.
- [x] **HTTP fetch command:** one shared client with memory and disk cache (for ADS-B, Open-Meteo, iCal, Overpass, RainViewer).
- [x] **Planes:** live ADS-B from adsb.lol / adsb.fi around home, routes from the adsb.lol routeset API.
- [x] **OSM basemap for any home:** Overpass query on first run, projected and simplified, cached on disk.
- [x] **PC stats:** CPU and RAM (sysinfo), NVIDIA GPU load, temperature and power (NVML), CPU temperature and AMD GPU from LibreHardwareMonitor when it runs. FPS is hidden until a source exists.
- [x] **Media:** Windows media session (title, artist, album art, position, play/pause/skip) and master volume.
- [x] **Weather:** Open-Meteo current and hourly forecast.
- [x] **Calendar:** fetch and parse iCal links, next events.
- [x] **Secrets:** tokens in Windows Credential Manager, never in `settings.json` (GitHub token, Discord client secret).
- [x] **Fix:** move the dashboard window only when the chosen monitor changes, not on every autosave.

## Done

- [x] **Themes:** five themes in Settings > Display: Mint Night (default), Midnight Bubblegum, Soft Arcade, Bento Candy, Squishy Clay. The accent swatches can still override the theme colour.

## Agreed addons (done)

- [x] **Clock styles:** digital, analog, or both.
- [x] **Weather radar:** flip view inside Clock & weather (tap the weather). RainViewer past 2 h loop at zoom 7 over a Natural Earth base map (CARTO tiles now need a key), "rain in N min" note from Open-Meteo.
- [x] **Network:** ping (TCP connect time to a host you choose), live download and upload speed, small graph.
- [x] **Ambient mode (display setting):** after N minutes with no input, show only a big clock or the radar under a dim overlay; a touch wakes it.
- [x] **Discord voice:** local Discord RPC; who is in your channel, who speaks, big mute and deafen buttons. Needs your own Discord app with you as a tester, redirect `http://localhost`.
- [x] **GitHub:** one widget with tabs. Activity (CI status for pinned repos, PRs that need you), Inbox (notifications, mark done), Stats (contribution graph, stars).
- [x] **Motorsport (F1 first):** inspired by motorsportsinfo.app. Next round for each series you follow, every session in your time zone (or track time), live countdown, and the forecast at the circuit.
  - F1 calendar, sessions, results and driver/constructor standings from the free Jolpica API (`api.jolpi.ca/ergast/f1/...`, Ergast successor, no key).
  - Live during a session: positions, gaps, from OpenF1 (tyres and track status later) (`api.openf1.org`).
  - Circuit weather from Open-Meteo, using the circuit location from Jolpica.
  - Other series (F2, F3, WEC, Formula E, IndyCar, MotoGP, WRC, NASCAR): public iCal calendars, chosen in settings.
  - Views: next-race card with session list and countdown; standings tab; live timing tower when a session runs; option to switch the whole Edge to it on race day (later).
  - Use motorsportsinfo.app for design ideas only; do not scrape it (it has no public API).
- [x] **AI agent usage:** like CodexBar. Claude Code session and weekly limits from `~/.claude/.credentials.json`, Codex limits from `~/.codex/auth.json`, reset times. Read-only; never refresh or change the sign-ins. Cursor later.

## Widgets from inspo.md (done)

- [x] **Stream:** OBS scene switcher with thumbnails, LIVE/REC, uptime, bitrate (from output bytes), dropped frames, go-live and record (two taps). Twitch viewer count (app token) and chat (anonymous IRC).
- [x] **Ticker:** watchlist with sparklines, scrolling tape, bigger chart on tap (1D/5D/1M/1Y). Yahoo Finance for stocks (unofficial), CoinGecko for crypto.
- [x] **Smart lights:** Hue (bridge pairing), Nanoleaf (pairing), LIFX (token), Govee (key): scenes, on/off, brightness, colour wheel.
- [x] **Pi-hole:** v6 REST (session reused) and v5 api.php; queries, % blocked, top blocked domains, pause.
- [x] **Slack:** unread counts for chosen channels (counted from last_read), status buttons (Focus also snoozes).
- [x] **Meeting controls:** call detection from Windows mic use, system mic mute, camera / leave by app shortcut (Zoom, Teams, Webex, Meet), timer, next meeting; panel hides outside calls; no ambient mode during calls.
- [x] **Custom data:** up to six tiles from any JSON URL (number, gauge, sparkline, text).
- [x] **Auto-update:** signed GitHub Releases, background download, "Update ready" pill, install from the dashboard or Settings.

## Follow-ups found while building

- [ ] OpenF1 live data may need a paid account during sessions; the widget falls back to the schedule when it gets no data.
- [ ] Motorsport: tyres, track status, and the race-day takeover of the whole Edge.
- [ ] FPS source (PresentMon or RTSS shared memory).
- [ ] Stream: YouTube viewer count and chat; Twitch markers and ad buttons (need a user OAuth token with scopes).
- [ ] Lights: LIFX on the LAN (UDP) and Govee LAN API, so they work without the cloud; Govee shows no current state.
- [ ] Slack: unread counts for all DMs (no official bulk call).
- [ ] Meeting: Leave in Zoom only opens Zoom's confirm dialog; Meet has no leave shortcut.
- [ ] Ticker: a source with an official API for stocks.

## Before the first release

- [ ] Test on Windows with a real Xeneon Edge: placement, touch, hold-for-settings, tray, autostart.
- [ ] Test the feeds that only run on Windows: media session, volume, idle time, sensors, Discord pipe, call detection, mic mute, app shortcuts.
- [ ] Test against real devices and accounts: OBS, Twitch, Hue, Nanoleaf, LIFX, Govee, Pi-hole v5 and v6, Slack.
- [ ] Add the updater secrets (`TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) to the GitHub repo, then test one update from an installed build.
- [x] First green GitHub Actions build of the `.exe` and `.msi` (initial commit; rerun after each push).
- [ ] Check the name: Progress Software sells a product called "OpenEdge".
- [x] Rename the project folder from `xeneon-dashboard` to `openedge`.
- [x] Add a `LICENSE` file (MIT).
- [x] Credit CodexBar (MIT) in the README and in Settings › About.
