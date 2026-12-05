//! Twitch viewer count for the Stream widget: Helix `streams` with an app access token
//! (client-credentials grant). Client ID comes from the widget settings, the client secret
//! from the credential store. Chat is read in the page over Twitch's anonymous IRC socket.

use serde_json::{json, Value};
use std::sync::Mutex;
use std::time::{Duration, Instant};

fn token_cache() -> &'static Mutex<Option<(String, String, Instant)>> {
    static T: std::sync::OnceLock<Mutex<Option<(String, String, Instant)>>> = std::sync::OnceLock::new();
    T.get_or_init(Default::default)
}

async fn app_token(client_id: &str, secret: &str) -> Result<String, String> {
    if let Some((id, tok, until)) = token_cache().lock().unwrap().clone() {
        if id == client_id && Instant::now() < until {
            return Ok(tok);
        }
    }
    let r: Value = crate::http::client()
        .post("https://id.twitch.tv/oauth2/token")
        .form(&[("client_id", client_id), ("client_secret", secret), ("grant_type", "client_credentials")])
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?
        .json()
        .await
        .map_err(|e| e.without_url().to_string())?;
    let tok = r["access_token"].as_str().ok_or("Twitch refused the Client ID or secret")?.to_string();
    let secs = r["expires_in"].as_u64().unwrap_or(3600).saturating_sub(300);
    *token_cache().lock().unwrap() = Some((client_id.into(), tok.clone(), Instant::now() + Duration::from_secs(secs)));
    Ok(tok)
}

/// `twitch_stream`: { state: "setup" | "offline" | "live", viewers, title, game, startedAt }.
#[tauri::command]
pub async fn twitch_stream(app: tauri::AppHandle) -> Result<Value, String> {
    use tauri::Manager;
    let st = app.state::<crate::state::Shared>();
    let s = |k: &str| st.widget_opt("stream", k).and_then(|v| v.as_str().map(|x| x.trim().to_string())).unwrap_or_default();
    let (login, client_id) = (s("twitchChannel").to_lowercase(), s("twitchClientId"));
    let secret = crate::secrets::get("twitch_client_secret");
    if login.is_empty() || client_id.is_empty() || secret.is_none() {
        return Ok(json!({ "state": "setup" }));
    }
    let tok = app_token(&client_id, &secret.unwrap()).await?;
    let resp = crate::http::client()
        .get("https://api.twitch.tv/helix/streams")
        .query(&[("user_login", login.as_str())])
        .header("Client-Id", &client_id)
        .bearer_auth(&tok)
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?;
    if resp.status().as_u16() == 401 {
        *token_cache().lock().unwrap() = None;
        return Err("Twitch token expired, retrying".into());
    }
    let r: Value = resp.json().await.map_err(|e| e.without_url().to_string())?;
    Ok(match r["data"].get(0) {
        Some(d) => json!({ "state": "live", "viewers": d["viewer_count"], "title": d["title"], "game": d["game_name"], "startedAt": d["started_at"] }),
        None => json!({ "state": "offline" }),
    })
}
