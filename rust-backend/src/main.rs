use axum::{
    body::Body,
    extract::{Path, Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use sqlx::{sqlite::{SqliteConnectOptions, SqlitePoolOptions}, Row, SqlitePool};
use std::{
    collections::{HashMap, HashSet},
    env, net::{IpAddr, Ipv4Addr, SocketAddr}, path::{Path as FsPath, PathBuf},
    sync::Arc, time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::{fs::File, io::{AsyncReadExt, AsyncSeekExt}, sync::{Mutex, Semaphore}};
use tokio_util::io::ReaderStream;
use uuid::Uuid;

const DEFAULT_ORIGINS: &str = "https://iwtxz.su,https://www.iwtxz.su,https://iwtxz.ru,https://www.iwtxz.ru";
const AUTH_TTL: Duration = Duration::from_secs(30);
const MAX_AUTH_CACHE: usize = 1000;

struct App {
    db: SqlitePool,
    writes: bool,
    importer: Option<imports::Importer>,
    catalog: Arc<catalog::Catalog>,
    media: PathBuf,
    supabase: String,
    public_key: String,
    client: reqwest::Client,
    origins: HashSet<String>,
    auth: Mutex<HashMap<[u8; 32], (Instant, String)>>,
    auth_slots: Semaphore,
    stream_slots: Arc<Semaphore>,
}
type Shared = Arc<App>;

#[derive(Debug)]
struct ApiError(StatusCode, &'static str);
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({"error": self.1}))).into_response()
    }
}
fn db_error(error: sqlx::Error) -> ApiError {
    tracing::warn!(kind = %error, "SQLite read failed");
    ApiError(StatusCode::SERVICE_UNAVAILABLE, "Библиотека временно недоступна.")
}
fn denied() -> ApiError {
    ApiError(StatusCode::UNAUTHORIZED, "Не удалось подтвердить аккаунт. Войди ещё раз.")
}
fn upstream_error() -> ApiError {
    ApiError(StatusCode::SERVICE_UNAVAILABLE, "Сервис авторизации временно недоступен.")
}

async fn connect_db(path: &FsPath, writes: bool) -> Result<SqlitePool, sqlx::Error> {
    let opts = SqliteConnectOptions::new()
        .filename(path)
        .read_only(!writes)
        .create_if_missing(false)
        .busy_timeout(Duration::from_secs(5));
    let pool = SqlitePoolOptions::new()
        .max_connections(4)
        .acquire_timeout(Duration::from_secs(6))
        .connect_with(opts).await?;
    // Refuse to start against the wrong database. Never migrate production data.
    sqlx::query("SELECT id,owner,title,url,source,duration,bytes,created,archived FROM tracks LIMIT 0")
        .execute(&pool).await?;
    sqlx::query("SELECT id,owner,source,state,error,track_id,created FROM jobs LIMIT 0")
        .execute(&pool).await?;
    Ok(pool)
}

fn app_router(state: Shared) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/library", get(library))
        .route("/v1/remember", post(remember))
        .route("/v1/remove", post(remove))
        .route("/v1/import", post(imports::enqueue))
        .route("/v1/catalog/search", get(catalog::search))
        .route("/media/{file}", get(media))
        .fallback(|| async { ApiError(StatusCode::NOT_FOUND, "Адрес не найден.") })
        .layer(middleware::from_fn_with_state(state.clone(), cors))
        .with_state(state)
}

fn media_id(file: &str) -> Option<&str> {
    let id = file.strip_suffix(".mp3")?;
    (id.len() == 32 && id.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)))
        .then_some(id)
}

