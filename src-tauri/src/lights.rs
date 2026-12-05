//! Smart lights without Home Assistant: Philips Hue (bridge on your network), Nanoleaf
//! (local), LIFX (cloud token) and Govee (cloud API key). One list of rooms / lights, scenes,
//! on/off, brightness and colour. Keys stay in the credential store; Hue and Nanoleaf keys
//! come from pairing (press the bridge button / hold the power button, then tap Pair).

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

fn opt(app: &AppHandle, key: &str) -> String {
    app.state::<crate::state::Shared>().widget_opt("lights", key).and_then(|v| v.as_str().map(|s| s.trim().to_string())).unwrap_or_default()
}

fn hue_base(app: &AppHandle) -> Result<String, String> {
    crate::lan::base(&opt(app, "hueHost"), "http", None)
}
fn nano_base(app: &AppHandle) -> Result<String, String> {
    crate::lan::base(&opt(app, "nanoHost"), "http", Some(16021))
}

async fn send(rb: reqwest::RequestBuilder) -> Result<Value, String> {
    let r = rb.send().await.map_err(crate::lan::err)?;
    let status = r.status().as_u16();
    let text = r.text().await.map_err(crate::lan::err)?;
    if status == 401 || status == 403 {
        return Err("the light service refused the key".into());
    }
    if status == 429 {
        return Err("rate limited, try again in a minute".into());
    }
    if status >= 400 {
        return Err(format!("light service error {status}"));
    }
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}

