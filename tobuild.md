# To build

## Now: real data (Rust back end)

The five widgets still show demo data. Each feed below replaces one. The app must show "no data" (not demo data) when a source is missing.

- [ ] **Data layer:** Rust keeps the latest value of each feed and sends it to the UI as a `feed:<name>` event; a small JS shim gives widgets one API. The browser preview keeps demo data.
- [ ] **HTTP fetch command:** one shared client with memory and disk cache (for ADS-B, Open-Meteo, iCal, Overpass, RainViewer).
- [ ] **Planes:** live ADS-B from adsb.lol / adsb.fi around home, routes from the adsb.lol routeset API.
- [ ] **OSM basemap for any home:** Overpass query on first run, projected and simplified, cached on disk.
- [ ] **PC stats:** CPU and RAM (sysinfo), NVIDIA GPU load, temperature and power (NVML), CPU temperature and AMD GPU from LibreHardwareMonitor when it runs. Hide FPS until a source exists.
- [ ] **Media:** Windows media session (title, artist, album art, position, play/pause/skip) and master volume.
- [ ] **Weather:** Open-Meteo current and hourly forecast.
- [ ] **Calendar:** fetch and parse iCal links, next events.
- [ ] **Secrets:** tokens in Windows Credential Manager, never in `settings.json` (GitHub token, Discord client secret).
- [ ] **Fix:** move the dashboard window only when the chosen monitor changes, not on every autosave.

## Done

- [x] **Themes:** five themes in Settings > Display: Mint Night (default), Midnight Bubblegum, Soft Arcade, Bento Candy, Squishy Clay. The accent swatches can still override the theme colour.

## Next: agreed addons

- [ ] **Clock styles:** digital, analog, or both.
- [ ] **Weather radar:** flip view inside Clock & weather (tap the weather). RainViewer past 2 h loop at zoom 7 over the faint OSM outline, "rain in N min" note from Open-Meteo.
- [ ] **Network:** ping (TCP connect time to a host you choose), live download and upload speed, small graph.
- [ ] **Ambient mode (display setting):** after N minutes with no input, show only a big clock or the radar under a dim overlay; a touch wakes it.
- [ ] **Discord voice:** local Discord RPC; who is in your channel, who speaks, big mute and deafen buttons. Needs your own Discord app with you as a tester, redirect `http://localhost`.
- [ ] **GitHub:** one widget with tabs. Activity (CI status for pinned repos, PRs that need you), Inbox (notifications, mark done), Stats (contribution graph, stars).
- [ ] **Motorsport (F1 first):** inspired by motorsportsinfo.app. Next round for each series you follow, every session in your time zone (or track time), live countdown, and the forecast at the circuit.
  - F1 calendar, sessions, results and driver/constructor standings from the free Jolpica API (`api.jolpi.ca/ergast/f1/...`, Ergast successor, no key).
  - Live during a session: positions, gaps, tyres and track status from OpenF1 (`api.openf1.org`).
  - Circuit weather from Open-Meteo, using the circuit location from Jolpica.
  - Other series (F2, F3, WEC, Formula E, IndyCar, MotoGP, WRC, NASCAR): public iCal calendars, chosen in settings.
  - Views: next-race card with session list and countdown; standings tab; live timing tower when a session runs; option to switch the whole Edge to it on race day.
  - Use motorsportsinfo.app for design ideas only; do not scrape it (it has no public API).
- [ ] **AI agent usage:** like CodexBar. Claude Code session and weekly limits from `~/.claude/.credentials.json`, Codex limits from `~/.codex/auth.json`, reset times. Read-only; never refresh or change the sign-ins. Cursor later.

## Later: widgets from inspo.md

1. OBS and stream control: scene switcher with thumbnails, LIVE/REC state, uptime, bitrate, dropped frames; Twitch/YouTube viewer count, chat feed, marker and ad buttons. Source: OBS Studio, Twitch, YouTube, Twitchat.
2. Stock and crypto ticker tape: full-width scrolling tape or a watchlist with sparklines; tap a symbol for a larger chart. Source: Stocks, Crypto Ticker PRO, Tickertap.
3. Smart lights (without Home Assistant): scene buttons, colour wheel, brightness slider for Philips Hue, Govee, Nanoleaf and LIFX.
4. Pi-hole: queries, % blocked, top domains, "pause 5 min" button.
5. Slack: unread counts per channel, status buttons (Focus, Lunch, In a call).
6. Meeting controls: auto-shows when a call starts; big mute, camera and leave buttons, call timer, next meeting. Source: MuteDeck, Zoom, MuteDeck for Teams.
7. Custom JSON / HTTP data widget: user sets URL, JSON path, refresh interval and format (number, gauge, sparkline). Source: Web Requests, API Request, Universal JSON Display.

## Before the first release

- [ ] Test on Windows with a real Xeneon Edge: placement, touch, hold-for-settings, tray, autostart.
- [ ] Test the feeds that only run on Windows: media session, volume, idle time, sensors, Discord pipe.
- [ ] First green GitHub Actions build of the `.exe` and `.msi`.
- [ ] Check the name: Progress Software sells a product called "OpenEdge".
- [x] Rename the project folder from `xeneon-dashboard` to `openedge`.
- [x] Add a `LICENSE` file (MIT).
- [ ] Credit CodexBar (MIT) in the README when the AI usage widget lands.
