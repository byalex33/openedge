//! GitHub widget data. The token stays in the credential store; the UI only ever sees the
//! summary below. Repos to watch come from the widget's settings.

use crate::{http::client, secrets, state::Shared};
use serde_json::{json, Value};
use tauri::State;

const API: &str = "https://api.github.com";

async fn get(token: &str, path: &str) -> Result<Value, String> {
    let r = client()
        .get(format!("{API}{path}"))
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = r.status();
    let v: Value = r.json().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("GitHub {}: {}", status.as_u16(), v["message"].as_str().unwrap_or("")));
    }
    Ok(v)
}

fn repos(state: &Shared) -> Vec<String> {
    state
        .widget_opt("github", "repos")
        .and_then(|v| v.as_str().map(String::from))
        .unwrap_or_default()
        .lines()
        .map(|l| l.trim().trim_start_matches("https://github.com/").trim_end_matches('/').to_string())
        .filter(|l| l.split('/').count() == 2)
        .take(8)
        .collect()
}

fn pr(i: &Value) -> Value {
    json!({
        "title": i["title"], "number": i["number"], "url": i["html_url"], "draft": i["draft"],
        "repo": i["repository_url"].as_str().unwrap_or("").trim_start_matches("https://api.github.com/repos/"),
        "updated": i["updated_at"],
    })
}

static CACHE: crate::state::Ttl = crate::state::Ttl::new();

/// Cached for 90 s (search API allows 30 calls a minute; one summary costs 5 + 2 per repo).
/// `fresh` skips the cache (after the token or repo list changes).
#[tauri::command]
pub async fn github_summary(state: State<'_, Shared>, fresh: Option<bool>) -> Result<Value, String> {
    if !fresh.unwrap_or(false) {
        if let Some(v) = CACHE.get(90) {
            return Ok(v);
        }
    }
    let v = summary(&state).await?;
    CACHE.put(&v);
    Ok(v)
}

async fn summary(state: &Shared) -> Result<Value, String> {
    let Some(token) = secrets::get("github_token") else { return Ok(json!({ "state": "no_token" })) };
    let user = get(&token, "/user").await?;
    let login = user["login"].as_str().unwrap_or("").to_string();

    let (review, mine, notes) = tokio::join!(
        get(&token, "/search/issues?q=is:open+is:pr+review-requested:@me+archived:false&per_page=6"),
        get(&token, "/search/issues?q=is:open+is:pr+author:@me+archived:false&per_page=6"),
        get(&token, "/notifications?per_page=12"),
    );

    let mut ci = vec![];
    for r in repos(state) {
        let (runs_path, info_path) = (format!("/repos/{r}/actions/runs?per_page=1"), format!("/repos/{r}"));
        let (runs, info) = tokio::join!(get(&token, &runs_path), get(&token, &info_path));
        let run = runs.as_ref().ok().and_then(|v| v["workflow_runs"].get(0).cloned()).unwrap_or(Value::Null);
        let info = info.unwrap_or(Value::Null);
        ci.push(json!({
            "repo": r,
            "status": run["status"], "conclusion": run["conclusion"], "workflow": run["name"],
            "branch": run["head_branch"], "url": run["html_url"], "updated": run["updated_at"],
            "stars": info["stargazers_count"], "forks": info["forks_count"], "issues": info["open_issues_count"],
        }));
    }

    let gql = json!({ "query": "query { viewer { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount date } } } } } }" });
    let cal = async {
        let r = client().post(format!("{API}/graphql")).bearer_auth(&token).json(&gql).send().await.ok()?;
        let v: Value = r.json().await.ok()?;
        let c = v.pointer("/data/viewer/contributionsCollection/contributionCalendar")?.clone();
        let days: Vec<Value> = c["weeks"].as_array()?.iter().flat_map(|w| w["contributionDays"].as_array().cloned().unwrap_or_default()).map(|d| d["contributionCount"].clone()).collect();
        Some(json!({ "total": c["totalContributions"], "days": days }))
    }
    .await;

    let items = |v: &Result<Value, String>| v.as_ref().ok().and_then(|v| v["items"].as_array().cloned()).unwrap_or_default().iter().map(pr).collect::<Vec<_>>();
    let notifications: Vec<Value> = notes
        .as_ref()
        .ok()
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default()
        .iter()
        .map(|n| json!({ "id": n["id"], "title": n["subject"]["title"], "type": n["subject"]["type"], "repo": n["repository"]["full_name"], "reason": n["reason"], "updated": n["updated_at"] }))
        .collect();

    Ok(json!({
        "state": "ok", "login": login,
        "review": items(&review), "mine": items(&mine),
        "notifications": notifications, "ci": ci, "calendar": cal,
    }))
}

/// Mark one notification thread as read ("done" button in the Inbox tab).
#[tauri::command]
pub async fn github_mark_read(id: String) -> Result<(), String> {
    let token = secrets::get("github_token").ok_or("no token")?;
    if !id.chars().all(|c| c.is_ascii_digit()) {
        return Err("bad id".into());
    }
    client()
        .patch(format!("{API}/notifications/threads/{id}"))
        .bearer_auth(token)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}
