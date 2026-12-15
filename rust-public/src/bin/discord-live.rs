use anyhow::{ensure, Context, Result};
use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    routing::get,
    Json, Router,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value as V};
use std::{
    collections::{HashMap, HashSet},
    convert::Infallible,
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio::{
    sync::{watch, Semaphore},
    time::{sleep, timeout, Instant},
};
use tokio_tungstenite::{connect_async, tungstenite::Message};

type Shared = Arc<App>;
struct App {
    client: reqwest::Client,
    token: String,
    guild: String,
    hub: Mutex<Hub>,
    rest: Semaphore,
}
#[derive(Default)]
struct Hub {
    allowed: HashSet<String>,
    last: Option<Instant>,
    ready: bool,
    slots: HashMap<String, Slot>,
    queued: HashSet<String>,
    generation: u64,
}
struct Slot {
    tx: watch::Sender<(String, V)>,
    generation: u64,
    identity: Option<V>,
    presence: Option<V>,
    refresh: bool,
    pending: bool,
}
fn s(v: &V) -> &str {
    v.as_str().unwrap_or("")
}
fn valid(id: &str) -> bool {
    (17..=20).contains(&id.len()) && id.bytes().all(|c| c.is_ascii_digit())
}
fn hex(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|c| c.is_ascii_hexdigit())
}
fn nonempty(v: &V) -> Option<&str> {
    v.as_str().filter(|v| !v.is_empty())
}
fn presence(p: &V, old: Option<&V>) -> Option<V> {
    let status = s(&p["status"]);
    if !matches!(status, "online" | "idle" | "dnd" | "offline") {
        return None;
    }
    let mut text = old.map(|v| v["statusText"].clone()).unwrap_or(V::Null);
    let mut activity = V::Null;
    if let Some(list) = p["activities"].as_array().filter(|_| status != "offline") {
        text = json!(list
            .iter()
            .find(|a| a["type"] == 4)
            .map(|a| s(&a["state"]))
            .unwrap_or(""));
        if let Some(a) = list.iter().find(|a| {
            matches!(a["type"].as_u64(), Some(0 | 1 | 2 | 3 | 5)) && a["name"].is_string()
        }) {
            let clip = |k: &str| s(&a[k]).chars().take(200).collect::<String>();
            activity = json!({"name":clip("name"),"type":a["type"],"details":clip("details"),"state":clip("state")});
        }
    }
    Some(json!({"status":status,"statusText":text,"activity":activity}))
}
fn profile(id: &str, guild: &str, m: &V, u: &V) -> Result<V> {
    ensure!(m["user"]["id"] == id && u["id"] == id && u["username"].is_string());
    let avatar = if let Some(hash) = u["avatar"].as_str() {
        ensure!(hex(hash.strip_prefix("a_").unwrap_or(hash)));
        let ext = if hash.starts_with("a_") { "gif" } else { "png" };
        format!("https://cdn.discordapp.com/avatars/{id}/{hash}.{ext}?size=256")
    } else {
        let d = s(&u["discriminator"]).parse::<u64>().unwrap_or(0);
        let index = if d != 0 {
            d % 5
        } else {
            (id.parse::<u64>()? >> 22) % 6
        };
        format!("https://cdn.discordapp.com/embed/avatars/{index}.png")
    };
    let mut badges = Vec::new();
    let flags = u["public_flags"].as_u64().unwrap_or(0);
    for (bit, code, label) in [
        (0, "staff", "Discord Staff"),
        (1, "partner", "Partnered Server Owner"),
        (2, "hypesquad-events", "HypeSquad Events"),
        (3, "bug-hunter-level-1", "Bug Hunter Level 1"),
        (6, "house-bravery", "HypeSquad Bravery"),
        (7, "house-brilliance", "HypeSquad Brilliance"),
        (8, "house-balance", "HypeSquad Balance"),
        (9, "early-supporter", "Early Supporter"),
        (14, "bug-hunter-level-2", "Bug Hunter Level 2"),
        (16, "verified-bot", "Verified Bot"),
        (
            17,
            "early-verified-developer",
            "Early Verified Bot Developer",
        ),
        (18, "moderator-alumni", "Moderator Programs Alumni"),
    ] {
        if flags & (1u64 << bit) != 0 {
            badges.push(json!({"id":code,"label":label}))
        }
    }
    if nonempty(&m["premium_since"]).is_some() {
        badges.push(json!({"id":"server-booster","label":"Server Booster"}))
    }
    let g = &u["primary_guild"];
    let tag = s(&g["tag"]);
    let primary = if g["identity_enabled"] == true
        && valid(s(&g["identity_guild_id"]))
        && hex(s(&g["badge"]))
        && !tag.trim().is_empty()
        && tag.chars().count() <= 4
        && !tag.chars().any(char::is_control)
    {
        json!({"guildId":g["identity_guild_id"],"badge":g["badge"],"tag":tag})
    } else {
        V::Null
    };
    let a = if u["avatar_decoration_data"].is_object() {
        &u["avatar_decoration_data"]
    } else {
        &m["avatar_decoration_data"]
    };
    let asset = s(&a["asset"]);
    let sku = s(&a["sku_id"]);
    let decoration = if hex(asset.strip_prefix("a_").unwrap_or(asset)) {
        json!({"asset":asset,"skuId":valid(sku).then_some(sku)})
    } else {
        V::Null
    };
    Ok(
        json!({"id":id,"guildId":guild,"member":true,"username":u["username"],"globalName":u["global_name"],"displayName":nonempty(&m["nick"]).or(nonempty(&u["global_name"])).or(nonempty(&u["username"])),"avatarHash":u["avatar"],"avatarUrl":avatar,"badges":badges,"primaryGuild":primary,"avatarDecoration":decoration}),
    )
}
impl Slot {
    fn unavailable(&self, reason: &str) {
        self.tx
            .send_replace(("unavailable".into(), json!({"reason":reason})));
    }
    fn publish(&self) {
        if let (Some(user), Some(p)) = (&self.identity, &self.presence) {
            let mut data = user.clone();
            for key in ["status", "statusText", "activity"] {
                data[key] = p[key].clone();
            }
            data["updatedAt"] = json!(SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis());
            self.tx.send_replace(("profile".into(), data));
        }
    }
}
impl Hub {
    fn allowed_update(&mut self, ids: Option<HashSet<String>>) {
        let reason = if let Some(ids) = ids {
            self.allowed = ids;
            self.last = Some(Instant::now());
            "disabled"
        } else {
            if self
                .last
                .is_some_and(|t| t.elapsed() < Duration::from_secs(180))
            {
                return;
            }
            self.allowed.clear();
            self.last = None;
            "discovery"
        };
        self.slots.retain(|id, slot| {
            if self.allowed.contains(id) {
                true
            } else {
                slot.unavailable(reason);
                false
            }
        });
        self.queued.retain(|id| self.allowed.contains(id));
    }
    fn update(&mut self, p: &V) {
        let id = s(&p["user"]["id"]);
        let Some(slot) = self.slots.get_mut(id) else {
            return;
        };
        if let Some(next) = presence(p, slot.presence.as_ref()) {
            if let Some(u) = &slot.identity {
                for (key, field) in [
                    ("username", "username"),
                    ("global_name", "globalName"),
                    ("avatar", "avatarHash"),
                ] {
                    if p["user"].get(key).is_some_and(|v| *v != u[field]) {
                        slot.refresh = true;
                    }
                }
            }
            if slot.presence.as_ref() != Some(&next) {
                slot.presence = Some(next);
                if self.ready {
                    slot.publish()
                }
            }
        }
    }
    fn dispatch(&mut self, guild: &str, event: &str, d: &V) -> Result<()> {
        if event == "GUILD_CREATE" && d["id"] == guild && d["unavailable"] != true {
            self.ready = true;
            self.queued.extend(self.slots.keys().cloned());
            for p in d["presences"].as_array().into_iter().flatten() {
                self.update(p)
            }
        } else if event == "GUILD_DELETE" && d["id"] == guild {
            anyhow::bail!("guild offline")
        } else if d["guild_id"] == guild {
            let id = s(&d["user"]["id"]);
            match event {
                "PRESENCE_UPDATE" => self.update(d),
                "GUILD_MEMBERS_CHUNK" => {
                    let mut online = HashSet::new();
                    for p in d["presences"].as_array().into_iter().flatten() {
                        online.insert(s(&p["user"]["id"]));
                        self.update(p)
                    }
                    for m in d["members"].as_array().into_iter().flatten() {
                        if !online.contains(s(&m["user"]["id"])) {
                            self.update(
                                &json!({"user":m["user"],"status":"offline","activities":[]}),
                            )
                        }
                    }
                }
                "GUILD_MEMBER_REMOVE" => {
                    if let Some(slot) = self.slots.get_mut(id) {
                        self.generation += 1;
                        slot.generation = self.generation;
                        slot.pending = false;
                        slot.refresh = false;
                        slot.identity = None;
                        slot.presence = None;
                        slot.unavailable("membership");
                    }
                }
                "GUILD_MEMBER_UPDATE" | "GUILD_MEMBER_ADD" => {
                    if let Some(slot) = self.slots.get_mut(id) {
                        slot.refresh = true;
                        self.queued.insert(id.into());
                    }
                }
                _ => (),
            }
        }
        Ok(())
    }
}
async fn discover(client: &reqwest::Client) -> Result<HashSet<String>> {
    let mut ids = HashSet::new();
    let mut seen = HashSet::new();
    for offset in (0..100000).step_by(1000) {
        let data: V = client
            .get("https://iwtxz.su/rest/v1/profile_published")
            .header("apikey", "public-site")
            .query(&[
                ("select", "username,settings"),
                ("order", "username.asc"),
                ("limit", "1000"),
                ("offset", &offset.to_string()),
            ])
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        let rows = data.as_array().context("profiles")?;
        ensure!(rows.len() <= 1000);
        for row in rows {
            let name = s(&row["username"]);
            let settings = &row["settings"];
            ensure!(
                (3..=32).contains(&name.len())
                    && name.bytes().enumerate().all(|(i, c)| c.is_ascii_lowercase()
                        || c.is_ascii_digit()
                        || i > 0 && matches!(c, b'-' | b'_'))
                    && seen.insert(name.to_string())
                    && settings.is_object()
            );
            let id = s(&settings["discordUserId"]);
            if settings["discordSync"] == true && valid(id) {
                ids.insert(id.to_string());
            }
        }
        if rows.len() < 1000 {
            return Ok(ids);
        }
    }
    anyhow::bail!("profile pagination")
}
async fn identity(app: &App, id: &str) -> Result<Option<V>> {
    let _permit = app.rest.acquire().await?;
    let get = |path: String| {
        app.client
            .get(format!("https://discord.com/api/v10/{path}"))
            .header("Authorization", format!("Bot {}", app.token))
            .timeout(Duration::from_secs(6))
            .send()
    };
    let member = get(format!("guilds/{}/members/{id}", app.guild)).await?;
    if member.status() == 404 {
        return Ok(None);
    }
    let m: V = member.error_for_status()?.json().await?;
    ensure!(m["user"]["id"] == id);
    let u: V = get(format!("users/{id}"))
        .await?
        .error_for_status()?
        .json()
        .await?;
    Ok(Some(profile(id, &app.guild, &m, &u)?))
}
async fn workers(app: Shared) {
    let mut periodic = Instant::now();
    loop {
        let all = periodic.elapsed() >= Duration::from_secs(300);
        if all {
            periodic = Instant::now()
        }
        {
            let mut h = app.hub.lock().unwrap();
            for (id, slot) in &mut h.slots {
                if slot.pending || !(slot.refresh || all) {
                    continue;
                }
                slot.pending = true;
                slot.refresh = false;
                let gen = slot.generation;
                let id = id.clone();
                let app = app.clone();
                tokio::spawn(async move {
                    let data = identity(&app, &id).await;
                    let mut h = app.hub.lock().unwrap();
                    let ready = h.ready;
                    if let Some(slot) = h.slots.get_mut(&id).filter(|x| x.generation == gen) {
                        slot.pending = false;
                        match data {
                            Ok(Some(user)) => {
                                slot.identity = Some(user);
                                if ready {
                                    slot.publish()
                                }
                            }
                            Ok(None) => {
                                slot.identity = None;
                                slot.presence = None;
                                slot.unavailable("membership")
                            }
                            Err(_) => {
                                slot.identity = None;
                                slot.unavailable("identity");
                            }
                        }
                    }
                });
            }
        }
        sleep(Duration::from_millis(100)).await;
    }
}
async fn gateway(app: &App) -> Result<()> {
    let (mut ws, _) = timeout(
        Duration::from_secs(15),
        connect_async("wss://gateway.discord.gg/?v=10&encoding=json"),
    )
    .await??;
    let mut seq = V::Null;
    let mut ack = true;
    let mut interval = Duration::from_secs(20);
    let mut beat = Instant::now() + interval;
    let mut hello = false;
    let mut next = Instant::now();
    let mut poll = tokio::time::interval(Duration::from_millis(100));
    loop {
        let out = tokio::select! {
        frame=ws.next()=>{
        let frame=frame.context("closed")??;
        if frame.is_close(){anyhow::bail!("closed")}
        if !frame.is_text(){continue}
        let msg:V=serde_json::from_str(frame.to_text()?)?;
        if !msg["s"].is_null(){seq=msg["s"].clone()}
        let d=&msg["d"];
        match msg["op"].as_u64(){
        Some(10)=>{
        ensure!(!hello);hello=true;
        let ms=d["heartbeat_interval"].as_u64().context("heartbeat")?;
        ensure!((1000..=180000).contains(&ms));interval=Duration::from_millis(ms);beat=Instant::now()+interval;
        json!({"op":2,"d":{"token":app.token,"intents":259,"properties":{"os":"linux","browser":"iwtxz-live","device":"iwtxz-live"}}})
        },
        Some(11)=>{ack=true;continue},
        Some(1)=>json!({"op":1,"d":seq}),
        Some(7|9)=>anyhow::bail!("reconnect"),
        Some(0)=>{app.hub.lock().unwrap().dispatch(&app.guild,s(&msg["t"]),d)?;continue},
        _=>continue
        }
        }
        _=tokio::time::sleep_until(beat)=>{
        ensure!(hello&&ack);ack=false;beat=Instant::now()+interval;
        json!({"op":1,"d":seq})
        }
        _=poll.tick()=>{
        if Instant::now()<next{continue}
        let mut h=app.hub.lock().unwrap();
        if !h.ready||h.queued.is_empty(){continue}
        let ids:Vec<_>=h.queued.iter().take(100).cloned().collect();
        for id in &ids{h.queued.remove(id);}
        next=Instant::now()+Duration::from_millis(1200);
        json!({"op":8,"d":{"guild_id":app.guild,"user_ids":ids,"presences":true}})
        }
        };
        timeout(
            Duration::from_secs(10),
            ws.send(Message::Text(out.to_string().into())),
        )
        .await??;
    }
}
async fn reconnect(app: Shared) {
    let mut delay = 2;
    loop {
        let _ = gateway(&app).await;
        {
            let mut h = app.hub.lock().unwrap();
            if h.ready {
                delay = 2
            }
            h.ready = false;
            for slot in h.slots.values_mut() {
                slot.presence = None;
                slot.unavailable("gateway");
            }
        }
        sleep(Duration::from_secs(delay)).await;
        delay = (delay * 2).min(60);
    }
}
struct Subscription {
    app: Shared,
    id: String,
    rx: Option<watch::Receiver<(String, V)>>,
}
impl Drop for Subscription {
    fn drop(&mut self) {
        self.rx.take();
        let mut h = self.app.hub.lock().unwrap();
        if h.slots
            .get(&self.id)
            .is_some_and(|x| x.tx.receiver_count() == 0)
        {
            h.slots.remove(&self.id);
            h.queued.remove(&self.id);
        }
    }
}
fn subscribe(app: Shared, id: String) -> Result<Subscription, StatusCode> {
    let rx = {
        let mut h = app.hub.lock().unwrap();
        if !h.allowed.contains(&id) || !valid(&id) {
            return Err(StatusCode::NOT_FOUND);
        }
        if h.slots
            .values()
            .map(|x| x.tx.receiver_count())
            .sum::<usize>()
            >= 500
        {
            return Err(StatusCode::SERVICE_UNAVAILABLE);
        }
        if let Some(slot) = h.slots.get(&id) {
            if slot.tx.receiver_count() >= 50 {
                return Err(StatusCode::SERVICE_UNAVAILABLE);
            }
            slot.tx.subscribe()
        } else {
            let reason = if h.ready { "pending" } else { "gateway" };
            let (tx, rx) = watch::channel(("unavailable".into(), json!({"reason":reason})));
            h.queued.insert(id.clone());
            h.generation += 1;
            let generation = h.generation;
            h.slots.insert(
                id.clone(),
                Slot {
                    tx,
                    generation,
                    identity: None,
                    presence: None,
                    refresh: true,
                    pending: false,
                },
            );
            rx
        }
    };
    Ok(Subscription {
        app,
        id,
        rx: Some(rx),
    })
}
async fn events(State(app): State<Shared>, Path(id): Path<String>) -> Result<Response, StatusCode> {
    let mut sub = subscribe(app, id)?;
    let stream = async_stream::stream! {
    yield Ok::<_,Infallible>(Event::default().retry(Duration::from_secs(5)).comment("connected"));
    let rx=sub.rx.as_mut().unwrap();
    loop{
    let(name,data)=rx.borrow_and_update().clone();
    if data["reason"]!="pending"{yield Ok(Event::default().event(name).data(data.to_string()));}
    if rx.changed().await.is_err(){break}
    }
    };
    Ok((
        [("x-accel-buffering", "no")],
        Sse::new(stream).keep_alive(
            KeepAlive::new()
                .interval(Duration::from_secs(20))
                .text("keepalive"),
        ),
    )
        .into_response())
}
async fn health(State(app): State<Shared>) -> impl IntoResponse {
    let h = app.hub.lock().unwrap();
    let ready = h.ready && h.last.is_some();
    (
        if ready {
            StatusCode::OK
        } else {
            StatusCode::SERVICE_UNAVAILABLE
        },
        Json(json!({"ready":ready})),
    )
}
fn router(app: Shared) -> Router {
    Router::new()
        .route("/discord/health", get(health))
        .route("/discord/stream/{id}", get(events))
        .layer(axum::middleware::map_response(
            |mut r: Response| async move {
                for (k, v) in [
                    ("access-control-allow-origin", "*"),
                    ("x-content-type-options", "nosniff"),
                    ("cache-control", "no-store"),
                ] {
                    r.headers_mut().insert(k, v.parse().unwrap());
                }
                r
            },
        ))
        .with_state(app)
}
#[tokio::main]
async fn main() -> Result<()> {
    let guild = std::env::var("DISCORD_GUILD_ID")?;
    let raw = std::env::var("DISCORD_BOT_TOKEN")?;
    let token = raw.trim().trim_start_matches("Bot ").trim().to_owned();
    ensure!(
        guild == "1557152366208229486" && !token.is_empty(),
        "Check backend-config.js and Discord environment"
    );
    let app = Arc::new(App {
        token,
        guild,
        rest: Semaphore::new(4),
        hub: Mutex::default(),
        client: reqwest::Client::builder()
            .user_agent("iwtxz-live/1.0")
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(15))
            .build()?,
    });
    let listener = tokio::net::TcpListener::bind((
        "127.0.0.1",
        std::env::var("PORT")
            .unwrap_or("8788".into())
            .parse::<u16>()?,
    ))
    .await?;
    let work = app.clone();
    tokio::spawn(async move {
        loop {
            let ids = timeout(Duration::from_secs(40), discover(&work.client))
                .await
                .ok()
                .and_then(Result::ok);
            work.hub.lock().unwrap().allowed_update(ids);
            sleep(Duration::from_secs(60)).await;
        }
    });
    tokio::spawn(workers(app.clone()));
    tokio::spawn(reconnect(app.clone()));
    axum::serve(listener, router(app)).await?;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    const ID: &str = "123456789012345678";
    fn app() -> Shared {
        let mut h = Hub::default();
        h.allowed_update(Some(HashSet::from([ID.to_owned()])));
        Arc::new(App {
            token: "test".into(),
            guild: "test".into(),
            rest: Semaphore::new(1),
            client: reqwest::Client::new(),
            hub: Mutex::new(h),
        })
    }
    #[test]
    fn visibility_membership_and_discovery() {
        let a = app();
        assert!(subscribe(a.clone(), "123456789012345679".into()).is_err());
        let sub = subscribe(a.clone(), ID.into()).unwrap();
        let rx = sub.rx.as_ref().unwrap();
        let mut h = a.hub.lock().unwrap();
        h.dispatch("test", "GUILD_CREATE", &json!({"id":"test"}))
            .unwrap();
        let p = json!({"guild_id":"test","user":{"id":ID},"status":"online","activities":[{"type":4,"state":"hi"},{"type":0,"name":"Game"}]});
        h.dispatch("test", "PRESENCE_UPDATE", &p).unwrap();
        assert_eq!(rx.borrow().0, "unavailable");
        let slot = h.slots.get_mut(ID).unwrap();
        slot.identity = Some(
            profile(
                ID,
                "test",
                &json!({"user":{"id":ID}}),
                &json!({"id":ID,"username":"alice","public_flags":1}),
            )
            .unwrap(),
        );
        slot.publish();
        assert_eq!(rx.borrow().1["badges"][0]["id"], "staff");
        assert_eq!(rx.borrow().1["activity"]["name"], "Game");
        h.dispatch(
            "test",
            "GUILD_MEMBERS_CHUNK",
            &json!({"guild_id":"test","members":[{"user":{"id":ID}}]}),
        )
        .unwrap();
        assert_eq!(rx.borrow().1["status"], "offline");
        assert_eq!(rx.borrow().1["statusText"], "hi");
        h.dispatch("test", "GUILD_MEMBER_REMOVE", &p).unwrap();
        h.dispatch("test", "PRESENCE_UPDATE", &p).unwrap();
        assert_eq!(rx.borrow().1["reason"], "membership");
        h.allowed_update(Some(HashSet::new()));
        assert_eq!(rx.borrow().1["reason"], "disabled");
        assert!(h.slots.is_empty());
    }
    #[tokio::test]
    async fn stream_and_cleanup() {
        use tower::ServiceExt;
        let a = app();
        let api = router(a.clone());
        let request = |path: String| {
            axum::http::Request::builder()
                .uri(path)
                .body(axum::body::Body::empty())
                .unwrap()
        };
        let mut r = api
            .clone()
            .oneshot(request(format!("/discord/stream/{ID}")))
            .await
            .unwrap()
            .into_body()
            .into_data_stream();
        assert!(String::from_utf8_lossy(&r.next().await.unwrap().unwrap()).contains("retry: 5000"));
        assert!(String::from_utf8_lossy(&r.next().await.unwrap().unwrap()).contains("gateway"));
        drop(r);
        assert!(a.hub.lock().unwrap().slots.is_empty());
        assert_eq!(
            api.oneshot(request("/discord/stream/123456789012345679".into()))
                .await
                .unwrap()
                .status(),
            404
        );
    }
    #[test]
    fn limit() {
        let a = app();
        let subs: Vec<_> = (0..50)
            .map(|_| subscribe(a.clone(), ID.into()).unwrap())
            .collect();
        assert!(subscribe(a.clone(), ID.into()).is_err());
        drop(subs);
        assert!(a.hub.lock().unwrap().slots.is_empty());
    }
}
