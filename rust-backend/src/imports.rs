//! Single-worker import queue using the existing jobs table.
use super::*;
use fs2::FileExt;
use std::process::Stdio;
use tokio::process::Command;

const MAX_BYTES:i64 = 150*1024*1024;
const MAX_TRACK:i64 = 24*1024*1024;
const MIN_FREE:u64 = 350*1024*1024;

pub(super) struct Importer {
    _lock: std::fs::File,
    root: PathBuf,
    origin: String,
    executable: String,
    runtime: String,
}
impl Importer {
    pub(super) fn open(root:&FsPath)->Result<Self,Box<dyn std::error::Error>> {
        let lock=std::fs::OpenOptions::new().create(true).append(true).read(true).open(root.join(".import-worker.lock"))?;
        FileExt::try_lock_exclusive(&lock)?;
        let origin=env::var("MUSIC_PUBLIC_ORIGIN")?.trim_end_matches('/').to_owned();
        let parsed=url::Url::parse(&origin)?;
        if parsed.scheme()!="https" || parsed.host_str().is_none() || !parsed.username().is_empty() || parsed.password().is_some() || parsed.path()!="/" || parsed.query().is_some() || parsed.fragment().is_some() {
            return Err("MUSIC_PUBLIC_ORIGIN must be HTTPS origin".into());
        }
        Ok(Self{_lock:lock,root:root.to_path_buf(),origin,
            executable:env::var("YTDLP_BIN").unwrap_or_else(|_|"yt-dlp".into()),
            runtime:env::var("YTDLP_JS_RUNTIME").unwrap_or_default()})
    }
}
fn now()->f64 { SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() }
fn invalid_source()->ApiError { ApiError(StatusCode::BAD_REQUEST,"Поддерживаются ссылки на трек YouTube, SoundCloud, Bandcamp или Vimeo.") }
fn source(value:&str)->Result<String,ApiError> {
    let value=value.trim();
    if value.is_empty() || value.chars().count()>1000 || value.chars().any(char::is_control) || value.contains('\\') { return Err(invalid_source()); }
    let parsed=url::Url::parse(value).map_err(|_|invalid_source())?;
    let host=parsed.host_str().unwrap_or("");
    let bandcamp=host.strip_suffix(".bandcamp.com").is_some_and(|s|!s.is_empty() && s.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-'));
    let allowed=matches!(host,"youtube.com"|"www.youtube.com"|"music.youtube.com"|"youtu.be"|"soundcloud.com"|"www.soundcloud.com"|"on.soundcloud.com"|"vimeo.com"|"www.vimeo.com")||bandcamp;
    if parsed.scheme()!="https" || !allowed || !parsed.username().is_empty() || parsed.password().is_some() || parsed.port().is_some() || parsed.path()=="/" || parsed.path().is_empty() { return Err(invalid_source()); }
    Ok(value.to_owned())
}
fn quota()->ApiError { ApiError(StatusCode::CONFLICT,"Библиотека заполнена: максимум 30 треков или 150 МБ.") }
fn busy()->ApiError { ApiError(StatusCode::SERVICE_UNAVAILABLE,"Сервер занят. Попробуй немного позже.") }
fn failed()->ApiError { ApiError(StatusCode::UNPROCESSABLE_ENTITY,"Не удалось получить аудио. Сервис может быть недоступен с сервера или ограничивать этот трек. Попробуй другую ссылку.") }
async fn reserve(db:&SqlitePool,owner:&str,source:&str,free:u64)->Result<Value,ApiError>{
    let mut tx=db.begin_with("BEGIN IMMEDIATE").await.map_err(db_error)?;
    let existing:Option<String>=sqlx::query_scalar("SELECT id FROM tracks WHERE owner=? AND source=? AND archived=0").bind(owner).bind(source).fetch_optional(&mut *tx).await.map_err(db_error)?;
    if let Some(id)=existing { tx.commit().await.map_err(db_error)?; return Ok(json!({"trackId":id,"ready":true})); }
    let active:i64=sqlx::query_scalar("SELECT count(*) FROM jobs WHERE owner=? AND state IN ('queued','downloading')").bind(owner).fetch_one(&mut *tx).await.map_err(db_error)?;
    if active>0 { return Err(ApiError(StatusCode::CONFLICT,"Дождись загрузки предыдущего трека.")); }
    let (count,total):(i64,i64)=sqlx::query_as("SELECT count(*),coalesce(sum(bytes),0) FROM tracks WHERE owner=?").bind(owner).fetch_one(&mut *tx).await.map_err(db_error)?;
    if count>=30 || total>=MAX_BYTES { return Err(quota()); }
    let recent:i64=sqlx::query_scalar("SELECT count(*) FROM jobs WHERE owner=? AND created>?").bind(owner).bind(now()-3600.).fetch_one(&mut *tx).await.map_err(db_error)?;
    if recent>=8 { return Err(ApiError(StatusCode::TOO_MANY_REQUESTS,"За час можно добавить 8 треков. Попробуй позже.")); }
    let queued:i64=sqlx::query_scalar("SELECT count(*) FROM jobs WHERE state IN ('queued','downloading')").fetch_one(&mut *tx).await.map_err(db_error)?;
    if queued>=12 { return Err(busy()); }
    if free<MIN_FREE { return Err(ApiError(StatusCode::SERVICE_UNAVAILABLE,"На музыкальном сервере пока нет свободного места.")); }
    let id=Uuid::new_v4().simple().to_string();
    sqlx::query("INSERT INTO jobs(id,owner,source,state,created) VALUES(?,?,?,'queued',?)").bind(&id).bind(owner).bind(source).bind(now()).execute(&mut *tx).await.map_err(db_error)?;
    tx.commit().await.map_err(db_error)?;
    Ok(json!({"jobId":id,"ready":false}))
}
pub(super) async fn enqueue(State(state):State<Shared>,req:Request)->Result<(StatusCode,Json<Value>),ApiError>{
    let (owner,data)=mutations::payload(&state,req).await?;
    let importer=state.importer.as_ref().ok_or_else(||ApiError(StatusCode::SERVICE_UNAVAILABLE,"Импорт пока обслуживается другим сервисом."))?;
    let value=source(data.get("url").and_then(Value::as_str).unwrap_or(""))?;
    let root=importer.root.clone();
    let free=tokio::task::spawn_blocking(move||fs2::available_space(root)).await.map_err(|_|busy())?.map_err(|_|busy())?;
    Ok((StatusCode::ACCEPTED,Json(reserve(&state.db,&owner,&value,free).await?)))
}
pub(super) async fn recover(db:&SqlitePool)->Result<(),sqlx::Error>{
    // Queued rows survive restart; an interrupted external process is not resumed.
    sqlx::query("UPDATE jobs SET state='error',error='Сервер перезапустился. Добавь трек ещё раз.' WHERE state='downloading'").execute(db).await?;
    Ok(())
}
type Pending=(String,String,String);
async fn claim(db:&SqlitePool)->Result<Option<Pending>,sqlx::Error>{
    let mut tx=db.begin_with("BEGIN IMMEDIATE").await?;
    let job:Option<Pending>=sqlx::query_as("SELECT id,owner,source FROM jobs WHERE state='queued' ORDER BY created,id LIMIT 1").fetch_optional(&mut *tx).await?;
    if let Some((id,_,_))=&job { sqlx::query("UPDATE jobs SET state='downloading' WHERE id=? AND state='queued'").bind(id).execute(&mut *tx).await?; }
    tx.commit().await?;
    Ok(job)
}
fn command(importer:&Importer,source:&str,dir:&FsPath)->Command{
    let mut cmd=Command::new(&importer.executable);
    if !importer.runtime.is_empty(){cmd.args(["--js-runtimes",&importer.runtime]);}
    cmd.args(["--ignore-config","--no-playlist","--no-warnings","--no-progress","--socket-timeout","20","--retries","2","--fragment-retries","2","--restrict-filenames","--no-cache-dir","--use-extractors","youtube:tab,youtube,soundcloud,soundcloud:set,bandcamp,vimeo","--match-filter","duration <= 900 & !is_live","--max-filesize","32M","-f","bestaudio/best","-x","--audio-format","mp3","--audio-quality","128K","--write-info-json","--no-write-playlist-metafiles","-o"])
       .arg(dir.join("track.%(ext)s")).args(["--",source]).stdin(Stdio::null()).stdout(Stdio::null()).kill_on_drop(true);
    // All ffmpeg/runtime children share the isolated process group.
    #[cfg(unix)]
    cmd.process_group(0);
    cmd
}
async fn download(importer:&Importer,value:&str,dir:&FsPath)->Result<(String,Option<f64>,i64),ApiError>{
    let errors=std::fs::File::create(dir.join("stderr.log")).map_err(|_|failed())?;
    let mut child=command(importer,value,dir).stderr(Stdio::from(errors)).spawn().map_err(|_|failed())?;
    let pid=child.id();
    let result=tokio::time::timeout(Duration::from_secs(240),child.wait()).await;
    if result.is_err() {
        #[cfg(unix)]
        if let Some(pid)=pid { unsafe { libc::kill(-(pid as libc::pid_t),libc::SIGKILL); } }
        let _=child.kill().await;
        return Err(ApiError(StatusCode::GATEWAY_TIMEOUT,"Загрузка заняла слишком много времени. Попробуй другой трек."));
    }
    if !result.map_err(|_|failed())?.map_err(|_|failed())?.success() {
        let mut errors=File::open(dir.join("stderr.log")).await.map_err(|_|failed())?;
        let size=errors.metadata().await.map_err(|_|failed())?.len();
        errors.seek(std::io::SeekFrom::Start(size.saturating_sub(8192))).await.map_err(|_|failed())?;
        let mut tail=Vec::new(); errors.take(8192).read_to_end(&mut tail).await.map_err(|_|failed())?;
        if url::Url::parse(value).ok().is_some_and(|u|matches!(u.host_str(),Some("youtube.com"|"www.youtube.com"|"music.youtube.com"|"youtu.be"))) && String::from_utf8_lossy(&tail).contains("HTTP Error 403") {
            return Err(ApiError(StatusCode::UNPROCESSABLE_ENTITY,"YouTube отклонил загрузку с сервера (403). Используй встроенный плеер или загрузи свой аудиофайл."));
        }
        return Err(failed());
    }
    let audio=tokio::fs::symlink_metadata(dir.join("track.mp3")).await.map_err(|_|failed())?;
    let size=i64::try_from(audio.len()).map_err(|_|failed())?;
    if !audio.is_file() || size<=0 || size>MAX_TRACK {return Err(ApiError(StatusCode::UNPROCESSABLE_ENTITY,"Трек слишком большой. Максимум — 24 МБ."));}
    let mut raw=Vec::new();
    File::open(dir.join("track.info.json")).await.map_err(|_|failed())?.take(2*1024*1024+1).read_to_end(&mut raw).await.map_err(|_|failed())?;
    if raw.len()>2*1024*1024 {return Err(failed());}
    let meta:Value=serde_json::from_slice(&raw).map_err(|_|failed())?;
    let title=meta.get("title").and_then(Value::as_str).filter(|s|!s.is_empty()).unwrap_or("Без названия").chars().take(100).collect();
    let duration=meta.get("duration").and_then(Value::as_f64).filter(|n|n.is_finite()&&*n>=0.);
    if duration.is_some_and(|n|n>900.) {return Err(failed());}
    Ok((title,duration,size))
}
async fn publish(db:&SqlitePool,media:&FsPath,origin:&str,job:&Pending,dir:&FsPath,title:&str,duration:Option<f64>,size:i64)->Result<(),ApiError>{
    let (job_id,owner,source)=job;
    let mut tx=db.begin_with("BEGIN IMMEDIATE").await.map_err(db_error)?;
    let (count,total):(i64,i64)=sqlx::query_as("SELECT count(*),coalesce(sum(bytes),0) FROM tracks WHERE owner=?").bind(owner).fetch_one(&mut *tx).await.map_err(db_error)?;
    if count>=30||total.saturating_add(size)>MAX_BYTES{return Err(quota());}
    let id=Uuid::new_v4().simple().to_string();
    let name=format!("{id}.mp3");
    let dst=media.join(&name);
    sqlx::query("INSERT INTO tracks(id,owner,title,url,source,duration,bytes,created) VALUES(?,?,?,?,?,?,?,?)").bind(&id).bind(owner).bind(title).bind(format!("{origin}/media/{name}")).bind(source).bind(duration).bind(size).bind(now()).execute(&mut *tx).await.map_err(db_error)?;
    let updated=sqlx::query("UPDATE jobs SET state='ready',track_id=?,error=NULL WHERE id=? AND state='downloading'").bind(&id).bind(job_id).execute(&mut *tx).await.map_err(db_error)?;
    if updated.rows_affected()!=1{return Err(busy());}
    // Publish before commit so a visible database row never references a missing file.
    tokio::fs::rename(dir.join("track.mp3"),&dst).await.map_err(|_|failed())?;
    if let Err(e)=tx.commit().await {
        // Preserve the file on ambiguous commit status; never break published audio.
        tracing::error!("Import commit failed; orphan file may require manual cleanup");
        return Err(db_error(e));
    }
    Ok(())
}
async fn run(state:&App,importer:&Importer,job:&Pending)->Result<(),ApiError>{
    let value=source(&job.2)?;
    if fs2::available_space(&importer.root).map_err(|_|busy())?<MIN_FREE{return Err(busy());}
    let dir=tempfile::Builder::new().prefix("rust-import-").tempdir_in(&importer.root).map_err(|_|busy())?;
    let (title,duration,size)=download(importer,&value,dir.path()).await?;
    publish(&state.db,&state.media,&importer.origin,job,dir.path(),&title,duration,size).await
}
pub(super) async fn worker(state:Shared){
    let Some(importer)=state.importer.as_ref() else{return};
    loop {
        match claim(&state.db).await {
            Ok(Some(job))=>{
                if let Err(error)=run(&state,importer,&job).await{
                    tracing::warn!(status=%error.0,"Music import failed");
                    // Do not move on while a failed job remains marked downloading.
                    loop {
                        match sqlx::query("UPDATE jobs SET state='error',error=? WHERE id=? AND state='downloading'").bind(error.1).bind(&job.0).execute(&state.db).await {
                            Ok(_)=>break,
                            Err(_)=>tokio::time::sleep(Duration::from_secs(2)).await,
                        }
                    }
                }
            },
            Ok(None)=>tokio::time::sleep(Duration::from_millis(500)).await,
            Err(e)=>{tracing::warn!(error=%e,"Queue read failed");tokio::time::sleep(Duration::from_secs(2)).await;}
        }
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn allowed_sources(){
        for value in ["https://youtu.be/abc","https://www.youtube.com/watch?v=abc","https://soundcloud.com/a/b","https://artist.bandcamp.com/track/a"]{assert_eq!(source(value).unwrap(),value);}
        for value in ["http://youtube.com/a","https://youtube.com.evil.test/a","https://youtube.com@127.0.0.1/a","https://soundcloud.com:1234/a","https://youtube.com/","file:///etc/passwd","https://youtube.com\\evil.test/a"]{assert!(source(value).is_err(),"{value}");}
    }
    #[tokio::test]
    async fn queue_reservation_recovery_and_publish(){
        let dir=tempfile::tempdir().unwrap();
        let db=SqlitePoolOptions::new().max_connections(4).connect_with(SqliteConnectOptions::new().filename(dir.path().join("library.sqlite")).create_if_missing(true).busy_timeout(Duration::from_secs(5))).await.unwrap();
        sqlx::query("CREATE TABLE tracks(id TEXT PRIMARY KEY,owner TEXT,title TEXT,url TEXT,source TEXT,duration REAL,bytes INTEGER,created REAL,archived INTEGER DEFAULT 0)").execute(&db).await.unwrap();
        sqlx::query("CREATE TABLE jobs(id TEXT PRIMARY KEY,owner TEXT,source TEXT,state TEXT,error TEXT,track_id TEXT,created REAL)").execute(&db).await.unwrap();
        let url="https://soundcloud.com/a/b";
        let (a,b)=tokio::join!(reserve(&db,"alice",url,MIN_FREE),reserve(&db,"alice",url,MIN_FREE));
        assert_ne!(a.is_ok(),b.is_ok());
        let job=claim(&db).await.unwrap().unwrap();
        assert_eq!(job.1,"alice");
        assert!(claim(&db).await.unwrap().is_none());
        let pending=reserve(&db,"bob",url,MIN_FREE).await.unwrap();
        recover(&db).await.unwrap();
        let bob=claim(&db).await.unwrap().unwrap();
        assert_eq!(bob.0,pending["jobId"].as_str().unwrap());
        let dir2=tempfile::tempdir_in(dir.path()).unwrap();
        tokio::fs::write(dir2.path().join("track.mp3"),b"ID3fixture").await.unwrap();
        publish(&db,dir.path(),"https://example.test",&bob,dir2.path(),"Song",Some(3.),10).await.unwrap();
        let result=reserve(&db,"bob",url,MIN_FREE).await.unwrap();
        assert_eq!(result["ready"],true);
        let id=result["trackId"].as_str().unwrap();
        assert_eq!(tokio::fs::read(dir.path().join(format!("{id}.mp3"))).await.unwrap(),b"ID3fixture");
        assert_eq!(sqlx::query_scalar::<_,String>("SELECT state FROM jobs WHERE id=?").bind(job.0).fetch_one(&db).await.unwrap(),"error");
    }
    #[cfg(unix)]
    #[tokio::test]
    async fn fake_downloader_contract(){
        use std::os::unix::fs::PermissionsExt;
        let dir=tempfile::tempdir().unwrap();
        let exe=dir.path().join("fake-downloader");
        std::fs::write(&exe,"#!/bin/sh\nwhile [ \"$1\" != '-o' ]; do [ \"$#\" -gt 0 ] || exit 2; shift; done\nshift\nfolder=$(dirname \"$1\")\nprintf ID3fixture > \"$folder/track.mp3\"\nprintf '{\"title\":\"Fixture\",\"duration\":7}' > \"$folder/track.info.json\"\n").unwrap();
        std::fs::set_permissions(&exe,std::fs::Permissions::from_mode(0o700)).unwrap();
        let lock=std::fs::File::create(dir.path().join("lock")).unwrap();
        FileExt::try_lock_exclusive(&lock).unwrap();
        let second=std::fs::File::open(dir.path().join("lock")).unwrap();
        assert!(FileExt::try_lock_exclusive(&second).is_err());
        let importer=Importer{_lock:lock,root:dir.path().to_path_buf(),origin:"https://example.test".into(),executable:exe.to_string_lossy().into_owned(),runtime:"".into()};
        let result=download(&importer,"https://youtu.be/abc",dir.path()).await.unwrap();
        assert_eq!(result,("Fixture".into(),Some(7.),10));
    }
}
