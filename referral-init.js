(() => {
  "use strict";
  const content = document.getElementById("referralContent");
  if (!content) return;
  let generation = 0;
  let session = 0;
  let loaded = false;
  let lastLoadedAt = 0;
  const cacheKey = "iwtxz-referral-dashboard-v1";
  const cacheTtl = 15 * 60 * 1000;
  let badges = [];
  let inviteCount = 0;
  let dashboardData = null;
  const pending = new Map();
  function updatePreview() {
    document.getElementById("previewFrame")?.contentWindow?.postMessage({ type: "iwtxz-referral-preview", badges: badges.map(badge => ({ ...badge, inviteCount })) }, location.origin);
  }
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const api = (path, options) => window.IwtxzBackend.request(`/api/builder/referral/${path}`, options);
  const notify = (node, text, failed = false) => {
    node.textContent = text;
    node.classList.toggle("error", failed);
  };
  function readCache() {
    try {
      const saved = JSON.parse(window.sessionStorage?.getItem(cacheKey) || "null");
      if (!saved || !Number.isFinite(saved.savedAt) || Date.now() - saved.savedAt > cacheTtl || saved.savedAt > Date.now() + 60000) {
        window.sessionStorage?.removeItem(cacheKey);
        return null;
      }
      return saved.data || null;
    } catch { return null; }
  }
  function writeCache(data) {
    try { window.sessionStorage?.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data })); }
    catch { /* session storage may be unavailable */ }
  }
  function clearCache() {
    try { window.sessionStorage?.removeItem(cacheKey); }
    catch { /* session storage may be unavailable */ }
  }
  function saveBadge(badge, changes) {
    const activeSession = session;
    const previous = pending.get(badge.id) || Promise.resolve();
    const operation = previous.catch(() => {}).then(async () => {
      if (activeSession !== session) throw new Error("Сеанс изменился. Повтори действие.");
      const next = { ...badge, ...changes };
      await api("badge", { method: "POST", body: JSON.stringify({ id: next.id, color: next.color, visible: next.visible, x: next.x, y: next.y, background: next.background }) });
      if (activeSession !== session) throw new Error("Сеанс изменился. Повтори действие.");
      Object.assign(badge, changes);
      if (dashboardData) writeCache(dashboardData);
    });
    pending.set(badge.id, operation);
    void operation.finally(() => { if (pending.get(badge.id) === operation) pending.delete(badge.id); }).catch(() => {});
    return operation;
  }

  function badgeCard(badge) {
    const card = element("div", "", "referral-diamond-card");
    const heading = element("h4", `Diamond · уровень ${badge.level}`);
    const preview = element("span", "", `referral-diamond-preview referral-level-${badge.level}`);
    preview.setAttribute("aria-label", "Значок Diamond");
    preview.append(element("span", "", "referral-diamond-art"));
    const colorLabel = element("label", "Цвет свечения", "field");
    const color = document.createElement("input");
    color.type = "color";
    color.value = badge.color;
    colorLabel.append(color);
    const visibleLabel = element("label", "", "checkbox-field");
    const visible = document.createElement("input");
    visible.type = "checkbox";
    visible.checked = badge.visible;
    visibleLabel.append(visible, element("span", "Показывать на странице"));
    const backgroundLabel = element("label", "", "checkbox-field");
    const background = document.createElement("input");
    background.type = "checkbox";
    background.checked = badge.background;
    backgroundLabel.append(background, element("span", "Фон под значком"));
    const positionHint = element("p", "Чтобы переместить значок, включи его показ и нажми «Переместить блоки» в превью.", "hint");
    preview.style.color = color.value;
    preview.classList.toggle("has-background", background.checked);
    color.addEventListener("input", () => { preview.style.color = color.value; });
    background.addEventListener("change", () => { preview.classList.toggle("has-background", background.checked); });
    const save = element("button", "Сохранить значок", "button small");
    save.type = "button";
    const status = element("p", "", "status");
    status.setAttribute("role", "status");
    save.addEventListener("click", async () => {
      save.disabled = true;
      notify(status, "Сохраняем…");
      try {
        await saveBadge(badge, { color: color.value.toLowerCase(), visible: visible.checked, background: background.checked });
        updatePreview();
        notify(status, "Значок сохранён.");
      } catch (error) {
        notify(status, error.message || "Не удалось сохранить значок.", true);
      } finally { save.disabled = false; }
    });
    const nextLevel = [5, 10, 25][badge.level - 1];
    const progress = element("p", nextLevel
      ? `Выполнено приглашений: ${badge.earnedCount}. До следующего уровня: ${nextLevel - badge.earnedCount}.`
      : `Выполнено приглашений: ${badge.earnedCount}. Достигнут максимальный уровень.`, "hint");
    card.append(heading, preview, progress, colorLabel, visibleLabel, backgroundLabel, positionHint, save, status);
    return card;
  }

  function render(data, persist = true) {
    if (!/^[a-f0-9]{32}$/.test(data?.code) || !Array.isArray(data.invites) || !Array.isArray(data.badges) || data.badges.length > 1 || data.badges.some(badge => typeof badge.background !== "boolean" || !Number.isSafeInteger(badge.earnedCount) || badge.earnedCount < 1 || !Number.isInteger(badge.level) || badge.level < 1 || badge.level > 4)) throw new Error("Сервер вернул неверные данные приглашений. Обнови настройки базы.");
    if (persist) writeCache(data);
    lastLoadedAt = Date.now();
    dashboardData = data;
    badges = data.badges;
    inviteCount = data.invites.length;
    loaded = true;
    updatePreview();
    content.replaceChildren();
    const title = element("h3", "Твоя ссылка");
    const hint = element("p", "Поделись ссылкой. Ты получишь Diamond, когда приглашённый опубликует страницу с аватаром и описанием.", "hint");
    const link = document.createElement("input");
    link.type = "text";
    link.readOnly = true;
    link.value = `${location.origin}/?ref=${data.code}`;
    link.setAttribute("aria-label", "Реферальная ссылка");
    const copy = element("button", "Скопировать ссылку", "button small");
    copy.type = "button";
    const status = element("p", "", "status");
    status.setAttribute("role", "status");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(link.value);
        notify(status, "Ссылка скопирована.");
      } catch {
        link.select();
        notify(status, "Не удалось скопировать автоматически. Скопируй выделенную ссылку.", true);
      }
    });
    const invitesTitle = element("h3", "Приглашённые");
    const list = element("ul", "", "referral-invite-list");
    for (const invite of data.invites) list.append(element("li", `@${invite.username} · ${invite.awarded ? "профиль заполнен" : "ожидаем заполнения профиля"}`));
    if (!data.invites.length) list.append(element("li", "Пока нет приглашённых."));
    const badgesTitle = element("h3", "Твой значок Diamond");
    const reward = element("div", "", "referral-reward");
    const rewardText = element("div");
    rewardText.append(element("h3", "Награда за приглашения"), element("p", "Первый заполненный профиль откроет Diamond. Значок улучшается за 1, 5, 10 и 25 выполненных приглашений; цвет, фон и положение можно настроить.", "hint"));
    const levels = element("div", "", "referral-reward-levels");
    for (const [index, threshold] of [1, 5, 10, 25].entries()) {
      const sample = element("div", "", "referral-reward-level");
      const icon = element("span", "", `referral-diamond-preview has-background referral-level-${index + 1}`);
      icon.setAttribute("aria-label", `Diamond, уровень ${index + 1}`);
      icon.append(element("span", "", "referral-diamond-art"));
      sample.append(icon, element("span", String(threshold)));
      levels.append(sample);
    }
    reward.append(rewardText, levels);
    content.append(title, hint, link, copy, status, reward, invitesTitle, list, badgesTitle);
    if (!data.badges.length) content.append(element("p", "Значка пока нет.", "hint"));
    for (const badge of data.badges) content.append(badgeCard(badge));
  }

  window.IwtxzReferralPanel = Object.freeze({
    async open(force = false) {
      if (loaded && !force && Date.now() - lastLoadedAt < 60000) return true;
      const request = ++generation;
      if (!loaded) {
        const cached = readCache();
        if (cached) {
          try { render(cached, false); }
          catch { clearCache(); loaded = false; }
        }
      }
      if (!loaded) content.replaceChildren(element("p", "Загружаем реферальную систему…", "status"));
      else content.append(element("p", "Обновляем данные…", "hint"));
      try {
        await Promise.allSettled([...pending.values()]);
        const data = await api("dashboard");
        if (request === generation) { render(data); return true; }
      } catch (error) {
        if (request !== generation) return false;
        const status = element("p", loaded
          ? "Не удалось обновить реферальную систему. Показана последняя сохранённая версия."
          : (error.message || "Не удалось загрузить реферальную систему."),
          "status error");
        status.setAttribute("role", "alert");
        const retry = element("button", loaded ? "Повторить обновление" : "Попробовать ещё раз", "button small");
        retry.type = "button";
        retry.addEventListener("click", () => { void window.IwtxzReferralPanel.open(true); });
        if (loaded) content.append(status, retry);
        else content.replaceChildren(status, retry);
        return loaded;
      }
      return loaded;
    },
    ensure() { return loaded ? Promise.resolve(true) : this.open(); },
    preview() { if (loaded) updatePreview(); },
    async move(id, x, y) {
      const badge = badges.find(item => item.id === id);
      if (!badge || !badge.visible || ![x, y].every(value => Number.isInteger(value) && value >= 0 && value <= 100)) throw new Error("Не удалось определить значок для перемещения.");
      await saveBadge(badge, { x, y });
    },
    async resetPositions() {
      if (!await this.ensure()) throw new Error("Не удалось загрузить значки Diamond.");
      const results = await Promise.allSettled(badges.map(badge => saveBadge(badge, { x: 50, y: 50 })));
      updatePreview();
      if (results.some(result => result.status === "rejected")) throw new Error("Не удалось сбросить положение некоторых значков Diamond.");
    },
    reset() { generation += 1; session += 1; loaded = false; lastLoadedAt = 0; clearCache(); pending.clear(); dashboardData = null; badges = []; inviteCount = 0; updatePreview(); content.replaceChildren(); }
  });
})();
