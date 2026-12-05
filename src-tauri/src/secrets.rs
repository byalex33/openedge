//! Tokens live in the OS credential store (Windows Credential Manager, macOS Keychain),
//! never in settings.json. The UI can set, clear and ask "is it set?", but never read one back.

use keyring::Entry;

const SERVICE: &str = "openedge";
/// The only names the UI may touch.
const ALLOWED: &[&str] = &[
    "github_token",
    "discord_client_secret",
    "discord_token",
    "obs_password",
    "twitch_client_secret",
    "pihole_password",
    "slack_token",
    "lifx_token",
    "govee_key",
    "hue_user",
    "nanoleaf_token",
];
/// Written only by openedge itself (OAuth result, light pairing), never pasted from the UI.
const INTERNAL: &[&str] = &["discord_token", "hue_user", "nanoleaf_token"];

fn entry(name: &str) -> Result<Entry, String> {
    if !ALLOWED.contains(&name) {
        return Err(format!("unknown secret {name}"));
    }
    Entry::new(SERVICE, name).map_err(|e| e.to_string())
}

pub fn get(name: &str) -> Option<String> {
    entry(name).ok()?.get_password().ok().filter(|s| !s.is_empty())
}

pub fn put(name: &str, value: &str) -> Result<(), String> {
    entry(name)?.set_password(value).map_err(|e| e.to_string())
}

pub fn clear(name: &str) {
    if let Ok(e) = entry(name) {
        let _ = e.delete_credential();
    }
}

#[tauri::command]
pub fn secret_set(name: String, value: String) -> Result<(), String> {
    if INTERNAL.contains(&name.as_str()) {
        return Err("not settable".into());
    }
    let v = value.trim();
    if v.is_empty() {
        clear(&name);
        Ok(())
    } else {
        put(&name, v)
    }
}

#[tauri::command]
pub fn secret_has(name: String) -> bool {
    get(&name).is_some()
}

#[tauri::command]
pub fn secret_clear(name: String) {
    clear(&name);
}
