# openedge

A fast, config-driven touch dashboard for the **Corsair XENEON EDGE** (14.5", 2560×720). No iCUE needed.

![Dashboard](docs/dashboard.png)

Built with [Tauri 2](https://tauri.app): a small Rust app that opens one borderless window on the Edge and a normal settings window on your main screen. The UI is plain HTML, CSS and JS with no build step.

## Widgets

| Widget | What it shows |
| --- | --- |
| **Overhead** | Radar of aircraft near home with type-accurate icons (A380 to F-35), a faint OpenStreetMap outline and a details list. |
| **System** | CPU and GPU load and temperature, load history, RAM, FPS and power. |
| **Now playing** | Album art, track, progress and big touch controls. |
| **Clock & weather** | Big clock, date, current weather and the next hours. |
| **Calendar** | Your next events from Google or Outlook iCal links. |

Each widget can be switched on or off, reordered and resized. Each one has its own options.

## Settings

![Settings](docs/settings.png)

Open Settings from the tray icon, by launching the app a second time, or by pressing and holding anywhere on the dashboard for about a second and tapping the gear.

- **Layout**: a live preview of the Edge. Drag rows (or use the arrows) to reorder, use the switch to show or hide a widget, and the slider to set its width.
- **Widget pages**: options for each widget, such as home location and range for the radar, 12 or 24 hour clock, °C or °F, and calendar links.
- **Display**: which monitor to use (Auto finds the Edge by its shape), start with Windows, hide the cursor, accent colour, panel gap, and a night dim schedule.

Changes save straight away and the dashboard updates live. Settings are stored as JSON in `%APPDATA%\dev.openedge.app\settings.json`.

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

In the browser the settings are kept in `localStorage`, and the two tabs stay in sync.

## Project layout

```
ui/                    front end (served as-is)
  index.html           the dashboard
  settings.html        the settings window
  css/                 Mint theme tokens, dashboard and settings styles
  js/store.js          settings store and widget registry
  js/dashboard.js      builds the layout from settings
  js/widgets/*.js      one file per widget: options schema + mount()
src-tauri/             Rust back end
  src/lib.rs           windows, tray, monitor placement, commands
  src/settings.rs      settings file load/save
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
    env.every(1000, () => { /* refresh */ });
  },
};
```

Add a `<script>` tag for it in `index.html` and `settings.html`. The settings form is built from `options` automatically, and new widgets start switched off.

## Status

The UI, settings and Rust shell are done. Live data feeds are next: ADS-B (adsb.lol / adsb.fi), hardware sensors (LibreHardwareMonitor), Windows media sessions, Open-Meteo and iCal. Until then the widgets show demo data.

## Credits

Map data © OpenStreetMap contributors (ODbL). Flight data from adsb.lol and adsb.fi. Weather from Open-Meteo. Theme: Mint by tweakcn. Aircraft icons are original drawings.

Not affiliated with Corsair. XENEON is a trademark of Corsair.
