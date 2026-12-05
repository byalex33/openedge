//! Discord voice over the desktop client's local RPC pipe (\\.\pipe\discord-ipc-N on Windows,
//! $XDG_RUNTIME_DIR|$TMPDIR/discord-ipc-N elsewhere). Shows who is in your voice channel and
//! who is speaking, and sets mute / deafen.
//!
//! Setup (once): make an app at https://discord.com/developers/applications, add the redirect
//! http://localhost under OAuth2, add yourself as an App Tester, then paste the Client ID and
//! Client Secret in openedge's Discord settings. Discord asks you to approve openedge the first
//! time; the token is kept in the credential store and refreshed automatically.

use crate::{http::client, secrets, state::Shared};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, HashSet},
    sync::{Mutex, OnceLock},
    time::Duration,
};
use tauri::{AppHandle, Manager};
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt},
    sync::mpsc,
};

type Reader = Box<dyn AsyncRead + Unpin + Send>;
type Writer = Box<dyn AsyncWrite + Unpin + Send>;

fn cmd_tx() -> &'static Mutex<Option<mpsc::UnboundedSender<Value>>> {
    static T: OnceLock<Mutex<Option<mpsc::UnboundedSender<Value>>>> = OnceLock::new();
    T.get_or_init(Default::default)
}

fn status(app: &AppHandle, state: &str, message: &str) {
    crate::state::emit(app, "feed:discord", &json!({ "state": state, "message": message }));
}

async fn connect() -> Option<(Reader, Writer)> {
    for i in 0..10 {
        #[cfg(windows)]
        {
            let path = format!(r"\\.\pipe\discord-ipc-{i}");
            if let Ok(p) = tokio::net::windows::named_pipe::ClientOptions::new().open(&path) {
                let (r, w) = tokio::io::split(p);
                return Some((Box::new(r), Box::new(w)));
            }
        }
        #[cfg(unix)]
        {
            let dirs = ["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"].iter().filter_map(|k| std::env::var(k).ok()).chain(["/tmp".to_string()]);
            for d in dirs {
                let path = format!("{}/discord-ipc-{i}", d.trim_end_matches('/'));
                if let Ok(s) = tokio::net::UnixStream::connect(&path).await {
                    let (r, w) = tokio::io::split(s);
                    return Some((Box::new(r), Box::new(w)));
                }
            }
        }
    }
    None
}

async fn send(w: &mut Writer, op: u32, v: &Value) -> std::io::Result<()> {
    let body = serde_json::to_vec(v)?;
    let mut buf = Vec::with_capacity(8 + body.len());
    buf.extend_from_slice(&op.to_le_bytes());
    buf.extend_from_slice(&(body.len() as u32).to_le_bytes());
    buf.extend_from_slice(&body);
    w.write_all(&buf).await?;
    w.flush().await
}

async fn recv(r: &mut Reader) -> std::io::Result<(u32, Value)> {
    let mut h = [0u8; 8];
    r.read_exact(&mut h).await?;
    let op = u32::from_le_bytes(h[0..4].try_into().unwrap());
    let len = u32::from_le_bytes(h[4..8].try_into().unwrap()) as usize;
    if len > 4 << 20 {
        return Err(std::io::Error::other("frame too large"));
    }
    let mut body = vec![0u8; len];
    r.read_exact(&mut body).await?;
    Ok((op, serde_json::from_slice(&body).unwrap_or(Value::Null)))
}

static NONCE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
fn nonce(tag: &str) -> String {
    format!("{tag}-{}", NONCE.fetch_add(1, std::sync::atomic::Ordering::Relaxed))
}

/// Send a command and wait for its reply (frames for other nonces are skipped during setup).
async fn call(r: &mut Reader, w: &mut Writer, cmd: &str, args: Value, evt: Option<&str>) -> Result<Value, String> {
    let n = nonce("setup");
    let mut msg = json!({ "cmd": cmd, "args": args, "nonce": n });
    if let Some(e) = evt {
        msg["evt"] = json!(e);
    }
    send(w, 1, &msg).await.map_err(|e| e.to_string())?;
    loop {
        let (op, v) = recv(r).await.map_err(|e| e.to_string())?;
        if op == 2 {
            return Err(format!("Discord closed the connection: {}", v["message"].as_str().unwrap_or("")));
        }
        if op == 3 {
            send(w, 4, &v).await.map_err(|e| e.to_string())?;
            continue;
        }
        if v["nonce"] == n {
            if v["evt"] == "ERROR" {
                return Err(v["data"]["message"].as_str().unwrap_or("error").to_string());
            }
            return Ok(v["data"].clone());
        }
    }
}

async fn token_request(form: &[(&str, &str)]) -> Result<Value, String> {
    let r = client().post("https://discord.com/api/oauth2/token").form(form).send().await.map_err(|e| e.to_string())?;
    let ok = r.status().is_success();
    let v: Value = r.json().await.map_err(|e| e.to_string())?;
    if !ok || v["access_token"].is_null() {
        return Err(v["error_description"].as_str().or(v["error"].as_str()).unwrap_or("token request failed").to_string());
    }
    let _ = secrets::put("discord_token", &v.to_string());
    Ok(v)
}