/// HSV (0-360, 0-100, 0-100) to 0xRRGGBB for Govee.
fn hsv_rgb(h: f64, s: f64, v: f64) -> u32 {
    let (s, v) = (s / 100.0, v / 100.0);
    let c = v * s;
    let x = c * (1.0 - ((h / 60.0) % 2.0 - 1.0).abs());
    let (r, g, b) = match (h / 60.0) as u32 % 6 {
        0 => (c, x, 0.0),
        1 => (x, c, 0.0),
        2 => (0.0, c, x),
        3 => (0.0, x, c),
        4 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    let m = v - c;
    let to = |f: f64| ((f + m) * 255.0).round() as u32;
    (to(r) << 16) | (to(g) << 8) | to(b)
}

/* ---------- list ---------- */

async fn hue_list(app: &AppHandle, out: &mut Vec<Value>, scenes: &mut Vec<Value>) -> Result<(), String> {
    let Some(user) = crate::secrets::get("hue_user") else { return Ok(()) };
    let b = hue_base(app)?;
    let c = crate::lan::client();
    let groups = send(c.get(format!("{b}/api/{user}/groups"))).await?;
    if groups.is_array() {
        return Err("Hue bridge does not know openedge: pair again".into());
    }
    for (id, g) in groups.as_object().into_iter().flatten() {
        if !matches!(g["type"].as_str(), Some("Room" | "Zone")) {
            continue;
        }
        out.push(json!({ "vendor": "hue", "id": id, "name": g["name"], "on": g["state"]["any_on"], "bri": (g["action"]["bri"].as_f64().unwrap_or(0.0) / 2.54).round(), "color": g["action"]["hue"].is_number() }));
    }
    let sc = send(c.get(format!("{b}/api/{user}/scenes"))).await.unwrap_or_default();
    for (id, s) in sc.as_object().into_iter().flatten() {
        if s["type"] == "GroupScene" && s["recycle"] != true {
            scenes.push(json!({ "vendor": "hue", "id": format!("{}:{id}", s["group"].as_str().unwrap_or("0")), "name": s["name"], "group": s["group"] }));
        }
    }
    Ok(())
}

async fn nano_list(app: &AppHandle, out: &mut Vec<Value>, scenes: &mut Vec<Value>) -> Result<(), String> {
    let Some(tok) = crate::secrets::get("nanoleaf_token") else { return Ok(()) };
    let b = nano_base(app)?;
    let info = send(crate::lan::client().get(format!("{b}/api/v1/{tok}/"))).await?;
    out.push(json!({ "vendor": "nanoleaf", "id": "panels", "name": info["name"].as_str().unwrap_or("Nanoleaf"), "on": info["state"]["on"]["value"], "bri": info["state"]["brightness"]["value"], "color": true }));
    for e in info["effects"]["effectsList"].as_array().into_iter().flatten().take(12) {
        scenes.push(json!({ "vendor": "nanoleaf", "id": e, "name": e }));
    }
    Ok(())
}

async fn lifx_list(out: &mut Vec<Value>, scenes: &mut Vec<Value>) -> Result<(), String> {
    let Some(tok) = crate::secrets::get("lifx_token") else { return Ok(()) };
    let c = crate::http::client();
    let lights = send(c.get("https://api.lifx.com/v1/lights/all").bearer_auth(&tok)).await?;
    for l in lights.as_array().into_iter().flatten() {
        out.push(json!({ "vendor": "lifx", "id": format!("id:{}", l["id"].as_str().unwrap_or("")), "name": l["label"], "on": l["power"] == "on", "bri": (l["brightness"].as_f64().unwrap_or(0.0) * 100.0).round(), "color": true, "offline": l["connected"] == false }));
    }
    let sc = send(c.get("https://api.lifx.com/v1/scenes").bearer_auth(&tok)).await.unwrap_or_default();
    for s in sc.as_array().into_iter().flatten() {
        scenes.push(json!({ "vendor": "lifx", "id": s["uuid"], "name": s["name"] }));
    }
    Ok(())
}

async fn govee_list(out: &mut Vec<Value>) -> Result<(), String> {
    let Some(key) = crate::secrets::get("govee_key") else { return Ok(()) };
    let r = send(crate::http::client().get("https://openapi.api.govee.com/router/api/v1/user/devices").header("Govee-API-Key", key)).await?;
    for d in r["data"].as_array().into_iter().flatten() {
        let caps: Vec<&str> = d["capabilities"].as_array().into_iter().flatten().filter_map(|c| c["instance"].as_str()).collect();
        if !caps.contains(&"powerSwitch") {
            continue;
        }
        // Govee's list has no current state; the widget shows these as "tap to set".
        out.push(json!({ "vendor": "govee", "id": format!("{}|{}", d["sku"].as_str().unwrap_or(""), d["device"].as_str().unwrap_or("")), "name": d["deviceName"], "on": null, "bri": null, "color": caps.contains(&"colorRgb") }));
    }
    Ok(())
}

fn cache() -> &'static crate::state::Ttl {
    static C: crate::state::Ttl = crate::state::Ttl::new();
    &C
}

/// `lights_list`: { lights: [{vendor,id,name,on,bri,color}], scenes: [{vendor,id,name}], errors: [..], setup: bool }.
#[tauri::command]
pub async fn lights_list(app: AppHandle, fresh: Option<bool>) -> Result<Value, String> {
    if !fresh.unwrap_or(false) {
        if let Some(v) = cache().get(20).filter(|v| !v.is_null()) {
            return Ok(v);
        }
    }
    let (mut lights, mut scenes, mut errors) = (vec![], vec![], vec![]);
    let (a, b) = (hue_list(&app, &mut lights, &mut scenes).await, nano_list(&app, &mut lights, &mut scenes).await);
    let (c, d) = (lifx_list(&mut lights, &mut scenes).await, govee_list(&mut lights).await);
    for (name, r) in [("Hue", a), ("Nanoleaf", b), ("LIFX", c), ("Govee", d)] {
        if let Err(e) = r {
            errors.push(format!("{name}: {e}"));
        }
    }
    let setup = ["hue_user", "nanoleaf_token", "lifx_token", "govee_key"].iter().all(|k| crate::secrets::get(k).is_none());
    let v = json!({ "lights": lights, "scenes": scenes, "errors": errors, "setup": setup });
    cache().put(&v);
    Ok(v)
}

