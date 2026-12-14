(() => {
  'use strict';
  const shared = [
    {
      "title": "Неоновый переулок",
      "tags": "япония город ночь токио neon japan",
      "url": "https://i.pinimg.com/originals/86/6e/71/866e713206d0d5d7f81d14fa331330e4.jpg"
    },
    {
      "title": "Холодные волны",
      "tags": "море океан вода sea",
      "url": "https://i.pinimg.com/564x/24/19/2e/24192ec57ee933295af1a855ae1034f6.jpg"
    },
    {
      "title": "Ликорис",
      "tags": "цветы красный тёмный red",
      "url": "https://i.pinimg.com/736x/30/4a/f0/304af0efd07affa1a9aba419225e2766.jpg"
    },
    {
      "title": "Цветение",
      "tags": "цветы лето природа",
      "url": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"
    },
    {
      "title": "После дождя",
      "tags": "машина bmw ночь город",
      "url": "https://i.pinimg.com/originals/d1/53/43/d15343828fa859970b51e452aac325ca.jpg"
    },
    {
      "title": "Отражение",
      "tags": "горы зима снег озеро",
      "url": "https://i.pinimg.com/736x/86/02/28/860228b3c271107a54b807685ee6ef14.jpg"
    },
    {
      "title": "Тихий час",
      "tags": "кот коты сон милые cats",
      "url": "https://i.pinimg.com/736x/4f/dc/a7/4fdca75c0c0069a6b32877359a52d524.jpg"
    },
    {
      "title": "iwtxz",
      "tags": "аватар профиль",
      "url": "https://iwtxz.su/img/mainavatar.gif"
    },
    {
      "title": "За облаками",
      "tags": "небо звёзды ночь sky",
      "url": "https://i.pinimg.com/736x/0a/f7/4a/0af74a0002f1eb4ad756010a5fb0fa9c.jpg"
    },
    {
      "title": "В тумане",
      "tags": "туман лес деревья природа",
      "url": "https://i.pinimg.com/originals/e7/52/1b/e7521b034e79345f1917cc730705b47f.jpg"
    },
    {
      "title": "Сакура",
      "tags": "город пиксели япония аниме",
      "url": "https://i.pinimg.com/videos/thumbnails/originals/20/19/da/2019dab65399699bfcfe1b771c8b1f38.0000000.jpg"
    },
    {
      "title": "Фазы луны",
      "tags": "космос луна чёрный moon",
      "url": "https://i.pinimg.com/736x/e4/74/ac/e474ac775ddb7c66c7ae9a050d88949b.jpg"
    },
    {
      "title": "Закат",
      "tags": "горы снег зима",
      "url": "https://i.pinimg.com/736x/4d/09/cd/4d09cdcda502c420acc5cd00b43a17e1.jpg"
    },
    {
      "title": "В дыму",
      "tags": "машина bmw авто чёрный",
      "url": "https://i.pinimg.com/originals/d3/74/66/d37466eef7979d6c1000def608e632a2.jpg"
    },
    {
      "title": "Глубина",
      "tags": "море океан волны вода",
      "url": "https://i.pinimg.com/736x/43/14/f0/4314f0fa24b9ff5e7f1eaf564085ae9c.jpg"
    },
    {
      "title": "Первый снег",
      "tags": "зима снег сказка",
      "url": "https://i.pinimg.com/736x/d3/9f/8e/d39f8e2054c0ea2063e186415aea1078.jpg"
    },
    {
      "title": "Котёнок",
      "tags": "кот рисунок милые",
      "url": "https://i.pinimg.com/736x/71/48/37/7148375c130014a25a86aed2a90b4ec7.jpg"
    },
    {
      "title": "Лунный свет",
      "tags": "луна облака минимализм",
      "url": "https://i.pinimg.com/564x/bd/79/ed/bd79edacb25bf8d1b2784d644a006754.jpg"
    }
  ];
  const header = document.querySelector('.topbar');
  const account = document.getElementById('accountControls');
  if (!header || !account || document.getElementById('mediaCatalog')) return;
  const nav = document.createElement('nav');
  nav.className = 'media-nav';
  nav.setAttribute('aria-label','Разделы сайта');
  nav.innerHTML = `
    <button type="button" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v10H3zM14 3h7v6h-7zM3 17h7v4H3zM14 13h7v8h-7z"/></svg>Каталог</button>
    <button type="button" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>Профиль</button>`;
  header.insertBefore(nav,account);
  const panel = document.createElement('main');
  panel.id = 'mediaCatalog';
  panel.hidden = true;
  panel.setAttribute('aria-label','Каталог');
  panel.innerHTML = `
    <div class="media-tools">
      <label class="media-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" aria-label="Поиск по каталогу" placeholder="Поиск по названию и тегам"></label>
      <div class="media-filters" role="group" aria-label="Фильтры">
        <button aria-pressed="true">Все</button><button>Фото</button><button>GIF</button><button>Видео</button><button>Мои</button>
      </div>
      <button class="media-action media-primary">＋ Добавить</button>
    </div>
    <p role="status"></p><div class="media-grid"></div>
    <dialog aria-labelledby="mediaTitle"><button class="media-close" aria-label="Закрыть">✕</button><h2 id="mediaTitle"></h2><div class="media-detail"></div></dialog>`;
  header.after(panel);
  const find = s => panel.querySelector(s);
  const search = find('input'), grid = find('.media-grid'), status = find('[role=status]');
  const dialog = find('dialog'), detail = find('.media-detail');
  const filters = [...panel.querySelectorAll('.media-filters button')];
  let filter = 0, mine = [], key = '';
  const normalize = s => s.toLowerCase().replaceAll('ё','е').trim();
  function kind(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:' || u.username || u.password || u.port) return 0;
      if (/\.(mp4|webm)$/i.test(u.pathname)) return 3;
      if (/\.gif$/i.test(u.pathname)) return 2;
      if (/\.(png|jpe?g|avif|webp)$/i.test(u.pathname)) return 1;
    } catch {}
    return 0;
  }
  function showCatalog(open) {
    if (open && document.body.classList.contains('auth-locked')) return;
    dialog.close();
    panel.hidden = !open;
    document.body.classList.toggle('view-catalog',open);
    nav.children[0].setAttribute('aria-pressed',String(open));
    nav.children[1].setAttribute('aria-pressed',String(!open));
    if (open) {
      key = 'iwtxz.media.v1.' + document.getElementById('userLine').textContent;
      try {
        mine = JSON.parse(localStorage.getItem(key) || '[]').filter(x =>
          x && typeof x.title === 'string' && typeof x.tags === 'string' && kind(x.url));
      } catch { mine = []; }
      render();
    } else grid.replaceChildren();
    window.scrollTo(0,0);
  }
  nav.children[0].onclick = () => showCatalog(true);
  nav.children[1].onclick = () => showCatalog(false);
  new MutationObserver(() => {
    if (!document.body.classList.contains('auth-locked')) return;
    if (!panel.hidden) showCatalog(false);
    mine = []; key = ''; search.value = ''; filter = 0;
  }).observe(document.body,{attributes:true,attributeFilter:['class']});
  function media(item,full) {
    const video = kind(item.url) === 3;
    const el = document.createElement(video ? 'video' : 'img');
    if (video) {
      el.playsInline = true;
      el.controls = full;
      el.muted = !full;
      el.preload = 'metadata';
      el.loop = true;
    } else {
      el.alt = full ? item.title : '';
      el.loading = full ? 'eager' : 'lazy';
      el.referrerPolicy = 'no-referrer';
    }
    el.src = item.url;
    return el;
  }
  function render() {
    filters.forEach((b,i) => b.setAttribute('aria-pressed',String(i === filter)));
    const terms = normalize(search.value).split(/\s+/);
    const list = (filter === 4 ? mine : [...mine,...shared]).filter(item => {
      const type = kind(item.url);
      const text = normalize([item.title,item.tags,['','фото картинка','gif гиф','видео video'][type]].join(' '));
      return (!filter || filter === 4 || filter === type) && terms.every(t => text.includes(t));
    });
    status.textContent = list.length ? 'Найдено · ' + list.length :
      filter === 4 && !mine.length ? 'Здесь появятся твои материалы. Нажми «Добавить».' : 'Ничего не найдено. Попробуй другой запрос или фильтр.';
    grid.replaceChildren();
    for (const item of list) {
      const card = document.createElement('button');
      card.className = 'media-card';
      const el = media(item,false), label = document.createElement('strong');
      label.textContent = item.title;
      card.append(el,label);
      if (kind(item.url) !== 1) {
        const badge = document.createElement('small');
        badge.textContent = kind(item.url) === 3 ? '▶ Видео' : 'GIF';
        card.append(badge);
      }
      el.onerror = () => { label.textContent = item.title + ' · недоступно'; card.style.minHeight = '130px'; };
      if (el.tagName === 'VIDEO') {
        card.onpointerenter = () => el.play().catch(()=>{});
        card.onpointerleave = () => el.pause();
      }
      card.onclick = () => preview(item);
      grid.append(card);
    }
  }
  filters.forEach((b,i) => b.onclick = () => { filter = i; render(); });
  search.oninput = render;
  find('.media-close').onclick = () => dialog.close();
  dialog.onclose = () => detail.replaceChildren();
  function save(items,notice) {
    try { localStorage.setItem(key,JSON.stringify(items)); }
    catch { notice.textContent = 'Не удалось сохранить. Проверь доступ к хранилищу браузера.'; return; }
    mine = items;
    dialog.close();
    render();
  }
  function preview(item) {
    find('h2').textContent = item.title;
    const el = media(item,true);
    const notice = document.createElement('p');
    notice.textContent = item.tags;
    const actions = document.createElement('div');
    actions.className = 'media-actions';
    detail.replaceChildren(el,notice,actions);
    function action(text,fn) {
      const b = document.createElement('button');
      b.className = 'media-action';
      b.textContent = text;
      b.onclick = fn;
      actions.append(b);
      return b;
    }
    function apply(target) {
      const input = document.querySelector('[data-asset-url="'+target+'"]');
      if (target === 'background') document.getElementById('backgroundType').value = kind(item.url) === 3 ? 'video' : 'image';
      input.value = item.url;
      showCatalog(false);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      document.querySelector('[data-section="'+(target === 'avatar' ? 'profile' : 'appearance')+'"]')?.click();
    }
    const buttons = [action('На фон',()=>apply('background'))];
    if (kind(item.url) !== 3) buttons.push(action('На аватар',()=>apply('avatar')));
    buttons.forEach(b => b.disabled = true);
    el.addEventListener(kind(item.url) === 3 ? 'loadedmetadata' : 'load',()=>buttons.forEach(b => b.disabled = false));
    el.onerror = () => { notice.textContent = 'Файл недоступен по этой ссылке.'; };
    if (mine.includes(item)) action('Удалить из моих',()=>save(mine.filter(x=>x!==item),notice));
    const link = document.createElement('a');
    link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = 'Оригинал ↗';
    actions.append(link);
    dialog.showModal();
  }
  find('.media-primary').onclick = () => {
    find('h2').textContent = 'Добавить в мои';
    detail.innerHTML = `<form>
      <label>Прямая ссылка на файл<input required name="url" type="url" maxlength="2048" placeholder="https://i.pinimg.com/originals/…"></label>
      <label>Название<input required name="titleText" maxlength="72" placeholder="Ночной город"></label>
      <label>Теги<input name="tags" maxlength="160" placeholder="неон, город, ночь"></label>
      <p role="alert">В Pinterest скопируй адрес изображения. Подойдут JPG, PNG, WebP, AVIF, GIF, MP4 и WebM. Сохраняется в этом браузере.</p>
      <button class="media-action media-primary">Добавить</button></form>`;
    const form = detail.querySelector('form'), notice = form.querySelector('p');
    form.onsubmit = e => {
      e.preventDefault();
      const data = new FormData(form);
      const item = {url:data.get('url').trim(),title:data.get('titleText').trim(),tags:data.get('tags').trim()};
      if (!kind(item.url)) { notice.textContent = 'Нужна прямая HTTPS-ссылка на файл, а не страница пина. В Pinterest открой картинку и скопируй адрес изображения.'; return; }
      if (!item.title) { notice.textContent = 'Укажи название.'; return; }
      if ([...mine,...shared].some(x=>x.url===item.url)) { notice.textContent = 'Такая ссылка уже есть.'; return; }
      const el = media(item,true);
      const submit = form.querySelector('button');
      submit.disabled = true;
      notice.textContent = 'Проверяем файл…';
      const timer = setTimeout(fail,15000);
      function fail() {
        clearTimeout(timer);
        submit.disabled = false;
        notice.textContent = 'Файл не открылся. Проверь ссылку.';
      }
      el.onerror = fail;
      el.addEventListener(kind(item.url) === 3 ? 'loadedmetadata' : 'load',()=>{
        clearTimeout(timer);
        if (!form.isConnected || !dialog.open || !submit.disabled) return;
        submit.disabled = false;
        search.value = ''; filter = 4;
        save([item,...mine],notice);
      });
    };
    dialog.showModal();
  };
})();
