(() => {
  "use strict";
  const sceneVersion = new URL(document.currentScript?.src || "/profile-customization.js", document.baseURI || location.origin).search || "?v=20261102";

  const minecraft = '"Minecraft", "Trebuchet MS", "Segoe UI", sans-serif';
  const system = '"Trebuchet MS", "Segoe UI", sans-serif';
  const badgeImages = Object.freeze({
    staff: "staff.png", partner: "partner.png", "hypesquad-events": "hypesquad-events.svg",
    "bug-hunter-level-1": "bug-hunter-level-1.png", "bug-hunter-level-2": "bug-hunter-level-2.png",
    "house-bravery": "house-bravery.png", "house-brilliance": "house-brilliance.png", "house-balance": "house-balance.png",
    "early-supporter": "early-supporter.png", "early-verified-developer": "early-verified-developer.png",
    "moderator-alumni": "moderator-alumni.svg", "server-booster": "server-booster.svg",
    nitro: "nitro.png", "active-developer": "active-developer.svg"
  });
  const presetBadgeLabels = { nitro: "Discord Nitro", "house-bravery": "HypeSquad Bravery", "server-booster": "Server Booster", "active-developer": "Active Developer" };
  function discordBadgeDefinition(id) {
    if (typeof id !== 'string') return null;
    const catalog = window.IwtxzDiscordBadges;
    const fromCatalog = catalog?.items?.find(item => item.id === id);
    if (fromCatalog) return fromCatalog;
    if (!Object.hasOwn(badgeImages, id)) return null;
    return { id, label: presetBadgeLabels[id] || id, image: `/img/discord-badges/${badgeImages[id]}` };
  }
  const decorations = {
    star: ["Звезда", "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"],
    heart: ["Сердце", "M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"],
    moon: ["Луна", "M20.8 13.2A9 9 0 0 1 10.8 3a9 9 0 1 0 10 10.2Z"],
    sparkle: ["Искра", "m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"],
    code: ["Код", "m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"],
    music: ["Музыка", "M9 18V5l12-2v13M9 7l12-2M9 18c0 2-2 3-4 3s-3-1-3-2 2-3 4-3 3 1 3 2Zm12-2c0 2-2 3-4 3s-3-1-3-2 2-3 4-3 3 1 3 2Z"],
    flower: ["Цветок", "M12 8c-6-12-12 0-4 3-13 3-5 13 1 5-1 13 11 9 7 1 12 5 13-8 4-8 9-9-3-13-8-1Zm0 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"]
  };
  const snapshotCache = new Map();
  const discordGuildId = window.IWTXZ_BACKEND_CONFIG?.discordGuildId || "1557152366208229486";
  const nameSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

  function clamp(value, min, max, fallback) {
    const amount = Number(value);
    return Number.isFinite(amount) ? Math.min(max, Math.max(min, amount)) : fallback;
  }
  function color(value, fallback) { return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback; }
  function text(value, limit = 160) { return typeof value === "string" ? value.slice(0, limit) : ""; }
  function displayDiscordName(value) {
    const characters = nameSegmenter ? Array.from(nameSegmenter.segment(value), item => item.segment) : Array.from(value);
    return characters.length > 24 ? `${characters.slice(0, 24).join("")}…` : value;
  }
  function asset(value, font = false) {
    if (typeof value !== "string" || value.length > 2048 || !value.trim()) return "";
    try {
      const url = new URL(value, document.baseURI);
      if (url.username || url.password) return "";
      if (url.protocol === "https:") return url.href;
      if (url.origin === location.origin && url.protocol === "http:" && (font
        ? /^\/(?:font\/|api\/builder\/assets\/file\/)/.test(url.pathname)
        : /^\/(?:img\/|api\/builder\/assets\/file\/)/.test(url.pathname))) return url.href;
    } catch {}
    return "";
  }
  function discordAvatar(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "cdn.discordapp.com" && !url.username && !url.password && /^\/(?:avatars|guilds|embed\/avatars)\//.test(url.pathname) ? url.href : "";
    } catch { return ""; }
  }
  function icon(path) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const shape = document.createElementNS(svg.namespaceURI, "path");
    shape.setAttribute("d", path);
    shape.setAttribute("fill", "none");
    shape.setAttribute("stroke", "currentColor");
    shape.setAttribute("stroke-width", "1.7");
    shape.setAttribute("stroke-linecap", "round");
    shape.setAttribute("stroke-linejoin", "round");
    svg.append(shape);
    return svg;
  }
  function badge(label, graphic, type) {
    const element = document.createElement("span");
    element.className = `iwtxz-badge iwtxz-badge-${type}`;
    element.title = label;
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", label);
    element.append(graphic);
    return element;
  }
  function profileBadge(item) {
    const definition = discordBadgeDefinition(item.id);
    const label = text(item.label || definition?.label, 100) || item.id;
    const image = document.createElement("img");
    image.src = definition.image;
    image.alt = "";
    image.draggable = false;
    const element=badge(`${label} · значок профиля`, image, "discord");
    element.dataset.discordBadgeId=item.id;
    return element;
  }
  function primaryGuildTag(value) {
    if (!value || !/^\d{17,20}$/.test(value.guildId || "") || !/^[a-f0-9]{32}$/i.test(value.badge || "") ||
        typeof value.tag !== "string" || !value.tag.trim() || [...value.tag].length > 4 || /[\u0000-\u001f\u007f]/.test(value.tag)) return null;
    const element = document.createElement("span");
    element.className = "discord-guild-tag";
    element.title = `Тег сервера Discord · ${value.tag}`;
    const image = document.createElement("img");
    const hash=value.badge.toLowerCase();
    const remote=`https://cdn.discordapp.com/guild-tag-badges/${value.guildId}/${hash}.png?size=32`;
    image.onerror=()=>{image.onerror=null;image.src=remote;};
    image.src = `/img/discord-guild-badges/${value.guildId}/${hash}.png`;
    image.alt = "";
    image.draggable = false;
    const label = document.createElement("span");
    label.textContent = value.tag;
    element.append(image, label);
    return element;
  }
  async function snapshot(userId) {
    const cached = snapshotCache.get(userId);
    if (cached && Date.now() - cached.at < 55_000) return cached.promise;
    const promise = fetch(`/data/discord-profiles/${userId}.json?t=${Math.floor(Date.now()/60000)}`, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(8000) })
      .then(async response => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error("Discord snapshot unavailable");
        const data = await response.json();
        if (data?.id !== userId) throw new Error("Unexpected Discord user");
        return data;
      });
    snapshotCache.set(userId, { at: Date.now(), promise });
    return promise;
  }

  function createCustomizer(nodes = {}) {
    let settings = {};
    let lastSnapshot = null;
    let renderedDiscordBadges = null;
    let initialDiscordRequest=null,initialFontRequest=null;
    let requestedUser = "";
    let fetchSerial = 0;
    let fontSerial = 0;
    let fontKey = "";
    let loadedFont = null;
    let loadedFontFamily = "";
    let pollTimer = 0;
    let liveStream = null, liveReady = false, liveBlocked = false;
    let disposed = false;
    let detailsDialog = null;
    let detailsProfile = null;
    let detailsUsername = "";
    let detailsTab = "board";
    let detailsExpanded = false;
    let detailsRenderKey = "";
    let snapshotState = 'disabled';
    let scene = window.IwtxzProfileScene?.create();
    let profileLayout = window.IwtxzProfileLayout?.create();
    function openDiscordDetails(event) {
      if (settings.discordDetails !== true || event.target.closest?.(".iwtxz-badge-overflow-count") || document.body.classList.contains("iwtxz-layout-editing")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!detailsDialog) {
        const make = (tag, className) => { const element = document.createElement(tag); element.className = className; return element; };
        detailsDialog = make("dialog", "iwtxz-discord-details");
        detailsDialog.setAttribute("aria-label", "Профиль Discord");
        const surface = make("div", "iwtxz-discord-details-surface");
        const close = make("button", "iwtxz-discord-details-close");
        close.type = "button"; close.setAttribute("aria-label", "Закрыть"); close.textContent = "×";
        const content = make("div", "iwtxz-discord-details-content");
        const identity = make("aside", "iwtxz-discord-details-identity");
        const avatarRow = make("div", "iwtxz-discord-details-avatar-row");
        const avatar = make("img", "iwtxz-discord-details-avatar"); avatar.alt = "";
        const name = make("h2", "iwtxz-discord-details-name");
        const usernameRow = make("div", "iwtxz-discord-details-username-row");
        const username = make("p", "iwtxz-discord-details-username");
        const guild = make("span", "iwtxz-discord-details-guild");
        usernameRow.append(username, guild);
        const status = make("p", "iwtxz-discord-details-status");
        const avatarWrap = make("div", "iwtxz-discord-details-avatar-wrap");
        const decoration = make("img", "iwtxz-discord-details-decoration"); decoration.alt = ""; decoration.hidden = true;
        const presence = make("span", "iwtxz-discord-details-presence"); presence.hidden = true;
        avatarWrap.append(avatar, decoration, presence);
        avatarRow.append(avatarWrap, status);
        const badges = make("div", "iwtxz-discord-details-badges");
        const bioHeading = make("h3", "iwtxz-discord-details-bio-heading"); bioHeading.textContent = "Описание";
        const bio = make("p", "iwtxz-discord-details-bio");
        const memberHeading = make("h3", "iwtxz-discord-details-member-heading"); memberHeading.textContent = "В числе участников с";
        const member = make("p", "iwtxz-discord-details-member");
        const integrationsHeading = make("h3", "iwtxz-discord-details-integrations-heading"); integrationsHeading.textContent = "Интеграции";
        const integrations = make("div", "iwtxz-discord-details-integrations");
        const copy = make("button", "iwtxz-discord-details-copy"); copy.type = "button"; copy.textContent = "Скопировать ник";
        const actions = make("div", "iwtxz-discord-details-actions");
        const open = make("a", "iwtxz-discord-details-open"); open.target = "_blank"; open.rel = "noopener noreferrer";
        open.textContent = "Открыть Discord ↗"; open.hidden = true;
        actions.append(open, copy);
        const message = make("p", "iwtxz-discord-details-message"); message.setAttribute("role", "status");
        copy.addEventListener("click", async () => {
          try { await navigator.clipboard.writeText(detailsUsername); message.textContent = "Ник скопирован."; }
          catch { message.textContent = "Не удалось скопировать ник."; }
        });
        close.addEventListener("click", () => detailsDialog.close());
        detailsDialog.addEventListener("click", e => { if (e.target === detailsDialog) detailsDialog.close(); });
        identity.append(avatarRow, name, usernameRow, badges, actions, message, bioHeading, bio, memberHeading, member, integrationsHeading, integrations);
        const main = make("section", "iwtxz-discord-details-main");
        const tabs = make("div", "iwtxz-discord-details-tabs"); tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Разделы профиля");
        for (const [id, label] of [["board", "Доска"], ["activity", "Активность"], ["wishlist", "Вишлист"]]) {
          const tab = make("button", "iwtxz-discord-details-tab");
          tab.type = "button"; tab.textContent = label; tab.dataset.tab = id; tab.id = `iwtxz-discord-tab-${id}`; tab.setAttribute("role", "tab"); tab.setAttribute("aria-controls", "iwtxz-discord-tab-panel");
          tab.addEventListener("click", () => { detailsTab = id; detailsExpanded = false; updateDiscordDetails(detailsProfile); });
          tabs.append(tab);
        }
        tabs.addEventListener("keydown", event => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          const buttons = [...tabs.querySelectorAll("button")];
          const current = buttons.findIndex(button => button.dataset.tab === detailsTab);
          const index = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
          event.preventDefault(); buttons[index].click(); buttons[index].focus();
        });
        const panel = make("div", "iwtxz-discord-details-panel"); panel.id = "iwtxz-discord-tab-panel"; panel.setAttribute("role", "tabpanel"); panel.tabIndex = 0;
        main.append(tabs, panel); content.append(identity, main);
        surface.append(close, content); detailsDialog.append(surface); document.body.append(detailsDialog);
      }
      updateDiscordDetails(detailsProfile);
      detailsDialog.showModal();
    }
    nodes.discordCard?.addEventListener?.("click", openDiscordDetails, true);
    function updateDiscordDetails(profile) {
      if (!detailsDialog) return;
      const get = selector => detailsDialog.querySelector(selector);
      detailsDialog.style.setProperty("--discord-details-color", color(settings.discordPanelColor, "#5865f2"));
      const avatar = get(".iwtxz-discord-details-avatar");
      if (nodes.discordAvatar?.src && !nodes.discordAvatar.hidden) { avatar.src = nodes.discordAvatar.src; avatar.hidden = false; }
      else { avatar.removeAttribute("src"); avatar.hidden = true; }
      const decoration = get(".iwtxz-discord-details-decoration");
      const decorationId = profile?.avatarDecoration?.asset;
      const decorationUrl = settings.discordUseAvatar !== false && !avatar.hidden && /^(?:a_)?[a-f0-9]{32}$/i.test(decorationId || "") ? "https://cdn.discordapp.com/avatar-decoration-presets/" + decorationId + ".png?size=240" : "";
      if (decorationUrl && decoration.src !== decorationUrl) decoration.src = decorationUrl;
      decoration.hidden = !decorationUrl;
      if (!decorationUrl) decoration.removeAttribute("src");
      const presence = get(".iwtxz-discord-details-presence");
      presence.hidden = !profile || avatar.hidden;
      presence.dataset.presence = ["online","idle","dnd","offline"].includes(profile?.status) ? profile.status : "offline";
      presence.title = {online:"В сети",idle:"Неактивен",dnd:"Не беспокоить",offline:"Не в сети"}[presence.dataset.presence];
      presence.setAttribute("aria-label", presence.title);
      const open = get(".iwtxz-discord-details-open");
      open.hidden = !/^\d{17,20}$/.test(profile?.id || "");
      if (!open.hidden) open.href = "https://discord.com/users/" + profile.id; else open.removeAttribute("href");
      get(".iwtxz-discord-details-name").textContent = nodes.discordName?.title || nodes.discordName?.textContent || "Discord";
      const username = detailsUsername;
      get(".iwtxz-discord-details-username").textContent = username ? (username.startsWith("@") ? username : `@${username}`) : "";
      const guild = get(".iwtxz-discord-details-guild");
      guild.replaceChildren();
      const tag = username && settings.discordShowBadges !== false ? primaryGuildTag(profile?.primaryGuild) : null;
      if (tag) guild.append(tag);
      get(".iwtxz-discord-details-status").textContent = nodes.discordStatus?.textContent || "";
      const badges = get(".iwtxz-discord-details-badges");
      badges.replaceChildren();
      if (settings.discordShowBadges !== false) {
        const ids = new Set(Array.isArray(settings.discordBadges) ? settings.discordBadges : []);
        for (const id of [...ids].slice(0, 32)) {
          const definition = discordBadgeDefinition(id);
          if (definition) badges.append(profileBadge(definition));
        }
      }
      const bio = text(settings.discordBio, 500);
      const bioNode = get(".iwtxz-discord-details-bio");
      bioNode.replaceChildren();
      for (const part of bio.split(/(https:\/\/[^\s<>"']+)/g)) {
        if (!part.startsWith("https://")) { bioNode.append(document.createTextNode(part)); continue; }
        try {
          const url = new URL(part);
          if (url.protocol !== "https:" || url.username || url.password) throw Error();
          const link = document.createElement("a"); link.href = url.href; link.textContent = part; link.target = "_blank"; link.rel = "noopener noreferrer"; bioNode.append(link);
        } catch { bioNode.append(document.createTextNode(part)); }
      }
      get(".iwtxz-discord-details-bio-heading").hidden = !bio;
      get(".iwtxz-discord-details-bio").hidden = !bio;
      let date = text(settings.discordMemberSince, 10);
      if (!date && /^\d{17,20}$/.test(profile?.id || "")) {
        try { date = new Date(Number((BigInt(profile.id) >> 22n) + 1420070400000n)).toLocaleDateString("ru-RU", {day:"numeric",month:"short",year:"numeric"}); } catch {}
      }
      get(".iwtxz-discord-details-member").textContent = date;
      get(".iwtxz-discord-details-member-heading").hidden = !date;
      get(".iwtxz-discord-details-member").hidden = !date;
      const integrations = get(".iwtxz-discord-details-integrations");
      integrations.replaceChildren();
      for (const line of text(settings.discordIntegrations, 1500).split(/\r?\n/).slice(0, 5)) {
        const [name, url] = line.split("|").map(part => part.trim());
        if (!name || !url) continue;
        try {
          const target = new URL(url);
          if (target.protocol !== "https:" || target.username || target.password) continue;
          const link = document.createElement("a");
          link.href = target.href; link.target = "_blank"; link.rel = "noopener noreferrer";
          const symbol = document.createElement("span"); symbol.className = "iwtxz-discord-integration-icon";
          const host = target.hostname.toLowerCase();
          symbol.textContent = /(^|\.)spotify\.com$/.test(host) ? "♫" : /(^|\.)(steamcommunity\.com|steampowered\.com)$/.test(host) ? "◉" : "↗";
          symbol.dataset.service = /(^|\.)spotify\.com$/.test(host) ? "spotify" : /(^|\.)(steamcommunity\.com|steampowered\.com)$/.test(host) ? "steam" : "link";
          symbol.setAttribute("aria-hidden","true");
          const caption = document.createElement("span"); caption.textContent = text(name, 80) + " ↗";
          link.append(symbol,caption); integrations.append(link);
        } catch { console.warn("Invalid Discord profile integration URL"); }
      }
      get(".iwtxz-discord-details-integrations-heading").hidden = !integrations.children.length;
      integrations.hidden = !integrations.children.length;
      get(".iwtxz-discord-details-status").hidden = !get(".iwtxz-discord-details-status").textContent;
      for (const tab of detailsDialog.querySelectorAll(".iwtxz-discord-details-tab")) {
        const selected = tab.dataset.tab === detailsTab;
        tab.setAttribute("aria-selected", String(selected)); tab.tabIndex = selected ? 0 : -1;
      }
      const panel = get(".iwtxz-discord-details-panel");
      panel.setAttribute("aria-labelledby", `iwtxz-discord-tab-${detailsTab}`);
      get(".iwtxz-discord-details-copy").hidden = !username;
      // Only show activities already permitted by the user's Discord sync and activity preferences.
      const liveActivity = settings.discordSync === true && settings.discordShowActivity !== false && profile && profile.status !== "offline" ? profile.activity : null;
      const liveGame = liveActivity?.type === 0 && text(liveActivity.name, 80).trim() ? text(liveActivity.name, 80).trim() : "";
      const renderKey = JSON.stringify([detailsTab, detailsExpanded, settings.discordFavoriteGame, settings.discordGames, settings.discordFavoriteGames, settings.discordWishlist, settings.discordActivityNote, nodes.discordActivity?.textContent, liveActivity]);
      if (renderKey === detailsRenderKey) return;
      detailsRenderKey = renderKey;
      panel.replaceChildren();
      function addGames(title, value, limit, compact) {
        const lines = text(value, 4000).split(/\r?\n/).filter(line => line.trim()).slice(0, limit);
        if (!lines.length) return false;
        const widget = document.createElement("section"); widget.className = "iwtxz-discord-widget";
        if (title === "Любимая игра") widget.classList.add("iwtxz-discord-featured");
        else { const label = document.createElement("h4"); label.textContent = title; widget.append(label); }
        const list = document.createElement("div"); list.className = compact ? "iwtxz-discord-game-grid" : "iwtxz-discord-game-list";
        const collapsible = title === "Текущие игры" && lines.length > 2;
        for (const line of collapsible && !detailsExpanded ? lines.slice(0,2) : lines) {
          const [rawName, rawCover, rawTags] = line.split("|");
          const name = text(rawName.trim(), 80);
          if (!name) continue;
          const card = document.createElement("div"); card.className = "iwtxz-discord-game";
          const cover = asset(rawCover?.trim());
          const showPlaceholder = () => {
            const placeholder = document.createElement("span"); placeholder.className = "iwtxz-discord-game-placeholder"; placeholder.setAttribute("aria-hidden", "true"); placeholder.textContent = "✦";
            card.prepend(placeholder);
          };
          if (cover) {
            const image = document.createElement("img"); image.alt = ""; image.loading = "lazy";
            const steamCover = /^https:\/\/cdn\.cloudflare\.steamstatic\.com\/steam\/apps\/(\d+)\/library_600x900\.jpg$/.exec(cover);
            image.addEventListener("error", () => {
              if (steamCover && image.src === cover) image.src = `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamCover[1]}/header.jpg`;
              else { image.remove(); showPlaceholder(); }
            });
            image.src = cover; card.append(image);
          } else {
            showPlaceholder();
          }
          const body = document.createElement("div"); body.className = "iwtxz-discord-game-body";
          const nameNode = document.createElement("strong"); nameNode.textContent = name; body.append(nameNode); card.title = name;
          const tags = document.createElement("div"); tags.className = "iwtxz-discord-game-tags";
          for (const tag of text(rawTags, 150).split(",").map(value => value.trim()).filter(Boolean).slice(0, 5)) {
            const chip = document.createElement("span"); chip.textContent = tag; tags.append(chip);
          }
          body.append(tags); card.append(body); list.append(card);
        }
        if (!list.children.length) return false;
        widget.append(list);
        if (collapsible) {
          const more = document.createElement("button"); more.type = "button"; more.className = "iwtxz-discord-game-more";
          more.textContent = detailsExpanded ? "Свернуть" : "Показать больше";
          more.addEventListener("click", () => { detailsExpanded = !detailsExpanded; updateDiscordDetails(detailsProfile); });
          widget.append(more);
        }
        panel.append(widget); return true;
      }
      function addLiveGame() {
        if (!liveGame) return false;
        const widget = document.createElement("section"); widget.className = "iwtxz-discord-widget iwtxz-discord-live-game";
        const heading = document.createElement("h4"); heading.className = "iwtxz-discord-live-heading"; heading.textContent = "Сейчас играет";
        const row = document.createElement("div"); row.className = "iwtxz-discord-game";
        const match = [settings.discordFavoriteGame, settings.discordGames, settings.discordFavoriteGames, settings.discordWishlist]
          .flatMap(value => text(value, 4000).split(/\r?\n/))
          .map(line => line.split("|")).find(parts => parts[0]?.trim().toLowerCase() === liveGame.toLowerCase());
        const cover = asset(match?.[1]?.trim());
        const placeholder = () => { const node = document.createElement("span"); node.className = "iwtxz-discord-game-placeholder"; node.textContent = "✦"; node.setAttribute("aria-hidden", "true"); return node; };
        if (cover) {
          const image = document.createElement("img"); image.alt = ""; image.src = cover;
          image.addEventListener("error", () => image.replaceWith(placeholder()), {once:true}); row.append(image);
        } else row.append(placeholder());
        const body = document.createElement("div"); body.className = "iwtxz-discord-game-body";
        const name = document.createElement("strong"); name.textContent = liveGame; body.append(name);
        const description = [text(liveActivity.details, 100), text(liveActivity.state, 100)].filter(Boolean).join(" · ");
        if (description) { const note = document.createElement("p"); note.className = "iwtxz-discord-live-note"; note.textContent = description; body.append(note); }
        const source = document.createElement("p"); source.className = "iwtxz-discord-live-note"; source.textContent = "Автоматически из Discord"; body.append(source);
        row.append(body); widget.append(heading,row); panel.append(widget); return true;
      }
      let populated = false;
      if (detailsTab === "board") {
        populated = addLiveGame() || populated;
        populated = addGames("Любимая игра", settings.discordFavoriteGame, 1, false) || populated;
        populated = addGames("Текущие игры", settings.discordGames, 5, false) || populated;
        populated = addGames("Мои любимые игры", settings.discordFavoriteGames, 20, true) || populated;
      } else if (detailsTab === "wishlist") populated = addGames("Игры в вишлисте", settings.discordWishlist, 20, true);
      else {
        populated = addLiveGame() || populated;
        const activity = [liveGame ? "" : nodes.discordActivity?.textContent || "", text(settings.discordActivityNote, 500)].filter(Boolean);
        for (const item of activity) {
          const paragraph = document.createElement("p"); paragraph.className = "iwtxz-discord-widget iwtxz-discord-details-activity"; paragraph.textContent = item; panel.append(paragraph);
        }
        populated = activity.length > 0 || populated;
      }
      if (!populated) {
        const empty = document.createElement("p"); empty.className = "iwtxz-discord-details-empty";
        empty.textContent = detailsTab === "board" ? "Игры пока не добавлены." : detailsTab === "activity" ? "Активности пока нет." : "Вишлист пока пуст.";
        panel.append(empty);
      }
      get(".iwtxz-discord-details-copy").hidden = !username;
    }
    // Authored profile pages can remain cached across deployments.
    function loadAddon(base, globalName, assign) {
      if(!document.head)return;
      if(!document.querySelector(`link[href*="${base}.css"]`)){
        const style=document.createElement('link');style.rel='stylesheet';style.href=`/${base}.css${sceneVersion}`;document.head.append(style);
      }
      const script=document.createElement('script');script.src=`/${base}.js${sceneVersion}`;
      script.onload=()=>{if(!disposed){const addon=window[globalName]?.create();assign(addon);addon?.apply(settings);}};
      document.head.append(script);
    }
    if(!profileLayout)loadAddon('profile-layout','IwtxzProfileLayout',addon=>{profileLayout=addon;});
    if(!window.IwtxzAvatarDecorations&&document.head){
      const script=document.createElement('script');script.src='/profile-decorations.js'+sceneVersion;script.onload=()=>{if(!disposed)drawDiscord(lastSnapshot);};document.head.append(script);
    }
    if(!window.IwtxzDiscordBadges&&document.head){
      const existing=document.querySelector?.('script[src*="discord-badges.js"]');
      if(existing)existing.addEventListener?.('load',()=>{if(!disposed)drawDiscord(lastSnapshot);},{once:true});
      else{const script=document.createElement('script');script.src='/discord-badges.js'+sceneVersion;script.onload=()=>{if(!disposed)drawDiscord(lastSnapshot);};document.head.append(script);}
    }
    if(!window.IwtxzBadgeOverflow&&document.head){
      if(!document.querySelector('link[href*="profile-badge-overflow.css"]')){
        const style=document.createElement('link');style.rel='stylesheet';style.href='/profile-badge-overflow.css'+sceneVersion;document.head.append(style);
      }
      const existing=document.querySelector('script[src*="profile-badge-overflow.js"]');
      const ready=()=>{if(!disposed)drawDiscord(lastSnapshot);};
      if(existing)existing.addEventListener?.('load',ready,{once:true});
      else{const script=document.createElement('script');script.src='/profile-badge-overflow.js'+sceneVersion;script.onload=ready;document.head.append(script);}
    }
    const motion=window.matchMedia?.('not all');
    const updateMotion=()=>drawDiscord(lastSnapshot);
    motion?.addEventListener?.('change',updateMotion);
    if (!scene && document.head) {
      if (!document.querySelector('link[href*="profile-scene.css"]')) {
        const style=document.createElement('link');style.rel='stylesheet';style.href='/profile-scene.css'+sceneVersion;document.head.append(style);
      }
      const script=document.createElement('script');script.src='/profile-scene.js'+sceneVersion;
      script.onload=()=>{if(!disposed){scene=window.IwtxzProfileScene?.create();scene?.apply(settings);}};
      document.head.append(script);
    }

    function notify(state, updatedAt) {
      snapshotState = state;
      if (window.parent !== window) window.parent.postMessage({ type: "iwtxz-discord-status", userId: requestedUser, state, updatedAt }, location.origin);
    }
    function notifyFont(state, source) {
      if (window.parent !== window) window.parent.postMessage({ type: "iwtxz-font-status", state, source: typeof source === "string" ? source : "" }, location.origin);
    }
    function font(site) {
      const source = site.font === "custom" ? asset(site.customFont, true) : "";
      const key = `${site.font || "minecraft"}:${source}`;
      if (key === fontKey) {
        const family = loadedFontFamily || (site.font === "system" ? system : minecraft);
        document.documentElement.style.setProperty("--profile-font", family);
        document.body.style.fontFamily = family;
        return;
      }
      fontKey = key;
      initialFontRequest=null;
      const serial = ++fontSerial;
      if (loadedFont) document.fonts?.delete(loadedFont);
      loadedFont = null;
      loadedFontFamily = "";
      const fallback = site.font === "system" ? system : minecraft;
      document.documentElement.style.setProperty("--profile-font", fallback);
      document.body.style.fontFamily = fallback;
      if (site.font !== "custom") { notifyFont("disabled", site.customFont); return; }
      if (!source || typeof FontFace !== "function") { notifyFont("unavailable", site.customFont); return; }
      notifyFont("loading", site.customFont);
      const family = `IwtxzCustom${serial}`;
      const face = new FontFace(family, `url(${JSON.stringify(source)})`, { display: "swap" });
      initialFontRequest=face.load().then(loaded => {
        if (disposed || serial !== fontSerial) return;
        document.fonts.add(loaded);
        loadedFont = loaded;
        loadedFontFamily = `"${family}", ${minecraft}`;
        document.documentElement.style.setProperty("--profile-font", loadedFontFamily);
        document.body.style.fontFamily = loadedFontFamily;
        notifyFont("ready", site.customFont);
        nodes.onFontReady?.();
      }).catch(() => {
        if (!disposed && serial === fontSerial && window.parent !== window) {
          notifyFont("unavailable", site.customFont);
        }
      });
    }
    function drawDiscord(data) {
      const matching = settings.discordSync === true && Boolean(requestedUser) && data?.id === requestedUser && data.guildId === discordGuildId;
      const fresh = matching && typeof data.updatedAt === "number" && Date.now() - data.updatedAt < 86_400_000 && data.updatedAt < Date.now() + 300_000;
      const valid = fresh && data.member === true;
      const profile = valid ? data : null;
      detailsProfile = profile;
      const availableBadges = [];
      const availableIds = new Set();
      for (const item of profile && Array.isArray(profile.badges) ? profile.badges.slice(0, 100) : []) {
        const definition = item && discordBadgeDefinition(item.id);
        if (!definition || availableIds.has(item.id)) continue;
        availableIds.add(item.id);
        availableBadges.push({ id: item.id, label: text(item.label || definition.label, 100) || item.id });
      }
      if (window.parent !== window) {
        const state = settings.discordSync !== true ? 'disabled' : !requestedUser ? 'waiting' : profile ? 'ready' : fresh && data.member === false ? 'not-member' : snapshotState === 'unavailable' ? 'unavailable' : 'waiting';
        window.parent.postMessage({ type: 'iwtxz-discord-badges', userId: requestedUser || text(settings.discordUserId, 20), state, badges: availableBadges }, location.origin);
      }
      window.IwtxzProfileFeatures?.applyAvatarDecoration(nodes.avatar, settings.avatarDecoration, profile?.avatarDecoration);
      if (window.parent !== window) window.parent.postMessage({type:"iwtxz-discord-decoration",userId:requestedUser,decoration:profile?.avatarDecoration||null,ready:Boolean(profile)},location.origin);
      const copyName = text(profile?.username || settings.discord, 60);
      detailsUsername = copyName;
      const displayName = text(profile?.displayName || copyName, 80);
      const chosenBadges=[];
      const chosenIds=new Set();
      for(const id of Array.isArray(settings.discordBadges)?settings.discordBadges:[]){
        const definition=discordBadgeDefinition(id);
        if(!definition||chosenIds.has(id))continue;
        chosenIds.add(id);chosenBadges.push(definition);
        if(chosenBadges.length===32)break;
      }
      const enabled = Boolean(copyName || (settings.discordSync && requestedUser) || (settings.discordShowBadges!==false&&chosenBadges.length));
      if (nodes.discordName) {
        const name = displayName || "Discord";
        const visibleName=displayDiscordName(name);
        if(nodes.discordName.textContent!==visibleName)nodes.discordName.textContent = visibleName;
        nodes.discordName.title = name;
      }
      if (nodes.discordCard) {
        nodes.discordCard.hidden = settings.showDiscord === false || !enabled;
        nodes.discordCard.style.display = nodes.discordCard.hidden ? "none" : "";
        nodes.discordCard.dataset.copyHint=String(Boolean(copyName)&&settings.discordShowCopyHint!==false);
        nodes.discordCard.dataset.details=String(settings.discordDetails === true);
        const copyNote = nodes.discordCard.querySelector?.(".discord-copy-note");
        if (copyNote) copyNote.textContent = settings.discordDetails === true ? "Discord · нажми, чтобы открыть профиль" : "Discord · нажми, чтобы скопировать";
        nodes.discordCard.setAttribute("aria-label", copyName ? `Скопировать Discord: ${copyName}` : "Discord");
        if (nodes.discordCard.hasAttribute("data-discord-copy")) nodes.discordCard.dataset.discordCopy = copyName;
      }
      if (nodes.socialDiscord) {
        nodes.socialDiscord.hidden = !copyName;
        nodes.socialDiscord.style.display = copyName ? "" : "none";
        if (nodes.socialDiscord.hasAttribute("data-discord-copy")) nodes.socialDiscord.dataset.discordCopy = copyName;
      }
      const avatar = settings.discordUseAvatar !== false && profile ? discordAvatar(profile.avatarUrl) || asset(settings.avatar) : asset(settings.avatar);
      if (nodes.discordAvatar) {
        if (avatar) { if(nodes.discordAvatar.src!==avatar)nodes.discordAvatar.src = avatar; }
        else nodes.discordAvatar.removeAttribute("src");
        nodes.discordAvatar.hidden = !avatar;
        const wrap = nodes.discordAvatar.closest(".discord-card-media, .discord-avatar-wrap");
        if (wrap) { wrap.hidden = !avatar; wrap.style.display = avatar ? "" : "none"; }
      }
      if (nodes.discordPresence) {
        nodes.discordPresence.hidden = !profile;
        nodes.discordPresence.dataset.presence = ["online", "idle", "dnd", "offline"].includes(profile?.status) ? profile.status : "offline";
        const presenceLabel = { online: "В сети", idle: "Неактивен", dnd: "Не беспокоить", offline: "Не в сети" }[nodes.discordPresence.dataset.presence];
        nodes.discordPresence.setAttribute("aria-label", presenceLabel);
        nodes.discordPresence.title = presenceLabel;
        if (profile && nodes.discordCard) nodes.discordCard.setAttribute("aria-label", `${copyName ? `Скопировать Discord: ${copyName}` : "Discord"} · ${presenceLabel}`);
      }
      const statusText = settings.discordShowStatus !== false && profile ? text(profile.statusText, 240) : "";
      if (nodes.discordStatus) { if(nodes.discordStatus.textContent!==statusText)nodes.discordStatus.textContent = statusText; nodes.discordStatus.hidden = !statusText; nodes.discordStatus.style.display = statusText ? "" : "none"; }
      const activity = settings.discordShowActivity !== false && profile?.activity;
      const activityText = activity ? [activity.type === 1 ? 'В эфире' : '', text(activity.name, 80), text(activity.details, 100), text(activity.state, 100)].filter(Boolean).join(" · ") : "";
      if (nodes.discordActivity) { if(nodes.discordActivity.textContent!==activityText)nodes.discordActivity.textContent = activityText; nodes.discordActivity.hidden = !activityText; }
      // Reuse the badge DOM during identical presence updates.
      const guild=profile?.primaryGuild;
      const badgesKey=JSON.stringify([settings.discordShowBadges!==false,settings.showDiscord!==false,
        settings.discordBadgeLimit,Boolean(window.IwtxzBadgeOverflow),guild?.guildId,guild?.badge,guild?.tag,
        chosenBadges.map(item=>[item.id,item.label,item.image])]);
      if (nodes.discordBadges && renderedDiscordBadges!==badgesKey) {
        renderedDiscordBadges=badgesKey;
        const content = [];
        let hasVisibleBadges = false;
        if (settings.discordShowBadges !== false) {
          const tag = profile ? primaryGuildTag(profile.primaryGuild) : null;
          const badgeNodes = chosenBadges.map(profileBadge);
          if (tag) content.push(tag);
          if (badgeNodes.length) {
            const strip = document.createElement("span");
            strip.className = "discord-badge-strip";
            if (window.IwtxzBadgeOverflow) {
              window.IwtxzBadgeOverflow.render(strip, badgeNodes, { owner: nodes.discordBadges, limit: settings.discordBadgeLimit });
            } else {
              const limit = Number.isInteger(settings.discordBadgeLimit) && settings.discordBadgeLimit >= 1 && settings.discordBadgeLimit <= 6 ? settings.discordBadgeLimit : 6;
              strip.append(...badgeNodes.slice(0, limit));
            }
            content.push(strip);
          } else {
            window.IwtxzBadgeOverflow?.dispose(nodes.discordBadges);
          }
          hasVisibleBadges = content.length > 0;
        }
        if (!hasVisibleBadges || settings.showDiscord === false) window.IwtxzBadgeOverflow?.dispose(nodes.discordBadges);
        nodes.discordBadges.replaceChildren(...content);
        nodes.discordBadges.hidden = !content.length;
        nodes.discordBadges.style.display = content.length ? "inline-flex" : "none";
      }
      nodes.onDiscordUsername?.(copyName);
      if (settings.discordDetails === true && nodes.discordCard) nodes.discordCard.setAttribute("aria-label", `Открыть профиль Discord: ${displayName || "Discord"}`);
      if (settings.discordDetails !== true && detailsDialog?.open) detailsDialog.close();
      updateDiscordDetails(profile);
    }
    async function refreshDiscord(userId) {
      const serial = ++fetchSerial;
      try {
        const data = await snapshot(userId);
        if (disposed || liveReady || liveBlocked || serial !== fetchSerial || requestedUser !== userId) return;
        lastSnapshot = data;
        const fresh = data && typeof data.updatedAt === "number" && Date.now() - data.updatedAt < 86_400_000 && data.updatedAt < Date.now() + 300_000;
        notify(data?.guildId === discordGuildId && data?.member === false ? "not-member" : data?.guildId === discordGuildId && data?.member === true && fresh ? "ready" : "waiting", data?.updatedAt);
        drawDiscord(data);
      } catch {
        if (!disposed && !liveReady && !liveBlocked && serial === fetchSerial && requestedUser === userId) { lastSnapshot = null; notify("unavailable"); drawDiscord(null); }
      }
    }
    function connectDiscordLive(userId) {
      liveStream?.close();
      liveStream = null;
      liveReady = false;
      liveBlocked = false;
      if (!userId || typeof window.EventSource !== "function" || !window.IWTXZ_BACKEND_CONFIG?.discordLiveUrl) return;
      let endpoint;
      try {
        endpoint = new URL(window.IWTXZ_BACKEND_CONFIG.discordLiveUrl);
        if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error("Invalid Discord live URL");
      } catch (error) { console.warn("Discord live URL is invalid:", error.message); return; }
      let stream;
      try { stream = new window.EventSource(`${endpoint.href.replace(/\/$/, "")}/discord/stream/${userId}`); }
      catch (error) { console.warn("Discord live connection failed:", error.message); return; }
      liveStream = stream;
      stream.addEventListener("profile", event => {
        if (disposed || stream !== liveStream || requestedUser !== userId) return;
        try {
          const data = JSON.parse(event.data);
          if (data?.id !== userId || data.guildId !== discordGuildId || data.member !== true ||
              !["online", "idle", "dnd", "offline"].includes(data.status) || !Number.isFinite(data.updatedAt)) throw new Error("Invalid live profile");
          liveReady = true;
          liveBlocked = false;
          ++fetchSerial;
          if (data.status === "offline" && data.statusText == null && lastSnapshot?.id === userId &&
              lastSnapshot.guildId === discordGuildId && lastSnapshot.member === true &&
              typeof lastSnapshot.updatedAt === "number" && Date.now() - lastSnapshot.updatedAt < 86_400_000 &&
              lastSnapshot.updatedAt < Date.now() + 300_000 && typeof lastSnapshot.statusText === "string") {
            data.statusText = lastSnapshot.statusText;
          }
          lastSnapshot = data;
          notify("ready", data.updatedAt);
          drawDiscord(data);
          if (data.status === "offline" && data.statusText == null) {
            void snapshot(userId).then(saved => {
              const fresh = saved?.id === userId && saved.guildId === discordGuildId && saved.member === true &&
                typeof saved.updatedAt === "number" && Date.now() - saved.updatedAt < 86_400_000 && saved.updatedAt < Date.now() + 300_000;
              if (!disposed && liveStream === stream && liveReady && requestedUser === userId && lastSnapshot === data &&
                  fresh && typeof saved.statusText === "string") {
                lastSnapshot = { ...data, statusText: saved.statusText };
                drawDiscord(lastSnapshot);
              }
            }).catch(error => console.warn("Discord saved status unavailable:", error.message));
          }
        } catch (error) { console.warn("Discord live update rejected:", error.message); }
      });
      const fallback = () => {
        if (disposed || stream !== liveStream || requestedUser !== userId || !liveReady) return;
        liveReady = false;
        void refreshDiscord(userId);
      };
      stream.addEventListener("unavailable", event => {
        if (disposed || stream !== liveStream || requestedUser !== userId) return;
        let reason;
        try { reason = JSON.parse(event.data).reason; }
        catch (error) { console.warn("Discord live state rejected:", error.message); fallback(); return; }
        if (reason === "membership" || reason === "disabled") {
          liveBlocked = true; liveReady = false; ++fetchSerial; lastSnapshot = null;
          notify(reason === "membership" ? "not-member" : "disabled"); drawDiscord(null);
        } else fallback();
      });
      stream.addEventListener("error", fallback);
    }
    function apply(site) {
      if (disposed) return;
      settings = site;
      const layout=document.querySelector?.('#profile, main.panel');
      if(layout){
        layout.style.zoom=String(clamp(site.profileScale,70,120,100)/100);
        layout.classList.toggle("iwtxz-discord-prominent", !site.objectPositions || Object.keys(site.objectPositions).length === 0);
      }
      scene?.apply(site);
      profileLayout?.apply(site);
      font(site);
      document.querySelectorAll?.('.profile-description,main.panel .tagline-text').forEach(element=>{
        const descriptionColor = /^#[0-9a-f]{6}$/i.test(site.descriptionColor || '') ? site.descriptionColor : '';
        element.style.color = descriptionColor;
        if (descriptionColor) element.style.setProperty('--description-color', descriptionColor);
        else element.style.removeProperty('--description-color');
        if(window.IwtxzProfileFeatures?.applyDescriptionStyle)window.IwtxzProfileFeatures.applyDescriptionStyle(element,site);
        else window.IwtxzProfileFeatures?.applyDescriptionAnimation(element,site.descriptionAnimation);
      });
      if (nodes.name) {
        nodes.name.style.setProperty('--nickname-size',`${clamp(site.nicknameSize,18,52,32)}px`);
        if(nodes.name.classList.contains('name-text')&&Number.isFinite(site.nicknameSize))nodes.name.style.fontSize=`${clamp(site.nicknameSize,18,52,32)}px`;
        const gradient = site.nicknameGradient === true;
        nodes.name.classList.toggle("iwtxz-gradient-name", gradient);
        const angle=clamp(site.nicknameGradientAngle, 0, 360, 90), start=color(site.nicknameGradientStart, "#ffffff"), end=color(site.nicknameGradientEnd, "#a1a1aa");
        nodes.name.style.setProperty("--nickname-gradient", `linear-gradient(${angle}deg, ${start}, ${end})`);
        nodes.name.style.setProperty("--nickname-gradient-flow", `linear-gradient(${angle}deg, ${start}, ${end}, ${start})`);
        window.IwtxzProfileFeatures?.applyGradientFlow?.(nodes.name, angle);
        window.IwtxzProfileFeatures?.applyNameAnimation(nodes.name, site.nicknameAnimation);
      }
      if (nodes.avatar) {
        let decoratedPreset = false;
        try { decoratedPreset = new URL(site.avatar, document.baseURI).pathname.endsWith("/img/mainavatar.gif"); } catch {}
        nodes.avatar.classList.toggle("iwtxz-round-avatar", !decoratedPreset);
        nodes.avatar.style.borderRadius = decoratedPreset ? "0" : "50%";
        if (nodes.avatar.tagName === "IMG") {
          nodes.avatar.style.objectFit = decoratedPreset || site.avatarFit === "contain" ? "contain" : "cover";
          nodes.avatar.style.objectPosition = "center";
        }
        else nodes.avatar.style.setProperty("background-size", decoratedPreset || site.avatarFit === "contain" ? "contain" : "cover", "important");
      }
      if (nodes.nicknameBadges) {
        const selected = Array.isArray(site.profileBadges) ? [...new Set(site.profileBadges)].filter(id => Object.hasOwn(decorations, id)).slice(0, 7) : [];
        nodes.nicknameBadges.replaceChildren(...selected.map(id => {
          const item=badge(`${decorations[id][0]} · украшение`, icon(decorations[id][1]), "decoration");
          const color=site.profileBadgeColors?.[id];
          if(/^#[a-f0-9]{6}$/i.test(color||''))item.style.setProperty('color',color,'important');
          return item;
        }));
        nodes.nicknameBadges.hidden = !selected.length;
      }
      if (nodes.discordCard) {
        nodes.discordCard.dataset.copyHint=String(site.discordShowCopyHint!==false);
        const card = nodes.discordCard;
        card.classList.add("iwtxz-discord-card");
        card.dataset.cardStyle = ["solid", "minimal"].includes(site.discordCardStyle) ? site.discordCardStyle : "glass";
        card.style.setProperty("--discord-color", color(site.discordCardColor, "#111111"));
        card.style.setProperty("--discord-opacity", `${clamp(site.discordCardOpacity, 0, 100, 65)}%`);
        card.style.setProperty("--discord-radius", `${clamp(site.discordCardRadius, 0, 32, 18)}px`);
      }
      if (nodes.player) {
        const compact = site.musicPlayerStyle === "compact";
        nodes.player.classList.toggle("iwtxz-player-compact", compact);
        nodes.player.classList.toggle("iwtxz-player-classic", !compact);
      }
      const userId = site.discordSync === true && /^\d{17,20}$/.test(site.discordUserId || "") ? site.discordUserId : "";
      if (userId !== requestedUser) {
        requestedUser = userId;
        connectDiscordLive(userId);
        lastSnapshot = null;
        ++fetchSerial;
        clearInterval(pollTimer);
        pollTimer = 0;
        initialDiscordRequest=null;
        if (userId) {
          notify("waiting");
          initialDiscordRequest=refreshDiscord(userId);
          pollTimer = setInterval(() => { if (!document.hidden) void refreshDiscord(requestedUser); }, 60_000);
        }
      }
      drawDiscord(lastSnapshot);
    }
    function dispose() {
      disposed = true;
      nodes.discordCard?.removeEventListener?.("click", openDiscordDetails, true);
      detailsDialog?.remove();
      liveStream?.close();
      window.IwtxzBadgeOverflow?.dispose(nodes.discordBadges);
      scene?.dispose();
      profileLayout?.dispose();
      motion?.removeEventListener?.('change',updateMotion);
      ++fetchSerial;
      ++fontSerial;
      clearInterval(pollTimer);
      if (loadedFont) document.fonts?.delete(loadedFont);
    }
    function prepareInitialLayout(){
      // Bound the initial wait; a failed external service must not block entry.
      const pending=[liveReady?null:initialDiscordRequest,initialFontRequest,
        document.fonts?.status==='loading'?document.fonts.ready:null].filter(Boolean);
      if(!pending.length)return null;
      let timeout;
      return Promise.race([Promise.allSettled(pending),new Promise(resolve=>{timeout=setTimeout(resolve,1500);})])
        .finally(()=>clearTimeout(timeout));
    }
    return Object.freeze({ apply, dispose, prepareInitialLayout, prepareLayout(){profileLayout?.prepare?.();} });
  }
  window.IwtxzProfileCustomization = Object.freeze({ createCustomizer });
})();
