//! Shared app state: the latest settings (so background feeds can read widget options)
//! and the monitor the dashboard was last placed on.

use serde_json::Value;
use std::sync::Mutex;

#[derive(Default)]
pub struct Shared {
    pub settings: Mutex<Value>,
    pub placed_on: Mutex<Option<String>>,
}

impl Shared {
    #[allow(dead_code)]
    pub fn settings(&self) -> Value {
        self.settings.lock().unwrap().clone()
    }

    /// `widgets.<id>.<key>` from the saved settings, if set.
    pub fn widget_opt(&self, id: &str, key: &str) -> Option<Value> {
        self.settings.lock().unwrap().pointer(&format!("/widgets/{id}/{key}")).cloned()
    }

    /// True when the widget is switched on in the layout.
    pub fn widget_enabled(&self, id: &str) -> bool {
        self.settings
            .lock()
            .unwrap()
            .get("layout")
            .and_then(Value::as_array)
            .is_some_and(|l| l.iter().any(|w| w["id"] == id && w["enabled"] == true))
    }
}

/// Latest payload of every feed, so a page that (re)loads gets the current state at once
/// (Discord only sends on change; album art only when the track changes).
fn last() -> &'static Mutex<std::collections::HashMap<String, Value>> {
    static L: std::sync::OnceLock<Mutex<std::collections::HashMap<String, Value>>> = std::sync::OnceLock::new();
    L.get_or_init(Default::default)
}

/// Emit a feed event and remember it.
pub fn emit<T: serde::Serialize>(app: &tauri::AppHandle, name: &str, payload: &T) {
    use tauri::Emitter;
    let v = serde_json::to_value(payload).unwrap_or(Value::Null);
    let _ = app.emit(name, &v);
    last().lock().unwrap().insert(name.to_string(), v);
}

/// Remember a fuller copy than the one sent (media keeps its album art here).
#[allow(dead_code)] // used by the Windows media feed
pub fn remember(name: &str, v: Value) {
    last().lock().unwrap().insert(name.to_string(), v);
}

/// `feed_last`: the latest payload of a feed, or null.
#[tauri::command]
pub fn feed_last(name: String) -> Value {
    last().lock().unwrap().get(&name).cloned().unwrap_or(Value::Null)
}

/// Small time-based cache for commands that call rate-limited APIs.
pub struct Ttl(Mutex<Option<(std::time::Instant, Value)>>);
impl Ttl {
    pub const fn new() -> Self {
        Ttl(Mutex::new(None))
    }
    pub fn get(&self, secs: u64) -> Option<Value> {
        let g = self.0.lock().unwrap();
        g.as_ref().filter(|(t, _)| t.elapsed().as_secs() < secs).map(|(_, v)| v.clone())
    }
    pub fn put(&self, v: &Value) {
        *self.0.lock().unwrap() = Some((std::time::Instant::now(), v.clone()));
    }
}
