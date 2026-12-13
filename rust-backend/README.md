# Rust music API — этап 1 (параллельный сервис)

Цель: перенести чтение библиотеки и HTTP-отдачу файлов без риска для текущей системы. Axum + Tokio, SQLite (SQLx), HTTP-клиент Supabase с повторным использованием соединений. Сервис читает ту же библиотеку и не создаёт/изменяет записи. Публичные URL, формат JSON, архивирование файлов и плейлисты остаются прежними.

| Маршрут | Rust :8797 | Python :8787 |
|---|---|---|
| GET /health | да | да |
| GET /v1/library | да | да |
| GET/HEAD /media/<uuid>.mp3 | да, поток + Range | да |
| POST /v1/import, /v1/remember, /v1/remove | нет | да |
| GET /v1/catalog/search | нет | да |

Очередь скачивания, yt-dlp, FFmpeg, поиск, Discord и сайт пока не меняются. Никаких миграций Supabase. Rust не открывается в интернет, слушает только 127.0.0.1:8797. Не перенаправляйте весь API на 8797.

## Сборка и тесты

В каталоге rust-backend (нужен Rust stable и системный C-компилятор для SQLite):

```sh
cargo test
cargo build --release
```

Первая сборка создаст Cargo.lock, его следует сохранить в GitHub до production-развёртывания. После фиксации используйте cargo test --locked и cargo build --release --locked. CI собирает и тестирует этот сервис без доступа к production. Тесты проверяют чтение существующей SQLite, отказ записи, авторизацию через тестовый сервер, изоляцию пользователей, CORS, HTTP Range и HEAD.

## Параллельная проверка на VPS 13.141.51.11

Выполнять только после успешной сборки и тестов. Использовать текущий env-файл, не копировать секреты в репозиторий. Из каталога rust-backend со собранным бинарником:

```sh
sudo install -d -m 755 /opt/iwtxz-music-rust
sudo install -m 755 target/release/iwtxz-music-read /opt/iwtxz-music-rust/
sudo install -m 644 iwtxz-music-rust.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start iwtxz-music-rust
sudo systemctl status iwtxz-music-rust --no-pager
curl -fsS http://127.0.0.1:8797/health
curl -fsS http://127.0.0.1:8787/health
python3 benchmark.py --count 200 --concurrency 8
```

Старый сервис не останавливать. Не включать Rust автозапуском до проверки. Если SQLite использует журнал WAL, проверить, что read-only соединение может открыть существующие WAL/SHM файлы. Не менять режим журнала в живой базе ради теста. Для отключения: sudo systemctl stop iwtxz-music-rust.

## Сравнение

Health — только дымовая проверка, она не показывает ускорение музыки. Для реального сравнения запустить benchmark.py --path library с MUSIC_TEST_TOKEN, заданным локально, либо --path media --media-id <UUID существующего MP3>. Не передавать токены в чат. Сравнить статусы, p50, p95, запросы/сек, CPU и память (systemctl show iwtxz-music iwtxz-music-rust -p MemoryCurrent -p CPUUsageNSec до и после серии). Повторить несколько раз при одинаковой нагрузке. Не считать скорость внешнего скачивания результатом миграции.

## Дальнейшее переключение (отдельный этап)

После успешного A/B теста и проверки реального профиля можно направить только точный маршрут /v1/library и подходящий маршрут /media/… на 8797 в существующем nginx vhost, оставив все POST, поиск и Discord на действующих upstream. Сначала сохранить копию vhost, проверить nginx -t, затем reload. Откат — вернуть копию и reload. Не переключать маршруты сейчас: скорость и совместимость на реальном VPS ещё не подтверждены.

## Этап 2: запись (по умолчанию отключена)

Добавлены POST /v1/remember и /v1/remove. Rust 0.2.0 по-прежнему стартует только для чтения. Для включения записи требуются успешные CI тесты, обновление Python app.py с BEGIN IMMEDIATE и проверкой квоты при завершении импорта, резервная копия SQLite через sqlite3 backup API, отдельный systemd override с MUSIC_RUST_WRITES=1 и ReadWritePaths=/var/lib/iwtxz-music. Не включать запись до обновления Python. После проверки авторизации, CORS, архивирования и повторного добавления на тестовом треке перенаправить только эти два POST-маршрута. Физически файлы не удаляются, UUID и опубликованные ссылки сохраняются. Импорт и поиск остаются Python. Не использовать два параллельных загрузчика. Откат — вернуть маршруты POST на Python, снять override и перезапустить Rust.

## Этап 3: Rust import (v0.3.0, opt-in)

POST /v1/import сохраняет прежний HTTP 202 и JSON. Очередь в существующей SQLite, один worker, 12 задач глобально, 8 импортов/час, 30 треков и 150 МиБ на аккаунт. yt-dlp и FFmpeg остаются внешними инструментами, параметры прежние, тайм-аут 240 секунд с завершением группы процессов. После перезапуска queued остаются, downloading помечаются ошибкой. Оба обновлённых сервиса используют общий flock `.import-worker.lock`.

Порядок включения: убедиться, что нет активных задач; обновить Python из этого коммита с `MUSIC_PYTHON_IMPORT_DISABLED=1` (systemd override), проверить `/health`, затем обновить Rust и включить `MUSIC_RUST_IMPORT=1` при `MUSIC_RUST_WRITES=1`. В Rust override нужны `MemoryMax=768M`, `TasksMax=96`, `KillMode=control-group` и сохранение ReadWritePaths. Проверить реальные пути YTDLP_BIN, YTDLP_JS_RUNTIME, ffmpeg, включая ProtectHome. Перенаправлять только /v1/import после проверки. Не перезапускать старый Python без блокировки при активном Rust worker. Откат: закрыть маршрут импорта, дождаться отсутствия активных задач, выключить Rust import, перезапустить Rust, убрать Python disable override и перезапустить Python, вернуть маршрут. Не удалять lock-файл во время работы. Поиск остаётся Python. Не включать на production до успешного CI и реального теста импорта.

## v1.0.0: public metadata catalog in Rust

GET /v1/catalog/search supports yandex, youtube, soundcloud, spotify with the existing JSON contract. 200 cached queries for 600 seconds, two concurrent uncached searches, 2 MB response cap, HTTP timeout 12 seconds, yt-dlp search timeout 25 seconds. Only Google official search uses IPv4 DNS addresses while retaining TLS hostname verification. Google and Spotify credentials are read from the existing env; no new secrets. YouTube fallback and SoundCloud retain yt-dlp; no downloads during search. Case-insensitive cache uses Unicode lowercase. Provider cover URLs and IDs are validated. Test fixtures cover parsing, cache and subprocess fallback, not live upstream access.

Deploy binary with existing writes/import overrides; leave Python active until public A/B catalog test passes. Switch exact catalog route and health only after verifying all providers against Python (configured/unconfigured errors may differ slightly). Keep Discord route on 8788. Disable Python only after verifying all routes and removing its ordering dependency from Rust unit if desired. Preserve v0.3.0 binary, Python app and nginx configuration for rollback. yt-dlp still uses its existing Python virtualenv; do not remove it. No schema migration.