async fn cors(State(state): State<Shared>, req: Request, next: Next) -> Response {
    let origin = req.headers().get(header::ORIGIN).cloned();
    let allowed = origin.as_ref().and_then(|v| v.to_str().ok())
        .is_some_and(|s| state.origins.contains(s));
    let public_media = req.uri().path().strip_prefix("/media/").and_then(media_id).is_some();
    let health = req.uri().path() == "/health";
    let options = req.method() == Method::OPTIONS;
    let mut response = if options {
        if allowed || public_media {
            StatusCode::NO_CONTENT.into_response()
        } else {
            ApiError(StatusCode::FORBIDDEN, "Этот сайт не подключён к библиотеке.").into_response()
        }
    } else if origin.is_some() && !allowed && !public_media && !health {
        ApiError(StatusCode::FORBIDDEN, "Этот сайт не подключён к библиотеке.").into_response()
    } else {
        next.run(req).await
    };
    let headers = response.headers_mut();
    headers.insert(header::VARY, HeaderValue::from_static("Origin"));
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    if public_media {
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*"));
        headers.insert(header::ACCESS_CONTROL_EXPOSE_HEADERS, HeaderValue::from_static("Content-Range, Accept-Ranges, Content-Length"));
    } else if allowed {
        if let Some(origin) = origin { headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin); }
    }
    if options && (allowed || public_media) {
        headers.insert(header::ACCESS_CONTROL_ALLOW_METHODS, HeaderValue::from_static(if state.writes { "GET, HEAD, POST, OPTIONS" } else { "GET, HEAD, OPTIONS" }));
        headers.insert(header::ACCESS_CONTROL_ALLOW_HEADERS, HeaderValue::from_static("Authorization, Content-Type, Range"));
        headers.insert(header::ACCESS_CONTROL_MAX_AGE, HeaderValue::from_static("600"));
    }
    if !headers.contains_key(header::CACHE_CONTROL) {
        headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    }
    response
}

async fn health(State(state): State<Shared>) -> Result<Json<Value>, ApiError> {
    sqlx::query("SELECT 1").execute(&state.db).await.map_err(db_error)?;
    Ok(Json(json!({"ok": true})))
}

async fn auth_json(state: &App, path: &str, token: &str) -> Result<Value, ApiError> {
    let response = state.client.get(format!("{}{path}", state.supabase))
        .header("apikey", &state.public_key)
        .bearer_auth(token).send().await.map_err(|_| upstream_error())?;
    if matches!(response.status().as_u16(), 401 | 403) { return Err(denied()); }
    if !response.status().is_success() { return Err(upstream_error()); }
    response.json().await.map_err(|_| upstream_error())
}

async fn verify(state: &App, headers: &HeaderMap) -> Result<String, ApiError> {
    let token = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .filter(|t| t.len() > 10 && t.len() < 8192)
        .ok_or(ApiError(StatusCode::UNAUTHORIZED, "Нужно войти в аккаунт."))?;
    let digest: [u8; 32] = Sha256::digest(token.as_bytes()).into();
    {
        let cache = state.auth.lock().await;
        if let Some((until, owner)) = cache.get(&digest) {
            if *until > Instant::now() { return Ok(owner.clone()); }
        }
    }
    let _slot = state.auth_slots.try_acquire().map_err(|_| upstream_error())?;
    let user = auth_json(state, "/auth/v1/user", token).await?;
    let owner = user.get("id").and_then(Value::as_str)
        .filter(|id| Uuid::parse_str(id).is_ok_and(|uuid| uuid.hyphenated().to_string() == *id))
        .ok_or_else(denied)?.to_owned();
    let account = auth_json(state, &format!("/rest/v1/profile_accounts?select=username&user_id=eq.{owner}"), token).await?;
    let valid = account.as_array().is_some_and(|items| items.len() == 1 &&
        items[0].get("username").and_then(Value::as_str).is_some_and(|name| !name.is_empty()));
    if !valid { return Err(denied()); }
    let mut cache = state.auth.lock().await;
    cache.retain(|_, (until, _)| *until > Instant::now());
    if cache.len() < MAX_AUTH_CACHE {
        cache.insert(digest, (Instant::now() + AUTH_TTL, owner.clone()));
    }
    Ok(owner)
}

