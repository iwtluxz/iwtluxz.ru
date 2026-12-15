use axum::{
    extract::{DefaultBodyLimit, State},
    http::{header::*, HeaderMap, Method, StatusCode, Uri},
    response::{IntoResponse, Response},
    Json, Router,
};
use base64::{
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
    Engine,
};
use deadpool_postgres::{Manager, Pool, Transaction};
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value as V};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    env,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tokio_postgres::{Config, NoTls};
#[path = "../../assets.rs"]
mod assets;
mod external;
mod upload;
const ORIGIN: &str = "https://iwtxz.su";
const ALIAS: &str = "@accounts.iwtxz.ru";
struct App {
    pool: Pool,
    root: PathBuf,
    dummy: String,
    client: reqwest::Client,
    rates: Mutex<HashMap<(String, String), (Instant, u32)>>,
    games: tokio::sync::Mutex<Option<(Instant, Vec<(u64, String, String)>)>>,
}
#[derive(Debug)]
struct Error(u16, &'static str);
type R<T> = Result<T, Error>;
const BAD: Error = Error(400, "invalid_request");
const DENIED: Error = Error(403, "forbidden");
const AUTH: Error = Error(401, "unauthorized");
const WRONG: Error = Error(401, "invalid_credentials");
const INTERNAL: Error = Error(500, "service_error");
const OFF: Error = Error(503, "service_unavailable");
impl From<tokio_postgres::Error> for Error {
    fn from(e: tokio_postgres::Error) -> Self {
        match e.code().map(|c| c.code()).unwrap_or("") {
            "23505" => Error(409, "user_already_exists"),
            "42501" => BAD,
            c if c.starts_with("22") => BAD,
            _ => {
                eprintln!(
                    "Database operation failed ({})",
                    e.code().map(|c| c.code()).unwrap_or("connection")
                );
                INTERNAL
            }
        }
    }
}
fn s(v: &V) -> &str {
    v.as_str().unwrap_or("")
}
fn token() -> String {
    let mut b = [0; 32];
    OsRng.fill_bytes(&mut b);
    URL_SAFE_NO_PAD.encode(b)
}
fn digest(v: &str) -> String {
    format!("{:x}", Sha256::digest(v.as_bytes()))
}
fn param(uri: &Uri, key: &str) -> String {
    url::form_urlencoded::parse(uri.query().unwrap_or("").as_bytes())
        .find(|(k, _)| k == key)
        .map(|(_, v)| v.into_owned())
        .unwrap_or_default()
}
fn header<'a>(h: &'a HeaderMap, key: &str) -> &'a str {
    h.get(key).and_then(|v| v.to_str().ok()).unwrap_or("")
}
async fn hash(pass: &str) -> R<String> {
    if pass.encode_utf16().count() < 8 || pass.len() > 72 {
        return Err(Error(400, "weak_password"));
    }
    let pass = pass.to_owned();
    tokio::task::spawn_blocking(move || bcrypt::hash(pass, 12))
        .await
        .map_err(|_| INTERNAL)?
        .map_err(|_| INTERNAL)
}
async fn check(pass: &str, stored: Option<String>, dummy: &str) -> R<()> {
    let pass = pass.to_owned();
    let stored = stored.filter(|v| !v.is_empty());
    let real = stored.is_some();
    let value = stored.unwrap_or_else(|| dummy.to_owned());
    if tokio::task::spawn_blocking(move || bcrypt::verify(pass, &value).unwrap_or(false))
        .await
        .map_err(|_| INTERNAL)?
        && real
    {
        Ok(())
    } else {
        Err(WRONG)
    }
}
async fn user(db: &Transaction<'_>, id: &str) -> R<V> {
    Ok(db.query_opt("select jsonb_build_object('id',id,'email',email,'email_confirmed_at',email_confirmed_at,'identities',coalesce((select jsonb_agg(jsonb_build_object('provider',p)) from unnest(providers) p),'[]'),'app_metadata',jsonb_build_object('providers',providers)) from (select id,email,email_confirmed_at,array(select provider from auth.identities where user_id=u.id union select 'email' where coalesce(u.encrypted_password,'')<>'') providers from auth.users u where id=$1::text::uuid and deleted_at is null and (banned_until is null or banned_until<now())) a",&[&id]).await?.ok_or(WRONG)?.get(0))
}
async fn issue(db: &Transaction<'_>, id: &str, recovery: bool) -> R<V> {
    let t = token();
    let u = user(db, id).await?;
    db.execute("insert into runtime.sessions(digest,user_id,expires,recovery) values($1,$2::text::uuid,now()+case when $3 then interval '20 minutes' else interval '14 days' end,$3)",&[&digest(&t),&id,&recovery]).await?;
    Ok(
        json!({"session":{"user":u,"access_token":t},"user":u,"redirectType":recovery.then_some("recovery")}),
    )
}
async fn challenge(db: &Transaction<'_>, data: V) -> R<String> {
    let code = token();
    db.execute(
        "insert into runtime.challenges values($1,$2,now()+interval '15 minutes')",
        &[&digest(&code), &data],
    )
    .await?;
    Ok(code)
}
async fn redeem(db: &Transaction<'_>, code: &str) -> R<V> {
    if code.len() != 43 {
        return Err(BAD);
    }
    Ok(db
        .query_opt(
            "delete from runtime.challenges where digest=$1 and expires>now() returning payload",
            &[&digest(code)],
        )
        .await?
        .ok_or(Error(400, "invalid_grant"))?
        .get(0))
}
async fn dispatch(app: &App, uri: &Uri, h: &HeaderMap, b: V, out: &mut HeaderMap) -> R<V> {
    let path = uri.path().strip_prefix("/api/iw/").unwrap_or(uri.path());
    let mut conn = app.pool.get().await.map_err(|_| OFF)?;
    let db = conn.transaction().await?;
    let sid = digest(
        header(h, "authorization")
            .strip_prefix("Bearer ")
            .filter(|v| v.len() == 43)
            .unwrap_or(""),
    );
    let session=db.query_opt("select user_id::text,recovery from runtime.sessions s join auth.users u on u.id=s.user_id where s.digest=$1 and expires>now() and u.deleted_at is null and (banned_until is null or banned_until<now())",&[&sid]).await?;
    let id = session
        .as_ref()
        .map(|r| r.get::<_, String>(0))
        .unwrap_or_default();
    let recovery = session.as_ref().is_some_and(|r| r.get(1));
    if recovery && !matches!(path, "account" | "session" | "logout") {
        return Err(Error(403, "recovery_required"));
    }
    let require = || if id.is_empty() { Err(AUTH) } else { Ok(()) };
    let mut uploaded = None;
    let result = match path {
        "/auth/v1/settings" => {
            json!({"external":{"google":external::configured("google"),"discord":external::configured("discord")}})
        }
        "email-ready" => json!({"ready":external::mail_ready()}),
        "session" => {
            require()?;
            json!({"user":user(&db,&id).await?})
        }
        "/auth/v1/user" => {
            require()?;
            json!({"id":id})
        }
        "/rest/v1/profile_accounts" => {
            require()?;
            if param(uri, "user_id") != format!("eq.{id}") {
                return Err(DENIED);
            }
            json!(db
                .query(
                    "select username from public.profile_accounts where user_id=$1::text::uuid",
                    &[&id]
                )
                .await?
                .iter()
                .map(|r| json!({"username":r.get::<_,String>(0)}))
                .collect::<Vec<_>>())
        }
        "signup" => {
            let input = &b["options"]["data"];
            let name = input["username"].as_str().ok_or(BAD)?;
            let email = s(&b["email"]);
            if email != format!("{name}{ALIAS}") {
                return Err(BAD);
            }
            let mut data = json!({"username":name});
            for key in ["owner_claim", "referral_code"] {
                if let Some(v) = input.get(key) {
                    data[key] = v.clone()
                }
            }
            let pw = hash(s(&b["password"])).await?;
            let uid:String=db.query_one("insert into auth.users(email,encrypted_password,raw_user_meta_data,raw_app_meta_data) values($1,$2,$3,'{\"provider\":\"email\"}') returning id::text",&[&email,&pw,&data]).await?.get(0);
            issue(&db, &uid, false).await?
        }
        "login" => {
            let email = b["email"].as_str().ok_or(WRONG)?.to_lowercase();
            let pw = b["password"].as_str().ok_or(WRONG)?;
            if pw.len() > 512 {
                return Err(WRONG);
            }
            let (field, value) = if let Some(name) = email.strip_suffix(ALIAS) {
                ("a.username=$1", name)
            } else {
                (
                    "lower(u.email)=$1 and u.email_confirmed_at is not null",
                    email.as_str(),
                )
            };
            let row=db.query_opt(&format!("select u.id::text,u.encrypted_password from auth.users u left join public.profile_accounts a on a.user_id=u.id where u.deleted_at is null and {field} for share of u"),&[&value]).await?;
            check(pw, row.as_ref().and_then(|r| r.get(1)), &app.dummy).await?;
            issue(&db, &row.ok_or(WRONG)?.get::<_, String>(0), false).await?
        }
        "logout" => {
            if !id.is_empty() {
                db.execute(
                    "delete from runtime.sessions where user_id=$1::text::uuid and (digest=$2)<>$3",
                    &[&id, &sid, &(b["scope"] == "others")],
                )
                .await?;
            }
            json!({})
        }
        "account" if b.get("password").is_some() => {
            require()?;
            let row = db
                .query_one(
                    "select encrypted_password from auth.users where id=$1::text::uuid for update",
                    &[&id],
                )
                .await?;
            if !recovery {
                check(
                    b["currentPassword"].as_str().ok_or(WRONG)?,
                    row.get(0),
                    &app.dummy,
                )
                .await?;
            }
            let pw = hash(s(&b["password"])).await?;
            db.execute("update auth.users set encrypted_password=$1,updated_at=now() where id=$2::text::uuid",&[&pw,&id]).await?;
            db.execute(
                "delete from runtime.sessions where user_id=$1::text::uuid and digest<>$2",
                &[&id, &sid],
            )
            .await?;
            db.execute(
                "delete from runtime.challenges where payload->>'id'=$1",
                &[&id],
            )
            .await?;
            if db.execute("update runtime.sessions set recovery=false,expires=now()+interval '14 days' where digest=$1",&[&sid]).await?!=1{return Err(AUTH)}
            json!({"user":user(&db,&id).await?})
        }
        "account" | "recover" => {
            if path == "account" {
                require()?;
                if recovery {
                    return Err(DENIED);
                }
            }
            external::email(&db, path, &id, &b).await?
        }
        "oauth" | "start/google" | "start/discord" | "callback/google" | "callback/discord"
        | "exchange" => external::oauth(app, &db, uri, h, &id, &b, out).await?,
        "steam-games" => {
            require()?;
            db.commit().await?;
            drop(conn);
            return external::steam(app, s(&b["query"])).await;
        }
        "upload" => {
            require()?;
            uploaded = Some(upload::write(app, &db, &id, &b).await?);
            json!({})
        }
        _ => {
            db.batch_execute(if id.is_empty() {
                "set local role anon"
            } else {
                "set local role authenticated"
            })
            .await?;
            db.query_one("select set_config('request.jwt.claim.sub',$1,true)", &[&id])
                .await?;
            database(&db, path, &b, uri, &id).await?
        }
    };
    db.commit().await?;
    if let Some(file) = uploaded {
        file.keep().map_err(|_| INTERNAL)?;
    }
    Ok(result)
}
async fn database(db: &Transaction<'_>, path: &str, b: &V, uri: &Uri, id: &str) -> R<V> {
    if matches!(path, "read/profile_accounts" | "read/profile_drafts") && id.is_empty() {
        return Err(AUTH);
    }
    match path {
        "read/profile_accounts" | "read/profile_drafts" | "read/profile_published" => {
            let(sql,v)=match path{
 "read/profile_accounts"=>("select jsonb_build_object('username',username) from public.profile_accounts where user_id=$1::text::uuid",id),
 "read/profile_drafts"=>("select jsonb_build_object('settings',settings) from public.profile_drafts where user_id=$1::text::uuid",id),
 _=>("select jsonb_build_object('username',username,'settings',settings,'published_at',published_at) from public.profile_published where username=$1",s(&b["username"]))};
            Ok(db
                .query_opt(sql, &[&v])
                .await?
                .map(|r| r.get(0))
                .unwrap_or(V::Null))
        }
        "gallery" => {
            let count = b["count"]
                .as_i64()
                .filter(|v| *v != 0)
                .unwrap_or(40)
                .clamp(1, 100);
            serde_json::from_str(
                &db.query_one(include_str!("../../gallery.sql"), &[&count])
                    .await?
                    .get::<_, String>(0),
            )
            .map_err(|_| INTERNAL)
        }
        "/rest/v1/profile_published" => {
            let fields = if param(uri, "select") == "username,settings" {
                "username,settings"
            } else {
                "username"
            };
            let limit = param(uri, "limit")
                .parse::<i64>()
                .unwrap_or(1000)
                .clamp(1, 1000);
            let offset = param(uri, "offset").parse::<i64>().unwrap_or(0).max(0);
            Ok(db.query_one(&format!("select coalesce(jsonb_agg(p),'[]') from (select {fields} from public.profile_published order by username limit $1 offset $2) p"),&[&limit,&offset]).await?.get(0))
        }
        _ => {
            let name = path.strip_prefix("rpc/").ok_or(Error(404, "not_found"))?;
            let args: &[(&str, &str)] = match name {
                "builder_capabilities"
                | "builder_delete_profile"
                | "builder_publish_profile"
                | "builder_profile_level"
                | "builder_referral_dashboard" => &[],
                "builder_save_profile" => &[("input", "jsonb")],
                "profile_record_visit" | "profile_record_view" => {
                    &[("requested_username", "text"), ("visitor", "uuid")]
                }
                "profile_leaderboard" => &[("period", "text")],
                "builder_complete_oauth_profile" => &[("requested_username", "text")],
                "builder_complete_oauth_referral" => {
                    &[("requested_username", "text"), ("referral_code", "text")]
                }
                "builder_referral_public_badges" => &[("profile_username", "text")],
                "builder_referral_save_badge_with_background" => &[
                    ("badge_id", "uuid"),
                    ("badge_color", "text"),
                    ("badge_visible", "boolean"),
                    ("badge_x", "integer"),
                    ("badge_y", "integer"),
                    ("badge_background", "boolean"),
                ],
                _ => return Err(Error(404, "not_found")),
            };
            let mut params = vec![];
            for (key, t) in args {
                if b.get(*key).is_none() {
                    return Err(BAD);
                }
                params.push(if *t == "jsonb" {
                    format!("($1::jsonb->'{key}')")
                } else {
                    format!("($1::jsonb->>'{key}')::{t}")
                });
            }
            let sql = format!("select to_jsonb(public.{name}({}))", params.join(","));
            let row = if args.is_empty() {
                db.query_one(&sql, &[]).await?
            } else {
                db.query_one(&sql, &[b]).await?
            };
            Ok(row.get::<_, Option<V>>(0).unwrap_or(V::Null))
        }
    }
}
async fn handler(
    State(app): State<Arc<App>>,
    method: Method,
    uri: Uri,
    h: HeaderMap,
    bytes: axum::body::Bytes,
) -> Response {
    let mut out = HeaderMap::new();
    out.insert(CACHE_CONTROL, HeaderValue::from_static("no-store"));
    out.insert(REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
    out.insert(X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    let result = async {
        let p = uri.path();
        let get = matches!(
            p,
            "/auth/v1/user"
                | "/auth/v1/settings"
                | "/rest/v1/profile_accounts"
                | "/rest/v1/profile_published"
                | "/api/iw/email-ready"
                | "/api/iw/start/google"
                | "/api/iw/start/discord"
                | "/api/iw/callback/google"
                | "/api/iw/callback/discord"
        );
        if method != if get { Method::GET } else { Method::POST } {
            return Err(Error(405, "method_not_allowed"));
        }
        if !get
            && (header(&h, "origin") != ORIGIN
                || header(&h, "content-type").split(';').next() != Some("application/json"))
        {
            return Err(DENIED);
        }
        if p != "/api/iw/upload" && bytes.len() > 262144 {
            return Err(Error(413, "too_large"));
        }
        if matches!(
            p,
            "/api/iw/login"
                | "/api/iw/signup"
                | "/api/iw/recover"
                | "/api/iw/exchange"
                | "/api/iw/account"
                | "/api/iw/oauth"
                | "/api/iw/upload"
        ) {
            let mut rates = app.rates.lock().unwrap();
            if rates.len() > 10000 {
                rates.retain(|_, r| r.0.elapsed().as_secs() < 60)
            }
            let ip = header(&h, "x-real-ip")
                .parse::<std::net::IpAddr>()
                .map(|ip| ip.to_string())
                .unwrap_or_default();
            let r = rates
                .entry((ip, p.to_owned()))
                .or_insert((Instant::now(), 0));
            if r.0.elapsed().as_secs() >= 60 {
                *r = (Instant::now(), 0)
            }
            r.1 += 1;
            if r.1 > if p.ends_with("/recover") { 3 } else { 15 } {
                return Err(Error(429, "rate_limited"));
            }
        }
        let b = if bytes.is_empty() {
            json!({})
        } else {
            serde_json::from_slice(&bytes).map_err(|_| BAD)?
        };
        if !b.is_object() {
            return Err(BAD);
        }
        dispatch(&app, &uri, &h, b, &mut out).await
    }
    .await;
    let (status, payload) = match result {
        Ok(v) => (if out.contains_key(LOCATION) { 302 } else { 200 }, v),
        Err(Error(code, why)) => {
            out.remove(SET_COOKIE);
            out.remove(LOCATION);
            if uri.path().starts_with("/api/iw/callback/") {
                out.insert(
                    LOCATION,
                    HeaderValue::from_static("https://iwtxz.su/?auth=callback&error=oauth_failed"),
                );
                (302, json!({}))
            } else {
                (code, json!({"code":why}))
            }
        }
    };
    (StatusCode::from_u16(status).unwrap(), out, Json(payload)).into_response()
}
#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let root = PathBuf::from(env::var("MEDIA_ROOT")?).canonicalize()?;
    anyhow::ensure!(root.is_dir() && root.parent().is_some());
    let host = env::var("PGHOST")?;
    let mut cfg = Config::new();
    if cfg!(debug_assertions) && host == "127.0.0.1" {
        cfg.host("127.0.0.1").port(55439);
    } else {
        anyhow::ensure!(host.starts_with('/'));
        cfg.host_path(host);
    }
    cfg.user("iwtxz_runtime")
        .dbname(&env::var("PGDATABASE").unwrap_or("iwtxz_stage".into()))
        .connect_timeout(Duration::from_secs(3))
        .options("-c statement_timeout=12000");
    let pool = Pool::builder(Manager::new(cfg, NoTls))
        .runtime(deadpool_postgres::Runtime::Tokio1)
        .max_size(10)
        .wait_timeout(Some(Duration::from_secs(5)))
        .build()?;
    let app = Arc::new(App {
        pool,
        root,
        dummy: bcrypt::hash(token(), 12)?,
        client: reqwest::Client::builder()
            .user_agent("iwtxz/1.0")
            .timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::none())
            .build()?,
        rates: Mutex::default(),
        games: Default::default(),
    });
    let media = app.root.clone();
    let router = Router::new()
        .route("/storage/v1/object/public/profile-assets/{*file}", axum::routing::get(move |req: axum::extract::Request| async move {
            assets::asset(&media, req).await
        }))
        .fallback(handler)
        .layer(DefaultBodyLimit::max(5600000))
        .with_state(app);
    let port = env::var("IWTXZ_ACCOUNTS_PORT").unwrap_or_else(|_| "8818".into()).parse::<u16>()?;
    let listener = tokio::net::TcpListener::bind(("127.0.0.1",port)).await?;
    axum::serve(listener, router).await?;
    Ok(())
}
