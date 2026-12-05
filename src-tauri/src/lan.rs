//! Requests to devices on the home network (Pi-hole, Hue bridge, Nanoleaf). The address
//! comes from the widget's settings, never from the page, and must be a private address,
//! so a stored key can only go to the user's own device. Error text never includes the URL
//! (some devices put the key in the path).

use std::{net::IpAddr, sync::OnceLock, time::Duration};

/// Client for LAN devices: short timeout, and self-signed certificates allowed
/// (Pi-hole v6 and the Hue bridge ship their own).
pub fn client() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(concat!("openedge/", env!("CARGO_PKG_VERSION")))
            .timeout(Duration::from_secs(8))
            .danger_accept_invalid_certs(true)
            // Never follow a redirect: a device could send the login body off the network.
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .expect("lan client")
    })
}

fn private_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => v.is_private() || v.is_loopback() || v.is_link_local(),
        IpAddr::V6(v) => v.is_loopback() || (v.segments()[0] & 0xfe00) == 0xfc00 || (v.segments()[0] & 0xffc0) == 0xfe80,
    }
}

/// Turn the user's "192.168.1.5", "pi.hole" or "http://nanoleaf.local:16021" into a base URL
/// (no trailing slash), refusing anything that is not on the local network.
pub fn base(input: &str, default_scheme: &str, default_port: Option<u16>) -> Result<String, String> {
    let raw = input.trim().trim_end_matches('/');
    if raw.is_empty() {
        return Err("no address set".into());
    }
    let with_scheme = if raw.contains("://") { raw.to_string() } else { format!("{default_scheme}://{raw}") };
    let mut u = url::Url::parse(&with_scheme).map_err(|_| "address is not valid".to_string())?;
    if !matches!(u.scheme(), "http" | "https") {
        return Err("address must be http or https".into());
    }
    let host = u.host_str().unwrap_or("").trim_matches(['[', ']']).to_lowercase();
    let ok = match host.parse::<IpAddr>() {
        Ok(ip) => private_ip(ip),
        Err(_) => !host.contains('.') || [".local", ".lan", ".home", ".internal", ".home.arpa", ".hole"].iter().any(|s| host.ends_with(s)),
    };
    if !ok {
        return Err("address must be on your home network".into());
    }
    if u.port().is_none() {
        if let Some(p) = default_port {
            let _ = u.set_port(Some(p));
        }
    }
    let _ = u.set_username("");
    let _ = u.set_password(None);
    u.set_path("");
    Ok(u.as_str().trim_end_matches('/').to_string())
}

/// reqwest error text without the URL.
pub fn err(e: reqwest::Error) -> String {
    if e.is_timeout() {
        "the device did not answer".into()
    } else if e.is_connect() {
        "cannot reach the device".into()
    } else {
        e.without_url().to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::base;
    #[test]
    fn only_private() {
        assert_eq!(base("192.168.1.5", "http", None).unwrap(), "http://192.168.1.5");
        assert_eq!(base("pi.hole", "http", None).unwrap(), "http://pi.hole");
        assert_eq!(base("10.0.0.9", "http", Some(16021)).unwrap(), "http://10.0.0.9:16021");
        assert!(base("example.com", "http", None).is_err());
        assert!(base("8.8.8.8", "http", None).is_err());
        assert!(base("http://evil.com@192.168.1.5", "http", None).is_ok_and(|b| b == "http://192.168.1.5"));
    }
}