#[derive(Serialize)]
struct Track {
    id: String, title: String, url: String, source: Option<String>,
    duration: Option<f64>, bytes: i64, created: f64,
}
#[derive(Serialize)]
struct Job {
    id: String, source: String, state: String, error: Option<String>, track_id: Option<String>,
}
async fn library(State(state): State<Shared>, headers: HeaderMap) -> Result<Json<Value>, ApiError> {
    let owner = verify(&state, &headers).await?;
    let cutoff = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() - 3600.0;
    let mut tx = state.db.begin().await.map_err(db_error)?;
    let tracks = sqlx::query("SELECT id,title,url,source,duration,bytes,created FROM tracks WHERE owner=? AND archived=0 ORDER BY created DESC")
        .bind(&owner).fetch_all(&mut *tx).await.map_err(db_error)?;
    let jobs = sqlx::query("SELECT id,source,state,error,track_id FROM jobs WHERE owner=? AND created>? AND state!='ready' ORDER BY created DESC LIMIT 10")
        .bind(&owner).bind(cutoff).fetch_all(&mut *tx).await.map_err(db_error)?;
    tx.commit().await.map_err(db_error)?;
    let tracks: Result<Vec<Track>, sqlx::Error> = tracks.into_iter().map(|r| Ok(Track {
        id:r.try_get("id")?,title:r.try_get("title")?,url:r.try_get("url")?,source:r.try_get("source")?,
        duration:r.try_get("duration")?,bytes:r.try_get("bytes")?,created:r.try_get("created")?,
    })).collect();
    let jobs: Result<Vec<Job>, sqlx::Error> = jobs.into_iter().map(|r| Ok(Job {
        id:r.try_get("id")?,source:r.try_get("source")?,state:r.try_get("state")?,
        error:r.try_get("error")?,track_id:r.try_get("track_id")?,
    })).collect();
    Ok(Json(json!({"tracks": tracks.map_err(db_error)?, "jobs": jobs.map_err(db_error)?})))
}

mod catalog;
mod imports;
mod mutations;
use mutations::{remember, remove};

fn byte_range(value: &str, total: u64) -> Option<(u64,u64)> {
    if total == 0 { return None; }
    let (a,b) = value.strip_prefix("bytes=")?.split_once('-')?;
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit());
    if a.is_empty() {
        if !digits(b) { return None; }
        let count = b.parse::<u64>().ok()?.min(total);
        return (count > 0).then(|| (total-count,total-1));
    }
    if !digits(a) || (!b.is_empty() && !digits(b)) { return None; }
    let start = a.parse::<u64>().ok()?;
    let end = if b.is_empty() { total-1 } else { b.parse::<u64>().ok()?.min(total-1) };
    (start <= end && start < total).then_some((start,end))
}

async fn media(State(state): State<Shared>, Path(name): Path<String>, method: Method, headers: HeaderMap) -> Result<Response, ApiError> {
    let missing = || ApiError(StatusCode::NOT_FOUND, "Аудиофайл не найден.");
    if media_id(&name).is_none() { return Err(missing()); }
    let permit = state.stream_slots.clone().try_acquire_owned()
        .map_err(|_| ApiError(StatusCode::SERVICE_UNAVAILABLE,"Сервер занят."))?;
    let path = state.media.join(&name);
    // Media names are fixed UUIDs, never accept path traversal or symlinks.
    let metadata = tokio::fs::symlink_metadata(&path).await.map_err(|_| missing())?;
    if !metadata.is_file() || metadata.file_type().is_symlink() { return Err(missing()); }
    let mut file = File::open(path).await.map_err(|_| missing())?;
    let total = file.metadata().await.map_err(|_| missing())?.len();
    let (start,len,partial) = if let Some(value) = headers.get(header::RANGE) {
        match value.to_str().ok().and_then(|v| byte_range(v,total)) {
            Some((start,end)) => (start,end-start+1,true),
            None => {
                let mut res = ApiError(StatusCode::RANGE_NOT_SATISFIABLE,"Неверный диапазон.").into_response();
                res.headers_mut().insert(header::CONTENT_RANGE, HeaderValue::from_str(&format!("bytes */{total}")).expect("numeric range"));
                return Ok(res);
            }
        }
    } else { (0,total,false) };
    if start != 0 { file.seek(std::io::SeekFrom::Start(start)).await.map_err(|_| missing())?; }
    let body = if method == Method::HEAD {
        Body::empty()
    } else {
        // Hold concurrency permit until the last byte or disconnect, not merely
        // until headers are sent. ReaderStream avoids loading a track into RAM.
        use futures_util::StreamExt;
        let stream = ReaderStream::with_capacity(file.take(len), 64*1024)
            .map(move |chunk| { let _keep_alive = &permit; chunk });
        Body::from_stream(stream)
    };
    let mut response = Response::builder()
        .status(if partial { StatusCode::PARTIAL_CONTENT } else { StatusCode::OK })
        .header(header::CONTENT_TYPE, "audio/mpeg")
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CACHE_CONTROL, "public,max-age=31536000,immutable")
        .header(header::CONTENT_LENGTH, len.to_string());
    if partial { response = response.header(header::CONTENT_RANGE, format!("bytes {start}-{}/{total}",start+len-1)); }
    response.body(body).map_err(|_| ApiError(StatusCode::INTERNAL_SERVER_ERROR,"Ошибка ответа."))
}

