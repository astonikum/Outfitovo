use base64::{Engine, engine::general_purpose::STANDARD};
use reqwest::{
    Client, Url,
    header::{CONTENT_TYPE, LOCATION},
    redirect::Policy,
};
use serde_json::{Value, json};
use std::net::{Ipv4Addr, SocketAddr};

fn public(ip: Ipv4Addr) -> bool {
    !ip.is_private()
        && !ip.is_loopback()
        && !ip.is_link_local()
        && !ip.is_documentation()
        && !matches!(
            ip.octets(),
            [0 | 224..=255, ..]
                | [100, 64..=127, ..]
                | [192, 0, 0, _]
                | [192, 88, 99, _]
                | [198, 18 | 19, ..]
        )
}

#[tauri::command]
pub async fn product(url: String, image: bool) -> Result<Value, ()> {
    tokio::time::timeout(std::time::Duration::from_secs(12), download(url, image))
        .await
        .map_err(|_| ())?
}
async fn download(url: String, image: bool) -> Result<Value, ()> {
    let mut u = Url::parse(&url).map_err(|_| ())?;
    for _ in 0..5 {
        if u.scheme() != "https"
            || u.port().is_some()
            || !u.username().is_empty()
            || u.password().is_some()
        {
            return Err(());
        }
        let host = u.domain().ok_or(())?;
        let addr = tokio::net::lookup_host((host, 443))
            .await
            .map_err(|_| ())?
            .find(|a| matches!(a,SocketAddr::V4(v) if public(*v.ip())))
            .ok_or(())?;
        let mut r = Client::builder()
            .no_proxy()
            .redirect(Policy::none())
            .resolve(host, addr)
            .build()
            .map_err(|_| ())?
            .get(u.clone())
            .send()
            .await
            .map_err(|_| ())?;
        if r.status().is_redirection() {
            u = u
                .join(
                    r.headers()
                        .get(LOCATION)
                        .ok_or(())?
                        .to_str()
                        .map_err(|_| ())?,
                )
                .map_err(|_| ())?;
            continue;
        }
        let mime = r
            .headers()
            .get(CONTENT_TYPE)
            .ok_or(())?
            .to_str()
            .map_err(|_| ())?
            .split(';')
            .next()
            .ok_or(())?
            .to_owned();
        if r.status() != 200
            || !matches!(
                (image, mime.as_str()),
                (
                    true,
                    "image/jpeg" | "image/png" | "image/webp" | "image/avif"
                ) | (false, "text/html")
            )
        {
            return Err(());
        }
        let mut bytes = Vec::new();
        while let Some(chunk) = r.chunk().await.map_err(|_| ())? {
            if bytes.len() + chunk.len() > if image { 8000000 } else { 4000000 } {
                return Err(());
            }
            bytes.extend_from_slice(&chunk)
        }
        return Ok(json!({"url":u.as_str(),"mime":mime,"body":STANDARD.encode(bytes)}));
    }
    Err(())
}
