(() => {
  "use strict";
  const content = document.getElementById("referralContent");
  if (!content) return;
  let generation = 0;
  let session = 0;
  let loaded = false;
  let badges = [];
  let inviteCount = 0;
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
  function saveBadge(badge, changes) {
    const activeSession = session;
    const previous = pending.get(badge.id) || Promise.resolve();
    const operation = previous.catch(() => {}).then(async () => {
      if (activeSession !== session) throw new Error("Сеанс изменился. Повтори действие.");
      const next = { ...badge, ...changes };
      await api("badge", { method: "POST", body: JSON.stringify({ id: next.id, color: next.color, visible: next.visible, x: next.x, y: next.y, background: next.background }) });
      if (activeSession !== session) throw new Error("Сеанс изменился. Повтори действие.");
      Object.assign(badge, changes);
    });
    pending.set(badge.id, operation);
    void operation.finally(() => { if (pending.get(badge.id) === operation) pending.delete(badge.id); }).catch(() => {});
    return operation;
  }

  function badgeCard(badge) {
    const card = element("div", "", "referral-diamond-card");
    const heading = element("h4", `Diamond · ${badge.username}`);
    const preview = element("span", "", "referral-diamond-preview");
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
    card.append(heading, preview, colorLabel, visibleLabel, backgroundLabel, positionHint, save, status);
    return card;
  }

  function render(data) {
    if (!/^[a-f0-9]{32}$/.test(data?.code) || !Array.isArray(data.invites) || !Array.isArray(data.badges) || data.badges.some(badge => typeof badge.background !== "boolean")) throw new Error("Сервер вернул неверные данные приглашений. Обнови настройки базы.");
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
    const badgesTitle = element("h3", "Твои значки Diamond");
    const reward = element("div", "", "referral-reward");
    const rewardIcon = element("span", "", "referral-diamond-preview has-background");
    rewardIcon.setAttribute("aria-label", "Пример значка Diamond");
    rewardIcon.append(element("span", "", "referral-diamond-art"));
    const rewardText = element("div");
    rewardText.append(element("h3", "Награда за приглашение"), element("p", "За каждого приглашённого ты получишь светящийся Diamond. Его цвет, фон и положение можно настроить.", "hint"));
    reward.append(rewardIcon, rewardText);
    content.append(title, hint, link, copy, status, reward, invitesTitle, list, badgesTitle);
    if (!data.badges.length) content.append(element("p", "Значков пока нет.", "hint"));
    for (const badge of data.badges) content.append(badgeCard(badge));
  }

  window.IwtxzReferralPanel = Object.freeze({
    async open() {
      const request = ++generation;
      content.replaceChildren(element("p", "Загружаем реферальную систему…", "status"));
      try {
        await Promise.allSettled([...pending.values()]);
        const data = await api("dashboard");
        if (request === generation) { render(data); return true; }
      } catch (error) {
        if (request !== generation) return;
        const status = element("p", error.message || "Не удалось загрузить реферальную систему.", "status error");
        status.setAttribute("role", "alert");
        const retry = element("button", "Попробовать ещё раз", "button small");
        retry.type = "button";
        retry.addEventListener("click", () => { void window.IwtxzReferralPanel.open(); });
        content.replaceChildren(status, retry);
      }
      return false;
    },
    ensure() { return loaded ? Promise.resolve(true) : this.open(); },
    preview() { updatePreview(); },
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
    reset() { generation += 1; session += 1; loaded = false; pending.clear(); badges = []; inviteCount = 0; updatePreview(); content.replaceChildren(); }
  });
})();
