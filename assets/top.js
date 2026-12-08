(() => {
  "use strict";
  const list = document.getElementById("topList");
  const status = document.getElementById("topStatus");
  const tabs = [...document.querySelectorAll("[data-period]")];
  let serial = 0;
  function safeImage(value) {
    if (typeof value !== "string" || !value.trim()) return "img/tree.png";
    try {
      const url = new URL(value, document.baseURI);
      if (!url.username && !url.password && (url.protocol === "https:" || url.origin === location.origin && url.protocol === "http:")) return url.href;
    } catch {}
    return "img/tree.png";
  }
  function card(profile, index) {
    const item = document.createElement("li"), link = document.createElement("a");
    link.className = "top-card";
    link.href = profile.publicUrl;
    const rank = document.createElement("span");
    rank.className = "top-rank"; rank.textContent = String(index + 1).padStart(2, "0");
    const avatar = document.createElement("img");
    avatar.className = "top-avatar"; avatar.alt = ""; avatar.loading = "lazy"; avatar.src = safeImage(profile.avatar);
    avatar.addEventListener("error", () => { avatar.src = "img/tree.png"; }, { once: true });
    const identity = document.createElement("span");
    identity.className = "top-profile";
    const name = document.createElement("strong"), handle = document.createElement("span");
    name.className = "top-name"; name.textContent = profile.nickname || profile.username;
    handle.className = "top-handle"; handle.textContent = `@${profile.username}`;
    identity.append(name, handle);
    const visitors = document.createElement("span"), count = document.createElement("strong");
    visitors.className = "top-visitors"; count.textContent = profile.visitors.toLocaleString("ru-RU");
    visitors.append(count, "посетителей");
    link.append(rank, avatar, identity, visitors); item.append(link);
    return item;
  }
  async function load(period) {
    const current = ++serial;
    tabs.forEach(tab => tab.setAttribute("aria-pressed", String(tab.dataset.period === period)));
    list.replaceChildren();
    status.textContent = "Загружаем рейтинг…";
    try {
      if (!window.IwtxzBackend?.isConfigured()) throw new Error("Сервер рейтинга не подключён.");
      const profiles = await window.IwtxzBackend.listProfileLeaderboard(period);
      if (current !== serial) return;
      status.textContent = profiles.length ? "" : "Пока нет посещений за этот период.";
      list.replaceChildren(...profiles.map(card));
    } catch (error) {
      if (current !== serial) return;
      status.textContent = error.message || "Не удалось загрузить рейтинг.";
      console.warn("Рейтинг профилей недоступен:", error);
    }
  }
  tabs.forEach(tab => tab.addEventListener("click", () => void load(tab.dataset.period)));
  void load("week");
})();
