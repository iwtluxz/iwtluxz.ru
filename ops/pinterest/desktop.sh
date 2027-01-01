#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$HOME/.local/share/iwtxz-pinterest"
export PATH="$PWD/lib/usr/bin:$PATH"
export LD_LIBRARY_PATH="$PWD/lib/usr/lib/x86_64-linux-gnu:$PWD/lib/lib/x86_64-linux-gnu"
export DISPLAY=:94 XAUTHORITY="$PWD/Xauthority"
test ! -e /tmp/.X94-lock
touch "$XAUTHORITY"
xauth add "$DISPLAY" . "$(openssl rand -hex 16)"
rm -f display.sock
openssl rand -hex 4 > view-code
tigervncpasswd -f < view-code > view-auth
Xtigervnc "$DISPLAY" -geometry 1366x850 -depth 24 -desktop Pinterest -auth "$XAUTHORITY" -nolisten tcp -rfbport -1 -rfbunixpath "$PWD/display.sock" -rfbunixmode 0600 -SecurityTypes VncAuth -PasswordFile "$PWD/view-auth" -AcceptCutText=0 -SendCutText=0 > display.log 2>&1 &
vnc=$!
trap 'kill "$vnc" 2>/dev/null || true; rm -f display.sock view-code view-auth' EXIT
for i in {1..20}; do
  if test -S display.sock; then break; fi
  sleep .5
done
test -S display.sock
kill -0 "$vnc"
./browser.sh -width 1366 -height 850
