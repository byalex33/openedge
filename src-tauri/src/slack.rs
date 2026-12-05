//! Slack: unread counts for the channels you pick, and status buttons (Focus, Lunch, In a
//! call, Clear). Uses a user token (xoxp-) from your own Slack app, kept in the credential store.
//!
//! Slack has no documented call for "unread count per channel" except DMs. For channels we
//! read `last_read` from conversations.info and count newer messages with
//! conversations.history (your own app counts as an internal app, so normal rate limits apply).

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

const API: &str = "https://slack.com/api";

async fn call(token: &str, method: &str, form: &[(&str, String)]) -> Result<Value, String> {
    let v: Value = crate::http::client()
        .post(format!("{API}/{method}"))
        .bearer_auth(token)
        .form(form)
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?
        .json()
        .await
        .map_err(|e| e.without_url().to_string())?;
    if v["ok"] != true {
        let e = v["error"].as_str().unwrap_or("error");
        return Err(match e {
            "invalid_auth" | "not_authed" | "token_revoked" => "Slack refused the token (Settings › Slack)".into(),
            "missing_scope" => format!("Slack token lacks a scope ({})", v["needed"].as_str().unwrap_or("?")),
            "ratelimited" => "Slack is rate limiting, waiting".into(),
            other => format!("Slack: {other}"),
        });
    }
    Ok(v)
}

fn cache() -> &'static crate::state::Ttl {
    static C: crate::state::Ttl = crate::state::Ttl::new();
    &C
}

/// `slack_summary`: { state, channels: [{ id, name, unread, mention }], status: { text, emoji }, snooze }.
#[tauri::command]
pub async fn slack_summary(app: AppHandle, fresh: Option<bool>) -> Result<Value, String> {
    let Some(token) = crate::secrets::get("slack_token") else { return Ok(json!({ "state": "no_token" })) };
    if !fresh.unwrap_or(false) {
        if let Some(v) = cache().get(90).filter(|v| !v.is_null()) {
            return Ok(v);
        }
    }
    let wanted: Vec<String> = app
        .state::<crate::state::Shared>()
        .widget_opt("slack", "channels")
        .and_then(|v| v.as_str().map(String::from))
        .unwrap_or_default()
        .split(|c: char| c == '\n' || c == ',')
        .map(|s| s.trim().trim_start_matches('#').to_string())
        .filter(|s| !s.is_empty())
        .take(8)
        .collect();

    let me = call(&token, "auth.test", &[]).await?;
    let uid = me["user_id"].as_str().unwrap_or("").to_string();

    // Names -> ids: only list conversations when a name (not an id like C0123) is given.
    let is_id = |s: &str| s.len() >= 9 && s.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit());
    let mut names = std::collections::HashMap::new();
    if wanted.iter().any(|w| !is_id(w)) {
        let l = call(&token, "users.conversations", &[("types", "public_channel,private_channel".into()), ("exclude_archived", "true".into()), ("limit", "200".into())]).await?;
        for c in l["channels"].as_array().into_iter().flatten() {
            names.insert(c["name"].as_str().unwrap_or("").to_lowercase(), c["id"].as_str().unwrap_or("").to_string());
        }
    }

    let mut out = vec![];
    for w in &wanted {
        let id = if is_id(w) { w.clone() } else { names.get(&w.to_lowercase()).cloned().unwrap_or_default() };
        if id.is_empty() {
            out.push(json!({ "id": w, "name": w, "unread": null, "error": "not a member" }));
            continue;
        }
        let info = call(&token, "conversations.info", &[("channel", id.clone())]).await?;
        let c = &info["channel"];
        let name = c["name"].as_str().map(|n| format!("#{n}")).unwrap_or_else(|| "Direct message".into());
        let (mut unread, mut mention) = (c["unread_count_display"].as_u64(), false);
        if unread.is_none() {
            if let Some(lr) = c["last_read"].as_str().filter(|s| *s != "0000000000.000000") {
                let h = call(&token, "conversations.history", &[("channel", id.clone()), ("oldest", lr.to_string()), ("limit", "100".into())]).await?;
                let msgs: Vec<&Value> = h["messages"].as_array().into_iter().flatten().filter(|m| m["subtype"].is_null() && m["user"].as_str() != Some(uid.as_str())).collect();
                mention = msgs.iter().any(|m| m["text"].as_str().is_some_and(|t| t.contains(&format!("<@{uid}>"))));
                unread = Some(msgs.len() as u64);
            }
        }
        out.push(json!({ "id": id, "name": name, "unread": unread, "mention": mention }));
    }

    let prof = call(&token, "users.profile.get", &[]).await.ok();
    let dnd = call(&token, "dnd.info", &[]).await.ok();
    let v = json!({
        "state": "ok", "team": me["team"], "user": me["user"],
        "channels": out,
        "status": { "text": prof.as_ref().map(|p| p["profile"]["status_text"].clone()), "emoji": prof.as_ref().map(|p| p["profile"]["status_emoji"].clone()) },
        "snooze": dnd.as_ref().map(|d| d["snooze_enabled"].clone()),
    });
    cache().put(&v);
    Ok(v)
}

/// `slack_status`: preset = focus | lunch | call | clear; minutes = how long (0 = until cleared).
#[tauri::command]
pub async fn slack_status(preset: String, minutes: Option<u64>) -> Result<(), String> {
    let token = crate::secrets::get("slack_token").ok_or("add a Slack token in Settings")?;
    let mins = minutes.unwrap_or(60);
    let (text, emoji) = match preset.as_str() {
        "focus" => ("Focusing", ":headphones:"),
        "lunch" => ("Lunch", ":sandwich:"),
        "call" => ("In a call", ":telephone_receiver:"),
        "clear" => ("", ""),
        _ => return Err("unknown status".into()),
    };
    let exp = if mins == 0 || preset == "clear" {
        0
    } else {
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0) + mins * 60
    };
    let profile = json!({ "status_text": text, "status_emoji": emoji, "status_expiration": exp }).to_string();
    call(&token, "users.profile.set", &[("profile", profile)]).await?;
    if preset == "focus" {
        call(&token, "dnd.setSnooze", &[("num_minutes", mins.max(1).to_string())]).await?;
    } else if preset == "clear" {
        let _ = call(&token, "dnd.endSnooze", &[]).await;
    }
    cache().put(&Value::Null);
    Ok(())
}
