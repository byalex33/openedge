//! openedge: a full-screen touch dashboard for the Corsair XENEON EDGE (2560x720).
//!
//! Windows:
//!   - `dashboard`: borderless, sized to the Edge monitor, no taskbar entry.
//!   - `settings`:  a normal window on the main monitor, opened from the tray,
//!                  from a press-and-hold on the dashboard, or by launching the app again.

mod ai;
mod discord;
mod github;
mod http;
mod idle;
mod lan;
mod lights;
mod media;
mod meeting;
mod obs;
mod pihole;
mod secrets;
mod sensors;
mod settings;
mod slack;
mod state;
mod twitch;
mod updater;

use state::Shared;

use serde::Serialize;
use serde_json::Value;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, Monitor, RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const DASHBOARD: &str = "dashboard";
const SETTINGS: &str = "settings";

#[derive(Serialize)]
struct MonitorInfo {
    name: String,
    width: u32,
    height: u32,
    x: i32,
    y: i32,
    scale: f64,
    primary: bool,
}

/* ---------------- commands called from the UI ---------------- */

#[tauri::command]
fn get_settings(app: AppHandle) -> Value {
    settings::load(&app)
}

#[tauri::command]
fn save_settings(app: AppHandle, settings: Value) -> Result<(), String> {
    settings::save(&app, &settings)?;
    *app.state::<Shared>().settings.lock().unwrap() = settings.clone();
    app.emit("settings-changed", &settings).map_err(|e| e.to_string())?;
    apply(&app, &settings);
    Ok(())
}

#[tauri::command]
fn open_settings(app: AppHandle) -> Result<(), String> {
    show_settings(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_monitors(app: AppHandle) -> Vec<MonitorInfo> {
    let primary = app.primary_monitor().ok().flatten().and_then(|m| m.name().cloned());
    app.available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|m| {
            let name = m.name().cloned().unwrap_or_else(|| "Unknown".into());
            MonitorInfo {
                primary: primary.as_deref() == Some(name.as_str()),
                name,
                width: m.size().width,
                height: m.size().height,
                x: m.position().x,
                y: m.position().y,
                scale: m.scale_factor(),
            }
        })
        .collect()
}

/* ---------------- window management ---------------- */

/// The monitor for the dashboard: the one named in settings, else the widest-shaped
/// screen (the Edge is 2560x720, aspect 3.56), else any non-primary screen, else primary.
fn pick_monitor(app: &AppHandle, preference: &str) -> Option<Monitor> {
    let monitors = app.available_monitors().ok()?;
    if preference != "auto" {
        if let Some(m) = monitors.iter().find(|m| m.name().map(String::as_str) == Some(preference)) {
            return Some(m.clone());
        }
    }
    let aspect = |m: &Monitor| m.size().width as f64 / m.size().height.max(1) as f64;
    if let Some(m) = monitors.iter().filter(|m| aspect(m) > 3.0).max_by(|a, b| aspect(a).total_cmp(&aspect(b))) {
        return Some(m.clone());
    }
    let primary = app.primary_monitor().ok().flatten();
    let primary_name = primary.as_ref().and_then(|m| m.name().cloned());
    monitors
        .iter()
        .find(|m| m.name().cloned() != primary_name)
        .cloned()
        .or(primary)
}

fn place_dashboard(app: &AppHandle, preference: &str) {
    let (Some(win), Some(m)) = (app.get_webview_window(DASHBOARD), pick_monitor(app, preference)) else {
        return;
    };
    let _ = win.set_position(tauri::Position::Physical(*m.position()));
    let _ = win.set_size(tauri::Size::Physical(*m.size()));
    let _ = win.show();
}

fn show_settings(app: &AppHandle) -> tauri::Result<()> {
    if let Some(win) = app.get_webview_window(SETTINGS) {
        win.unminimize()?;
        win.show()?;
        return win.set_focus();
    }
    let win = WebviewWindowBuilder::new(app, SETTINGS, WebviewUrl::App("settings.html".into()))
        .title("openedge settings")
        .inner_size(1320.0, 900.0)
        .min_inner_size(1040.0, 700.0)
        .center()
        .build()?;
    // Keep settings off the Edge: centre it on the main monitor.
    if let Some(primary) = app.primary_monitor()? {
        let (ps, pp, ws) = (primary.size(), primary.position(), win.outer_size()?);
        let x = pp.x + (ps.width as i32 - ws.width as i32) / 2;
        let y = pp.y + (ps.height as i32 - ws.height as i32) / 2;
        win.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(x, y.max(pp.y))))?;
    }
    win.set_focus()
}

