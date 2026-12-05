(() => {
  "use strict";
  const content = document.getElementById("referralContent");
  if (!content) return;
  let generation = 0;
  let badges = [];
  function updatePreview() {
    document.getElementById("previewFrame")?.contentWindow?.postMessage({ type: "iwtxz-referral-preview", badges }, location.origin);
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

  function badgeCard(badge) {
    const card = element("div", "", "referral-diamond-card");
    const heading = element("h4", `Diamond · ${badge.username}`);
    const preview = element("span", "◆", "referral-diamond-preview");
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
    const positionHint = element("p", "Расположи значок в любом месте страницы: 0% — начало экрана, 100% — конец.", "hint");
    const position = element("div", "", "form-grid");
    const inputs = ["x", "y"].map((axis) => {
      const label = element("label", axis === "x" ? "Положение слева, %" : "Положение сверху, %", "field");
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.max = "100";
      input.step = "1";
      input.value = String(badge[axis]);
      label.append(input);
      position.append(label);
      return input;
    });
    preview.style.color = color.value;
    color.addEventListener("input", () => { preview.style.color = color.value; });
    const save = element("button", "Сохранить значок", "button small");
    save.type = "button";
    const status = element("p", "", "status");
    status.setAttribute("role", "status");
    save.addEventListener("click", async () => {
      const [x, y] = inputs.map(input => Number(input.value));
      if (inputs.some(input => !input.value || !input.checkValidity())) {
        notify(status, "Укажи положение от 0 до 100.", true);
        return;
      }
      save.disabled = true;
      notify(status, "Сохраняем…");
      try {
        await api("badge", { method: "POST", body: JSON.stringify({ id: badge.id, color: color.value.toLowerCase(), visible: visible.checked, x, y }) });
        Object.assign(badge, { color: color.value.toLowerCase(), visible: visible.checked, x, y });
        updatePreview();
        notify(status, "Значок сохранён.");
      } catch (error) {
        notify(status, error.message || "Не удалось сохранить значок.", true);
      } finally { save.disabled = false; }
    });
    card.append(heading, preview, colorLabel, visibleLabel, positionHint, position, save, status);
    return card;
  }

  function render(data) {
    if (!/^[a-f0-9]{32}$/.test(data?.code) || !Array.isArray(data.invites) || !Array.isArray(data.badges)) throw new Error("Сервер вернул неверные данные приглашений.");
    badges = data.badges;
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
    content.append(title, hint, link, copy, status, invitesTitle, list, badgesTitle);
    if (!data.badges.length) content.append(element("p", "Значков пока нет.", "hint"));
    for (const badge of data.badges) content.append(badgeCard(badge));
  }

  window.IwtxzReferralPanel = Object.freeze({
    async open() {
      const request = ++generation;
      content.replaceChildren(element("p", "Загружаем реферальную систему…", "status"));
      try {
        const data = await api("dashboard");
        if (request === generation) render(data);
      } catch (error) {
        if (request !== generation) return;
        const status = element("p", error.message || "Не удалось загрузить реферальную систему.", "status error");
        status.setAttribute("role", "alert");
        const retry = element("button", "Попробовать ещё раз", "button small");
        retry.type = "button";
        retry.addEventListener("click", () => { void window.IwtxzReferralPanel.open(); });
        content.replaceChildren(status, retry);
      }
    },
    reset() { generation += 1; badges = []; updatePreview(); content.replaceChildren(); }
  });
})();
