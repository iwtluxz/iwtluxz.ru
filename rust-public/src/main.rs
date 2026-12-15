use axum::{
    extract::{DefaultBodyLimit, Request, State},
    http::{header::*, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use deadpool_postgres::{Manager, Pool};
use serde_json::Value;
use std::{env, path::PathBuf, time::Duration};
use tokio_postgres::{Config, NoTls};
use tower::ServiceExt;
use tower_http::services::ServeFile;

const MEDIA: &str = "/storage/v1/object/public/profile-assets/";
const GALLERY: &str = include_str!("gallery.sql");
const PROFILE:&str="select row_to_json(p)::text from (select username,settings,published_at from public.profile_published where username=$1) p";
#[derive(Clone)]
struct App {
    db: Pool,
    media: PathBuf,
}
type Failure = (StatusCode, Json<Value>);
fn fail(status: StatusCode, code: &str) -> Failure {
    (status, Json(serde_json::json!({"code":code})))
}
fn unavailable<E>(_: E) -> Failure {
    fail(StatusCode::SERVICE_UNAVAILABLE, "service_error")
}

async fn read(
    State(app): State<App>,
    uri: axum::http::Uri,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Result<Response, Failure> {
    if headers.get(ORIGIN).and_then(|v| v.to_str().ok()) != Some("https://iwtxz.su")
        || headers.contains_key(AUTHORIZATION)
        || headers
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.split(';').next())
            != Some("application/json")
    {
        return Err(fail(StatusCode::FORBIDDEN, "forbidden"));
    }
    let invalid = || fail(StatusCode::BAD_REQUEST, "invalid_request");
    let b: Value = if body.is_empty() {
        serde_json::json!({})
    } else {
        serde_json::from_slice(&body).map_err(|_| invalid())?
    };
    if !b.is_object() {
        return Err(invalid());
    }
    let mut conn = app.db.get().await.map_err(unavailable)?;
    let tx = conn
        .build_transaction()
        .read_only(true)
        .start()
        .await
        .map_err(unavailable)?;
    tx.batch_execute("SET LOCAL ROLE anon; SET LOCAL request.jwt.claim.sub = ''; SET LOCAL statement_timeout = '4s'; SET LOCAL TIME ZONE 'UTC'").await.map_err(unavailable)?;
    let json = if uri.path() == "/api/iw/gallery" {
        let count = b["count"]
            .as_i64()
            .or_else(|| b["count"].as_str()?.parse().ok())
            .filter(|n| *n != 0)
            .unwrap_or(40)
            .clamp(1, 100);
        tx.query_one(GALLERY, &[&count])
            .await
            .map_err(unavailable)?
            .get::<_, String>(0)
    } else if uri.path().contains("/rpc/") {
        let (sql, param) = match uri.path() {
            "/api/iw/rpc/profile_leaderboard" => {
                let period = b["period"]
                    .as_str()
                    .filter(|v| matches!(*v, "week" | "month"))
                    .ok_or_else(invalid)?;
                ("select public.profile_leaderboard($1)::text", period)
            }
            "/api/iw/rpc/builder_referral_public_badges" => (
                "select public.builder_referral_public_badges($1)::text",
                b["profile_username"].as_str().ok_or_else(invalid)?,
            ),
            _ => return Err(invalid()),
        };
        tx.query_one(sql, &[&param])
            .await
            .map_err(unavailable)?
            .get::<_, String>(0)
    } else {
        let name = b["username"].as_str().unwrap_or("");
        tx.query_opt(PROFILE, &[&name])
            .await
            .map_err(unavailable)?
            .map(|r| r.get::<_, String>(0))
            .unwrap_or_else(|| "null".into())
    };
    tx.commit().await.map_err(unavailable)?;
    Ok((
        [
            (CONTENT_TYPE, "application/json"),
            (CACHE_CONTROL, "no-store"),
            (X_CONTENT_TYPE_OPTIONS, "nosniff"),
            (REFERRER_POLICY, "no-referrer"),
        ],
        json,
    )
        .into_response())
}

fn valid_asset(path: &str) -> bool {
    let Some((dir, file)) = path.split_once('/') else {
        return false;
    };
    let Some((stem, ext)) = file.split_once('.') else {
        return false;
    };
    let hex = |c: u8| c.is_ascii_digit() || matches!(c, b'a'..=b'f');
    dir.len() == 36
        && dir.bytes().all(|c| hex(c) || c == b'-')
        && stem.len() == 32
        && stem.bytes().all(hex)
        && matches!(
            ext,
            "png"
                | "jpg"
                | "jpeg"
                | "webp"
                | "gif"
                | "mp3"
                | "ogg"
                | "wav"
                | "m4a"
                | "webm"
                | "mp4"
                | "ttf"
                | "otf"
                | "woff"
                | "woff2"
        )
}
async fn asset(State(app): State<App>, req: Request) -> Response {
    let Some(path) = req
        .uri()
        .path()
        .strip_prefix(MEDIA)
        .filter(|p| valid_asset(p))
    else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let file = app.media.join(path);
    let Ok(real) = tokio::fs::canonicalize(&file).await else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if real != file {
        return StatusCode::NOT_FOUND.into_response();
    }
    let mut response = ServeFile::new(real)
        .oneshot(req)
        .await
        .unwrap()
        .into_response();
    if response.status().is_success() {
        let h = response.headers_mut();
        h.insert(
            CACHE_CONTROL,
            HeaderValue::from_static("public,max-age=31536000,immutable"),
        );
        h.insert(X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
        h.insert(
            CONTENT_SECURITY_POLICY,
            HeaderValue::from_static("default-src 'none'; sandbox"),
        );
    }
    response
}
#[tokio::main]
async fn main() {
    let socket = PathBuf::from(env::var("PGHOST").expect("PGHOST"));
    let root = PathBuf::from(env::var("MEDIA_ROOT").expect("MEDIA_ROOT"));
    assert!(root.is_absolute() && root.is_dir());
    let mut config = Config::new();
    if cfg!(debug_assertions) && socket.to_str() == Some("127.0.0.1") {
        config.host("127.0.0.1").port(55439);
    } else {
        assert!(socket.is_absolute());
        config.host_path(socket);
    }
    config
        .user("iwtxz_runtime")
        .dbname(&env::var("PGDATABASE").unwrap_or_else(|_| "iwtxz_stage".into()))
        .connect_timeout(Duration::from_secs(3));
    let db = Pool::builder(Manager::new(config, NoTls))
        .max_size(6)
        .runtime(deadpool_postgres::Runtime::Tokio1)
        .wait_timeout(Some(Duration::from_secs(3)))
        .build()
        .unwrap();
    let app = Router::new()
        .route("/api/iw/gallery", post(read))
        .route("/api/iw/rpc/profile_leaderboard", post(read))
        .route("/api/iw/rpc/builder_referral_public_badges", post(read))
        .route("/api/iw/read/profile_published", post(read))
        .route(
            "/storage/v1/object/public/profile-assets/{*file}",
            get(asset),
        )
        .layer(DefaultBodyLimit::max(262144))
        .with_state(App {
            db,
            media: root.canonicalize().unwrap(),
        });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:8817")
        .await
        .unwrap();
    axum::serve(listener, app).await.unwrap();
}
