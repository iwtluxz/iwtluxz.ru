(() => {
  "use strict";
  let version = 0;
  const container = document.createElement("div");
  container.className = "referral-diamonds";
  container.setAttribute("aria-label", "Значки Diamond");
  document.body.append(container);
  function show(badges) {
    container.replaceChildren();
    for (const badge of badges) {
      if (!badge || !/^#[a-f0-9]{6}$/.test(badge.color) || !Number.isInteger(badge.x) || badge.x < 0 || badge.x > 100 || !Number.isInteger(badge.y) || badge.y < 0 || badge.y > 100) continue;
      if (typeof badge.background !== "boolean" || !Number.isSafeInteger(badge.inviteCount) || badge.inviteCount < 0 || !Number.isInteger(badge.level) || badge.level < 1 || badge.level > 4) {
        console.error("Сервер вернул неверные данные значка Diamond.");
        continue;
      }
      const icon = document.createElement("span");
      icon.className = `referral-diamond referral-level-${badge.level}`;
      icon.classList.toggle("has-background", badge.background);
      icon.setAttribute("role", "img");
      icon.setAttribute("tabindex", "0");
      icon.setAttribute("aria-label", `Diamond, уровень ${badge.level}. Приглашено: ${badge.inviteCount}`);
      icon.dataset.tooltipSide = badge.x < 20 ? "left" : badge.x > 80 ? "right" : "center";
      if (typeof badge.id === "string" && /^[a-f0-9-]{36}$/.test(badge.id)) {
        icon.dataset.referralId = badge.id;
        icon.dataset.referralX = badge.x;
        icon.dataset.referralY = badge.y;
      }
      icon.style.color = badge.color;
      const margin = badge.background ? 22 : 15;
      icon.style.left = `clamp(${margin}px, ${badge.x}vw, calc(100vw - ${margin}px))`;
      icon.style.top = `clamp(${margin}px, ${badge.y}vh, calc(100vh - ${margin}px))`;
      const art = document.createElement("span");
      art.className = "referral-diamond-art";
      art.setAttribute("aria-hidden", "true");
      const tooltip = document.createElement("span");
      tooltip.className = "referral-diamond-tooltip";
      tooltip.setAttribute("aria-hidden", "true");
      tooltip.textContent = `Приглашено: ${badge.inviteCount}`;
      if (badge.y > 80) tooltip.classList.add("above");
      icon.append(art, tooltip);
      container.append(icon);
    }
    window.dispatchEvent(new Event("iwtxz-referral-badges-ready"));
  }
  window.IwtxzReferralDisplay = Object.freeze({
    preview(badges) {
      version += 1;
      show(Array.isArray(badges) ? badges.filter(badge => badge?.visible === true) : []);
    },
    async render(username) {
      const request = ++version;
      container.replaceChildren();
      if (!username || !window.IwtxzBackend?.isConfigured()) return;
      try {
        const badges = await window.IwtxzBackend.getReferralBadges(username);
        if (request !== version) return;
        show(badges);
      } catch (error) {
        if (request === version) console.error("Не удалось загрузить значки Diamond:", error);
      }
    }
  });
})();
