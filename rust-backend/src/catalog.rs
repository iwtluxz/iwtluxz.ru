//! Public metadata search. Provider credentials stay in the server process.
use super::*;
use axum::extract::Query;
use std::process::Stdio;
use tokio::process::Command;

const LIMIT:usize=2_000_000;
const FAILURE:&str="Сервис поиска сейчас не отвечает. Попробуй ещё раз или вставь ссылку на трек.";
const BUSY:&str="Поиск занят. Попробуй через несколько секунд.";
fn error(message:&'static str)->ApiError{ApiError(StatusCode::SERVICE_UNAVAILABLE,message)}
type Cache=HashMap<(String,String),(Instant,Value)>;
pub(super) struct Catalog {
    http:reqwest::Client,
    cache:Mutex<Cache>,
    slots:Semaphore,
    token:Mutex<Option<(Instant,String)>>,
    youtube_key:String,
    spotify_id:String,
    spotify_secret:String,
    executable:String,
    runtime:String,
}
impl Catalog {
    pub(super) fn new()->Result<Self,reqwest::Error>{
        Ok(Self{
            http:client()?.build()?,cache:Mutex::new(HashMap::new()),slots:Semaphore::new(2),
            token:Mutex::new(None),youtube_key:env::var("YOUTUBE_API_KEY").unwrap_or_default(),
            spotify_id:env::var("SPOTIFY_CLIENT_ID").unwrap_or_default(),spotify_secret:env::var("SPOTIFY_CLIENT_SECRET").unwrap_or_default(),
            executable:env::var("YTDLP_BIN").unwrap_or_else(|_|"yt-dlp".into()),runtime:env::var("YTDLP_JS_RUNTIME").unwrap_or_default(),
        })
    }
    async fn search(&self,service:&str,query:&str)->Result<Value,ApiError>{
        let query=normalize(service,query)?;
        let key=(service.to_owned(),query.to_lowercase());
        {
            let cache=self.cache.lock().await;
            if let Some((until,data))=cache.get(&key){if *until>Instant::now(){return Ok(data.clone());}}
        }
        let _slot=self.slots.try_acquire().map_err(|_|error(BUSY))?;
        let tracks=match service{
            "yandex"=>self.yandex(&query).await?,
            "youtube"=>self.youtube(&query).await?,
            "soundcloud"=>parse_flat("soundcloud",&self.flat("scsearch12:",&query).await?),
            "spotify"=>self.spotify(&query).await?,
            _=>return Err(error("Выбери музыкальный сервис.")),
        };
        let result=json!({"tracks":tracks,"service":service,"query":query});
        let mut cache=self.cache.lock().await;
        cache.retain(|_,(until,_)|*until>Instant::now());
        if cache.len()>=200 {
            if let Some(old)=cache.iter().min_by_key(|(_, (until,_))|*until).map(|(key,_)|key.clone()){cache.remove(&old);}
        }
        cache.insert(key,(Instant::now()+Duration::from_secs(600),result.clone()));
        Ok(result)
    }
    async fn yandex(&self,q:&str)->Result<Vec<Value>,ApiError>{
        let req=self.http.get("https://api.music.yandex.net/search").query(&[("text",q),("type","track"),("page","0")]);
        let res=req.send().await.map_err(|_|error(FAILURE))?;
        if res.status().as_u16()==451{return Err(error("Яндекс Музыка ограничивает доступ с этого сервера. Открой поиск Яндекса по ссылке ниже."));}
        Ok(parse_yandex(&read_json(res).await?))
    }
    async fn youtube(&self,q:&str)->Result<Vec<Value>,ApiError>{
        if self.youtube_key.is_empty(){return Ok(parse_flat("youtube",&self.flat("ytsearch12:",q).await?));}
        // The Google key is tied to the VPS IPv4 address. Keep normal DNS for
        // every other provider, and keep the original hostname for TLS/SNI.
        let addresses=tokio::time::timeout(Duration::from_secs(5),tokio::net::lookup_host(("www.googleapis.com",443))).await
            .map_err(|_|error(FAILURE))?.map_err(|_|error(FAILURE))?.filter(|a|a.is_ipv4()).collect::<Vec<_>>();
        if addresses.is_empty(){return Err(error(FAILURE));}
        let http=client().map_err(|_|error(FAILURE))?.no_proxy().resolve_to_addrs("www.googleapis.com",&addresses).build().map_err(|_|error(FAILURE))?;
        let response=http.get("https://www.googleapis.com/youtube/v3/search").query(&[("part","snippet"),("type","video"),("videoEmbeddable","true"),("maxResults","12"),("q",q),("key",self.youtube_key.as_str())]).send().await.map_err(|_|error(FAILURE))?;
        Ok(parse_youtube(&read_json(response).await?))
    }
    async fn spotify(&self,q:&str)->Result<Vec<Value>,ApiError>{
        if self.spotify_id.is_empty()||self.spotify_secret.is_empty(){return Err(error("Поиск Spotify ещё не подключён. Пока можно выбрать трек из подборки или вставить ссылку Spotify."));}
        let token={
            let mut slot=self.token.lock().await;
            if let Some((until,value))=slot.as_ref().filter(|(until,_)|*until>Instant::now()){let _=until;value.clone()}
            else{
                let response=self.http.post("https://accounts.spotify.com/api/token").basic_auth(&self.spotify_id,Some(&self.spotify_secret))
                    .form(&[("grant_type","client_credentials")]).send().await.map_err(|_|error(FAILURE))?;
                let data=read_json(response).await?;
                let value=data["access_token"].as_str().filter(|s|!s.is_empty()).ok_or_else(||error(FAILURE))?.to_owned();
                let ttl=data["expires_in"].as_u64().unwrap_or(0).min(3500);
                *slot=Some((Instant::now()+Duration::from_secs(ttl.saturating_sub(15)),value.clone()));
                value
            }
        };
        let response=self.http.get("https://api.spotify.com/v1/search").bearer_auth(&token).query(&[("q",q),("type","track"),("limit","10")]).send().await.map_err(|_|error(FAILURE))?;
        if response.status()==StatusCode::UNAUTHORIZED{
            let mut slot=self.token.lock().await;
            if slot.as_ref().is_some_and(|(_,v)|v==&token){*slot=None;}
        }
        Ok(parse_spotify(&read_json(response).await?))
    }
    async fn flat(&self,prefix:&str,q:&str)->Result<Value,ApiError>{
        let mut cmd=Command::new(&self.executable);
        if !self.runtime.is_empty(){cmd.args(["--js-runtimes",&self.runtime]);}
        cmd.args(["--ignore-config","--flat-playlist","--dump-single-json","--skip-download","--no-warnings","--socket-timeout","5","--retries","0","--extractor-retries","0","--playlist-end","12","--"])
            .arg(format!("{prefix}{q}")).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).kill_on_drop(true);
        #[cfg(unix)]
        cmd.process_group(0);
        let mut child=cmd.spawn().map_err(|_|error(FAILURE))?;
        let pid=child.id();
        let stdout=child.stdout.take().ok_or_else(||error(FAILURE))?;
        let outcome=tokio::time::timeout(Duration::from_secs(25),async {
            let mut data=Vec::new();
            stdout.take((LIMIT+1) as u64).read_to_end(&mut data).await.map_err(|_|error(FAILURE))?;
            if data.len()>LIMIT{return Err(error("Ответ музыкального сервиса слишком большой."));}
            if !child.wait().await.map_err(|_|error(FAILURE))?.success(){return Err(error(FAILURE));}
            serde_json::from_slice::<Value>(&data).map_err(|_|error(FAILURE))
        }).await;
        match outcome{
            Ok(Ok(value))=>Ok(value),
            other=>{
                #[cfg(unix)]
                if let Some(pid)=pid {if child.id().is_some(){unsafe{libc::kill(-(pid as libc::pid_t),libc::SIGKILL);}}}
                let _=child.kill().await;
                match other{Ok(Err(e))=>Err(e),_=>Err(error(FAILURE))}
            }
        }
    }
}
fn client()->Result<reqwest::ClientBuilder,reqwest::Error>{
    Ok(reqwest::Client::builder().user_agent("iwtxz-music-catalog/1.0").connect_timeout(Duration::from_secs(5)).timeout(Duration::from_secs(12)).redirect(reqwest::redirect::Policy::none()))
}
async fn read_json(mut res:reqwest::Response)->Result<Value,ApiError>{
    if !res.status().is_success(){return Err(error(FAILURE));}
    let mut data=Vec::new();
    while let Some(chunk)=res.chunk().await.map_err(|_|error(FAILURE))?{
        if data.len()+chunk.len()>LIMIT{return Err(error("Ответ музыкального сервиса слишком большой."));}
        data.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&data).map_err(|_|error(FAILURE))
}
fn normalize(service:&str,q:&str)->Result<String,ApiError>{
    if !matches!(service,"yandex"|"youtube"|"spotify"|"soundcloud"){return Err(error("Выбери музыкальный сервис."));}
    let q=q.split_whitespace().collect::<Vec<_>>().join(" ");
    if !(2..=100).contains(&q.chars().count())||q.chars().any(char::is_control){return Err(error("Введи от 2 до 100 символов."));}
    Ok(q)
}
fn items(v:&Value)->impl Iterator<Item=&Value>{v.as_array().into_iter().flatten()}
fn text(v:&Value)->&str{v.as_str().unwrap_or("")}
fn cut(v:&str,n:usize)->String{v.chars().take(n).collect()}
fn digit_id(v:&Value)->Option<String>{
    let s=if let Some(s)=v.as_str(){s.to_owned()}else{v.as_u64()?.to_string()};
    (!s.is_empty()&&s.len()<=32&&s.bytes().all(|b|b.is_ascii_digit())).then_some(s)
}
fn video_id(s:&str)->bool{s.len()==11&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
fn artists(v:&Value)->String{cut(&items(v).map(|a|text(&a["name"])).collect::<Vec<_>>().join(", "),160)}
fn seconds(v:&Value)->Value{json!((v.as_f64().unwrap_or(0.)/1000.).round_ties_even())}
fn cover(v:&Value,hosts:&[&str])->String{
    let s=text(v);
    if s.len()>1000{return String::new();}
    if url::Url::parse(s).is_ok_and(|u|u.scheme()=="https"&&u.username().is_empty()&&u.password().is_none()&&u.port().is_none()&&u.host_str().is_some_and(|h|hosts.contains(&h))){s.to_owned()}else{String::new()}
}
fn parse_yandex(v:&Value)->Vec<Value>{
    items(&v["result"]["tracks"]["results"]).take(12).filter_map(|r|{
        if r["available"].as_bool()!=Some(true){return None;}
        let id=digit_id(&r["id"])?;let album=digit_id(&r["albums"][0]["id"])?;
        let art=json!(format!("https://{}",text(&r["coverUri"]).replace("%%","200x200")));
        Some(json!({"id":format!("yandex-{id}"),"service":"yandex","title":cut(text(&r["title"]),120),"artist":artists(&r["artists"]),"url":format!("https://music.yandex.ru/album/{album}/track/{id}"),"cover":cover(&art,&["avatars.yandex.net","avatars.mds.yandex.net"]),"duration":seconds(&r["durationMs"])}))
    }).collect()
}
fn parse_youtube(v:&Value)->Vec<Value>{
    items(&v["items"]).take(12).filter_map(|r|{
        let id=text(&r["id"]["videoId"]);if !video_id(id){return None;}
        let s=&r["snippet"];
        Some(json!({"id":format!("youtube-{id}"),"service":"youtube","title":cut(text(&s["title"]),120),"artist":cut(text(&s["channelTitle"]),160),"url":format!("https://www.youtube.com/watch?v={id}"),"cover":cover(&s["thumbnails"]["medium"]["url"],&["i.ytimg.com","img.youtube.com"])}))
    }).collect()
}
fn soundcloud_url(s:&str)->bool{
    let Some(rest)=s.strip_prefix("https://soundcloud.com/")else{return false;};
    let mut parts=rest.strip_suffix('/').unwrap_or(rest).split('/');
    let valid=|p:&str|!p.is_empty()&&p.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-');
    parts.next().is_some_and(valid)&&parts.next().is_some_and(valid)&&parts.next().is_none()
}
fn nonempty<'a>(v:&'a Value,fallback:&'a str)->&'a str{v.as_str().filter(|s|!s.is_empty()).unwrap_or(fallback)}
fn parse_flat(service:&str,v:&Value)->Vec<Value>{
    items(&v["entries"]).take(12).filter_map(|r|{
        if service=="youtube"{
            let id=text(&r["id"]);if !video_id(id){return None;}
            Some(json!({"id":format!("youtube-{id}"),"service":"youtube","title":cut(text(&r["title"]),120),"artist":cut(nonempty(&r["channel"],nonempty(&r["uploader"],"YouTube")),160),"url":format!("https://www.youtube.com/watch?v={id}"),"cover":format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"),"duration":r["duration"].as_f64()}))
        }else{
            let url=text(&r["webpage_url"]);if !soundcloud_url(url)||url.len()>1000{return None;}
            let id=digit_id(&r["id"])?;
            Some(json!({"id":format!("soundcloud-{id}"),"service":"soundcloud","title":cut(nonempty(&r["title"],"SoundCloud"),120),"artist":cut(nonempty(&r["uploader"],"SoundCloud"),160),"url":url,"cover":"","duration":r["duration"].as_f64()}))
        }
    }).collect()
}
fn parse_spotify(v:&Value)->Vec<Value>{
    items(&v["tracks"]["items"]).take(10).filter_map(|r|{
        let id=text(&r["id"]);if id.len()!=22||!id.bytes().all(|b|b.is_ascii_alphanumeric()){return None;}
        Some(json!({"id":format!("spotify-{id}"),"service":"spotify","title":cut(text(&r["name"]),120),"artist":artists(&r["artists"]),"url":format!("https://open.spotify.com/track/{id}"),"cover":cover(&r["album"]["images"][0]["url"],&["i.scdn.co","image-cdn-ak.spotifycdn.com","image-cdn-fa.spotifycdn.com"]),"duration":seconds(&r["duration_ms"])}))
    }).collect()
}
pub(super) async fn search(State(state):State<Shared>,Query(query):Query<HashMap<String,String>>)->Result<Json<Value>,ApiError>{
    let service=query.get("service").cloned().unwrap_or_default();
    let q=query.get("q").cloned().unwrap_or_default();
    normalize(&service,&q)?;
    // Detached task finishes (or times out) even if the HTTP client disconnects,
    // preserving the concurrency slot and reaping the subprocess.
    let catalog=state.catalog.clone();
    tokio::spawn(async move{catalog.search(&service,&q).await}).await.map_err(|_|error(FAILURE))?.map(Json)
}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn contract_and_sanitization(){
        assert_eq!(normalize("youtube","  A   track  ").unwrap(),"A track");
        for (service,q) in [("unknown","song"),("youtube","x")]{assert!(normalize(service,q).is_err());}
        let v=json!({"result":{"tracks":{"results":[{"id":123,"title":"Song","available":true,"albums":[{"id":456}],"artists":[{"name":"Artist"}],"coverUri":"avatars.yandex.net/cover/%%","durationMs":123000},{"id":"../bad","available":true,"albums":[{"id":456}]},{"id":777,"available":false,"albums":[{"id":456}]}]}}});
        let tracks=parse_yandex(&v);assert_eq!(tracks.len(),1);assert_eq!(tracks[0]["url"],"https://music.yandex.ru/album/456/track/123");assert_eq!(tracks[0]["cover"],"https://avatars.yandex.net/cover/200x200");
        let v=json!({"entries":[{"id":"123","webpage_url":"https://soundcloud.com/artist/song","duration":90},{"id":"456","webpage_url":"https://soundcloud.com.evil.example/artist/song"},{"id":"789","webpage_url":"https://soundcloud.com/artist/sets/playlist"}]});
        assert_eq!(parse_flat("soundcloud",&v).len(),1);
        let v=json!({"entries":[{"id":"abcdefghijk","title":"Audio","channel":"Artist"},{"id":"../../wrong"}]});
        assert_eq!(parse_flat("youtube",&v)[0]["url"],"https://www.youtube.com/watch?v=abcdefghijk");
        let v=json!({"items":[{"id":{"videoId":"abcdefghijk"},"snippet":{"title":"Audio","channelTitle":"Artist","thumbnails":{"medium":{"url":"https://evil.test/image"}}}}]});
        assert_eq!(parse_youtube(&v)[0]["cover"],"");
        let v=json!({"tracks":{"items":[{"id":"0123456789abcdefghijAB","name":"Song","artists":[{"name":"Artist"}],"duration_ms":90000}]}});
        assert_eq!(parse_spotify(&v)[0]["url"],"https://open.spotify.com/track/0123456789abcdefghijAB");
    }
    #[tokio::test]
    async fn cache_and_missing_credentials(){
        let mut c=Catalog::new().unwrap();c.spotify_id.clear();c.spotify_secret.clear();
        assert!(c.search("spotify","a song").await.unwrap_err().1.contains("Spotify"));
        let fixture=json!({"tracks":[],"service":"yandex","query":"a track"});
        c.cache.lock().await.insert(("yandex".into(),"a track".into()),(Instant::now()+Duration::from_secs(60),fixture.clone()));
        assert_eq!(c.search("yandex","A TRACK").await.unwrap(),fixture);
    }
    #[cfg(unix)]
    #[tokio::test]
    async fn fake_search_and_cache(){
        use std::os::unix::fs::PermissionsExt;
        let dir=tempfile::tempdir().unwrap();
        let exe=dir.path().join("fake");
        std::fs::write(&exe,"#!/bin/sh\nprintf '%s' '{\"entries\":[{\"id\":\"abcdefghijk\",\"title\":\"Track\",\"channel\":\"Artist\"}]}'\n").unwrap();
        std::fs::set_permissions(&exe,std::fs::Permissions::from_mode(0o700)).unwrap();
        let mut c=Catalog::new().unwrap();c.youtube_key.clear();c.executable=exe.to_string_lossy().into_owned();
        let v=c.search("youtube","a track").await.unwrap();
        assert_eq!(v["tracks"][0]["id"],"youtube-abcdefghijk");
        std::fs::remove_file(exe).unwrap();
        assert_eq!(c.search("youtube","A TRACK").await.unwrap(),v);
        assert!(c.search("youtube","another track").await.is_err());
        assert_eq!(c.slots.available_permits(),2);
    }
}
