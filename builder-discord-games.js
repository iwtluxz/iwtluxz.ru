(() => {
  "use strict";
  const fields = [
    { id: "discordFavoriteGame", label: "Любимая игра", limit: 1 },
    { id: "discordGames", label: "Текущие игры", limit: 5 },
    { id: "discordFavoriteGames", label: "Мои любимые игры", limit: 20 },
    { id: "discordWishlist", label: "Вишлист", limit: 20 }
  ].map(item => ({ ...item, input: document.getElementById(item.id) }));
  if (fields.some(item => !item.input)) return;
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const root = make("section", "discord-game-picker");
  const heading = make("h3", "", "Игры Steam");
  const hint = make("p", "hint", "Найди игру и выбери, в какой раздел её добавить. Обложка загрузится из Steam.");
  const targetLabel = make("label", "field", "Раздел");
  const target = make("select", "");
  target.setAttribute("aria-label", "Раздел игр");
  for (const field of fields) {
    const option = make("option", "", field.label); option.value = field.id; target.append(option);
  }
  targetLabel.append(target);
  const search = make("input", "discord-game-search");
  search.type = "search"; search.placeholder = "Найти игру в Steam"; search.autocomplete = "off"; search.maxLength = 80;
  search.setAttribute("aria-label", "Найти игру в Steam");
  const status = make("p", "hint"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
  const results = make("div", "discord-game-results");
  const selected = make("div", "discord-game-selected");
  root.append(heading, hint, targetLabel, search, status, results, selected);
  const manual = make("details", "discord-game-manual");
  manual.append(make("summary", "", "Ручной ввод игр и обложек"));
  const firstLabel = fields[0].input.closest("label");
  firstLabel.before(root, manual);
  for (const field of fields) manual.append(field.input.closest("label"));
  const current = () => fields.find(field => field.id === target.value);
  const lines = field => field.input.value.split(/\r?\n/).filter(line => line.trim());
  function showSelected() {
    const field = current();
    selected.replaceChildren();
    const items = lines(field);
    selected.append(make("p", "hint", `Выбрано ${items.length} / ${field.limit}`));
    items.forEach((line, index) => {
      const row = make("div", "discord-game-selected-row");
      const name = make("span", "", line.split("|")[0].trim());
      name.setAttribute("data-user-content", "");
      row.append(name);
      const remove = make("button", "text-button", "Убрать");
      remove.type = "button";
      remove.setAttribute("aria-label", `Убрать ${line.split("|")[0].trim()}`);
      remove.addEventListener("click", () => {
        const remaining = lines(field); remaining.splice(index, 1);
        field.input.value = remaining.join("\n");
        field.input.dispatchEvent(new Event("input", { bubbles: true }));
        showSelected();
      });
      row.append(remove); selected.append(row);
    });
  }
  let serial = 0, timer, controller;
  function addGame(item) {
    const field = current(), existing = lines(field);
    const cover = `https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/library_600x900.jpg`;
    if (existing.some(line => line.split("|")[1]?.trim() === cover)) { status.textContent = "Игра уже добавлена."; return; }
    if (field.limit === 1) existing.length = 0;
    else if (existing.length >= field.limit) { status.textContent = `Можно добавить до ${field.limit} игр.`; return; }
    const value = [...existing, `${item.name} | ${cover}`].join("\n");
    if (value.length > field.input.maxLength) { status.textContent = "Список игр слишком длинный."; return; }
    field.input.value = value;
    field.input.dispatchEvent(new Event("input", { bubbles: true }));
    status.textContent = "Игра добавлена.";
    showSelected();
  }
  function render(items) {
    results.replaceChildren();
    for (const item of items) {
      if (!Number.isSafeInteger(item.id) || item.id <= 0 || typeof item.name !== "string" || !item.name.trim() || /[|\r\n]/.test(item.name)) continue;
      const button = make("button", "discord-game-result"); button.type = "button";
      const image = make("img", ""); image.src = `https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/header.jpg`; image.alt = ""; image.loading = "lazy";
      image.addEventListener("error", () => { image.hidden = true; });
      button.append(image, make("span", "", item.name));
      button.addEventListener("click", () => addGame(item));
      results.append(button);
    }
    status.textContent = results.children.length ? "Выбери игру." : "Игры не найдены.";
  }
  search.addEventListener("input", event => {
    event.stopPropagation();
    clearTimeout(timer); controller?.abort(); serial++;
    const query = search.value.trim(), revision = serial;
    results.replaceChildren();
    if (query.length < 2) { status.textContent = "Введи не меньше двух символов."; return; }
    status.textContent = "Ищем игры…";
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        const items = await window.IwtxzBackend.searchSteamGames(query, controller.signal);
        if (revision === serial) render(items);
      } catch (error) {
        if (revision === serial && error.name !== "AbortError") status.textContent = error.message || "Не удалось загрузить каталог Steam.";
      }
    }, 350);
  });
  search.addEventListener("change", event => event.stopPropagation());
  target.addEventListener("input", event => event.stopPropagation());
  target.addEventListener("change", event => { event.stopPropagation(); showSelected(); });
  fields.forEach(field => field.input.addEventListener("input", showSelected));
  document.getElementById("openDiscordSettings")?.addEventListener("click", showSelected);
  showSelected();
})();
