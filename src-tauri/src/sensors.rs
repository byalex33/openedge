//! PC stats, network and idle time, sampled once a second and pushed to the UI as
//! `feed:system`, `feed:network` and `feed:idle` events.
//!
//! Sources, best first; a value with no source is sent as null (the UI hides it):
//!   CPU load, RAM, network bytes: sysinfo (always)
//!   NVIDIA GPU load / temperature / power: NVML (ships with the NVIDIA driver)
//!   CPU temperature, AMD/Intel GPU: LibreHardwareMonitor's web server (http://localhost:8085)
//!   Ping: TCP connect time to a host chosen in the Network widget (default 1.1.1.1:443)

use crate::state::Shared;
use serde::Serialize;
use serde_json::Value;
use std::{
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use sysinfo::{Components, Networks, System};
use tauri::{AppHandle, Manager};

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
struct SystemFeed {
    cpu: f32,
    cpu_temp: Option<f32>,
    gpu: Option<f32>,
    gpu_temp: Option<f32>,
    gpu_power: Option<f32>,
    gpu_name: Option<String>,
    ram_used: f64,
    ram_total: f64,
    fps: Option<f32>,
}

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
struct NetworkFeed {
    down: f64, // bytes per second
    up: f64,
    ping: Option<f64>, // ms
    ping_host: String,
}

#[derive(Default, Clone)]
struct Lhm {
    cpu_temp: Option<f32>,
    gpu: Option<f32>,
    gpu_temp: Option<f32>,
    gpu_power: Option<f32>,
    gpu_name: Option<String>,
}

/// LibreHardwareMonitor values look like "45.0 °C", "12.3 %", "88.1 W".
fn num(v: &Value) -> Option<f32> {
    v.as_str()?.split_whitespace().next()?.replace(',', ".").parse().ok()
}

/// Walk LHM's data.json tree: computer > hardware > category (Temperatures, Load, Powers) > sensor.
fn parse_lhm(root: &Value) -> Lhm {
    let mut out = Lhm::default();
    let hardware = root["Children"].as_array().into_iter().flatten().flat_map(|c| c["Children"].as_array().into_iter().flatten());
    for hw in hardware {
        let img = hw["ImageURL"].as_str().unwrap_or("").to_lowercase();
        let is_cpu = img.contains("cpu");
        let is_gpu = img.contains("nvidia") || img.contains("ati") || img.contains("amd") && !is_cpu || img.contains("gpu");
        for cat in hw["Children"].as_array().into_iter().flatten() {
            let cname = cat["Text"].as_str().unwrap_or("");
            for s in cat["Children"].as_array().into_iter().flatten() {
                let name = s["Text"].as_str().unwrap_or("");
                let val = num(&s["Value"]);
                match (is_cpu, is_gpu, cname) {
                    (true, _, "Temperatures") if out.cpu_temp.is_none() && (name.contains("Package") || name.contains("Tctl") || name.contains("Core Average")) => out.cpu_temp = val,
                    (_, true, "Load") if out.gpu.is_none() && name == "GPU Core" => out.gpu = val,
                    (_, true, "Temperatures") if out.gpu_temp.is_none() && name == "GPU Core" => out.gpu_temp = val,
                    (_, true, "Powers") if out.gpu_power.is_none() && (name.contains("Package") || name.contains("Power")) => out.gpu_power = val,
                    _ => {}
                }
            }
        }
        if is_gpu && out.gpu_name.is_none() {
            out.gpu_name = hw["Text"].as_str().map(String::from);
        }
    }
    out
}

async fn tcp_ping(host: &str) -> Option<f64> {
    let addr = if host.contains(':') { host.to_string() } else { format!("{host}:443") };
    let t = Instant::now();
    tokio::time::timeout(Duration::from_secs(2), tokio::net::TcpStream::connect(addr)).await.ok()?.ok()?;
    Some(t.elapsed().as_secs_f64() * 1000.0)
}

pub fn start(app: AppHandle) {
    let ping: Arc<Mutex<(Option<f64>, String)>> = Arc::new(Mutex::new((None, String::new())));
    let lhm: Arc<Mutex<Lhm>> = Arc::new(Mutex::new(Lhm::default()));

    // Slow sources on the async runtime: ping every 2 s, LibreHardwareMonitor every 2 s.
    {
        let (app, ping, lhm) = (app.clone(), ping.clone(), lhm.clone());
        tauri::async_runtime::spawn(async move {
            loop {
                let host = app
                    .state::<Shared>()
                    .widget_opt("network", "pingHost")
                    .and_then(|v| v.as_str().map(String::from))
                    .filter(|h| !h.trim().is_empty())
                    .unwrap_or_else(|| "1.1.1.1".into());
                let ms = tcp_ping(host.trim()).await;
                *ping.lock().unwrap() = (ms, host);

                let got = async {
                    let r = crate::http::client().get("http://localhost:8085/data.json").timeout(Duration::from_millis(800)).send().await.ok()?;
                    r.json::<Value>().await.ok()
                }
                .await;
                *lhm.lock().unwrap() = got.map(|v| parse_lhm(&v)).unwrap_or_default();
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
        });
    }

    // Fast sources on a plain thread, once a second.
    std::thread::spawn(move || {
        let mut sys = System::new();
        let mut nets = Networks::new_with_refreshed_list();
        let mut comps = Components::new_with_refreshed_list();
        let nvml = nvml_wrapper::Nvml::init().ok();
        let mut last = Instant::now();
        loop {
            std::thread::sleep(Duration::from_secs(1));
            sys.refresh_cpu_usage();
            sys.refresh_memory();
            nets.refresh(true);
            let secs = last.elapsed().as_secs_f64().max(0.2);
            last = Instant::now();

            let mut f = SystemFeed {
                cpu: sys.global_cpu_usage(),
                ram_used: sys.used_memory() as f64,
                ram_total: sys.total_memory() as f64,
                ..Default::default()
            };

            if let Some(dev) = nvml.as_ref().and_then(|n| n.device_by_index(0).ok()) {
                f.gpu = dev.utilization_rates().ok().map(|u| u.gpu as f32);
                f.gpu_temp = dev.temperature(nvml_wrapper::enum_wrappers::device::TemperatureSensor::Gpu).ok().map(|t| t as f32);
                f.gpu_power = dev.power_usage().ok().map(|mw| mw as f32 / 1000.0);
                f.gpu_name = dev.name().ok();
            }
            let l = lhm.lock().unwrap().clone();
            f.cpu_temp = l.cpu_temp;
            f.gpu = f.gpu.or(l.gpu);
            f.gpu_temp = f.gpu_temp.or(l.gpu_temp);
            f.gpu_power = f.gpu_power.or(l.gpu_power);
            f.gpu_name = f.gpu_name.or(l.gpu_name);
            if f.cpu_temp.is_none() {
                comps.refresh(false);
                f.cpu_temp = comps
                    .iter()
                    .find(|c| {
                        let n = c.label().to_lowercase();
                        n.contains("package") || n.contains("tctl") || n.contains("cpu")
                    })
                    .and_then(|c| c.temperature());
            }

            let (mut down, mut up) = (0u64, 0u64);
            for (name, d) in &nets {
                let n = name.to_lowercase();
                if n.starts_with("lo") || n.contains("loopback") || n.contains("vethernet") || n.contains("virtual") {
                    continue;
                }
                down += d.received();
                up += d.transmitted();
            }
            let (ms, host) = ping.lock().unwrap().clone();
            let net = NetworkFeed { down: down as f64 / secs, up: up as f64 / secs, ping: ms, ping_host: host };

            crate::state::emit(&app, "feed:system", &f);
            crate::state::emit(&app, "feed:network", &net);
            crate::state::emit(&app, "feed:idle", &crate::idle::seconds());
        }
    });
}