#[tokio::main(worker_threads = 2)]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt().init();
    let root = PathBuf::from(env::var("MUSIC_DATA_DIR").unwrap_or_else(|_| "/var/lib/iwtxz-music".into()));
    let supabase = env::var("SUPABASE_URL")?.trim_end_matches('/').to_owned();
    let url = url::Url::parse(&supabase)?;
    if url.scheme() != "https" || url.host_str().is_none() || !url.username().is_empty() || url.password().is_some() || url.path() != "/" || url.query().is_some() || url.fragment().is_some() {
        return Err("SUPABASE_URL must be an HTTPS origin".into());
    }
    let public_key = env::var("SUPABASE_PUBLISHABLE_KEY")?;
    if public_key.trim().is_empty() { return Err("Missing publishable key".into()); }
    let origins = env::var("MUSIC_ALLOWED_ORIGINS").unwrap_or_else(|_| DEFAULT_ORIGINS.into())
        .split(',').map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned).collect();
    let writes = env::var("MUSIC_RUST_WRITES").as_deref() == Ok("1");
    let db = connect_db(&root.join("library.sqlite"), writes).await?;
    let client = reqwest::Client::builder().connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(12)).redirect(reqwest::redirect::Policy::none()).build()?;
    let importer = if env::var("MUSIC_RUST_IMPORT").as_deref() == Ok("1") {
        if !writes { return Err("MUSIC_RUST_IMPORT requires MUSIC_RUST_WRITES=1".into()); }
        Some(imports::Importer::open(&root)?)
    } else { None };
    let catalog = Arc::new(catalog::Catalog::new()?);
    let state = Arc::new(App { db, writes, importer, catalog, media: root.join("media"), supabase, public_key, client, origins,
        auth: Mutex::new(HashMap::new()), auth_slots: Semaphore::new(16), stream_slots: Arc::new(Semaphore::new(64)) });
    // Deliberately ignore the Python PORT variable. Sidecar must not take over 8787.
    let port: u16 = env::var("MUSIC_RUST_PORT").unwrap_or_else(|_| "8797".into()).parse()?;
    let addr = SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), port);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    if state.importer.is_some() {
        imports::recover(&state.db).await?;
        tokio::spawn(imports::worker(state.clone()));
    }
    tracing::info!(%addr, writes, import = state.importer.is_some(), "Rust music API ready");
    axum::serve(listener, app_router(state)).with_graceful_shutdown(async { let _ = tokio::signal::ctrl_c().await; }).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::to_bytes;
    use tower::ServiceExt;

    #[test]
    fn ranges_and_paths() {
        assert_eq!(byte_range("bytes=2-11",20),Some((2,11)));
        assert_eq!(byte_range("bytes=10-",20),Some((10,19)));
        assert_eq!(byte_range("bytes=-5",20),Some((15,19)));
        assert_eq!(byte_range("bytes=0-100",20),Some((0,19)));
        for input in ["bytes=20-","bytes=5-3","bytes=-0","bytes=0-1,4-5","bytes=+1-3"] {
            assert_eq!(byte_range(input,20),None);
        }
        assert!(media_id("0123456789abcdef0123456789abcdef.mp3").is_some());
        assert!(media_id("../library.sqlite").is_none());
    }

    #[tokio::test]
    async fn read_only_library_and_stream_contract() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("library.sqlite");
        let writable = SqlitePoolOptions::new().max_connections(1)
            .connect_with(SqliteConnectOptions::new().filename(&db_path).create_if_missing(true)).await.unwrap();
        sqlx::query("CREATE TABLE tracks(id TEXT,owner TEXT,title TEXT,url TEXT,source TEXT,duration REAL,bytes INTEGER,created REAL,archived INTEGER)")
            .execute(&writable).await.unwrap();
        sqlx::query("CREATE TABLE jobs(id TEXT,owner TEXT,source TEXT,state TEXT,error TEXT,track_id TEXT,created REAL)")
            .execute(&writable).await.unwrap();
        let alice="967385a2-8f95-4499-97b1-8ff92d973cfe";
        let bob="967385a2-8f95-4499-97b1-8ff92d973caa";
        for (id,owner,archived) in [("a",alice,0),("b",bob,0),("c",alice,1)] {
            sqlx::query("INSERT INTO tracks VALUES(?,?,?,'https://example.test/a.mp3',NULL,NULL,20,1,?)")
                .bind(id).bind(owner).bind(id).bind(archived).execute(&writable).await.unwrap();
        }
        let db = connect_db(&db_path, false).await.unwrap();
        assert!(sqlx::query("DELETE FROM tracks").execute(&db).await.is_err());
        let file_name="0123456789abcdef0123456789abcdef.mp3";
        tokio::fs::write(dir.path().join(file_name),b"01234567890123456789").await.unwrap();
        let mock = Router::new()
            .route("/auth/v1/user",get(move |headers:HeaderMap| async move {
                if headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) == Some("Bearer alice-test-token") {
                    (StatusCode::OK,Json(json!({"id":alice})))
                } else { (StatusCode::UNAUTHORIZED,Json(json!({}))) }
            }))
            .route("/rest/v1/profile_accounts",get(||async{Json(json!([{"username":"alice"}]))}));
        let listener=tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr=listener.local_addr().unwrap();
        let task=tokio::spawn(async move{axum::serve(listener,mock).await.unwrap()});
        let state=Arc::new(App{db,writes:false,importer:None,catalog:Arc::new(catalog::Catalog::new().unwrap()),media:dir.path().to_path_buf(),supabase:format!("http://{addr}"),
            public_key:"fixture".into(),client:reqwest::Client::new(),origins:HashSet::from(["https://iwtxz.su".into()]),
            auth:Mutex::new(HashMap::new()),auth_slots:Semaphore::new(4),stream_slots:Arc::new(Semaphore::new(4))});
        let router=app_router(state);
        let request=|path:&str| Request::builder().uri(path);
        let res=router.clone().oneshot(request("/v1/library").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::UNAUTHORIZED);
        let res=router.clone().oneshot(request("/v1/library").header("origin","https://evil.test").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::FORBIDDEN);
        let res=router.clone().oneshot(request("/v1/library").header("origin","https://iwtxz.su").header("authorization","Bearer alice-test-token").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::OK);
        let value:Value=serde_json::from_slice(&to_bytes(res.into_body(),65536).await.unwrap()).unwrap();
        assert_eq!(value["tracks"].as_array().unwrap().len(),1);
        assert_eq!(value["tracks"][0]["id"],"a");
        let path=format!("/media/{file_name}");
        let res=router.clone().oneshot(request(&path).header("range","bytes=2-11").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::PARTIAL_CONTENT);
        assert_eq!(res.headers()[header::CONTENT_RANGE],"bytes 2-11/20");
        assert_eq!(res.headers()[header::ACCESS_CONTROL_ALLOW_ORIGIN],"*");
        assert_eq!(&to_bytes(res.into_body(),65536).await.unwrap()[..],b"2345678901");
        let res=router.clone().oneshot(request(&path).method(Method::HEAD).body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::OK);
        assert_eq!(res.headers()[header::CONTENT_LENGTH],"20");
        assert!(to_bytes(res.into_body(),65536).await.unwrap().is_empty());
        let res=router.oneshot(request(&path).header("range","bytes=99-").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(res.status(),StatusCode::RANGE_NOT_SATISFIABLE);
        task.abort();
    }
}
