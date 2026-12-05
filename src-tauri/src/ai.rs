//! AI agent usage limits, the way CodexBar (MIT, github.com/steipete/CodexBar) reads them.
//!
//! - Claude Code: OAuth token from `~/.claude/.credentials.json` (or `$CLAUDE_CONFIG_DIR`),
//!   GET https://api.anthropic.com/api/oauth/usage
//! - Codex: token from `~/.codex/auth.json` (or `$CODEX_HOME`),
//!   GET https://chatgpt.com/backend-api/wham/usage
//!
//! Read-only: openedge never refreshes, writes or moves these tokens, and sends each one only
//! to its own provider. When a token has expired, the widget asks you to open the CLI once.
//! These endpoints are not public APIs and can change without notice.

use crate::http::client;
use serde_json::{json, Value};
use std::path::PathBuf;

fn home() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).map(PathBuf::from)
}

fn read_json(p: PathBuf) -> Option<Value> {
    serde_json::from_str(&std::fs::read_to_string(p).ok()?).ok()
}

/// Percent used. Both endpoints report 0..100 (CodexBar reads them the same way).
fn pct(v: &Value) -> Option<f64> {
    v.as_f64().map(|n| n.clamp(0.0, 100.0))
}

/// Reset time as Unix milliseconds: ISO string, Unix seconds, or seconds-from-now.
fn reset_ms(at: &Value, after: &Value) -> Option<i64> {
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).ok()?.as_millis() as i64;
    if let Some(s) = at.as_str() {
        return parse_iso(s);
    }
    if let Some(n) = at.as_f64() {
        return Some(if n > 1e12 { n as i64 } else { (n * 1000.0) as i64 });
    }
    after.as_f64().map(|s| now + (s * 1000.0) as i64)
}

/// Minimal RFC 3339 parser (YYYY-MM-DDTHH:MM:SS[.frac][Z|±HH:MM]) to Unix ms.
fn parse_iso(s: &str) -> Option<i64> {
    let b = s.as_bytes();
    if b.len() < 19 {
        return None;
    }
    let n = |r: std::ops::Range<usize>| s.get(r)?.parse::<i64>().ok();
    let (y, mo, d, h, mi, se) = (n(0..4)?, n(5..7)?, n(8..10)?, n(11..13)?, n(14..16)?, n(17..19)?);
    let (yy, mm) = if mo <= 2 { (y - 1, mo + 9) } else { (y, mo - 3) };
    let era = yy.div_euclid(400);
    let yoe = yy - era * 400;
    let doy = (153 * mm + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146097 + doe - 719468;
    let mut secs = days * 86400 + h * 3600 + mi * 60 + se;
    let rest = &s[19..];
    let tz = rest.trim_start_matches(|c: char| c == '.' || c.is_ascii_digit());
    if tz.len() >= 6 && (tz.starts_with('+') || tz.starts_with('-')) {
        let off = tz[1..3].parse::<i64>().ok()? * 3600 + tz[4..6].parse::<i64>().ok()? * 60;
        secs -= if tz.starts_with('+') { off } else { -off };
    }
    Some(secs * 1000)
}

fn window(label: &str, v: &Value) -> Option<Value> {
    if v.is_null() {
        return None;
    }
    let used = pct(&v["utilization"]).or_else(|| pct(&v["used_percent"]))?;
    Some(json!({ "label": label, "used": used, "resetsAt": reset_ms(&v["resets_at"].clone().or_null(&v["reset_at"]), &v["reset_after_seconds"]) }))
}

trait OrNull {
    fn or_null(self, other: &Value) -> Value;
}
impl OrNull for Value {
    fn or_null(self, other: &Value) -> Value {
        if self.is_null() { other.clone() } else { self }
    }
}

async fn claude() -> Value {
    let dir = std::env::var_os("CLAUDE_CONFIG_DIR").map(PathBuf::from).or_else(|| home().map(|h| h.join(".claude")));
    let Some(creds) = dir.and_then(|d| read_json(d.join(".credentials.json"))) else {
        return json!({ "id": "claude", "name": "Claude Code", "status": "missing", "message": "Sign in with the claude CLI on this PC." });
    };
    let o = &creds["claudeAiOauth"];
    let Some(token) = o["accessToken"].as_str() else {
        return json!({ "id": "claude", "name": "Claude Code", "status": "missing", "message": "No Claude Code sign-in found." });
    };
    let plan = o["subscriptionType"].clone();
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0);
    if o["expiresAt"].as_i64().is_some_and(|e| e < now) {
        return json!({ "id": "claude", "name": "Claude Code", "plan": plan, "status": "expired", "message": "Sign-in expired. Run claude once to refresh it." });
    }
    let res = client()
        .get("https://api.anthropic.com/api/oauth/usage")
        .bearer_auth(token)
        .header("anthropic-beta", "oauth-2025-04-20")
        .send()
        .await;
    let v: Value = match res {
        Ok(r) if r.status().is_success() => r.json().await.unwrap_or(Value::Null),
        Ok(r) if r.status().as_u16() == 401 => return json!({ "id": "claude", "name": "Claude Code", "plan": plan, "status": "expired", "message": "Sign-in expired. Run claude once to refresh it." }),
        Ok(r) => return json!({ "id": "claude", "name": "Claude Code", "plan": plan, "status": "error", "message": format!("HTTP {}", r.status().as_u16()) }),
        Err(e) => return json!({ "id": "claude", "name": "Claude Code", "plan": plan, "status": "error", "message": e.to_string() }),
    };
    let windows: Vec<Value> = [("Session · 5 h", "five_hour"), ("Week", "seven_day"), ("Week · Opus", "seven_day_opus"), ("Week · Sonnet", "seven_day_sonnet")]
        .iter()
        .filter_map(|(l, k)| window(l, &v[*k]))
        .collect();
    json!({ "id": "claude", "name": "Claude Code", "plan": plan, "status": "ok", "windows": windows })
}

