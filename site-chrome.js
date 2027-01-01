(() => {
  'use strict';
  if (window.IwtxzSiteChrome) return;
  const symbols = {
    telegram: '<svg viewBox="-1 .3 24 24" aria-hidden="true"><path d="m21.6 3.2-3.2 17c-.24 1.2-.88 1.5-1.8.94l-4.88-3.6-2.36 2.28c-.27.26-.5.48-1.02.48l.35-4.97 9.05-8.17c.4-.35-.08-.55-.6-.2L6 13.99l-4.79-1.5c-1.04-.32-1.06-1.03.22-1.53l18.73-7.22c.87-.32 1.63.2 1.44 1.46Z"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M8.5 4.2 12 7l3.5-2.8M8.5 19.8 12 17l3.5 2.8M3.5 10.9 7.7 9.5l-.7-4.4m10 13.8-.7-4.4 4.2-1.4M3.5 13.1l4.2 1.4-.7 4.4M17 5.1l-.7 4.4 4.2 1.4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  let instance;
  const inert = Object.freeze({ configureAudio() {}, dispose() {} });
  function create() {
    if (instance) return instance;
    if (window.parent !== window) return inert;
    const cabinet = Boolean(document.getElementById('authForm'));
    if (!cabinet) return inert;
    const controller = new AbortController();
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const listen = (node, type, handler, options = {}) => node.addEventListener(type, handler, { ...options, signal: controller.signal });
    const storage = {
      get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
      set(key, value) { try { localStorage.setItem(key, String(value)); } catch {} }
    };
    const make = (tag, className, label) => {
      const node = document.createElement(tag); node.className = className;
      if (label !== undefined) node.textContent = label;
      return node;
    };
    const icon = name => { const span = make('span', 'site-chrome-icon'); span.innerHTML = symbols[name]; return span; };
    const root = make('nav', 'iwtxz-site-chrome'); root.setAttribute('aria-label', 'Проект iwtxz');
    const host = cabinet ? document.querySelector('.topbar') : null;
    if (host) { root.classList.add('site-chrome-in-header'); host.append(root); }
    else { root.classList.add('site-chrome-floating'); document.body.append(root); }
    const telegram = make('a', 'site-project-telegram');
    telegram.href = 'https://t.me/noiwtxz'; telegram.target = '_blank'; telegram.rel = 'noopener noreferrer';
    telegram.setAttribute('aria-label', 'Telegram проекта iwtxz — @noiwtxz'); telegram.title = 'Telegram проекта — @noiwtxz';
    const telegramIcon = icon('telegram'); telegramIcon.classList.add('site-telegram-icon');
    const telegramIconSlot = make('span', 'site-telegram-icon-slot');
    telegramIconSlot.append(telegramIcon);
    const telegramLabel = make('span', 'site-telegram-label');
    telegramLabel.append(make('strong', '', 'Telegram проекта'), make('span', '', '@noiwtxz'));
    const telegramSurface = make('span', 'site-telegram-surface');
    telegramSurface.append(telegramIconSlot, telegramLabel); telegram.append(telegramSurface);
    let decor, winterButton, disposed=false;
    let winter = cabinet && storage.get('iwtxz:winter:enabled', '1') !== '0';

    function updateMotion() {
      document.body.classList.toggle('iwtxz-winter-reduced', motion.matches);
      document.body.classList.toggle('iwtxz-winter-paused', document.hidden);
    }
    function buildDecor() {
      if (decor) return;
      decor = make('div', 'site-winter-scene'); decor.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 24; i++) {
        const snow = make('span', 'site-winter-flake');
        snow.style.setProperty('--flake-x', `${2 + ((i * 37) % 96)}%`);
        snow.style.setProperty('--flake-size', `${2 + (i % 3)}px`);
        snow.style.setProperty('--flake-delay', `${-i * 1.37}s`);
        snow.style.setProperty('--flake-time', `${17 + (i % 5) * 3}s`);
        decor.append(snow);
      }
      document.body.prepend(decor);
    }
    function setWinter(value, remember = true) {
      winter = Boolean(value);
      if (winter) buildDecor();
      if (decor) decor.hidden = !winter;
      document.body.classList.toggle('iwtxz-winter', winter);
      winterButton?.setAttribute('aria-pressed', String(winter));
      const winterLabel = winter ? 'Выключить новогоднее оформление' : 'Включить новогоднее оформление';
      winterButton?.setAttribute('aria-label', winterLabel);
      if (winterButton) winterButton.title = winterLabel;
      if (remember) storage.set('iwtxz:winter:enabled', winter ? '1' : '0');
      updateMotion();
    }
    if (cabinet) {
      winterButton = make('button', 'site-chrome-button site-winter-toggle'); winterButton.type = 'button';
      winterButton.append(icon('snow'), make('span', 'site-winter-toggle-label', 'Новый год'));
      listen(winterButton, 'click', () => setWinter(!winter));
      root.append(winterButton);
      setWinter(winter, false);
    }
    root.append(telegram);
    listen(motion, 'change', updateMotion);
    listen(document, 'visibilitychange', updateMotion);
    listen(window, 'storage', event => { if (cabinet && event.key === 'iwtxz:winter:enabled') setWinter(storage.get('iwtxz:winter:enabled', '1') !== '0', false); });
    function dispose() {
      if (disposed) return;
      disposed = true; controller.abort();
      decor?.remove(); root.remove();
      document.body.classList.remove('iwtxz-winter', 'iwtxz-winter-paused', 'iwtxz-winter-reduced'); instance = undefined;
    }
    listen(window, 'pagehide', event => { if (!event.persisted) dispose(); });
    listen(window, 'pageshow', updateMotion);
    instance = Object.freeze({ dispose });
    return instance;
  }
  window.IwtxzSiteChrome = Object.freeze({ create });
  create();
})();