/* ---------- control ---------- */

/// `lights_set`: change one room / light. bri 0-100, hue 0-360, sat 0-100.
#[tauri::command]
pub async fn lights_set(app: AppHandle, vendor: String, id: String, on: Option<bool>, bri: Option<f64>, hue: Option<f64>, sat: Option<f64>) -> Result<(), String> {
    cache().put(&Value::Null);
    match vendor.as_str() {
        "hue" => {
            let user = crate::secrets::get("hue_user").ok_or("pair the Hue bridge first")?;
            let mut body = json!({});
            if let Some(o) = on {
                body["on"] = json!(o);
            }
            if let Some(b) = bri {
                body["bri"] = json!((b * 2.54).round().clamp(1.0, 254.0));
                body["on"] = json!(b > 0.0);
            }
            if let (Some(h), Some(s)) = (hue, sat) {
                body["hue"] = json!((h / 360.0 * 65535.0).round());
                body["sat"] = json!((s * 2.54).round());
            }
            send(crate::lan::client().put(format!("{}/api/{user}/groups/{}/action", hue_base(&app)?, enc(&id))).json(&body)).await?;
        }
        "nanoleaf" => {
            let tok = crate::secrets::get("nanoleaf_token").ok_or("pair the Nanoleaf first")?;
            let mut body = json!({});
            if let Some(o) = on {
                body["on"] = json!({ "value": o });
            }
            if let Some(b) = bri {
                body["brightness"] = json!({ "value": b.round() });
            }
            if let (Some(h), Some(s)) = (hue, sat) {
                body["hue"] = json!({ "value": h.round() });
                body["sat"] = json!({ "value": s.round() });
            }
            send(crate::lan::client().put(format!("{}/api/v1/{tok}/state", nano_base(&app)?)).json(&body)).await?;
        }
        "lifx" => {
            let tok = crate::secrets::get("lifx_token").ok_or("add a LIFX token")?;
            let mut body = json!({ "duration": 0.4 });
            if let Some(o) = on {
                body["power"] = json!(if o { "on" } else { "off" });
            }
            if let Some(b) = bri {
                body["brightness"] = json!(b / 100.0);
                body["power"] = json!(if b > 0.0 { "on" } else { "off" });
            }
            if let (Some(h), Some(s)) = (hue, sat) {
                body["color"] = json!(format!("hue:{} saturation:{}", h.round(), s / 100.0));
            }
            send(crate::http::client().put(format!("https://api.lifx.com/v1/lights/{}/state", enc(&id))).bearer_auth(tok).json(&body)).await?;
        }
        "govee" => {
            let key = crate::secrets::get("govee_key").ok_or("add a Govee API key")?;
            let (sku, device) = id.split_once('|').ok_or("bad device id")?;
            let mut caps = vec![];
            if let Some(o) = on {
                caps.push(json!({ "type": "devices.capabilities.on_off", "instance": "powerSwitch", "value": if o { 1 } else { 0 } }));
            }
            if let Some(b) = bri {
                caps.push(json!({ "type": "devices.capabilities.range", "instance": "brightness", "value": b.round().clamp(1.0, 100.0) }));
            }
            if let (Some(h), Some(s)) = (hue, sat) {
                caps.push(json!({ "type": "devices.capabilities.color_setting", "instance": "colorRgb", "value": hsv_rgb(h, s, 100.0) }));
            }
            for cap in caps {
                let req = json!({ "requestId": format!("oe-{}", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0)), "payload": { "sku": sku, "device": device, "capability": cap } });
                send(crate::http::client().post("https://openapi.api.govee.com/router/api/v1/device/control").header("Govee-API-Key", &key).json(&req)).await?;
            }
        }
        _ => return Err("unknown light vendor".into()),
    }
    Ok(())
}

fn enc(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect()
}

