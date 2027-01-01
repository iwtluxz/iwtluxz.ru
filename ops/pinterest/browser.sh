#!/usr/bin/env bash
# Start a single isolated browser profile without network control or debugging ports.
set -euo pipefail
umask 077
cd "$HOME/.local/share/iwtxz-pinterest"
export LD_LIBRARY_PATH="$PWD/lib/usr/lib/x86_64-linux-gnu:$PWD/lib/lib/x86_64-linux-gnu"
export XDG_DATA_DIRS="$PWD/lib/usr/share:/usr/local/share:/usr/share"
export GSETTINGS_BACKEND=memory
export MOZ_CRASHREPORTER_DISABLE=1
export HOME="$PWD"
mkdir -p "$HOME/.mozilla/firefox" "$HOME/.cache/mozilla/firefox" "$HOME/.config/mozilla/firefox" "$HOME/profile"
if ! test -f "$HOME/.profile-created"; then
  "$PWD/firefox/firefox" -headless -CreateProfile "iwtxz $PWD/profile"
  touch "$HOME/.profile-created"
fi
exec "$PWD/firefox/firefox" -no-remote -profile "$PWD/profile" "$@" https://www.pinterest.com/
