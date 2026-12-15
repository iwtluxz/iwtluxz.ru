use axum::{extract::Request, http::{header::*, StatusCode}, response::{IntoResponse, Response}};
use tower::ServiceExt;
use tower_http::services::ServeFile;

const MEDIA: &str = "/storage/v1/object/public/profile-assets/";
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
pub async fn asset(root: &std::path::Path, req: Request) -> Response {
    let Some(path) = req
        .uri()
        .path()
        .strip_prefix(MEDIA)
        .filter(|p| valid_asset(p))
    else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let file = root.join(path);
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