#[derive(Default)]
struct Voice {
    channel: Option<(String, String)>, // id, name
    members: BTreeMap<String, Value>,  // user id -> voice state
    speaking: HashSet<String>,
    mute: bool,
    deaf: bool,
}

impl Voice {
    fn set_channel(&mut self, ch: &Value) {
        self.members.clear();
        self.speaking.clear();
        if ch.is_null() {
            self.channel = None;
            return;
        }
        self.channel = Some((ch["id"].as_str().unwrap_or("").into(), ch["name"].as_str().unwrap_or("Voice").into()));
        for vs in ch["voice_states"].as_array().into_iter().flatten() {
            self.upsert(vs);
        }
    }
    fn upsert(&mut self, vs: &Value) {
        if let Some(id) = vs["user"]["id"].as_str() {
            self.members.insert(id.into(), vs.clone());
        }
    }
    fn feed(&self) -> Value {
        let members: Vec<Value> = self
            .members
            .iter()
            .map(|(id, vs)| {
                let u = &vs["user"];
                let name = vs["nick"].as_str().filter(|s| !s.is_empty()).or(u["global_name"].as_str()).or(u["username"].as_str()).unwrap_or("?");
                let avatar = u["avatar"].as_str().map(|a| format!("https://cdn.discordapp.com/avatars/{id}/{a}.png?size=96"));
                let st = &vs["voice_state"];
                json!({
                    "id": id, "name": name, "avatar": avatar,
                    "speaking": self.speaking.contains(id),
                    "muted": st["self_mute"] == true || st["mute"] == true || vs["mute"] == true,
                    "deafened": st["self_deaf"] == true || st["deaf"] == true,
                })
            })
            .collect();
        json!({
            "state": "ready",
            "channel": self.channel.as_ref().map(|(_, n)| n),
            "members": members, "mute": self.mute, "deaf": self.deaf,
        })
    }
}

const CH_EVENTS: [&str; 5] = ["VOICE_STATE_CREATE", "VOICE_STATE_UPDATE", "VOICE_STATE_DELETE", "SPEAKING_START", "SPEAKING_STOP"];

