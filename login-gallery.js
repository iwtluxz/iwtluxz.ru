(() => {
  "use strict";
  const root = document.getElementById("loginGallery");
  if (!root) return;
  const rows = root.querySelector("[data-gallery-rows]");
  const button = root.querySelector("[data-gallery-motion]");

  const safeImage = (value) => {
    if (typeof value !== "string" || !value) return "";
    if (/^https:\/\//i.test(value)) return value;
    return /^(?![a-z][a-z0-9+.-]*:|\/\/)[\w./%?&=#-]+$/i.test(value) ? value : "";
  };
  const safeColor = (value, fallback) => (/^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback);
  const isVideo = (url) => /\.(?:mp4|webm)(?:[?#]|$)/i.test(url);
  const pendingVideos = new Set();
  let activeLoads = 0;
  const maxLoads = 3;
  function pumpVideos() {
    while (activeLoads < maxLoads && pendingVideos.size) {
      const cover = pendingVideos.values().next().value;
      pendingVideos.delete(cover);
      if (cover.isConnected && cover.dataset.visible === "true" && !document.hidden && document.body.classList.contains("auth-locked")) showVideo(cover);
    }
  }
  function showVideo(cover) {
    if (cover.querySelector("video")) return;
    activeLoads += 1;
    const video = document.createElement("video");
    video.className = "gallery-cover-video";
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.loop = true;
    video.preload = "auto";
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      activeLoads -= 1; pumpVideos();
    };
    const timer = setTimeout(finish, 8000);
    video.addEventListener("loadeddata", finish, {once:true});
    video.addEventListener("error", finish, {once:true});
    video.addEventListener("emptied", finish, {once:true});
    video.src = cover.dataset.video;
    cover.prepend(video);
    const playback = video.play();
    playback?.catch?.(() => {});
  }
  function showImage(cover) {
    const background = safeImage(cover.dataset.background);
    if (!background || cover.dataset.backgroundLoaded === "true") return;
    cover.style.backgroundImage = 'url("' + background.replace(/["\\]/g, "") + '")';
    cover.dataset.backgroundLoaded = "true";
  }
  const mediaObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const cover = entry.target;
      cover.dataset.visible = String(entry.isIntersecting);
      if (entry.isIntersecting) {
        if (cover.dataset.video) {
          const video = cover.querySelector("video");
          if (video) { if (!document.hidden && document.body.classList.contains("auth-locked")) video.play()?.catch?.(() => {}); }
          else pendingVideos.add(cover);
        } else { showImage(cover); mediaObserver.unobserve(cover); }
      } else {
        pendingVideos.delete(cover);
        const video = cover.querySelector("video");
        if (video) {
          video.pause();
          // Keep the buffered video briefly to avoid reloading at every animated edge.
          setTimeout(() => {
            if (cover.dataset.visible === "true" || !video.isConnected) return;
            video.removeAttribute("src"); video.load(); video.remove();
          }, 12000);
        }
      }
      pumpVideos();
    }
  }, { rootMargin: "80px" }) : null;

  function card(profile) {
    const link = document.createElement("a");
    link.className = "gallery-card";
    link.href = profile.publicUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const accent = safeColor(profile.accent, "#f5f5f7");
    link.style.setProperty("--card-accent", accent);
    const background = safeImage(profile.background);
    const cover = document.createElement("span");
    cover.className = "gallery-cover";
    if (background && (profile.backgroundType === "video" || isVideo(background))) cover.dataset.video = background;
    else if (background) cover.dataset.background = background;
    const avatar = document.createElement("img");
    avatar.className = "gallery-avatar";
    avatar.alt = "";
    avatar.decoding = "async";
    avatar.loading = "lazy";
    avatar.fetchPriority = "auto";
    avatar.src = safeImage(profile.avatar) || "img/tree.png";
    avatar.addEventListener("error", () => { avatar.src = "img/tree.png"; }, { once: true });
    const name = document.createElement("strong");
    name.className = "gallery-name";
    name.textContent = (profile.nickname || profile.username).slice(0, 40);
    if (profile.gradient === "true") {
      name.classList.add("gradient");
      name.style.setProperty("--g1", safeColor(profile.gradientStart, "#ffffff"));
      name.style.setProperty("--g2", safeColor(profile.gradientEnd, accent));
    }
    const handle = document.createElement("span");
    handle.className = "gallery-handle";
    handle.textContent = `@${profile.username}`;
    const about = document.createElement("span");
    about.className = "gallery-about";
    about.textContent = (profile.description || "").slice(0, 80);
    link.append(cover, avatar, name, handle, about);
    return link;
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const cacheKey = "iwtxz-login-gallery-v3";
  let renderedKey = "";
  let renderEpoch = 0;
  const imagePreparation = new Map();
  function prepareVisibleWall(epoch) {
    // All tracks have been mounted at their final dimensions before measuring.
    const cards = [...rows.querySelectorAll(".gallery-card")].filter(card => {
      const rect = card.getBoundingClientRect();
      return rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight;
    });
    const covers = cards.map(card => card.querySelector(".gallery-cover"));
    const avatars = cards.map(card => card.querySelector(".gallery-avatar"));
    const initialImages = new Set();
    for (const avatar of avatars) avatar.loading = "eager";
    for (const cover of covers) {
      if (cover.dataset.video) {
        cover.dataset.visible = "true";
        if (!cover.querySelector("video")) pendingVideos.add(cover);
      } else if (cover.dataset.background) {
        showImage(cover);
        const url = cover.dataset.background;
        if (!imagePreparation.has(url)) {
          const image = new Image();
          const item = {done:false};
          imagePreparation.set(url,item);
          image.onload = image.onerror = () => { item.done = true; };
          image.src = url;
          if (image.complete) item.done = true;
        }
        initialImages.add(imagePreparation.get(url));
      }
    }
    pumpVideos();
    const until = performance.now() + 3500;
    function revealWhenReady() {
      if (epoch !== renderEpoch) return;
      const ready = avatars.every(img => img.complete) && [...initialImages].every(item => item.done) &&
        covers.every(cover => {
          if (!cover.dataset.video) return true;
          const video = cover.querySelector("video");
          return video && (video.readyState >= 2 || video.error);
        });
      if (ready || performance.now() >= until || document.hidden) {
        root.dataset.preparing = "false";
      } else setTimeout(revealWhenReady, 80);
    }
    revealWhenReady();
  }

  function render(input) {
    const clean = input.filter(p => p && typeof p.username === "string" && /^[a-z0-9][a-z0-9_-]{2,31}$/.test(p.username)).slice(0,18)
      .map(p => ({...p, publicUrl: "/u/" + encodeURIComponent(p.username)}));
    if (!clean.length) return;
    const key = JSON.stringify(clean);
    if (key === renderedKey) return;
    renderedKey = key;
    const epoch = ++renderEpoch;
    root.dataset.preparing = "true";
    const fragment = document.createDocumentFragment();
    mediaObserver?.disconnect();
    pendingVideos.clear();
    rows.querySelectorAll("video").forEach(video => {video.pause();video.removeAttribute("src");video.load()});
    rows.replaceChildren();
    const profiles = shuffle(clean);
    // The wall is rotated, so add spare columns to cover the corners.
    const columnWidth = window.innerWidth < 700 ? 162 : 238;
    const rowCount = Math.min(16, Math.ceil(window.innerWidth / columnWidth) + 3);
    for (let r = 0; r < rowCount; r += 1) {
      // Every column shows all profiles, shifted so neighbours differ.
      const shift = Math.floor((r * profiles.length) / rowCount);
      const cards = profiles.slice(shift).concat(profiles.slice(0, shift)).map(card);
      // Column must be taller than the screen twice over for a seamless loop.
      const copies = Math.max(2, Math.ceil(10 / cards.length) * 2);
      const track = document.createElement("div");
      track.className = "gallery-track";
      if (r % 2) track.classList.add("reverse");
      for (let i = 0; i < copies; i += 1) {
        const group = document.createElement("div");
        group.className = "gallery-group";
        if (i > 0) group.setAttribute("aria-hidden", "true");
        (i === 0 ? cards : cards.map(item => item.cloneNode(true))).forEach(item => {
          if (i > 0) item.tabIndex = -1;
          group.append(item);
        });
        track.append(group);
      }
      track.querySelectorAll(".gallery-cover[data-video], .gallery-cover[data-background]").forEach(cover => {
        if (mediaObserver) mediaObserver.observe(cover);
        else if (cover.dataset.video) { cover.dataset.visible = "true"; pendingVideos.add(cover); }
        else showImage(cover);
      });
      track.style.setProperty("--gallery-seconds", `${Math.max(40, cards.length * 8) + r * 4}s`);
      track.style.setProperty("--i", String(r));
      track.style.setProperty("--gallery-copies", String(copies));
      fragment.append(track);
    }
    rows.append(fragment);
    root.hidden = false;
    prepareVisibleWall(epoch);
  }

  async function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (saved && Date.now() - saved.at < 300000 && Array.isArray(saved.profiles)) render(saved.profiles);
    } catch {}
    if (!window.IwtxzBackend?.isConfigured?.()) return;
    const profiles = await window.IwtxzBackend.listPublishedProfiles(18);
    if (profiles.length) {
      if (!renderedKey) render(profiles);
      try { localStorage.setItem(cacheKey,JSON.stringify({at:Date.now(),profiles})); } catch {}
    }
  }
  function syncPlayback() {
    const enabled = !document.hidden && document.body.classList.contains("auth-locked");
    for (const video of rows.querySelectorAll("video")) {
      if (enabled && video.parentElement.dataset.visible === "true") video.play()?.catch?.(() => {});
      else video.pause();
    }
    if (enabled) {
      for (const cover of rows.querySelectorAll('.gallery-cover[data-video][data-visible="true"]')) if (!cover.querySelector("video")) pendingVideos.add(cover);
      pumpVideos();
    }
  }
  document.addEventListener("visibilitychange",syncPlayback);
  new MutationObserver(syncPlayback).observe(document.body,{attributes:true,attributeFilter:["class"]});

  // Explicit choice wins; otherwise follow the system "reduce motion" setting.
  const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const stored = () => { try { return localStorage.getItem("iwtxz-gallery-motion"); } catch { return null; } };
  function applyMotion(on) {
    root.dataset.motion = on ? "on" : "off";
    document.body.classList.toggle("iwtxz-wall-still", !on);
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? "Анимации: вкл" : "Анимации: выкл";
  }
  applyMotion(stored() ? stored() === "on" : !motionQuery?.matches);
  button?.addEventListener("click", () => {
    const next = root.dataset.motion !== "on";
    try { localStorage.setItem("iwtxz-gallery-motion", next ? "on" : "off"); } catch { /* storage blocked */ }
    applyMotion(next);
  });

  const start = () => {
    const run = () => load().catch(error => console.warn("Галерея страниц недоступна:", error));
    run();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