/// Act on the settings the Rust side owns: screen, cursor and start-with-Windows.
/// The window only moves when the chosen screen changes (not on every autosave, which would
/// pull focus from Settings while a slider is dragged).
fn apply(app: &AppHandle, s: &Value) {
    let monitor = settings::general_str(s, "monitor", "auto");
    let moved = {
        let st = app.state::<Shared>();
        let mut last = st.placed_on.lock().unwrap();
        let changed = last.as_deref() != Some(monitor.as_str());
        *last = Some(monitor.clone());
        changed
    };
    if moved {
        place_dashboard(app, &monitor);
    }
    if let Some(win) = app.get_webview_window(DASHBOARD) {
        let _ = win.set_cursor_visible(!settings::general_bool(s, "hideCursor", true));
    }
    let autolaunch = app.autolaunch();
    let want = settings::general_bool(s, "startWithWindows", true);
    if autolaunch.is_enabled().unwrap_or(false) != want {
        let _ = if want { autolaunch.enable() } else { autolaunch.disable() };
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "settings", "Settings…", true, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", "Reload dashboard", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &reload, &PredefinedMenuItem::separator(app)?, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("openedge")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "settings" => {
                let _ = show_settings(app);
            }
            "reload" => {
                if let Some(w) = app.get_webview_window(DASHBOARD) {
                    let _ = w.eval("location.reload()");
                }
                place_dashboard(app, &settings::general_str(&settings::load(app), "monitor", "auto"));
            }
            "quit" => app.exit(0),
            _ => {}
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // Launching the app a second time opens Settings instead of a second dashboard.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let _ = show_settings(app);
        }))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Shared::default())
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            open_settings,
            list_monitors,
            http::fetch_text,
            state::feed_last,
            secrets::secret_set,
            secrets::secret_has,
            secrets::secret_clear,
            media::media_control,
            github::github_summary,
            github::github_mark_read,
            ai::ai_usage,
            discord::discord_set,
            obs::obs_auth,
            twitch::twitch_stream,
            pihole::pihole_summary,
            pihole::pihole_blocking,
            slack::slack_summary,
            slack::slack_status,
            lights::lights_list,
            lights::lights_set,
            lights::lights_scene,
            lights::lights_pair,
            lights::lights_unpair,
            meeting::call_control,
            updater::update_check,
            updater::update_install,
            updater::app_version,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            WebviewWindowBuilder::new(&handle, DASHBOARD, WebviewUrl::App("index.html".into()))
                .title("openedge")
                .decorations(false)
                .resizable(false)
                .skip_taskbar(true)
                .visible(false)
                .background_color(tauri::window::Color(0, 0, 0, 255))
                .build()?;
            build_tray(&handle)?;
            let s = settings::load(&handle);
            *handle.state::<Shared>().settings.lock().unwrap() = s.clone();
            apply(&handle, &s);
            sensors::start(handle.clone());
            media::start(handle.clone());
            discord::start(handle.clone());
            meeting::start(handle.clone());
            updater::start(handle.clone());
            if s.is_null() {
                // First run: show Settings so the user can pick widgets and set home.
                let _ = show_settings(&handle);
            }
            Ok(())
        })
        .on_window_event(|win, event| {
            // The dashboard lives as long as the app; closing it (Alt+F4) just hides it.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if win.label() == DASHBOARD {
                    api.prevent_close();
                    let _ = win.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building openedge")
        .run(|_app, event| {
            // Keep running in the tray when the settings window closes.
            if let RunEvent::ExitRequested { api, code, .. } = event {
                if code.is_none() {
                    api.prevent_exit();
                }
            }
        });
}
