//! Calls: is a call running (a call app is using the microphone), which app, mic / camera in
//! use, and the system microphone mute. Sent once a second as `feed:call`.
//!
//! Windows records which app uses the mic or camera under
//! HKCU\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\{microphone,webcam}:
//! LastUsedTimeStop = 0 while the app holds the device.
//!
//! Controls: "mute" toggles the system microphone (works with every app, but the call app
//! does not show it). Camera and leave send the app's own keyboard shortcut to its window
//! (Zoom, Teams, Webex, Google Meet in a browser); they only exist where such a shortcut does.

use serde::Serialize;

#[derive(Serialize, Default, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CallFeed {
    pub supported: bool,
    pub active: bool,
    pub app: String,
    /// Unix ms when this call was first seen.
    pub since: u64,
    pub cam_in_use: bool,
    pub mic_muted: Option<bool>,
    pub can_camera: bool,
    pub can_leave: bool,
    pub can_app_mute: bool,
}

/// Known call apps, by a lower-case part of the registry key (exe path or package name).
const APPS: &[(&str, &str)] = &[
    ("zoom", "Zoom"),
    ("teams", "Teams"),
    ("webex", "Webex"),
    ("slack", "Slack"),
    ("discord", "Discord"),
    ("skype", "Skype"),
    ("chrome", "Browser"),
    ("msedge", "Browser"),
    ("firefox", "Browser"),
    ("brave", "Browser"),
    ("opera", "Browser"),
    ("arc.exe", "Browser"),
];

#[allow(dead_code)]
fn app_of(key: &str) -> Option<&'static str> {
    let k = key.to_lowercase();
    APPS.iter().find(|(p, _)| k.contains(p)).map(|(_, n)| *n)
}

#[cfg(windows)]
mod imp {
    use windows::Win32::{
        Foundation::{HWND, LPARAM},
        Media::Audio::{eCapture, eCommunications, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator},
        System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED},
        UI::{
            Input::KeyboardAndMouse::{keybd_event, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, VK_CONTROL, VK_MENU, VK_SHIFT},
            WindowsAndMessaging::{EnumWindows, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, SetForegroundWindow, ShowWindow, SW_RESTORE},
        },
    };
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    const STORE: &str = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore";

    /// Apps holding a device right now ("microphone" or "webcam"): registry key names.
    pub fn in_use(device: &str) -> Vec<String> {
        let mut out = vec![];
        let Ok(root) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(format!(r"{STORE}\{device}")) else { return out };
        let mut check = |k: &RegKey, name: String| {
            let start: u64 = k.get_value("LastUsedTimeStart").unwrap_or(0);
            let stop: u64 = k.get_value("LastUsedTimeStop").unwrap_or(1);
            if start > 0 && stop == 0 {
                out.push(name);
            }
        };
        for name in root.enum_keys().flatten() {
            let Ok(k) = root.open_subkey(&name) else { continue };
            if name == "NonPackaged" {
                for sub in k.enum_keys().flatten() {
                    if let Ok(sk) = k.open_subkey(&sub) {
                        check(&sk, sub);
                    }
                }
            } else {
                check(&k, name);
            }
        }
        out
    }

    fn mic() -> windows::core::Result<IAudioEndpointVolume> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let en: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            en.GetDefaultAudioEndpoint(eCapture, eCommunications)?.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
        }
    }

    pub fn mic_muted() -> Option<bool> {
        unsafe { mic().ok()?.GetMute().ok().map(|b| b.as_bool()) }
    }

    pub fn set_mic_muted(m: bool) -> windows::core::Result<()> {
        unsafe { mic()?.SetMute(m, std::ptr::null()) }
    }

    /// Visible top-level windows: (window, process id, title).
    fn windows_list() -> Vec<(HWND, u32, String)> {
        unsafe extern "system" fn cb(h: HWND, l: LPARAM) -> windows::core::BOOL {
            let v = &mut *(l.0 as *mut Vec<(HWND, u32, String)>);
            if IsWindowVisible(h).as_bool() {
                let mut pid = 0u32;
                GetWindowThreadProcessId(h, Some(&mut pid));
                let mut buf = [0u16; 256];
                let n = GetWindowTextW(h, &mut buf);
                if n > 0 {
                    v.push((h, pid, String::from_utf16_lossy(&buf[..n as usize])));
                }
            }
            true.into()
        }
        let mut v: Vec<(HWND, u32, String)> = vec![];
        unsafe {
            let _ = EnumWindows(Some(cb), LPARAM(&mut v as *mut _ as isize));
        }
        v
    }

    /// The call window for an app: Zoom's meeting window, Teams' call window, a Meet tab.
    fn call_window(app: &str) -> Option<HWND> {
        let mut sys = sysinfo::System::new();
        sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
        let exe = |pid: u32| sys.process(sysinfo::Pid::from_u32(pid)).map(|p| p.name().to_string_lossy().to_lowercase()).unwrap_or_default();
        let wins = windows_list();
        let pick = |want_exe: &[&str], title: &dyn Fn(&str) -> bool| {
            wins.iter().find(|(_, pid, t)| want_exe.iter().any(|e| exe(*pid).contains(e)) && title(t)).map(|w| w.0)
        };
        match app {
            "Zoom" => pick(&["zoom"], &|t| t.contains("Meeting") || t.contains("Zoom Workplace")),
            "Teams" => pick(&["teams"], &|t| !t.is_empty()),
            "Webex" => pick(&["webex", "atmgr"], &|t| !t.is_empty()),
            "Browser" => pick(&["chrome", "msedge", "firefox", "brave", "opera", "arc"], &|t| t.starts_with("Meet")),
            _ => None,
        }
    }

    /// Shortcut (modifiers, key) for an action in an app.
    pub fn shortcut(app: &str, action: &str) -> Option<(&'static [u16], u8)> {
        const CS: &[u16] = &[VK_CONTROL.0, VK_SHIFT.0];
        const C: &[u16] = &[VK_CONTROL.0];
        const A: &[u16] = &[VK_MENU.0];
        Some(match (app, action) {
            ("Zoom", "mute") => (A, b'A'),
            ("Zoom", "camera") => (A, b'V'),
            ("Zoom", "leave") => (A, b'Q'), // Zoom asks to confirm on the main screen
            ("Teams", "mute") => (CS, b'M'),
            ("Teams", "camera") => (CS, b'O'),
            ("Teams", "leave") => (CS, b'H'),
            ("Webex", "mute") => (C, b'M'),
            ("Webex", "camera") => (CS, b'V'),
            ("Browser", "mute") => (C, b'D'), // Google Meet
            ("Browser", "camera") => (C, b'E'),
            _ => return None,
        })
    }

    pub fn send(app: &str, action: &str) -> Result<(), String> {
        let (mods, key) = shortcut(app, action).ok_or("no shortcut for this app")?;
        let h = call_window(app).ok_or("call window not found")?;
        unsafe {
            let _ = ShowWindow(h, SW_RESTORE);
            if !SetForegroundWindow(h).as_bool() {
                return Err("Windows did not let openedge focus the call window".into());
            }
            std::thread::sleep(std::time::Duration::from_millis(120));
            for m in mods {
                keybd_event(*m as u8, 0, KEYBD_EVENT_FLAGS(0), 0);
            }
            keybd_event(key, 0, KEYBD_EVENT_FLAGS(0), 0);
            keybd_event(key, 0, KEYEVENTF_KEYUP, 0);
            for m in mods.iter().rev() {
                keybd_event(*m as u8, 0, KEYEVENTF_KEYUP, 0);
            }
        }
        Ok(())
    }
}

