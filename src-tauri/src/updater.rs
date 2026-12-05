//! Updates from GitHub Releases. Shortly after start, and every 6 hours, openedge reads
//! `latest.json` from the newest release (see tauri.conf.json › plugins.updater). When a newer
//! version exists it downloads it in the background (unless turned off in Settings) and shows
//! "Update ready" on the dashboard; one tap installs it and restarts. Releases are signed in
//! CI, and the app only installs files signed with the matching key.
//!
//! State goes to the UI as `feed:update`:
//!   { state: "none" | "unknown" | "available" | "downloading" | "ready" | "installing" | "error",
//!     current, version, notes, progress (0..1), message }

use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
struct Pending {
    update: Option<Update>,
    bytes: Option<Vec<u8>>,
}

fn pending() -> &'static Mutex<Pending> {
    static P: std::sync::OnceLock<Mutex<Pending>> = std::sync::OnceLock::new();
    P.get_or_init(Default::default)
}

fn current(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}

fn emit(app: &AppHandle, v: Value) {
    let mut v = v;
    v["current"] = json!(current(app));
    crate::state::emit(app, "feed:update", &v);
}

fn auto_download(app: &AppHandle) -> bool {
    let s = app.state::<crate::state::Shared>().settings();
    crate::settings::general_bool(&s, "autoUpdate", true)
}

/// Look for a newer release. Returns the feed payload.
async fn check(app: &AppHandle) -> Result<Value, String> {
    let up = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    let Some(up) = up else {
        let v = json!({ "state": "none" });
        emit(app, v.clone());
        return Ok(v);
    };
    let info = json!({ "version": up.version, "notes": up.body.clone().unwrap_or_default() });
    {
        let mut p = pending().lock().unwrap();
        let same = p.update.as_ref().is_some_and(|u| u.version == up.version);
        if same && p.bytes.is_some() {
            let v = json!({ "state": "ready", "version": info["version"], "notes": info["notes"] });
            drop(p);
            emit(app, v.clone());
            return Ok(v);
        }
        p.update = Some(up);
        p.bytes = None;
    }
    let v = json!({ "state": "available", "version": info["version"], "notes": info["notes"] });
    emit(app, v.clone());
    Ok(v)
}

/// Download the pending update (with progress), keep the bytes for install.
async fn download(app: &AppHandle) -> Result<(), String> {
    let up = pending().lock().unwrap().update.clone().ok_or("no update to download")?;
    let (version, notes) = (up.version.clone(), up.body.clone().unwrap_or_default());
    let mut got = 0usize;
    let mut last = std::time::Instant::now();
    let a = app.clone();
    let (v2, n2) = (version.clone(), notes.clone());
    let bytes = up
        .download(
            move |chunk, total| {
                got += chunk;
                if last.elapsed().as_millis() > 400 {
                    last = std::time::Instant::now();
                    let p = total.map(|t| got as f64 / t as f64);
                    emit(&a, json!({ "state": "downloading", "version": v2, "notes": n2, "progress": p }));
                }
            },
            || {},
        )
        .await
        .map_err(|e| e.to_string())?;
    pending().lock().unwrap().bytes = Some(bytes);
    emit(app, json!({ "state": "ready", "version": version, "notes": notes }));
    Ok(())
}

pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_secs(20)).await;
        loop {
            match check(&app).await {
                Ok(v) if v["state"] == "available" && auto_download(&app) => {
                    if let Err(e) = download(&app).await {
                        emit(&app, json!({ "state": "available", "version": v["version"], "notes": v["notes"], "message": e }));
                    }
                }
                Ok(_) => {}
                // No release yet, offline, or a dev build: stay quiet, try again later.
                Err(e) => emit(&app, json!({ "state": "unknown", "message": e })),
            }
            tokio::time::sleep(std::time::Duration::from_secs(6 * 3600)).await;
        }
    });
}

/// `update_check`: look now (Settings › About › Check for updates).
#[tauri::command]
pub async fn update_check(app: AppHandle) -> Result<Value, String> {
    let v = check(&app).await.map_err(|e| {
        emit(&app, json!({ "state": "error", "message": e.clone() }));
        e
    })?;
    if v["state"] == "available" && auto_download(&app) {
        let a = app.clone();
        tauri::async_runtime::spawn(async move {
            let _ = download(&a).await;
        });
    }
    Ok(v)
}

/// `update_install`: download if needed, install, restart. On Windows the installer closes
/// openedge, updates it and opens it again.
#[tauri::command]
pub async fn update_install(app: AppHandle) -> Result<(), String> {
    if pending().lock().unwrap().update.is_none() {
        check(&app).await?;
    }
    if pending().lock().unwrap().bytes.is_none() {
        download(&app).await?;
    }
    let (up, bytes) = {
        let mut p = pending().lock().unwrap();
        (p.update.clone().ok_or("no update")?, p.bytes.take().ok_or("download failed")?)
    };
    emit(&app, json!({ "state": "installing", "version": up.version }));
    up.install(bytes).map_err(|e| {
        let m = e.to_string();
        emit(&app, json!({ "state": "error", "version": up.version, "message": m.clone() }));
        m
    })?;
    app.restart();
}

/// `app_version`: the running version, for Settings › About.
#[tauri::command]
pub fn app_version(app: AppHandle) -> String {
    current(&app)
}
