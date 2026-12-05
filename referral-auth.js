(() => {
  "use strict";
  const key = "iwtxz-referral-code";
  const codePattern = /^[a-f0-9]{32}$/;
  const incoming = new URL(window.location.href).searchParams.get("ref");
  let memory = incoming && codePattern.test(incoming) ? incoming : "";
  let storageAvailable = true;
  try {
    if (memory) window.sessionStorage.setItem(key, memory);
    else {
      const saved = window.sessionStorage.getItem(key);
      if (saved && codePattern.test(saved)) memory = saved;
    }
  } catch {
    storageAvailable = false;
  }
  window.IwtxzReferralAuth = Object.freeze({
    code: () => memory,
    canReturnFromOAuth: () => !memory || storageAvailable,
    clear() {
      memory = "";
      try { window.sessionStorage.removeItem(key); } catch (error) { console.error("Не удалось очистить сохранённое приглашение:", error); }
      const url = new URL(window.location.href);
      url.searchParams.delete("ref");
      try { window.history.replaceState(window.history.state, "", url.href); } catch (error) { console.error("Не удалось очистить ссылку приглашения:", error); }
    }
  });
})();
