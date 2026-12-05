//! One shared HTTP client for every feed the UI asks for (ADS-B, Open-Meteo, iCal,
//! Overpass, RainViewer, Jolpica, OpenF1). Responses can be cached in memory, and on disk
//! when the cache time is an hour or more (so the OSM basemap survives restarts).

use serde::{Deserialize, Serialize};
use std::{
    collections::{hash_map::DefaultHasher, HashMap},
    hash::{Hash, Hasher},
    path::PathBuf,
    sync::{Mutex, OnceLock},
    time::{Duration, Instant, SystemTime},
};
use tauri::{AppHandle, Manager};

pub fn client() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(concat!("openedge/", env!("CARGO_PKG_VERSION"), " (+https://github.com/byalex33/openedge)"))
            .timeout(Duration::from_secs(25))
            .gzip(true)
            .build()
            .expect("http client")
    })
}

fn mem() -> &'static Mutex<HashMap<u64, (Instant, u16, String)>> {
    static M: OnceLock<Mutex<HashMap<u64, (Instant, u16, String)>>> = OnceLock::new();
    M.get_or_init(Default::default)
}

#[derive(Deserialize)]
pub struct FetchReq {
    url: String,
    #[serde(default)]
    method: Option<String>,
    #[serde(default)]
    headers: HashMap<String, String>,
    #[serde(default)]
    body: Option<String>,
    /// Seconds to reuse a previous answer. 0 = always fetch.
    #[serde(default)]
    cache: u64,
}

#[derive(Serialize, Clone)]
pub struct FetchRes {
    status: u16,
    text: String,
    cached: bool,
}

fn disk_path(app: &AppHandle, key: u64) -> Option<PathBuf> {
    let dir = app.path().app_cache_dir().ok()?.join("http");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join(format!("{key:016x}.txt")))
}

/// `fetch_text` command: the UI's only way out to the network.
#[tauri::command]
pub async fn fetch_text(app: AppHandle, req: FetchReq) -> Result<FetchRes, String> {
    if !(req.url.starts_with("https://") || req.url.starts_with("http://")) {
        return Err("only http(s) URLs".into());
    }
    let method = req.method.as_deref().unwrap_or("GET").to_uppercase();
    let mut h = DefaultHasher::new();
    (&method, &req.url, &req.body).hash(&mut h);
    let key = h.finish();

    if req.cache > 0 {
        if let Some((t, status, text)) = mem().lock().unwrap().get(&key) {
            if t.elapsed() < Duration::from_secs(req.cache) {
                return Ok(FetchRes { status: *status, text: text.clone(), cached: true });
            }
        }
        if req.cache >= 3600 {
            if let Some(p) = disk_path(&app, key) {
                let fresh = std::fs::metadata(&p)
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|m| SystemTime::now().duration_since(m).ok())
                    .is_some_and(|age| age < Duration::from_secs(req.cache));
                if fresh {
                    if let Ok(text) = std::fs::read_to_string(&p) {
                        return Ok(FetchRes { status: 200, text, cached: true });
                    }
                }
            }
        }
    }

    let m = reqwest::Method::from_bytes(method.as_bytes()).map_err(|e| e.to_string())?;
    let mut rb = client().request(m, &req.url);
    for (k, v) in &req.headers {
        rb = rb.header(k, v);
    }
    if let Some(b) = req.body {
        rb = rb.body(b);
    }
    let resp = rb.send().await.map_err(|e| e.to_string())?;
    let status = resp.status().as_u16();
    let text = resp.text().await.map_err(|e| e.to_string())?;

    if req.cache > 0 && (200..300).contains(&status) {
        mem().lock().unwrap().insert(key, (Instant::now(), status, text.clone()));
        if req.cache >= 3600 {
            if let Some(p) = disk_path(&app, key) {
                let _ = std::fs::write(p, &text);
            }
        }
    }
    Ok(FetchRes { status, text, cached: false })
}
