//! Now playing, from the Windows media session (Spotify, browsers, any app that shows in the
//! Windows volume flyout), plus the master volume. Sent once a second as `feed:media`.
//! Album art goes along only when the track changes (as a data: URL), to keep events small.

use serde::Serialize;

#[derive(Serialize, Default, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MediaFeed {
    pub available: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub source: String,
    pub playing: bool,
    pub position: f64, // seconds
    pub duration: f64,
    pub volume: Option<f32>, // 0..1
    pub art_key: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub art: Option<String>,
}

/// Friendly name from the session's app id ("Spotify.exe", "308046B0AF4A39CB" = Firefox, ...).
#[allow(dead_code)]
fn source_name(id: &str) -> String {
    let l = id.to_lowercase();
    for (k, v) in [("spotify", "Spotify"), ("chrome", "Chrome"), ("msedge", "Edge"), ("firefox", "Firefox"), ("308046b0af4a39cb", "Firefox"),
                   ("zunemusic", "Media Player"), ("vlc", "VLC"), ("apple", "Apple Music"), ("tidal", "TIDAL"), ("discord", "Discord"), ("brave", "Brave"), ("opera", "Opera")] {
        if l.contains(k) {
            return v.into();
        }
    }
    id.trim_end_matches(".exe").rsplit(['\\', '!']).next().unwrap_or(id).to_string()
}

#[cfg(windows)]
mod imp {
    use super::*;
    use base64::Engine;
    use windows::{
        Media::Control::{GlobalSystemMediaTransportControlsSessionManager as Manager, GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status},
        Storage::Streams::DataReader,
        Win32::{
            Media::Audio::{eConsole, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator},
            System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED},
        },
    };

    fn endpoint() -> windows::core::Result<IAudioEndpointVolume> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let dev = en.GetDefaultAudioEndpoint(eRender, eConsole)?;
            dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
        }
    }

    pub fn volume() -> Option<f32> {
        unsafe { endpoint().ok()?.GetMasterVolumeLevelScalar().ok() }
    }

    pub fn set_volume(v: f32) -> windows::core::Result<()> {
        unsafe { endpoint()?.SetMasterVolumeLevelScalar(v.clamp(0.0, 1.0), std::ptr::null()) }
    }

    fn now_100ns() -> i64 {
        let unix = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
        (unix.as_nanos() / 100) as i64 + 116_444_736_000_000_000
    }

    pub fn read(with_art: impl Fn(&str) -> bool) -> windows::core::Result<MediaFeed> {
        let mgr = Manager::RequestAsync()?.get()?;
        let mut f = MediaFeed { volume: volume(), ..Default::default() };
        let Ok(s) = mgr.GetCurrentSession() else { return Ok(f) };
        let props = s.TryGetMediaPropertiesAsync()?.get()?;
        f.available = true;
        f.title = props.Title()?.to_string();
        f.artist = props.Artist()?.to_string();
        f.album = props.AlbumTitle()?.to_string();
        f.source = source_name(&s.SourceAppUserModelId()?.to_string());
        f.playing = s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;
        let tl = s.GetTimelineProperties()?;
        let mut pos = tl.Position()?.Duration as f64 / 1e7;
        f.duration = tl.EndTime()?.Duration as f64 / 1e7;
        if f.playing {
            let since = (now_100ns() - tl.LastUpdatedTime()?.UniversalTime) as f64 / 1e7;
            if since > 0.0 && since < 3600.0 {
                pos += since;
            }
        }
        f.position = if f.duration > 0.0 { pos.min(f.duration) } else { pos };
        f.art_key = format!("{}|{}|{}", f.title, f.artist, f.album);
        if with_art(&f.art_key) {
            f.art = (|| -> windows::core::Result<String> {
                let stream = props.Thumbnail()?.OpenReadAsync()?.get()?;
                let size = stream.Size()? as u32;
                let reader = DataReader::CreateDataReader(&stream)?;
                reader.LoadAsync(size)?.get()?;
                let mut buf = vec![0u8; size as usize];
                reader.ReadBytes(&mut buf)?;
                let mime = stream.ContentType().map(|m| m.to_string()).unwrap_or_else(|_| "image/png".into());
                Ok(format!("data:{};base64,{}", if mime.is_empty() { "image/png".into() } else { mime }, base64::engine::general_purpose::STANDARD.encode(buf)))
            })()
            .ok()
            .or(Some(String::new()));
        }
        Ok(f)
    }

    pub fn control(action: &str) -> windows::core::Result<()> {
        let mgr = Manager::RequestAsync()?.get()?;
        let s = mgr.GetCurrentSession()?;
        let _ok = match action {
            "playpause" => s.TryTogglePlayPauseAsync()?.get()?,
            "next" => s.TrySkipNextAsync()?.get()?,
            "prev" => s.TrySkipPreviousAsync()?.get()?,
            _ => false,
        };
        Ok(())
    }
}

#[cfg(windows)]
pub fn start(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut last_art = String::new();
        let mut art_data = String::new();
        loop {
            match imp::read(|k| k != last_art) {
                Ok(mut f) => {
                    if let Some(a) = &f.art {
                        last_art = f.art_key.clone();
                        art_data = a.clone();
                    }
                    if !f.available {
                        f.art = None;
                    }
                    crate::state::emit(&app, "feed:media", &f);
                    // Keep the art with the stored copy so a reloaded page gets it too.
                    let mut full = f.clone();
                    if f.available {
                        full.art = Some(art_data.clone());
                    }
                    crate::state::remember("feed:media", serde_json::to_value(&full).unwrap_or_default());
                }
                Err(_) => {
                    crate::state::emit(&app, "feed:media", &MediaFeed::default());
                }
            }
            std::thread::sleep(std::time::Duration::from_millis(1000));
        }
    });
}

#[cfg(not(windows))]
pub fn start(app: tauri::AppHandle) {
    // No media session API outside Windows: tell the UI once so it shows "nothing playing".
    std::thread::spawn(move || loop {
        crate::state::emit(&app, "feed:media", &MediaFeed::default());
        std::thread::sleep(std::time::Duration::from_secs(5));
    });
}

/// `media_control`: playpause | next | prev | volume (value 0..1).
#[tauri::command]
pub async fn media_control(action: String, value: Option<f32>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        #[cfg(windows)]
        {
            if action == "volume" {
                return imp::set_volume(value.unwrap_or(0.5)).map_err(|e| e.to_string());
            }
            imp::control(&action).map_err(|e| e.to_string())
        }
        #[cfg(not(windows))]
        {
            let _ = (action, value);
            Err("media control needs Windows".into())
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
