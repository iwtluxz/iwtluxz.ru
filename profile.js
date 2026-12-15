(() => {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const isPreview = params.get("preview") === "1" && window.parent !== window;
  const reducedMotion = window.matchMedia("not all");
  const byId = (id) => document.getElementById(id);
  const audio = byId("profileAudio");
  const backgroundVideo = byId("backgroundVideo");
  const backgroundImage = byId("backgroundImage");
  const player = byId("musicPlayer");
  const ambient = window.IwtxzProfileFeatures?.createAmbient?.(audio, player);
  const seek = byId("musicSeek");
  const volume = byId("musicVolume");
  const volumeControl = volume.closest(".music-volume");
  player.after(volumeControl);
  const servicePlayer = window.IwtxzMusicServices?.createPlayer();
  const overlay = byId("entryOverlay");
  const entryButton = byId("entryButton");
  const pageMessage = byId("pageMessage");
  pageMessage.hidden = true;
  pageMessage.textContent = "";
  let currentSite = null;
  const playlistPlayer=window.IwtxzMusicPlaylist?.createPlayback({root:player,audio,
    canPlay:()=>Boolean(currentSite)&&entered&&!previewSuspended,
    onSelect(track,play){
      currentSite={...currentSite,music:assetUrl(track.url,"music"),musicTitle:track.title,musicCover:track.cover};
      applyMusicTrack(currentSite);
      if(play)void playMusic();else syncAudio();
    }
  });
  let referralOwner = "";
  function loadReferral(owner) {
    if (!owner || owner === referralOwner) return;
    referralOwner = owner;
    void window.IwtxzReferralDisplay?.render(owner);
  }
  let entered = isPreview;
  let previewSuspended = false;
  let toastTimer;
  let mediaKey = "iwtxz-profile-volume";
  let discordCopyName = "";
  let staticBackgroundSource = "";
  const customization = window.IwtxzProfileCustomization?.createCustomizer({
    name: byId("profileName"), avatar: byId("profileAvatar"), nicknameBadges: byId("profileBadges"),
    discordCard: byId("discordCard"), discordAvatar: byId("discordAvatar"), discordName: byId("discordName"),
    discordStatus: byId("discordStatus"), discordActivity: byId("discordActivity"), discordBadges: byId("discordBadges"),
    discordPresence: byId("discordPresence"), socialDiscord: byId("discordButton"), player,
    onDiscordUsername(value) { discordCopyName = value; }, onFontReady() { fitProfileName(); }
  });

  function fitProfileName() {
    const name = byId("profileName"), badges = byId("profileBadges");
    const width = byId("profile").clientWidth || window.innerWidth - 40;
    const side = badges.hidden ? 0 : Math.min(100, badges.scrollWidth);
    const available = Math.max(90, width - 2 * side - 20);
    name.style.fontSize = "";
    name.style.maxWidth = `${available}px`;
    const size = parseFloat(getComputedStyle(name).fontSize);
    if (name.scrollWidth > available) name.style.fontSize = `${Math.max(18, size * available / name.scrollWidth)}px`;
    name.classList.toggle("is-long-name", name.scrollWidth > available + 1);
  }
  if (typeof ResizeObserver === "function") new ResizeObserver(fitProfileName).observe(byId("profile"));
  document.fonts?.ready.then(fitProfileName);

  function text(value, limit = 240) {
    return typeof value === "string" ? value.slice(0, limit) : "";
  }

  function assetUrl(value, kind) {
    const candidate = text(value, 6_000_000).trim();
    if (!candidate) return "";
    if (isPreview && candidate.startsWith("blob:")) {
      try { return new URL(candidate).origin === window.location.origin ? candidate : ""; } catch { return ""; }
    }
    if (isPreview && /^data:(?:image\/(?:png|jpeg|gif|webp|avif)|audio\/(?:mpeg|mp3|ogg|wav|x-wav|webm|mp4)|video\/(?:mp4|webm));base64,[A-Za-z0-9+/=]+$/.test(candidate)) {
      return candidate;
    }
    try {
      const url = new URL(candidate, document.baseURI);
      if (url.username || url.password) return "";
      if (url.protocol === "https:") return url.href;
      if (url.origin !== window.location.origin) return "";
      if (!["http:", "https:"].includes(url.protocol)) return "";
      if (!/^\/(?:img|sound)\//.test(url.pathname) && !/^\/api\/builder\/assets\/file\/[a-z0-9_-]+\/[a-zA-Z0-9_-]+$/.test(url.pathname)) return "";
      return url.pathname + url.search;
    } catch {
      return "";
    }
  }

  function socialUrl(value) {
    try {
      const url = new URL(text(value, 500));
      return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
    } catch {
      return "";
    }
  }

  function formatTime(value) {
    if (!Number.isFinite(value) || value < 0) return "0:00";
    return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
  }

  function syncAudio() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const playing = !audio.paused && !audio.ended;
    byId("musicCurrent").textContent = formatTime(current);
    byId("musicDuration").textContent = formatTime(duration);
    seek.disabled = duration <= 0;
    seek.value = duration > 0 ? String(Math.min(current / duration * 100, 100)) : "0";
    seek.style.setProperty("--range-fill", `${seek.value}%`);
    seek.setAttribute("aria-valuetext", `${formatTime(current)} из ${formatTime(duration)}`);
    player.classList.toggle("is-playing", playing);
    byId("musicToggle").setAttribute("aria-pressed", String(playing));
    byId("musicToggle").setAttribute("aria-label", playing ? "Приостановить музыку" : "Включить музыку");
  }

  function syncVolume() {
    const percent = Math.round(audio.volume * 100);
    volume.value = String(percent);
    volume.style.setProperty("--range-fill", `${percent}%`);
    volume.setAttribute("aria-valuetext", `${percent}%`);
  }

  function restoreVolume(owner) {
    mediaKey = `iwtxz-profile-${owner || "preview"}-volume`;
    let stored = null;
    try { stored = window.localStorage.getItem(mediaKey); } catch {}
    const amount = stored === null || stored.trim() === "" ? 0.45 : Number(stored);
    audio.volume = Number.isFinite(amount) ? Math.max(0, Math.min(amount, 1)) : 0.45;
    syncVolume();
  }

  function showToast(message) {
    byId("copyToast").textContent = message;
    byId("copyToast").classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => byId("copyToast").classList.remove("is-visible"), 1800);
  }

  async function copyDiscord() {
    const discord = discordCopyName || currentSite?.discord;
    if (!discord) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(discord);
      } else {
        const field = document.createElement("textarea");
        field.value = discord;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("copy unavailable");
      }
      showToast("Имя Discord скопировано");
    } catch {
      showToast(`Discord: ${discord}`);
    }
  }

  async function playMusic() {
    if (!currentSite?.music) return;
    if (window.IwtxzMusicServices?.source(currentSite.music)) return;
    const errorLabel = byId("musicError");
    try {
      await audio.play();
      errorLabel.hidden = true;
    } catch {
      errorLabel.textContent = "Не удалось включить трек. Попробуй нажать воспроизведение ещё раз.";
      errorLabel.hidden = false;
    }
    syncAudio();
  }

  function enter() {
    if (!currentSite || entered || document.body.classList.contains('is-loading')) return;
    entered = true;
    document.body.classList.add("is-entered");
    customization?.prepareLayout?.();
    overlay.classList.add("is-hidden");
    if (overlay.contains(document.activeElement)) {
      byId("profileName").tabIndex = -1;
      byId("profileName").focus({ preventScroll: true });
    }
    overlay.setAttribute("aria-hidden", "true");
    if (currentSite.music) void playMusic();
    applyBackground(currentSite);
  }

  function applyBackground(site) {
    const url = assetUrl(site.background, "background");
    const video = site.backgroundType === "video";
    if (url && video) {
      backgroundImage.style.backgroundImage = "none";
      if (backgroundVideo.getAttribute("src") !== url) {
        backgroundVideo.pause();
        staticBackgroundSource = "";
        backgroundVideo.src = url;
        backgroundVideo.load();
      }
      // Reduced motion pauses the background; it must not remove the chosen image.
      backgroundVideo.hidden = false;
      if (!reducedMotion.matches && entered && !previewSuspended && !document.hidden) void backgroundVideo.play().catch(() => {});
      else {
        backgroundVideo.pause();
        if (reducedMotion.matches) prepareStaticBackground();
      }
    } else {
      backgroundVideo.pause();
      backgroundVideo.hidden = true;
      if (backgroundVideo.hasAttribute("src")) {
        backgroundVideo.removeAttribute("src");
        backgroundVideo.load();
      }
      backgroundImage.style.backgroundImage = url ? `url(${JSON.stringify(url)})` : "none";
    }
  }

  // Resume only when the page itself expects video playback. Never reload
  // a healthy stream or discard buffered data during ordinary buffering.
  let previousTime=-1, stalledSince=0, lastRecovery=-Infinity;
  function recoverBackground(){
    if(!entered || previewSuspended || document.hidden || reducedMotion.matches ||
       backgroundVideo.hidden || currentSite?.backgroundType!=='video'){
      stalledSince=0;previousTime=-1;return;
    }
    const now=performance.now();
    if(previousTime!==backgroundVideo.currentTime){
      previousTime=backgroundVideo.currentTime;stalledSince=now;
    }
    if(backgroundVideo.paused&&!backgroundVideo.error)void backgroundVideo.play().catch(()=>{});
    if(now-stalledSince<6000 || now-lastRecovery<30000)return;
    lastRecovery=now;
    if(backgroundVideo.error || backgroundVideo.readyState<2){
      backgroundVideo.load();
    }else if(backgroundVideo.buffered.length && Number.isFinite(backgroundVideo.duration)){
      try{backgroundVideo.currentTime=(previousTime+.05)%backgroundVideo.duration;}catch{}
    }
    void backgroundVideo.play().catch(()=>{});
  }
  window.setInterval(recoverBackground,2000);
  window.addEventListener('pageshow',recoverBackground);
  backgroundVideo.addEventListener('canplay',recoverBackground);

  function prepareStaticBackground() {
    if (!reducedMotion.matches || currentSite?.backgroundType !== "video" || backgroundVideo.hidden) return;
    backgroundVideo.pause();
    if (backgroundVideo.readyState < 1) return;
    const source = backgroundVideo.currentSrc || backgroundVideo.getAttribute("src");
    if (!source || staticBackgroundSource === source) return;
    // A seek asks the browser to decode a real frame even when autoplay is disabled.
    // Keep an already displayed frame when the preference changes during playback.
    if (backgroundVideo.currentTime < .04 && Number.isFinite(backgroundVideo.duration) && backgroundVideo.duration > 0) {
      try { backgroundVideo.currentTime = Math.min(.12, backgroundVideo.duration / 2); } catch {}
    }
    staticBackgroundSource = source;
  }

  backgroundVideo.addEventListener("loadedmetadata", prepareStaticBackground);
  backgroundVideo.addEventListener("loadeddata", prepareStaticBackground);
  backgroundVideo.addEventListener("seeked", () => { if (reducedMotion.matches) backgroundVideo.pause(); });

  function setLink(id, value) {
    const link = byId(id);
    const url = socialUrl(value);
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute("href");
  }

  function applyMusicTrack(site){
    const isService=Boolean(window.IwtxzMusicServices?.source(site.music));
    const corsChanged=ambient?.configure(site,site.music,isService);
    const sourceChanged=corsChanged||(audio.getAttribute("src")||"")!==(isService?"":site.music);
    byId("musicTitle").textContent = site.musicTitle;
    byId("musicTitle").title=site.musicTitle;
    const cover = assetUrl(site.musicCover, "musicCover");
    byId("musicCover").hidden = !cover;
    player.classList.toggle("no-cover", !cover);
    if (cover) { if(byId("musicCover").getAttribute("src")!==cover)byId("musicCover").src = cover; }
    else byId("musicCover").removeAttribute("src");
    const embedded = servicePlayer?.apply(site.music, site.musicTitle);
    player.hidden = !site.music || embedded;
    volumeControl.hidden = !site.music || embedded;
    document.body.classList.toggle("no-music", !site.music);
    audio.loop = site.musicLoop !== false && (playlistPlayer?.count()||0)<=1;
    if (sourceChanged) {
      audio.pause();
      if (site.music && !embedded) audio.src = site.music;
      else audio.removeAttribute("src");
      audio.load();
      byId("musicError").hidden = true;
    }
  }

  function prepareInitialMedia(site) {
    const pending = [];
    function waitForImage(img) {
      if (!img || !img.getAttribute("src") || img.hidden) return;
      if (typeof img.decode === "function") pending.push(img.decode().catch(() => {}));
      else if (!img.complete) pending.push(new Promise(resolve => {
        img.addEventListener("load", resolve, {once:true});
        img.addEventListener("error", resolve, {once:true});
      }));
    }
    waitForImage(byId("profileAvatar"));
    // The player has a reserved cover slot. Slow artwork can finish after reveal.
    const url = assetUrl(site.background, "background");
    if (url && site.backgroundType === "video") {
      if (backgroundVideo.readyState < 2 && !backgroundVideo.error) {
        pending.push(new Promise(resolve => {
          backgroundVideo.addEventListener("loadeddata", resolve, {once:true});
          backgroundVideo.addEventListener("error", resolve, {once:true});
          backgroundVideo.preload = "auto";
        }));
      }
    } else if (url) {
      const img = new Image();
      img.src = url;
      waitForImage(img);
    }
    if (document.fonts?.status === "loading") pending.push(document.fonts.ready);
    return Promise.allSettled(pending);
  }

  function applySite(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return;
    const site = {
      ...input,
      owner: text(input.owner || input.id, 32),
      title: text(input.title, 80),
      nickname: text(input.nickname, 40) || "nickname",
      description: text(input.description, 500),
      discord: text(input.discord, 60),
      musicTitle: text(input.musicTitle, 100) || "sound",
      music: assetUrl(input.music, "music")
    };
    const firstRender = !currentSite;
    const queued=playlistPlayer?.configure(site);
    if(queued){site.music=assetUrl(queued.url,"music");site.musicTitle=queued.title;site.musicCover=queued.cover;}
    const ownerChanged = currentSite?.owner !== site.owner;
    currentSite = site;
    if (ownerChanged) loadReferral(site.owner);
    document.title = `${site.title || site.nickname} | iwtxz`;
    document.documentElement.style.setProperty("--accent", /^#[0-9a-f]{6}$/i.test(site.accentColor) ? site.accentColor : "#f5f5f7");
    const avatarSize = Number(site.avatarSize);
    document.documentElement.style.setProperty("--avatar-size", `${Number.isFinite(avatarSize) ? Math.min(220, Math.max(80, avatarSize)) : 150}px`);
    const dim = Number(site.backgroundDim);
    document.documentElement.style.setProperty("--background-dim", String(Number.isFinite(dim) ? Math.min(85, Math.max(0, dim)) / 100 : 0.58));
    document.documentElement.style.setProperty("--profile-font", site.font === "system" ? '"Trebuchet MS", "Segoe UI", sans-serif' : '"Minecraft", "Trebuchet MS", "Segoe UI", sans-serif');
    byId("profileName").textContent = site.nickname;
    byId("profileDescription").textContent = site.description;
    const avatar = assetUrl(site.avatar, "avatar");
    byId("profileAvatar").hidden = !avatar;
    byId("discordAvatar").hidden = !avatar;
    if (avatar) {
      for(const id of ["profileAvatar","discordAvatar"])if(byId(id).getAttribute("src")!==avatar)byId(id).src=avatar;
    } else {
      byId("profileAvatar").removeAttribute("src");
      byId("discordAvatar").removeAttribute("src");
    }
    byId("profileAvatar").alt = `Аватар ${site.nickname}`;
    byId("discordName").textContent = site.discord;
    byId("discordButton").hidden = !site.discord;
    byId("discordButton").setAttribute("aria-label", `Скопировать Discord: ${site.discord}`);
    byId("discordCard").hidden = !site.discord || site.showDiscord === false;
    byId("discordCard").setAttribute("aria-label", `Скопировать Discord: ${site.discord}`);
    setLink("telegramLink", site.telegram);
    setLink("steamLink", site.steam);
    window.IwtxzProfileFeatures?.renderSocials(document.querySelector(".profile-socials"), site);
    customization?.apply(site);
    const frame=byId('profileAvatar').closest('.profile-avatar-frame');
    const developer=site.owner==='iwtlu';
    const uid=String(site.profileUid||'');
    frame?.querySelector('.profile-identity-tip')?.remove();
    if(frame && (developer || /^[1-9]\d*$/.test(uid))) {
      const tip=document.createElement('span');
      tip.className='profile-identity-tip';
      tip.dataset.kind=developer?'developer':'uid';
      tip.textContent=developer?'Активный разработчик':'UID: #'+uid;
      if(developer){
        const icon=document.createElement('img');
        icon.src='img/curomi.gif';icon.alt='';tip.append(icon);
      }
      frame.tabIndex=0;
      frame.append(tip);
    }
    window.IwtxzProfileFeatures?.showProfileViews(site, { preview: isPreview });
    fitProfileName();
    applyMusicTrack(site);
    if (ownerChanged) restoreVolume(site.owner);
    applyBackground(site);
    entryButton.textContent = text(site.entryText, 80) || "click to enter…";
    byId("profile").hidden = false;
    const finishInitialRender=()=>{
      if (isPreview || params.get("demo") === "1") {
        entered = true;
        document.body.classList.add("is-entered");
        overlay.hidden = true;
      } else {
        overlay.hidden = false;
      }
      try{customization?.prepareLayout?.();}
      catch(error){console.warn("Initial profile layout:",error);}
      finally{
        pageMessage.hidden = true;
        document.body.classList.remove("is-loading");
      }
      if (!isPreview && window.parent !== window) {
        window.parent.postMessage({ type: "iwtxz-public-profile-ready", title: document.title }, location.origin);
      }
    };
    if(firstRender){
      const ready=customization?.prepareInitialLayout?.();
      if (isPreview) {
        if (ready) void ready.then(finishInitialRender,finishInitialRender);
        else finishInitialRender();
      } else {
        let timer;
        const deadline = new Promise(resolve => {timer = setTimeout(resolve, 1500);});
        void Promise.race([Promise.allSettled([ready, prepareInitialMedia(site)]), deadline])
          .finally(() => clearTimeout(timer)).then(finishInitialRender, finishInitialRender);
      }
    }
    syncAudio();
  }

  byId("discordButton").addEventListener("click", copyDiscord);
  byId("discordCard").addEventListener("click", copyDiscord);
  entryButton.addEventListener("click", enter);
  overlay.addEventListener("click", enter);
  window.addEventListener("keydown", (event) => {
    if (!entered && currentSite && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      enter();
    }
  });
  byId("musicToggle").addEventListener("click", () => {
    if (audio.paused) void playMusic();
    else audio.pause();
  });
  seek.addEventListener("input", () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    audio.currentTime = Math.max(0, Math.min(1, Number(seek.value) / 100)) * audio.duration;
    syncAudio();
  });
  volume.addEventListener("input", () => {
    audio.volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
    try { window.localStorage.setItem(mediaKey, String(audio.volume)); } catch {}
    syncVolume();
  });
  for (const event of ["play", "pause", "ended", "timeupdate", "loadedmetadata", "durationchange", "emptied", "seeked"]) audio.addEventListener(event, syncAudio);
  audio.addEventListener("error", () => {
    if (!currentSite?.music || window.IwtxzMusicServices?.source(currentSite.music)) return;
    byId("musicError").textContent = "Трек недоступен. Владелец страницы может заменить файл в настройках.";
    byId("musicError").hidden = false;
    syncAudio();
  });
  byId("profileAvatar").addEventListener("error", (event) => {
    event.currentTarget.hidden = true;
  });
  byId("discordAvatar").addEventListener("error", (event) => { event.currentTarget.hidden = true; });
  byId("musicCover").addEventListener("error", (event) => {
    event.currentTarget.hidden = true;
    player.classList.add("no-cover");
  });
  reducedMotion.addEventListener("change", () => { if (currentSite) applyBackground(currentSite); });
  window.addEventListener("pagehide", () => { audio.pause(); backgroundVideo.pause(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) backgroundVideo.pause();
    else if (currentSite) applyBackground(currentSite);
  });

  if (isPreview) {
    document.body.classList.add("is-preview", "is-entered");
    pageMessage.textContent = "Настрой свою страницу в редакторе";
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent || event.origin !== window.location.origin) return;
      if (event.data?.type === "iwtxz-referral-preview") {
        window.IwtxzReferralDisplay?.preview(event.data.badges);
        return;
      }
      if(event.data?.type==='iwtxz-preview-visibility'){
        previewSuspended=event.data.visible===false;
        document.body.classList.toggle('is-preview-paused',previewSuspended);
        window.dispatchEvent(new CustomEvent('iwtxz-preview-visibility',{detail:!previewSuspended}));
        if(previewSuspended){backgroundVideo.pause();audio.pause();}
        else if(currentSite)applyBackground(currentSite);
        return;
      }
      if (event.data?.type !== "iwtxz-profile-preview") return;
      applySite(event.data.site);
    });
    window.parent.postMessage({ type: "iwtxz-profile-ready" }, window.location.origin);
  } else {
    const generatedUsername = document.querySelector('meta[name="iwtxz-profile"]')?.content;
    const routeUsername = window.IwtxzProfileLinks?.usernameFromPath(location.pathname);
    const selectedUsername = params.get("u") || generatedUsername || routeUsername || "";
    const username = /^[a-z0-9][a-z0-9_-]{2,31}$/i.test(selectedUsername) ? selectedUsername.toLowerCase() : "";
    if (!username) {
      document.body.classList.remove("is-loading");
      pageMessage.hidden = false;
      pageMessage.textContent = "Профиль не выбран. Открой свою страницу из личного кабинета.";
      return;
    }
    loadReferral(username);
    const loadProfile = window.IwtxzBackend?.isConfigured()
      ? window.IwtxzBackend.request(`/api/builder/profile/${encodeURIComponent(username)}`)
      : ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
        ? fetch(`/api/builder/profile/${encodeURIComponent(username)}`, { credentials: "same-origin", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          const error = new Error(response.status === 404 ? "Страница пока не опубликована или не существует." : "Не удалось загрузить страницу. Попробуй позже.");
          throw error;
        }
        return response.json();
      })
        : Promise.reject(new Error("Сервер профилей ещё не подключён владельцем сайта."));
    loadProfile
      .then((data) => {
        if (!data.site) throw new Error("Страница пока не опубликована.");
        applySite(data.site);
      })
      .catch((error) => {
        document.body.classList.remove("is-loading");
        pageMessage.hidden = false;
        pageMessage.textContent = error.message || "Не удалось загрузить страницу.";
        const retry=document.createElement('button');retry.type='button';retry.className='profile-retry';retry.textContent='Повторить загрузку';
        retry.addEventListener('click',()=>{const fresh=new URL(location.href);fresh.searchParams.set('_reload',Date.now());location.replace(fresh.href);});
        pageMessage.append(document.createElement('br'),retry);
      });
  }
})();