#[cfg(windows)]
pub fn start(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut since = 0u64;
        let mut last_app = String::new();
        loop {
            let mics = imp::in_use("microphone");
            let call_app = mics.iter().filter(|k| !k.to_lowercase().contains("openedge")).find_map(|k| app_of(k)).unwrap_or("");
            let active = !call_app.is_empty();
            if active && (since == 0 || last_app != call_app) {
                since = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0);
            }
            if !active {
                since = 0;
            }
            last_app = call_app.to_string();
            let cams = imp::in_use("webcam");
            let f = CallFeed {
                supported: true,
                active,
                app: call_app.into(),
                since,
                cam_in_use: cams.iter().any(|k| app_of(k) == Some(call_app) && active),
                mic_muted: imp::mic_muted(),
                can_camera: imp::shortcut(call_app, "camera").is_some(),
                can_leave: imp::shortcut(call_app, "leave").is_some(),
                can_app_mute: imp::shortcut(call_app, "mute").is_some(),
            };
            crate::state::emit(&app, "feed:call", &f);
            std::thread::sleep(std::time::Duration::from_millis(1000));
        }
    });
}

#[cfg(not(windows))]
pub fn start(app: tauri::AppHandle) {
    std::thread::spawn(move || loop {
        crate::state::emit(&app, "feed:call", &CallFeed::default());
        std::thread::sleep(std::time::Duration::from_secs(5));
    });
}

/// `call_control`: action = mute_system | mute | camera | leave; app = the feed's app name.
#[tauri::command]
pub async fn call_control(action: String, app: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        #[cfg(windows)]
        {
            if action == "mute_system" {
                let now = imp::mic_muted().unwrap_or(false);
                return imp::set_mic_muted(!now).map_err(|e| e.to_string());
            }
            imp::send(&app, &action)
        }
        #[cfg(not(windows))]
        {
            let _ = (action, app);
            Err("call controls need Windows".into())
        }
    })
    .await
    .map_err(|e| e.to_string())?
}
