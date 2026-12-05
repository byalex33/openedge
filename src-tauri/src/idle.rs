//! Seconds since the last keyboard, mouse or touch input, for ambient mode.

#[cfg(windows)]
pub fn seconds() -> u64 {
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut li = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    unsafe {
        if GetLastInputInfo(&mut li).as_bool() {
            return (GetTickCount().wrapping_sub(li.dwTime) / 1000) as u64;
        }
    }
    0
}

/// macOS: HIDIdleTime from IOKit via `ioreg` (dev builds only; cheap enough once a second).
#[cfg(target_os = "macos")]
pub fn seconds() -> u64 {
    std::process::Command::new("ioreg")
        .args(["-c", "IOHIDSystem", "-d", "4"])
        .output()
        .ok()
        .and_then(|o| {
            let s = String::from_utf8_lossy(&o.stdout).into_owned();
            let line = s.lines().find(|l| l.contains("\"HIDIdleTime\""))?.to_string();
            line.rsplit('=').next()?.trim().parse::<u64>().ok()
        })
        .map(|ns| ns / 1_000_000_000)
        .unwrap_or(0)
}

#[cfg(not(any(windows, target_os = "macos")))]
pub fn seconds() -> u64 {
    0
}
