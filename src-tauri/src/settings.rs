//! Settings persistence: one JSON file in the app config folder.
//!
//! The schema lives in the front end (store.js merges saved values over widget defaults),
//! so the Rust side stores the document as-is and only reads the few `general` keys it acts on.

use serde_json::Value;
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

fn path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("settings.json"))
}

/// Saved settings, or `Value::Null` when there is no file yet (the UI then uses defaults).
pub fn load(app: &AppHandle) -> Value {
    path(app)
        .ok()
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(Value::Null)
}

/// Write atomically: temp file, then rename, so a crash never leaves half a file.
pub fn save(app: &AppHandle, value: &Value) -> Result<(), String> {
    let p = path(app)?;
    let tmp = p.with_extension("json.tmp");
    let text = serde_json::to_string_pretty(value).map_err(|e| e.to_string())?;
    fs::write(&tmp, text).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

/// Read `general.<key>` as a string / bool with a fallback.
pub fn general_str(v: &Value, key: &str, fallback: &str) -> String {
    v.pointer(&format!("/general/{key}"))
        .and_then(Value::as_str)
        .unwrap_or(fallback)
        .to_string()
}

pub fn general_bool(v: &Value, key: &str, fallback: bool) -> bool {
    v.pointer(&format!("/general/{key}"))
        .and_then(Value::as_bool)
        .unwrap_or(fallback)
}
