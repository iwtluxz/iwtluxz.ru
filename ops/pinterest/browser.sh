#!/usr/bin/env bash
# Start a single isolated browser profile without network control or debugging ports.
set -euo pipefail
umask 077
cd "$HOME/.local/share/iwtxz-pinterest"
export LD_LIBRARY_PATH="$PWD/lib/usr/lib/x86_64-linux-gnu:$PWD/lib/lib/x86_64-linux-gnu"
export XDG_DATA_DIRS="$PWD/lib/usr/share:/usr/local/share:/usr/share"
export GSETTINGS_BACKEND=memory
export MOZ_CRASHREPORTER_DISABLE=1
exec "$PWD/firefox/firefox" -no-remote -profile "$PWD/profile" "$@" https://www.pinterest.com/
