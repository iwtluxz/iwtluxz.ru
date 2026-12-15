use super::*;
use lettre::{
    transport::smtp::authentication::Credentials, AsyncSmtpTransport, AsyncTransport, Message,
    Tokio1Executor,
};
fn setting(name: &str) -> String {
    env::var(name).unwrap_or_default()
}
pub fn configured(p: &str) -> bool {
    matches!(p, "google" | "discord")
        && ["CLIENT_ID", "CLIENT_SECRET"]
            .iter()
            .all(|key| !setting(&format!("{}_{key}", p.to_uppercase())).is_empty())
}
pub fn mail_ready() -> bool {
    ["SMTP_HOST", "SMTP_FROM", "SMTP_PASSWORD", "SMTP_USER"]
        .iter()
        .all(|k| !setting(k).is_empty())
}
fn valid_mail(email: &str) -> bool {
    let Some((name, domain)) = email.split_once('@') else {
        return false;
    };
    !name.is_empty()
        && email.len() <= 254
        && !email.ends_with(ALIAS)
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._%+-".contains(&b))
        && domain
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".-".contains(&b))
        && domain.rsplit_once('.').is_some_and(|(d, tld)| {
            !d.is_empty() && tld.len() >= 2 && tld.bytes().all(|b| b.is_ascii_alphabetic())
        })
}
pub async fn email(db: &Transaction<'_>, path: &str, id: &str, b: &V) -> R<V> {
    let email = s(&b["email"]).trim().to_lowercase();
    if !mail_ready() {
        return Err(Error(503, "mail_unavailable"));
    }
    if !valid_mail(&email) {
        return Err(BAD);
    }
    let recovery = path == "recover";
    let owner = if recovery {
        db.query_opt("select id::text from auth.users where lower(email)=$1 and email_confirmed_at is not null and deleted_at is null",&[&email]).await?.map(|r|r.get::<_,String>(0))
    } else {
        Some(id.to_owned())
    };
    if let Some(owner) = owner {
        let (kind, subject) = if recovery {
            ("recovery", "Восстановление пароля iwtxz")
        } else {
            ("email", "Подтверждение почты iwtxz")
        };
        let code = challenge(db, json!({"kind":kind,"id":owner,"email":email})).await?;
        let msg=Message::builder().from(setting("SMTP_FROM").parse().map_err(|_|OFF)?).to(email.parse().map_err(|_|BAD)?).subject(subject).body(format!("{subject}\n{ORIGIN}/?auth={kind}&code={code}\nСсылка действует 15 минут. Если это не вы, игнорируйте письмо.")).map_err(|_|OFF)?;
        let host = setting("SMTP_HOST");
        let port = setting("SMTP_PORT").parse().unwrap_or(587);
        type Transport = AsyncSmtpTransport<Tokio1Executor>;
        let transport = if port == 465 {
            Transport::relay(&host)
        } else {
            Transport::starttls_relay(&host)
        }
        .map_err(|_| OFF)?
        .port(port)
        .credentials(Credentials::new(
            setting("SMTP_USER"),
            setting("SMTP_PASSWORD"),
        ))
        .timeout(Some(Duration::from_secs(12)))
        .build();
        tokio::time::timeout(Duration::from_secs(25), transport.send(msg))
            .await
            .map_err(|_| OFF)?
            .map_err(|_| OFF)?;
    }
    if recovery {
        Ok(json!({}))
    } else {
        let mut u = user(db, id).await?;
        u["new_email"] = json!(email);
        Ok(json!({"user":u}))
    }
}
fn check_nonce(h: &HeaderMap, data: &V) -> R<()> {
    let raw = header(h, "cookie")
        .split(';')
        .find_map(|v| v.trim().strip_prefix("__Host-iwstate="))
        .ok_or(DENIED)?;
    if raw.len() != 43 || digest(raw) != s(&data["nonce"]) {
        return Err(DENIED);
    }
    Ok(())
}
pub async fn oauth(
    app: &App,
    db: &Transaction<'_>,
    uri: &Uri,
    h: &HeaderMap,
    id: &str,
    b: &V,
    out: &mut HeaderMap,
) -> R<V> {
    let path = uri.path().trim_start_matches("/api/iw/");
    if path == "exchange" {
        let data = redeem(db, s(&b["code"])).await?;
        let owner = data["id"].as_str().ok_or(BAD)?;
        let kind = s(&data["kind"]);
        match kind {
            "link" | "callback" => {
                check_nonce(h, &data)?;
                out.insert(
                    SET_COOKIE,
                    HeaderValue::from_static(
                        "__Host-iwstate=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0",
                    ),
                );
            }
            "email" => {
                if id != owner {
                    return Err(DENIED);
                }
                db.execute("update auth.users set email=$1,email_confirmed_at=now() where id=$2::text::uuid",&[&s(&data["email"]),&owner]).await?;
                db.execute(
                    "delete from runtime.challenges where payload->>'id'=$1",
                    &[&owner],
                )
                .await?;
            }
            "recovery" => {
                if user(db, owner).await?["email"] != data["email"] {
                    return Err(DENIED);
                }
            }
            _ => return Err(BAD),
        }
        return issue(db, owner, kind == "recovery").await;
    }
    if path == "oauth" {
        let provider = s(&b["provider"]);
        if !configured(provider) {
            return Err(OFF);
        }
        let link = b["link"] == true;
        if link && id.is_empty() {
            return Err(AUTH);
        }
        let nonce = token();
        let state=challenge(db,json!({"kind":"oauth","provider":provider,"verifier":token(),"nonce":digest(&nonce),"link":link.then_some(id)})).await?;
        out.insert(
            SET_COOKIE,
            format!("__Host-iwstate={nonce}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=900")
                .parse()
                .map_err(|_| INTERNAL)?,
        );
        return Ok(json!({"url":format!("{ORIGIN}/api/iw/start/{provider}?state={state}")}));
    }
    let (action, p) = path.split_once('/').ok_or(BAD)?;
    if !configured(p) {
        return Err(BAD);
    }
    let state = param(uri, "state");
    let data: V = if action == "start" {
        db.query_opt(
            "select payload from runtime.challenges where digest=$1 and expires>now()",
            &[&digest(&state)],
        )
        .await?
        .ok_or(DENIED)?
        .get(0)
    } else {
        redeem(db, &state).await?
    };
    if data["kind"] != "oauth" || data["provider"] != p {
        return Err(DENIED);
    }
    check_nonce(h, &data)?;
    let google = p == "google";
    let (auth, token_url, info_url, scope) = if google {
        (
            "https://accounts.google.com/o/oauth2/v2/auth",
            "https://oauth2.googleapis.com/token",
            "https://openidconnect.googleapis.com/v1/userinfo",
            "openid email",
        )
    } else {
        (
            "https://discord.com/oauth2/authorize",
            "https://discord.com/api/oauth2/token",
            "https://discord.com/api/users/@me",
            "identify email",
        )
    };
    let callback = format!("{ORIGIN}/api/iw/callback/{p}");
    let client = setting(&format!("{}_CLIENT_ID", p.to_uppercase()));
    let secret = setting(&format!("{}_CLIENT_SECRET", p.to_uppercase()));
    let verifier = data["verifier"].as_str().ok_or(BAD)?;
    let location = if action == "start" {
        let mut url = url::Url::parse(auth).map_err(|_| INTERNAL)?;
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        url.query_pairs_mut().extend_pairs([
            ("response_type", "code"),
            ("client_id", client.as_str()),
            ("state", &state),
            ("redirect_uri", &callback),
            ("scope", scope),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
        ]);
        url.to_string()
    } else {
        let code = param(uri, "code");
        if code.is_empty() {
            return Err(BAD);
        }
        let tokens: V = app
            .client
            .post(token_url)
            .basic_auth(client, Some(secret))
            .form(&[
                ("grant_type", "authorization_code"),
                ("code", &code),
                ("redirect_uri", &callback),
                ("code_verifier", verifier),
            ])
            .send()
            .await
            .map_err(|_| OFF)?
            .error_for_status()
            .map_err(|_| AUTH)?
            .json()
            .await
            .map_err(|_| AUTH)?;
        let info: V = app
            .client
            .get(info_url)
            .bearer_auth(tokens["access_token"].as_str().ok_or(AUTH)?)
            .send()
            .await
            .map_err(|_| OFF)?
            .error_for_status()
            .map_err(|_| AUTH)?
            .json()
            .await
            .map_err(|_| AUTH)?;
        let key = info[if google { "sub" } else { "id" }]
            .as_str()
            .filter(|v| !v.is_empty())
            .ok_or(AUTH)?;
        let found = db
            .query_opt(
                "select user_id::text from auth.identities where provider=$1 and provider_id=$2",
                &[&p, &key],
            )
            .await?;
        let link = data["link"].as_str();
        let owner: String = if let Some(row) = &found {
            let uid: String = row.get(0);
            if link.is_some_and(|s| s != uid) {
                return Err(Error(409, "identity_already_exists"));
            }
            uid
        } else if let Some(uid) = link {
            uid.into()
        } else {
            let email = s(&info["email"]).to_lowercase();
            if info[if google { "email_verified" } else { "verified" }] != true
                || !valid_mail(&email)
            {
                return Err(DENIED);
            }
            db.query_one("insert into auth.users(email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data) values($1,now(),'{}',$2) returning id::text",&[&email,&json!({"provider":p})]).await?.get(0)
        };
        if found.is_none() {
            db.execute("insert into auth.identities(user_id,provider,provider_id,created_at) values($1::text::uuid,$2,$3,now())",&[&owner,&p,&key]).await?;
        }
        let kind = if link.is_some() { "link" } else { "callback" };
        let next = challenge(db, json!({"kind":kind,"id":owner,"nonce":data["nonce"]})).await?;
        format!("{ORIGIN}/?auth={kind}&code={next}")
    };
    out.insert(LOCATION, location.parse().map_err(|_| BAD)?);
    Ok(json!({}))
}
pub async fn steam(app: &App, q: &str) -> R<V> {
    let key = setting("STEAM_WEB_API_KEY");
    if key.is_empty() {
        return Err(OFF);
    }
    let q = q.trim().to_lowercase();
    if !(2..=80).contains(&q.chars().count()) {
        return Err(BAD);
    }
    let mut cache = app.games.lock().await;
    if cache
        .as_ref()
        .is_none_or(|(t, _)| t.elapsed() > Duration::from_secs(21600))
    {
        let mut list = vec![];
        let mut cursor = 0;
        for _ in 0..40 {
            let data: V = app
                .client
                .get("https://api.steampowered.com/IStoreService/GetAppList/v1/")
                .query(&[
                    ("key", &key),
                    (
                        "input_json",
                        &json!({"include_games":true,"max_results":50000,"last_appid":cursor})
                            .to_string(),
                    ),
                ])
                .send()
                .await
                .map_err(|_| OFF)?
                .error_for_status()
                .map_err(|_| OFF)?
                .json()
                .await
                .map_err(|_| OFF)?;
            let r = &data["response"];
            for game in r["apps"].as_array().ok_or(OFF)? {
                if let Some(id) = game["appid"].as_u64().filter(|v| *v > 0) {
                    let name: String = s(&game["name"])
                        .replace(|c: char| c.is_control() || c == '|', " ")
                        .trim()
                        .chars()
                        .take(80)
                        .collect();
                    if !name.is_empty() {
                        list.push((id, name.to_lowercase(), name))
                    }
                }
            }
            if r["have_more_results"] != true {
                *cache = Some((Instant::now(), list));
                break;
            }
            cursor = r["last_appid"]
                .as_u64()
                .filter(|v| *v > cursor)
                .ok_or(OFF)?;
        }
    }
    let mut groups = [vec![], vec![], vec![]];
    for (id, lower, name) in &cache.as_ref().ok_or(OFF)?.1 {
        let i = if lower == &q {
            0
        } else if lower.starts_with(&q) {
            1
        } else if lower.contains(&q) {
            2
        } else {
            continue;
        };
        if groups[i].len() < 30 {
            groups[i].push(json!({"id":id,"name":name}))
        }
    }
    Ok(json!({"results":groups.into_iter().flatten().take(30).collect::<Vec<_>>()}))
}