async fn session(app: &AppHandle, client_id: &str, secret: &str, mut r: Reader, mut w: Writer) -> Result<(), String> {
    send(&mut w, 0, &json!({ "v": 1, "client_id": client_id })).await.map_err(|e| e.to_string())?;
    let (op, ready) = recv(&mut r).await.map_err(|e| e.to_string())?;
    if op == 2 || ready["evt"] != "READY" {
        return Err(format!("handshake refused: {}", ready["message"].as_str().unwrap_or("check the Client ID")));
    }

    // Sign in: saved token, else refresh it, else ask the user to approve in Discord.
    let saved: Option<Value> = secrets::get("discord_token").and_then(|s| serde_json::from_str(&s).ok());
    let mut authed = false;
    if let Some(t) = &saved {
        if let Some(at) = t["access_token"].as_str() {
            authed = call(&mut r, &mut w, "AUTHENTICATE", json!({ "access_token": at }), None).await.is_ok();
        }
        if !authed {
            if let Some(rt) = t["refresh_token"].as_str() {
                if let Ok(nt) = token_request(&[("client_id", client_id), ("client_secret", secret), ("grant_type", "refresh_token"), ("refresh_token", rt)]).await {
                    let at = nt["access_token"].as_str().unwrap_or("");
                    authed = call(&mut r, &mut w, "AUTHENTICATE", json!({ "access_token": at }), None).await.is_ok();
                }
            }
        }
    }
    if !authed {
        secrets::clear("discord_token");
        status(app, "authorize", "Approve openedge in the Discord window.");
        let data = call(&mut r, &mut w, "AUTHORIZE", json!({ "client_id": client_id, "scopes": ["rpc", "rpc.voice.read", "rpc.voice.write"] }), None).await?;
        let code = data["code"].as_str().ok_or("Discord sent no code")?;
        let nt = token_request(&[("client_id", client_id), ("client_secret", secret), ("grant_type", "authorization_code"), ("code", code), ("redirect_uri", "http://localhost")]).await?;
        let at = nt["access_token"].as_str().unwrap_or("");
        call(&mut r, &mut w, "AUTHENTICATE", json!({ "access_token": at }), None).await?;
    }

    let mut v = Voice::default();
    let vs = call(&mut r, &mut w, "GET_VOICE_SETTINGS", json!({}), None).await?;
    v.mute = vs["mute"] == true;
    v.deaf = vs["deaf"] == true;
    for e in ["VOICE_SETTINGS_UPDATE", "VOICE_CHANNEL_SELECT"] {
        call(&mut r, &mut w, "SUBSCRIBE", json!({}), Some(e)).await?;
    }
    let ch = call(&mut r, &mut w, "GET_SELECTED_VOICE_CHANNEL", json!({}), None).await?;
    v.set_channel(&ch);
    if let Some((id, _)) = &v.channel {
        for e in CH_EVENTS {
            let _ = call(&mut r, &mut w, "SUBSCRIBE", json!({ "channel_id": id }), Some(e)).await;
        }
    }
    crate::state::emit(&app, "feed:discord", &v.feed());

    let (tx, mut rx) = mpsc::unbounded_channel::<Value>();
    *cmd_tx().lock().unwrap() = Some(tx);

    loop {
        tokio::select! {
            frame = recv(&mut r) => {
                let (op, m) = frame.map_err(|e| e.to_string())?;
                match op {
                    2 => return Err("Discord closed the connection".into()),
                    3 => { send(&mut w, 4, &m).await.map_err(|e| e.to_string())?; continue; }
                    _ => {}
                }
                let d = &m["data"];
                match (m["cmd"].as_str(), m["evt"].as_str()) {
                    (Some("DISPATCH"), Some("VOICE_SETTINGS_UPDATE")) | (Some("SET_VOICE_SETTINGS"), _) => { v.mute = d["mute"] == true; v.deaf = d["deaf"] == true; }
                    (Some("DISPATCH"), Some("VOICE_CHANNEL_SELECT")) => {
                        if let Some((old, _)) = v.channel.clone() {
                            for e in CH_EVENTS { send(&mut w, 1, &json!({ "cmd": "UNSUBSCRIBE", "evt": e, "args": { "channel_id": old }, "nonce": nonce("unsub") })).await.map_err(|e| e.to_string())?; }
                        }
                        send(&mut w, 1, &json!({ "cmd": "GET_SELECTED_VOICE_CHANNEL", "args": {}, "nonce": nonce("chan") })).await.map_err(|e| e.to_string())?;
                    }
                    (Some("GET_SELECTED_VOICE_CHANNEL"), _) => {
                        v.set_channel(d);
                        if let Some((id, _)) = v.channel.clone() {
                            for e in CH_EVENTS { send(&mut w, 1, &json!({ "cmd": "SUBSCRIBE", "evt": e, "args": { "channel_id": id }, "nonce": nonce("sub") })).await.map_err(|e| e.to_string())?; }
                        }
                    }
                    (Some("DISPATCH"), Some("VOICE_STATE_CREATE" | "VOICE_STATE_UPDATE")) => v.upsert(d),
                    (Some("DISPATCH"), Some("VOICE_STATE_DELETE")) => { if let Some(id) = d["user"]["id"].as_str() { v.members.remove(id); v.speaking.remove(id); } }
                    (Some("DISPATCH"), Some("SPEAKING_START")) => { if let Some(id) = d["user_id"].as_str() { v.speaking.insert(id.into()); } }
                    (Some("DISPATCH"), Some("SPEAKING_STOP")) => { if let Some(id) = d["user_id"].as_str() { v.speaking.remove(id); } }
                    _ => continue,
                }
                crate::state::emit(&app, "feed:discord", &v.feed());
            }
            Some(args) = rx.recv() => {
                send(&mut w, 1, &json!({ "cmd": "SET_VOICE_SETTINGS", "args": args, "nonce": nonce("set") })).await.map_err(|e| e.to_string())?;
            }
        }
    }
}

pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            let st = app.state::<Shared>();
            if !st.widget_enabled("discord") {
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            }
            let client_id = st.widget_opt("discord", "clientId").and_then(|v| v.as_str().map(|s| s.trim().to_string())).unwrap_or_default();
            let secret = secrets::get("discord_client_secret");
            let (Some(secret), false) = (secret, client_id.is_empty()) else {
                status(&app, "setup", "Add your Discord Client ID and Client Secret in Settings.");
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            };
            let Some((r, w)) = connect().await else {
                status(&app, "offline", "Open the Discord desktop app.");
                tokio::time::sleep(Duration::from_secs(10)).await;
                continue;
            };
            if let Err(e) = session(&app, &client_id, &secret, r, w).await {
                status(&app, "error", &e);
            }
            *cmd_tx().lock().unwrap() = None;
            tokio::time::sleep(Duration::from_secs(5)).await;
        }
    });
}

/// `discord_set`: change your own mute / deafen.
#[tauri::command]
pub fn discord_set(mute: Option<bool>, deaf: Option<bool>) -> Result<(), String> {
    let mut args = serde_json::Map::new();
    if let Some(m) = mute {
        args.insert("mute".into(), json!(m));
    }
    if let Some(d) = deaf {
        args.insert("deaf".into(), json!(d));
    }
    let tx = cmd_tx().lock().unwrap().clone().ok_or("Discord is not connected")?;
    tx.send(Value::Object(args)).map_err(|e| e.to_string())
}
