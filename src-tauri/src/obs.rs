//! OBS: the dashboard talks to obs-websocket (v5) directly. Rust only answers the login
//! challenge, so the OBS password stays in the credential store.

use base64::{engine::general_purpose::STANDARD, Engine};
use sha2::{Digest, Sha256};

fn b64sha(s: &str) -> String {
    STANDARD.encode(Sha256::digest(s.as_bytes()))
}

/// obs-websocket auth: base64(sha256(base64(sha256(password + salt)) + challenge)).
pub fn auth_string(password: &str, salt: &str, challenge: &str) -> String {
    b64sha(&(b64sha(&format!("{password}{salt}")) + challenge))
}

/// `obs_auth`: the Identify `authentication` string, or an error when no password is saved.
#[tauri::command]
pub fn obs_auth(salt: String, challenge: String) -> Result<String, String> {
    let pw = crate::secrets::get("obs_password").ok_or("OBS asks for a password: add it in Settings › Stream")?;
    Ok(auth_string(&pw, &salt, &challenge))
}

#[cfg(test)]
mod tests {
    #[test]
    fn known_vector() {
        // Reference value computed separately with Python hashlib.
        let a = super::auth_string("supersecretpassword", "lM1GncleQOaCu9lT1yeUZhFYnqhsLLP1G5lAGo3ixaI=", "+IxH4CnCiqpX1rM9scsNynZzbOe4KhDeYcTNS3PDaeY=");
        assert_eq!(a, "1Ct943GAT+6YQUUX47Ia/ncufilbe6+oD6lY+5kaCu4=");
    }
}
