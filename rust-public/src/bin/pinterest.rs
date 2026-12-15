use anyhow::{ensure, Context, Result};
use axum::{
    extract::{RawQuery, State},
    http::StatusCode,
    routing::get,
    Json, Router,
};
use fs2::FileExt;
use futures_util::{stream, StreamExt, TryStreamExt};
use serde_json::{json, Value as V};
use std::{
    collections::{HashMap, HashSet, VecDeque},
    fs::OpenOptions,
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    sync::{watch, Mutex, Semaphore},
    time::{sleep, timeout, Instant},
};

struct Browser {
    socket: TcpStream,
    seq: u32,
}
impl Browser {
    async fn packet(&mut self) -> Result<V> {
        let mut len = 0usize;
        loop {
            let b = self.socket.read_u8().await?;
            if b == b':' {
                break;
            }
            ensure!(b.is_ascii_digit() && len < 1_000_000);
            len = len * 10 + (b - b'0') as usize;
        }
        ensure!(len > 0 && len <= 8_000_000);
        let mut data = vec![0; len];
        self.socket.read_exact(&mut data).await?;
        Ok(serde_json::from_slice(&data)?)
    }
    async fn command(&mut self, name: &str, args: V) -> Result<V> {
        self.seq += 1;
        let body = json!([0, self.seq, name, args]).to_string();
        self.socket
            .write_all(format!("{}:{}", body.len(), body).as_bytes())
            .await?;
        let reply = self.packet().await?;
        ensure!(
            reply[0] == 1 && reply[1] == self.seq && reply[2].is_null(),
            "Marionette command failed: {name}"
        );
        Ok(reply[3].clone())
    }
    async fn open() -> Result<Self> {
        let mut b = Self {
            socket: TcpStream::connect("127.0.0.1:2828").await?,
            seq: 0,
        };
        ensure!(b.packet().await?["marionetteProtocol"] == 3);
        b.command(
            "WebDriver:NewSession",
            json!({"capabilities":{"alwaysMatch":{"pageLoadStrategy":"none"}}}),
        )
        .await?;
        Ok(b)
    }
    async fn script(&mut self, script: &str) -> Result<V> {
        Ok(self.command("WebDriver:ExecuteScript",json!({"script":script,"args":[],"newSandbox":true,"sandbox":"default","line":1,"filename":"iwtxz"})).await?["value"].take())
    }
    async fn collect(&mut self, url: &str, q: &str, n: usize, home: bool) -> Result<Vec<String>> {
        self.command("WebDriver:Navigate", json!({"url":url}))
            .await?;
        let until = Instant::now()
            + Duration::from_secs(if home {
                10
            } else if n <= 20 {
                7
            } else {
                25
            });
        let mut ids = Vec::new();
        let mut seen = HashSet::new();
        while Instant::now() < until {
            if let Ok(data)=self.script(r#"return {path:location.pathname,q:new URLSearchParams(location.search).get('q'),ids:Array.from(document.querySelectorAll('a[href*="/pin/"]'),a=>a.href.match(/\/pin\/(\d+)/)?.[1]).filter(Boolean)}"#).await{
 let path=string(&data["path"]);
 if (home&&path=="/")||(!home&&path.starts_with("/search/pins")&&string(&data["q"]).trim().to_lowercase()==q.to_lowercase()){
 for id in data["ids"].as_array().into_iter().flatten().filter_map(V::as_str){
 if (5..=24).contains(&id.len())&&id.bytes().all(|c|c.is_ascii_digit())&&seen.insert(id.to_owned()){ids.push(id.to_owned())}
 }
 if ids.len()>=if n<=20{16}else{n}{break}
 if !ids.is_empty(){let _=self.script("window.scrollBy(0,innerHeight*1.5)").await;}
 }}
            sleep(Duration::from_millis(700)).await;
        }
        ids.truncate(n);
        Ok(ids)
    }
}
async fn discover(dir: &Path, q: &str, n: usize, home: bool) -> Result<Vec<String>> {
    let file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(dir.join("browser.lock"))?;
    loop {
        match file.try_lock_exclusive() {
            Ok(()) => break,
            Err(e) if !home && e.kind() == std::io::ErrorKind::WouldBlock => {
                sleep(Duration::from_millis(200)).await
            }
            Err(e) => return Err(e.into()),
        }
    }
    let mut url = url::Url::parse("https://www.pinterest.com/")?;
    if !home {
        url.set_path("/search/pins/");
        url.query_pairs_mut().append_pair("q", q);
    }
    let mut b = timeout(Duration::from_secs(10), Browser::open()).await??;
    let result = timeout(Duration::from_secs(35), b.collect(url.as_str(), q, n, home)).await;
    let _ = timeout(
        Duration::from_secs(3),
        b.command("WebDriver:DeleteSession", json!({})),
    )
    .await;
    result?
}
fn string(v: &V) -> &str {
    v.as_str().unwrap_or("")
}
fn valid(url: &str) -> bool {
    let s = url.to_ascii_lowercase();
    s.strip_prefix("https://i.pinimg.com/").is_some_and(|p| {
        p.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._/-".contains(&b))
            && p.rsplit_once('.')
                .is_some_and(|(_, e)| matches!(e, "jpg" | "jpeg" | "gif" | "png" | "avif" | "webp"))
    })
}
fn pin(p: &V, batch: &[String], q: &str) -> Option<(String, V)> {
    let id = match &p["id"] {
        V::String(s) => s.clone(),
        v => v.as_u64()?.to_string(),
    };
    if !batch.contains(&id)
        || p["error"].as_bool() == Some(true)
        || p["error"].is_object()
        || !string(&p["error"]).is_empty()
    {
        return None;
    }
    let pics = p["images"].as_object()?;
    let pic = ["736x", "564x"]
        .iter()
        .filter_map(|k| pics.get(*k))
        .chain(pics.values())
        .find(|v| valid(string(&v["url"])))?;
    let title: String = [string(&p["title"]), string(&p["description"]), q]
        .into_iter()
        .find(|t| !t.is_empty())?
        .chars()
        .take(320)
        .collect();
    let author: String = string(&p["pinner"]["username"]).chars().take(100).collect();
    let dim = |k: &str, d: f64| {
        pic[k]
            .as_f64()
            .or_else(|| string(&pic[k]).parse().ok())
            .filter(|v| v.is_finite() && *v > 0.)
            .unwrap_or(d)
    };
    let ratio = (dim("width", 400.) / dim("height", 500.)).clamp(0.45, 2.);
    Some((
        id.clone(),
        json!({"id":id,"url":pic["url"],"title":title,"author":author,"tags":format!("{title} {author} {q}"),"video":p["is_video"]==true,"ratio":ratio}),
    ))
}
async fn verify(
    client: &reqwest::Client,
    ids: Vec<String>,
    q: &str,
    endpoint: &str,
) -> Result<Vec<V>> {
    let batches: Vec<Vec<_>> = stream::iter(ids.chunks(20).map(|s| s.to_vec()).collect::<Vec<_>>())
        .map(|batch| async move {
            let data: V = client
                .get(endpoint)
                .query(&[("pin_ids", batch.join(","))])
                .send()
                .await?
                .error_for_status()?
                .json()
                .await?;
            let pins = data["data"]
                .as_array()
                .or_else(|| data["data"]["pins"].as_array())
                .context("pins")?;
            Ok::<_, anyhow::Error>(
                pins.iter()
                    .filter_map(|p| pin(p, &batch, q))
                    .collect::<Vec<_>>(),
            )
        })
        .buffer_unordered(3)
        .try_collect()
        .await?;
    let mut found: HashMap<_, _> = batches.into_iter().flatten().collect();
    ensure!(ids.is_empty() || !found.is_empty());
    Ok(ids.iter().filter_map(|id| found.remove(id)).collect())
}
type Items = Arc<Vec<V>>;
type Key = (String, usize);
#[derive(Default)]
struct Cache {
    entries: VecDeque<(Key, Instant, Items)>,
    pending: HashMap<Key, watch::Receiver<Option<Option<Items>>>>,
}
impl Cache {
    fn get(&self, key: &Key) -> Option<Items> {
        self.entries
            .iter()
            .rev()
            .find(|(k, at, _)| k == key && at.elapsed() < Duration::from_secs(600))
            .map(|e| e.2.clone())
    }
    fn put(&mut self, key: Key, items: Items) {
        if items.is_empty() {
            return;
        }
        self.entries.retain(|(k, _, _)| *k != key);
        self.entries.push_back((key, Instant::now(), items));
        if self.entries.len() > 100 {
            self.entries.pop_front();
        }
    }
}
struct App {
    client: reqwest::Client,
    dir: PathBuf,
    cache: Mutex<Cache>,
    lock: Semaphore,
}
impl App {
    async fn run(&self, q: &str, n: usize, home: bool) -> Result<Vec<V>> {
        let ids = {
            let _permit = self.lock.acquire().await?;
            discover(&self.dir, q, n, home).await?
        };
        verify(
            &self.client,
            ids,
            q,
            "https://widgets.pinterest.com/v3/pidgets/pins/info/",
        )
        .await
    }
}
async fn search(
    State(app): State<Arc<App>>,
    RawQuery(raw): RawQuery,
) -> (StatusCode, [(&'static str, &'static str); 1], Json<V>) {
    let reply = |code, v| (code, [("cache-control", "no-store")], Json(v));
    let raw = raw.unwrap_or_default();
    let param = |k: &str| {
        url::form_urlencoded::parse(raw.as_bytes())
            .find(|(key, _)| key == k)
            .map(|p| p.1.into_owned())
            .unwrap_or_default()
    };
    let q = param("q").trim().to_owned();
    if !(2..=100).contains(&q.chars().count()) {
        return reply(StatusCode::BAD_REQUEST, json!({"error":"Invalid query"}));
    }
    let n = if param("limit") == "120" { 120 } else { 20 };
    let key = (q.to_lowercase(), n);
    let mut cache = app.cache.lock().await;
    if let Some(hit) = cache.get(&key) {
        return reply(StatusCode::OK, json!({"items":*hit,"cached":true}));
    }
    let mut rx = if let Some(rx) = cache.pending.get(&key) {
        rx.clone()
    } else {
        if cache.pending.len() >= 2 {
            return reply(
                StatusCode::TOO_MANY_REQUESTS,
                json!({"error":"Search busy"}),
            );
        }
        let (tx, rx) = watch::channel(None);
        cache.pending.insert(key.clone(), rx.clone());
        let worker = app.clone();
        tokio::spawn(async move {
            let result = timeout(Duration::from_secs(85), worker.run(&q, n, false))
                .await
                .ok()
                .and_then(Result::ok)
                .map(Arc::new);
            let mut cache = worker.cache.lock().await;
            cache.pending.remove(&key);
            if let Some(ref items) = result {
                cache.put(key, items.clone())
            }
            tx.send_replace(Some(result));
        });
        rx
    };
    drop(cache);
    let _ = rx.changed().await;
    let result = rx.borrow().clone().flatten();
    match result {
        Some(items) => reply(StatusCode::OK, json!({"items":*items,"cached":false})),
        None => reply(
            StatusCode::BAD_GATEWAY,
            json!({"error":"Pinterest unavailable"}),
        ),
    }
}
fn save(dir: &Path, fresh: Vec<V>) -> Result<()> {
    ensure!(!fresh.is_empty());
    let path = dir.join("public-feed.json");
    let prev: Vec<V> = serde_json::from_slice(&std::fs::read(&path)?)?;
    let mut seen = HashSet::new();
    let merged: Vec<_> = fresh
        .into_iter()
        .chain(prev)
        .filter(|p| !p["id"].is_null() && seen.insert(p["id"].to_string()))
        .take(600)
        .collect();
    let tmp = tempfile::NamedTempFile::new_in(dir)?;
    serde_json::to_writer(tmp.as_file(), &merged)?;
    tmp.as_file().sync_all()?;
    tmp.persist(path)?;
    Ok(())
}
#[tokio::main]
async fn main() -> Result<()> {
    let dir = std::env::current_dir()?;
    let app = Arc::new(App {
        dir,
        cache: Mutex::default(),
        lock: Semaphore::new(1),
        client: reqwest::Client::builder()
            .user_agent("Mozilla/5.0")
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(10))
            .build()?,
    });
    match std::env::args().nth(1).as_deref() {
        Some("--home") => save(
            &app.dir,
            timeout(Duration::from_secs(80), app.run("Pinterest", 80, true)).await??,
        ),
        None => {
            let listener = tokio::net::TcpListener::bind((
                "127.0.0.1",
                std::env::var("PORT")
                    .unwrap_or("18764".into())
                    .parse::<u16>()?,
            ))
            .await?;
            axum::serve(
                listener,
                Router::new().route("/search", get(search)).with_state(app),
            )
            .await?;
            Ok(())
        }
        _ => anyhow::bail!("expected --home or no argument"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn merge_and_preserve() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("public-feed.json");
        std::fs::write(&path, br#"[{"id":"10000"},{"id":"20000"}]"#).unwrap();
        save(dir.path(), vec![json!({"id":"20000","title":"new"})]).unwrap();
        assert!(save(dir.path(), vec![]).is_err());
        let result: V = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        assert_eq!(result, json!([{"id":"20000","title":"new"},{"id":"10000"}]));
    }
    #[tokio::test]
    async fn validation_and_order() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let ep = format!("http://{}/", listener.local_addr().unwrap());
        let api=Router::new().route("/",get(|RawQuery(s):RawQuery|async move{
 let raw=s.unwrap();let ids=url::form_urlencoded::parse(raw.as_bytes()).next().unwrap().1;
 if ids.starts_with("10000"){sleep(Duration::from_millis(100)).await}
 let pins:Vec<_>=ids.split(',').rev().chain(["99999"]).map(|id|json!({"id":id,"images":{"736x":{"url":"https://bad.example/x.jpg"},"564x":{"url":"https://i.pinimg.com/test.jpg","width":900,"height":10}}})).collect();
 Json(json!({"data":{"pins":pins}}))
 }));
        tokio::spawn(async move { axum::serve(listener, api).await.unwrap() });
        let ids: Vec<_> = (10000..10120).map(|id| id.to_string()).collect();
        let v = verify(&reqwest::Client::new(), ids.clone(), "снег", &ep)
            .await
            .unwrap();
        assert_eq!(v.len(), 120);
        for (i, p) in v.iter().enumerate() {
            assert_eq!(p["id"], ids[i]);
            assert_eq!(p["ratio"], 2.0);
            assert_eq!(p["title"], "снег");
        }
        assert!(!valid("https://i.pinimg.com.evil.example/a.jpg"));
    }
    #[tokio::test]
    #[ignore = "requires isolated Firefox --marionette on 2828"]
    async fn browser_protocol() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!(
            "http://{}/search/pins/?q=snow",
            listener.local_addr().unwrap()
        );
        let api = Router::new().route(
            "/search/pins/",
            get(|| async {
                axum::response::Html(
                    (10000..10018)
                        .map(|i| format!("<a href='/pin/{i}/'>pin</a>"))
                        .collect::<String>(),
                )
            }),
        );
        tokio::spawn(async move { axum::serve(listener, api).await.unwrap() });
        let mut b = Browser::open().await.unwrap();
        let ids = b.collect(&url, "snow", 20, false).await.unwrap();
        b.command("WebDriver:DeleteSession", json!({}))
            .await
            .unwrap();
        assert_eq!(ids.len(), 18);
    }
}