async fn codex() -> Value {
    let dir = std::env::var_os("CODEX_HOME").map(PathBuf::from).or_else(|| home().map(|h| h.join(".codex")));
    let Some(auth) = dir.and_then(|d| read_json(d.join("auth.json"))) else {
        return json!({ "id": "codex", "name": "Codex", "status": "missing", "message": "Sign in with the codex CLI on this PC." });
    };
    let t = &auth["tokens"];
    let Some(token) = t["access_token"].as_str() else {
        return json!({ "id": "codex", "name": "Codex", "status": "missing", "message": "No ChatGPT sign-in in Codex (API-key mode has no limits to show)." });
    };
    let mut rb = client().get("https://chatgpt.com/backend-api/wham/usage").bearer_auth(token);
    if let Some(acc) = t["account_id"].as_str() {
        rb = rb.header("ChatGPT-Account-Id", acc);
    }
    let v: Value = match rb.send().await {
        Ok(r) if r.status().is_success() => r.json().await.unwrap_or(Value::Null),
        Ok(r) if r.status().as_u16() == 401 => return json!({ "id": "codex", "name": "Codex", "status": "expired", "message": "Sign-in expired. Run codex once to refresh it." }),
        Ok(r) => return json!({ "id": "codex", "name": "Codex", "status": "error", "message": format!("HTTP {}", r.status().as_u16()) }),
        Err(e) => return json!({ "id": "codex", "name": "Codex", "status": "error", "message": e.to_string() }),
    };
    let rl = &v["rate_limit"];
    let windows: Vec<Value> = [("Session · 5 h", "primary_window"), ("Week", "secondary_window")].iter().filter_map(|(l, k)| window(l, &rl[*k])).collect();
    json!({ "id": "codex", "name": "Codex", "plan": v["plan_type"], "status": "ok", "windows": windows })
}

static CACHE: crate::state::Ttl = crate::state::Ttl::new();

/// Cached for 2 minutes: the dashboard remounts widgets when settings change.
#[tauri::command]
pub async fn ai_usage() -> Value {
    if let Some(v) = CACHE.get(120) {
        return v;
    }
    let (c, x) = tokio::join!(claude(), codex());
    let v = json!({ "providers": [c, x] });
    CACHE.put(&v);
    v
}
