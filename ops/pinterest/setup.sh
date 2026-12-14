#!/usr/bin/env bash
set -euo pipefail
umask 077
test "$(id -u)" != 0
dir="$HOME/.local/share/iwtxz-pinterest"
mkdir -p "$dir"
cd "$dir"
chmod 700 .
mkdir -p profile lib packages
if systemctl --user is-active --quiet iwtxz-pin-browser; then echo 'Browser already running'; exit 0; fi
if ! test -x firefox/firefox; then
  curl -fsSL --proto '=https' --proto-redir '=https' --retry 2 --max-time 150 'https://download.mozilla.org/?product=firefox-latest-ssl&os=linux64&lang=ru' -o browser.tar.xz
  tar -xJf browser.tar.xz --no-same-owner
  rm browser.tar.xz
fi
cd packages
deps=(tigervnc-standalone-server tigervnc-tools xkb-data x11-xkb-utils libgtk-3-0t64 libdbus-glib-1-2 libasound2t64 libxt6t64 libx11-xcb1 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 fonts-dejavu-core)
mapfile -t need < <(LC_ALL=C apt-get -s install --no-install-recommends "${deps[@]}" | awk '/^Inst / {print $2}')
if (( ${#need[@]} )); then
  echo "Downloading ${#need[@]} local browser dependencies"
  apt-get -qq download "${need[@]}"
  for file in *.deb; do dpkg-deb -x "$file" ../lib; done
fi
cd ..
export LD_LIBRARY_PATH="$PWD/lib/usr/lib/x86_64-linux-gnu:$PWD/lib/lib/x86_64-linux-gnu"
LD_LIBRARY_PATH="$PWD/firefox:$LD_LIBRARY_PATH" ldd firefox/libxul.so | grep 'not found' && exit 1
./firefox/firefox --version
if ! test -e profile/user.js; then
  printf '%s\n' 'user_pref("signon.rememberSignons", false);' 'user_pref("browser.shell.checkDefaultBrowser", false);' 'user_pref("browser.startup.homepage_override.mstone", "ignore");' >profile/user.js
fi
chmod 700 browser.sh desktop.sh
systemctl --user reset-failed iwtxz-pin-browser 2>/dev/null || true
if ! test -x /usr/bin/xkbcomp; then
  systemd-run --user --unit=iwtxz-pin-check -p MemoryMax=1200M -p CPUQuota=75% -p NoNewPrivileges=yes -p UMask=0077 -p RuntimeMaxSec=900 "$dir/browser.sh" -headless
  sleep 15
  if ! systemctl --user is-active iwtxz-pin-check; then
    journalctl --user -u iwtxz-pin-check -n 15 --no-pager -o cat | grep -vE 'https?:|cookie|secret|token' | head -15 || true
    exit 1
  fi
  test -e profile/prefs.js
  echo 'Firefox headless profile ready; desktop requires system x11-xkb-utils'
  if test "$HOME" = /home/deploy; then echo 'Standard deployment directory confirmed'; fi
  exit 0
fi
systemd-run --user --unit=iwtxz-pin-browser -p MemoryMax=1200M -p CPUQuota=75% -p NoNewPrivileges=yes -p UMask=0077 -p RuntimeMaxSec=7200 "$dir/desktop.sh"
sleep 10
if ! systemctl --user is-active iwtxz-pin-browser; then tail -18 display.log; exit 1; fi
test -S display.sock
test -e profile/prefs.js
echo 'Firefox process and profile confirmed'
