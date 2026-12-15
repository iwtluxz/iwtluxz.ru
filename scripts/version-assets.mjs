import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const shared = ["backend-config.js", "backend-client.js", "builder.js", "builder.css", "music-library.js", "music-catalog.js", "music-catalog-data.js", "music-services.js", "music-services.css", "profile-scene.js", "profile-scene.css", "profile.js", "profile.css", "profile-settings.js", "profile-links.js", "profile-fallback.js", "profile-customization.js", "profile-customization.css", "profile-features.js", "profile-features.css"];
shared.push('profile-layout.js','profile-layout.css','profile-decorations.js','profile-decorations.css');
shared.push('site-chrome.js','site-chrome.css','site-audio-config.js','telegram-notification.js','winter-cabinet.css');
shared.push('auth-ui.js','auth-ui.css','builder-discord-dialog.js','builder-discord-dialog.css','image-compression.js');
shared.push('cabinet-i18n.js','builder-discord-games.js');
shared.push('discord-badges.js','builder-discord-badges.js','builder-discord-badges.css');
shared.push('music-playlist.js','music-playlist.css');
shared.push('profile-badge-overflow.js','profile-badge-overflow.css','login-gallery.js','login-gallery.css');
shared.push('referral-auth.js','referral-init.js','profile-referral-display.js','referral-system.css');
shared.push('assets/top.js','assets/top.css');
shared.push('media-catalog.js','media-catalog.css');
const profileMedia = ["img/mainavatar.gif", "img/mysoundicon.png", "sound/sound.mp3"];
const hashes = new Map();
for (const asset of [...shared, ...profileMedia]) {
  const bytes=await readFile(join(root,asset));
  // GitHub builds use LF; keep cache URLs stable in Windows checkouts as well.
  const content=/\.(?:js|css)$/.test(asset)?bytes.toString('utf8').replaceAll('\r\n','\n'):bytes;
  hashes.set(asset, createHash("sha256").update(content).digest("hex").slice(0, 12));
}
let changed = 0;
const pages = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
  .map((entry) => entry.name);
pages.push("assets/top.html");
for (const page of pages) {
  const path = join(root, page);
  const previous = await readFile(path, "utf8");
  let content = previous;
  const assets = page === "iwtlu.html" ? [...shared, ...profileMedia] : shared;
  for (const asset of assets) {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const reference = new RegExp(`(["'])${escaped}(?:\\?v=[a-zA-Z0-9_-]+)?\\1`, "g");
    content = content.replace(reference, (_match, quote) => `${quote}${asset}?v=${hashes.get(asset)}${quote}`);
  }
  if (content !== previous) { await writeFile(path, content, "utf8"); changed += 1; }
}
console.log(`Asset versions: ${changed} HTML files updated.`);