/// `lights_scene`: activate a Hue scene ("group:scene"), Nanoleaf effect or LIFX scene.
#[tauri::command]
pub async fn lights_scene(app: AppHandle, vendor: String, id: String) -> Result<(), String> {
    cache().put(&Value::Null);
    match vendor.as_str() {
        "hue" => {
            let user = crate::secrets::get("hue_user").ok_or("pair the Hue bridge first")?;
            let (g, s) = id.split_once(':').ok_or("bad scene id")?;
            send(crate::lan::client().put(format!("{}/api/{user}/groups/{}/action", hue_base(&app)?, enc(g))).json(&json!({ "scene": s }))).await?;
        }
        "nanoleaf" => {
            let tok = crate::secrets::get("nanoleaf_token").ok_or("pair the Nanoleaf first")?;
            send(crate::lan::client().put(format!("{}/api/v1/{tok}/effects", nano_base(&app)?)).json(&json!({ "select": id }))).await?;
        }
        "lifx" => {
            let tok = crate::secrets::get("lifx_token").ok_or("add a LIFX token")?;
            send(crate::http::client().put(format!("https://api.lifx.com/v1/scenes/scene_id:{}/activate", enc(&id))).bearer_auth(tok).json(&json!({ "duration": 0.5 }))).await?;
        }
        _ => return Err("this vendor has no scenes here".into()),
    }
    Ok(())
}

/// `lights_pair`: vendor = hue (press the bridge button first) or nanoleaf (hold the power
/// button 5-7 s first). The key goes straight to the credential store.
#[tauri::command]
pub async fn lights_pair(app: AppHandle, vendor: String) -> Result<String, String> {
    match vendor.as_str() {
        "hue" => {
            let b = hue_base(&app).map_err(|e| if e == "no address set" { "Enter the Hue bridge address first (the Hue app shows it under Settings › Bridges).".to_string() } else { e })?;
            let r = send(crate::lan::client().post(format!("{b}/api")).json(&json!({ "devicetype": "openedge#dashboard" }))).await?;
            if let Some(u) = r[0]["success"]["username"].as_str() {
                crate::secrets::put("hue_user", u)?;
                cache().put(&Value::Null);
                return Ok("Paired with the Hue bridge.".into());
            }
            if r[0]["error"]["type"] == 101 {
                return Err("Press the round button on the Hue bridge, then tap Pair within 30 seconds.".into());
            }
            Err(r[0]["error"]["description"].as_str().unwrap_or("pairing failed").to_string())
        }
        "nanoleaf" => {
            let b = nano_base(&app).map_err(|e| if e == "no address set" { "Enter the Nanoleaf address first.".to_string() } else { e })?;
            let r = crate::lan::client().post(format!("{b}/api/v1/new")).send().await.map_err(crate::lan::err)?;
            if r.status().as_u16() == 403 {
                return Err("Hold the Nanoleaf power button for 5-7 seconds until the light flashes, then tap Pair within 30 seconds.".into());
            }
            let v: Value = r.json().await.map_err(crate::lan::err)?;
            let tok = v["auth_token"].as_str().ok_or("pairing failed")?;
            crate::secrets::put("nanoleaf_token", tok)?;
            cache().put(&Value::Null);
            Ok("Paired with the Nanoleaf.".into())
        }
        _ => Err("only Hue and Nanoleaf pair this way".into()),
    }
}

/// `lights_unpair`: forget the Hue or Nanoleaf key.
#[tauri::command]
pub fn lights_unpair(vendor: String) -> Result<String, String> {
    crate::secrets::clear(if vendor == "hue" { "hue_user" } else { "nanoleaf_token" });
    cache().put(&Value::Null);
    Ok("Removed.".into())
}

#[cfg(test)]
mod tests {
    #[test]
    fn rgb() {
        assert_eq!(super::hsv_rgb(0.0, 100.0, 100.0), 0xff0000);
        assert_eq!(super::hsv_rgb(120.0, 100.0, 100.0), 0x00ff00);
        assert_eq!(super::hsv_rgb(240.0, 100.0, 100.0), 0x0000ff);
    }
}
