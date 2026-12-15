use super::*;
use std::io::Write;
fn mime(ext: &str, b: &[u8]) -> Option<&'static str> {
    let four = |i: usize| b.get(i..i + 4).unwrap_or_default();
    let u32at = |i| u32::from_be_bytes(four(i).try_into().unwrap_or_default()) as usize;
    let u16at = |i: usize| {
        u16::from_be_bytes(
            b.get(i..i + 2)
                .unwrap_or_default()
                .try_into()
                .unwrap_or_default(),
        ) as usize
    };
    let tables = |base: usize, n: usize, step: usize, pos: usize| {
        n > 0
            && base + n * step <= b.len()
            && (0..n).all(|i| {
                let a = base + i * step + pos;
                let off = u32at(a);
                off >= base + n * step && off + u32at(a + 4) <= b.len()
            })
    };
    let woff =
        b.len() >= 44 && u32at(8) == b.len() && u16at(12) > 0 && u32at(16) <= 32 * 1024 * 1024;
    Some(match ext {
        "png" if b.starts_with(b"\x89PNG\r\n\x1a\n") => "image/png",
        "jpg" if b.starts_with(&[255, 216, 255]) => "image/jpeg",
        "webp" if four(0) == b"RIFF" && four(8) == b"WEBP" => "image/webp",
        "gif" if b.starts_with(b"GIF87a") || b.starts_with(b"GIF89a") => "image/gif",
        "mp3"
            if b.starts_with(b"ID3")
                || b.len() >= 2
                    && b[0] == 255
                    && (b[1] & 224) == 224
                    && !b.starts_with(&[255, 216, 255]) =>
        {
            "audio/mpeg"
        }
        "ogg" if four(0) == b"OggS" => "audio/ogg",
        "wav" if four(0) == b"RIFF" && four(8) == b"WAVE" => "audio/wav",
        "m4a" if four(4) == b"ftyp" => "audio/mp4",
        "mp4" if four(4) == b"ftyp" => "video/mp4",
        "webm" if four(0) == [26, 69, 223, 163] => "video/webm",
        "woff" if woff && four(0) == b"wOFF" && tables(44, u16at(12), 20, 4) => "font/woff",
        "woff2" if woff && four(0) == b"wOF2" && u32at(20) > 0 && 48 + u32at(20) <= b.len() => {
            "font/woff2"
        }
        "otf" if four(0) == b"OTTO" && tables(12, u16at(4), 16, 8) => "font/otf",
        "ttf" if (u32at(0) == 65536 || four(0) == b"true") && tables(12, u16at(4), 16, 8) => {
            "font/ttf"
        }
        _ => return None,
    })
}
pub async fn write(app: &App, db: &Transaction<'_>, id: &str, b: &V) -> R<tempfile::TempPath> {
    let path = s(&b["path"]);
    let (name, ext) = path
        .strip_prefix(&format!("{id}/"))
        .and_then(|f| f.split_once('.'))
        .ok_or(BAD)?;
    if name.len() != 32
        || !name
            .bytes()
            .all(|c| c.is_ascii_digit() || matches!(c, b'a'..=b'f'))
    {
        return Err(BAD);
    }
    let bytes = STANDARD.decode(s(&b["bytes"])).map_err(|_| BAD)?;
    if bytes.is_empty() || bytes.len() > 4194304 {
        return Err(Error(413, "too_large"));
    }
    let ty = mime(ext, &bytes).ok_or(Error(415, "unsupported_type"))?;
    let dir = app.root.join(id);
    let dest = app.root.join(path);
    let meta = json!({"size":bytes.len(),"mimetype":ty});
    let tmp = tokio::task::spawn_blocking(move || -> std::io::Result<_> {
        use std::os::unix::fs::DirBuilderExt;
        std::fs::DirBuilder::new()
            .recursive(true)
            .mode(0o700)
            .create(&dir)?;
        if dir.canonicalize()? != dir {
            return Err(std::io::ErrorKind::PermissionDenied.into());
        }
        let mut tmp = tempfile::NamedTempFile::new_in(&dir)?;
        tmp.write_all(&bytes)?;
        tmp.as_file().sync_all()?;
        let tmp = tmp.into_temp_path();
        tmp.persist_noclobber(&dest).map_err(|e| e.error)?;
        tempfile::TempPath::try_from_path(dest)
    })
    .await
    .map_err(|_| INTERNAL)?
    .map_err(|_| BAD)?;
    db.execute(
        "insert into storage.objects(bucket_id,name,metadata) values('profile-assets',$1,$2)",
        &[&path, &meta],
    )
    .await?;
    Ok(tmp)
}
