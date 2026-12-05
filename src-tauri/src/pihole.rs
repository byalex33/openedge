//! Pi-hole: today's queries, blocked share, blocklist size, top blocked domains, and a
//! "pause blocking" button. Works with Pi-hole v6 (REST API, session login) and falls back to
//! the v5 api.php. The address comes from the widget settings, the password from the
//! credential store; the v6 session is kept here and reused (Pi-hole allows few sessions).

use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

fn sid() -> &'static Mutex<Option<String>> {
    static S: std::sync::OnceLock<Mutex<Option<String>>> = std::sync::OnceLock::new();
    S.get_or_init(Default::default)
}

fn base(app: &AppHandle) -> Result<String, String> {
    let host = app.state::<crate::state::Shared>().widget_opt("pihole", "host").and_then(|v| v.as_str().map(String::from)).unwrap_or_default();
    crate::lan::base(&host, "http", None)
}

async fn login(base: &str) -> Result<Option<String>, String> {
    let pw = crate::secrets::get("pihole_password").unwrap_or_default();
    let r = crate::lan::client().post(format!("{base}/api/auth")).json(&json!({ "password": pw })).send().await.map_err(crate::lan::err)?;
    let status = r.status().as_u16();
    let v: Value = r.json().await.unwrap_or(Value::Null);
    if status == 401 {
        return Err("Pi-hole rejected the password (Settings › Pi-hole)".into());
    }
    if status == 429 {
        return Err("Pi-hole is rate limiting logins, waiting".into());
    }
    if v["error"]["key"].is_string() {
        return Err(v["error"]["message"].as_str().unwrap_or("Pi-hole login failed").into());
    }
    let s = v["session"]["sid"].as_str().map(String::from);
    *sid().lock().unwrap() = s.clone();
    Ok(s)
}

/// v6 call with the stored session; logs in again once on 401. Ok(None) = not a v6 Pi-hole.
async fn v6(base: &str, method: reqwest::Method, path: &str, body: Option<Value>) -> Result<Option<Value>, String> {
    for attempt in 0..2 {
        let cur = sid().lock().unwrap().clone();
        let mut rb = crate::lan::client().request(method.clone(), format!("{base}/api/{path}"));
        if let Some(s) = &cur {
            rb = rb.header("X-FTL-SID", s);
        }
        if let Some(b) = &body {
            rb = rb.json(b);
        }
        let r = rb.send().await.map_err(crate::lan::err)?;
        match r.status().as_u16() {
            404 => return Ok(None),
            401 if attempt == 0 => {
                login(base).await?;
                continue;
            }
            401 => return Err("Pi-hole needs the password (Settings › Pi-hole)".into()),
            _ => return r.json().await.map(Some).map_err(|_| "unexpected answer from Pi-hole".to_string()),
        }
    }
    Err("Pi-hole login failed".into())
}

async fn v5(base: &str, query: &str) -> Result<Value, String> {
    let token = crate::secrets::get("pihole_password").unwrap_or_default();
    crate::lan::client()
        .get(format!("{base}/admin/api.php?{query}&auth={}", url::form_urlencoded::byte_serialize(token.as_bytes()).collect::<String>()))
        .send()
        .await
        .map_err(crate::lan::err)?
        .json()
        .await
        .map_err(|_| "this does not look like a Pi-hole".to_string())
}

/// `pihole_summary`: { state, version, total, blocked, percent, domains, blocking, timer, top: [{domain,count}] }.
#[tauri::command]
pub async fn pihole_summary(app: AppHandle) -> Result<Value, String> {
    let b = match base(&app) {
        Ok(b) => b,
        Err(e) if e == "no address set" => return Ok(json!({ "state": "setup" })),
        Err(e) => return Err(e),
    };
    use reqwest::Method;
    if let Some(s) = v6(&b, Method::GET, "stats/summary", None).await? {
        let bl = v6(&b, Method::GET, "dns/blocking", None).await?.unwrap_or_default();
        let top = v6(&b, Method::GET, "stats/top_domains?blocked=true&count=5", None).await?.unwrap_or_default();
        return Ok(json!({
            "state": "ok", "version": 6,
            "total": s["queries"]["total"], "blocked": s["queries"]["blocked"], "percent": s["queries"]["percent_blocked"],
            "domains": s["gravity"]["domains_being_blocked"], "clients": s["clients"]["active"],
            "blocking": bl["blocking"], "timer": bl["timer"],
            "top": top["domains"],
        }));
    }
    let s = v5(&b, "summaryRaw").await?;
    if s.as_array().is_some_and(|a| a.is_empty()) || s.get("dns_queries_today").is_none() {
        return Err("Pi-hole v5 needs the API token (Settings › API on the Pi-hole) in the password field".into());
    }
    let top = v5(&b, "topItems=5").await.unwrap_or_default();
    let top_list: Vec<Value> = top["top_ads"].as_object().map(|m| m.iter().map(|(d, c)| json!({ "domain": d, "count": c })).collect()).unwrap_or_default();
    Ok(json!({
        "state": "ok", "version": 5,
        "total": s["dns_queries_today"], "blocked": s["ads_blocked_today"], "percent": s["ads_percentage_today"],
        "domains": s["domains_being_blocked"], "clients": s["unique_clients"],
        "blocking": s["status"], "timer": null, "top": top_list,
    }))
}

/// `pihole_blocking`: enable = true turns blocking back on; false pauses it for `seconds`.
#[tauri::command]
pub async fn pihole_blocking(app: AppHandle, enable: bool, seconds: Option<u64>) -> Result<Value, String> {
    let b = base(&app)?;
    let timer = if enable { Value::Null } else { json!(seconds.unwrap_or(300)) };
    if let Some(r) = v6(&b, reqwest::Method::POST, "dns/blocking", Some(json!({ "blocking": enable, "timer": timer }))).await? {
        return Ok(r);
    }
    let q = if enable { "enable".to_string() } else { format!("disable={}", seconds.unwrap_or(300)) };
    v5(&b, &q).await
}
