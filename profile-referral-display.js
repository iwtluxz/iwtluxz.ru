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
      const icon = document.createElement("span");
      icon.className = "referral-diamond";
      icon.title = "Diamond";
      icon.setAttribute("aria-label", "Diamond");
      if (typeof badge.id === "string" && /^[a-f0-9-]{36}$/.test(badge.id)) {
        icon.dataset.referralId = badge.id;
        icon.dataset.referralX = badge.x;
        icon.dataset.referralY = badge.y;
      }
      icon.style.color = badge.color;
      icon.style.left = `clamp(15px, ${badge.x}%, calc(100% - 15px))`;
      icon.style.top = `clamp(15px, ${badge.y}%, calc(100% - 15px))`;
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 7 4h10l4 5-9 11L3 9Zm0 0h18M7 4l5 16L17 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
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
