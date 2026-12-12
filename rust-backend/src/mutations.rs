//! Opt-in write endpoints. Existing database schema and published media remain intact.
use super::*;

fn invalid_upload() -> ApiError {
    ApiError(StatusCode::BAD_REQUEST,"Можно добавить только свой загруженный файл.")
}
fn valid_upload(base: &str, owner: &str, value: &str) -> bool {
    let prefix = format!("{base}/storage/v1/object/public/profile-assets/{owner}/");
    if value.chars().count() > 1000 { return false; }
    let Some(suffix) = value.strip_prefix(&prefix) else { return false };
    if suffix.is_empty() || suffix.contains(['?', '#', '\\']) { return false; }
    let Ok(decoded) = percent_encoding::percent_decode_str(suffix).decode_utf8() else { return false };
    if decoded.contains(['\\', '%', '?', '#']) || decoded.chars().any(char::is_control) ||
        decoded.split('/').any(|p| p.is_empty() || p == "." || p == "..") { return false; }
    url::Url::parse(value).is_ok_and(|parsed| parsed.query().is_none() && parsed.fragment().is_none())
}
fn track_id(value: &str) -> bool {
    value.len() == 32 && value.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
pub(super) async fn payload(state: &App, req: Request) -> Result<(String, Value), ApiError> {
    if !state.writes {
        return Err(ApiError(StatusCode::SERVICE_UNAVAILABLE,"Изменение библиотеки пока отключено."));
    }
    let owner = verify(state, req.headers()).await?;
    let data = axum::body::to_bytes(req.into_body(),4096).await
        .map_err(|_| ApiError(StatusCode::PAYLOAD_TOO_LARGE,"Слишком большой запрос."))?;
    if data.is_empty() { return Err(ApiError(StatusCode::PAYLOAD_TOO_LARGE,"Слишком большой запрос.")); }
    let json: Value = serde_json::from_slice(&data)
        .map_err(|_| ApiError(StatusCode::BAD_REQUEST,"Неверный запрос."))?;
    if !json.is_object() { return Err(ApiError(StatusCode::BAD_REQUEST,"Неверный запрос.")); }
    Ok((owner,json))
}

async fn remember_track(db: &SqlitePool, owner: &str, url: &str, title: &str) -> Result<String, ApiError> {
    // SQLite write lock spans both the quota check and insert. Python importer
    // must use the matching transaction rules before this feature is enabled.
    let mut tx = db.begin_with("BEGIN IMMEDIATE").await.map_err(db_error)?;
    let existing: Option<String> = sqlx::query_scalar("SELECT id FROM tracks WHERE owner=? AND url=?")
        .bind(owner).bind(url).fetch_optional(&mut *tx).await.map_err(db_error)?;
    if let Some(id) = existing {
        sqlx::query("UPDATE tracks SET archived=0 WHERE owner=? AND id=?")
            .bind(owner).bind(&id).execute(&mut *tx).await.map_err(db_error)?;
        tx.commit().await.map_err(db_error)?;
        return Ok(id);
    }
    let count: i64 = sqlx::query_scalar("SELECT count(*) FROM tracks WHERE owner=?")
        .bind(owner).fetch_one(&mut *tx).await.map_err(db_error)?;
    let pending: i64 = sqlx::query_scalar("SELECT count(*) FROM jobs WHERE owner=? AND state IN ('queued','downloading')")
        .bind(owner).fetch_one(&mut *tx).await.map_err(db_error)?;
    if count + pending >= 30 {
        return Err(ApiError(StatusCode::CONFLICT,"В библиотеке уже 30 треков или места зарезервированы загрузкой."));
    }
    let id = Uuid::new_v4().simple().to_string();
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64();
    sqlx::query("INSERT INTO tracks(id,owner,title,url,bytes,created) VALUES(?,?,?,?,0,?)")
        .bind(&id).bind(owner).bind(title).bind(url).bind(now)
        .execute(&mut *tx).await.map_err(db_error)?;
    tx.commit().await.map_err(db_error)?;
    Ok(id)
}

async fn archive_track(db: &SqlitePool, owner: &str, id: &str) -> Result<(), ApiError> {
    if !track_id(id) { return Err(ApiError(StatusCode::BAD_REQUEST,"Неверный трек.")); }
    let changed = sqlx::query("UPDATE tracks SET archived=1 WHERE owner=? AND id=?")
        .bind(owner).bind(id).execute(db).await.map_err(db_error)?;
    if changed.rows_affected()==0 {
        return Err(ApiError(StatusCode::NOT_FOUND,"Трек не найден."));
    }
    Ok(())
}

pub(super) async fn remember(State(state): State<Shared>, req: Request) -> Result<Json<Value>, ApiError> {
    let (owner,data) = payload(&state,req).await?;
    let url = data.get("url").and_then(Value::as_str).filter(|v| valid_upload(&state.supabase,&owner,v))
        .ok_or_else(invalid_upload)?;
    let title: String = data.get("title").and_then(Value::as_str).filter(|v| !v.is_empty())
        .unwrap_or("Мой трек").chars().take(100).collect();
    let id = remember_track(&state.db,&owner,url,&title).await?;
    Ok(Json(json!({"trackId":id})))
}

pub(super) async fn remove(State(state): State<Shared>, req: Request) -> Result<Json<Value>, ApiError> {
    let (owner,data) = payload(&state,req).await?;
    let id = data.get("id").and_then(Value::as_str).unwrap_or("");
    archive_track(&state.db,&owner,id).await?;
    Ok(Json(json!({"ok":true})))
}

#[cfg(test)]
mod tests {
    use super::*;
    const BASE: &str = "https://fixture.supabase.co";
    const ALICE: &str = "967385a2-8f95-4499-97b1-8ff92d973cfe";
    const BOB: &str = "967385a2-8f95-4499-97b1-8ff92d973caa";
    fn upload(owner: &str, name: &str) -> String {
        format!("{BASE}/storage/v1/object/public/profile-assets/{owner}/{name}")
    }

    #[test]
    fn upload_scope_and_encoded_traversal() {
        assert!(valid_upload(BASE,ALICE,&upload(ALICE,"music/track.mp3")));
        assert!(!valid_upload(BASE,ALICE,&upload(BOB,"track.mp3")));
        for name in ["../track.mp3","%2e%2e/track.mp3","%252e%252e/track.mp3","a%5cb.mp3","a?x=1","a#b",""] {
            assert!(!valid_upload(BASE,ALICE,&upload(ALICE,name)), "{name}");
        }
    }

    #[tokio::test]
    async fn concurrent_writes_archive_and_reserved_quota() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("library.sqlite");
        let db = SqlitePoolOptions::new().max_connections(4).connect_with(
            SqliteConnectOptions::new().filename(db_path).create_if_missing(true).busy_timeout(Duration::from_secs(5))
        ).await.unwrap();
        sqlx::query("CREATE TABLE tracks(id TEXT PRIMARY KEY,owner TEXT NOT NULL,title TEXT,url TEXT,source TEXT,duration REAL,bytes INTEGER,created REAL,archived INTEGER DEFAULT 0)")
            .execute(&db).await.unwrap();
        sqlx::query("CREATE TABLE jobs(id TEXT,owner TEXT,state TEXT)")
            .execute(&db).await.unwrap();
        let url = upload(ALICE,"same.mp3");
        let (first,second) = tokio::join!(remember_track(&db,ALICE,&url,"one"),remember_track(&db,ALICE,&url,"two"));
        let id = first.unwrap();
        assert_eq!(id,second.unwrap());
        assert_eq!(archive_track(&db,BOB,&id).await.unwrap_err().0,StatusCode::NOT_FOUND);
        archive_track(&db,ALICE,&id).await.unwrap();
        assert_eq!(remember_track(&db,ALICE,&url,"again").await.unwrap(),id);
        let archived:i64=sqlx::query_scalar("SELECT archived FROM tracks WHERE id=?").bind(&id).fetch_one(&db).await.unwrap();
        assert_eq!(archived,0);
        for n in 1..29 { remember_track(&db,ALICE,&upload(ALICE,&format!("{n}.mp3")),"test").await.unwrap(); }
        sqlx::query("INSERT INTO jobs VALUES('pending',?,'queued')").bind(ALICE).execute(&db).await.unwrap();
        assert_eq!(remember_track(&db,ALICE,&upload(ALICE,"last.mp3"),"test").await.unwrap_err().0,StatusCode::CONFLICT);
        sqlx::query("UPDATE jobs SET state='error'").execute(&db).await.unwrap();
        let a=upload(ALICE,"last.mp3");
        let b=upload(ALICE,"extra.mp3");
        let (first,second)=tokio::join!(remember_track(&db,ALICE,&a,"last"),remember_track(&db,ALICE,&b,"extra"));
        assert_ne!(first.is_ok(),second.is_ok());
        let count:i64=sqlx::query_scalar("SELECT count(*) FROM tracks WHERE owner=?").bind(ALICE).fetch_one(&db).await.unwrap();
        assert_eq!(count,30);
    }
}
