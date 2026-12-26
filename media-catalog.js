(() => {
  'use strict';
  if (location.pathname === '/index.html') {
    history.replaceState(history.state, '', '/' + location.search + location.hash);
  }
  // Only public Pinterest profile widgets. No visitor session or API keys.
  const sources = {
    unsplash: 'фото природа пейзаж горы обои фотография',
    wallpaperscraft: 'обои заставки фон',
    behance: 'дизайн графика искусство арт',
    giphy: 'анимация стикеры',
    bmw: 'машина автомобили бмв авто',
    pinterest: 'идеи вдохновение эстетика',
    dribbble: 'иллюстрация рисунок дизайн',
    archdigest: 'дом архитектура интерьер',
    natgeo: 'природа путешествия животные',
    crunchyroll: 'аниме манга',
    animeart: 'аниме арт манга',
    wallpaperflare: 'обои фон заставки',
    tenor: 'анимация реакции'
  };
  let shared = [], loading = false, missing = 0, refreshed = 0;
  let activeRequest, poll, limit = 36, results = [];
  function cleanText(value) {
    return typeof value === 'string' ? value.replace(/&(?:amp;)?#(x[0-9a-f]{1,6}|[0-9]{1,7});/gi, (_, raw) => {
      const n = raw[0].toLowerCase()==='x' ? parseInt(raw.slice(1),16) : Number(raw);
      return n>0 && n<=0x10ffff ? String.fromCodePoint(n) : '';
    }).replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim().slice(0,320) : '';
  }
  function publicPin(pin, author) {
    const id = String(pin?.id || '');
    if (!/^\d{5,24}$/.test(id)) return;
    const pics = Object.values(pin.images || {}).filter(pic =>
      typeof pic?.url === 'string' && /^https:\/\/i\.pinimg\.com\/[a-z0-9._/-]+\.(?:png|webp|gif|jpe?g|avif)$/i.test(pic.url));
    const gif = pics.find(pic => /\.gif$/i.test(pic.url));
    const pic = gif || pin.images?.['736x'] || pin.images?.['564x'] || pics[0];
    if (!pic || !pics.includes(pic)) return;
    const text = cleanText(pin.description || pin.title || pin.grid_title);
    const board = cleanText(pin.board?.name);
    const title = text.split(/[#|]/)[0].trim() || board || '@'+author;
    return {id, author, title, tags:[text,board,author,sources[author]].join(' '),
      url:pic.url, video:!!pin.is_video && !gif,
      ratio: Math.max(.45,Math.min(2,Number(pic.width)/Number(pic.height)||.8))};
  }
  async function loadProfile(author, signal) {
    const res = await fetch('https://widgets.pinterest.com/v3/pidgets/users/'+author+'/pins/', {
      credentials:'omit', referrerPolicy:'no-referrer',signal,cache:'no-cache'
    });
    if (!res.ok) throw Error('Widget unavailable');
    const data = (await res.json()).data;
    const items = data.pins.slice(0,50).map(pin=>publicPin(pin,author)).filter(Boolean);
    if (!items.length) throw Error('Empty widget');
    return items;
  }
  function mix(groups) {
    const ids = new Set(), urls = new Set(), items = [];
    for (let i=0;i<50;i++) for (const list of groups.values()) {
      const pin = list[i];
      if (!pin || ids.has(pin.id) || urls.has(pin.url)) continue;
      items.push(pin); ids.add(pin.id); urls.add(pin.url);
    }
    return items;
  }
  const profiles = new Map();
  async function updateFeed(force=false) {
    if (loading || panel.hidden || document.hidden || (!force && Date.now()-refreshed<300000)) return;
    const request = activeRequest = new AbortController();
    const timer = setTimeout(()=>request.abort(),15000);
    loading = true;
    syncStatus();
    const authors = Object.keys(sources);
    const next = new Map();
    async function worker() {
      while (authors.length && !request.signal.aborted) {
        const author = authors.shift();
        try {
          const items = await loadProfile(author, request.signal);
          if (request!==activeRequest) return;
          next.set(author,items);
          if (!shared.length) {
            shared = items;
            render();
          }
        } catch { /* Retain the last good response for this profile. */ }
      }
    }
    await Promise.all(Array.from({length:4},worker));
    clearTimeout(timer);
    if (request!==activeRequest) return;
    loading = false;
    missing = Object.keys(sources).length-next.size;
    if (next.size) refreshed = Date.now();
    for (const author of Object.keys(sources)) {
      if(next.has(author)) profiles.set(author,next.get(author));
    }
    const mixed = mix(profiles);
    if (mixed.length && (force || mixed.length!==shared.length || mixed.some((x,i)=>x.id!==shared[i]?.id))) {
      shared = mixed;
      render();
    } else syncStatus();
  }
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
        <input type="search" aria-label="Поиск по каталогу" placeholder="Поиск по ленте Pinterest"></label>
      <div class="media-filters" role="group" aria-label="Фильтры">
        <button aria-pressed="true">Все</button><button>Фото</button><button>GIF</button><button>Видео</button><button>Мои</button>
      </div>
      <button class="media-action media-primary">＋ Добавить</button>
    </div>
    <div class="media-info"><p role="status"></p><button class="media-reload">Обновить</button></div>
    <div class="media-grid"></div><button class="media-action media-more" hidden>Показать ещё</button>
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
      limit=36;
      render();
      updateFeed();
      clearInterval(poll);
      poll=setInterval(()=>updateFeed(),300000);
    } else {
      clearInterval(poll);
      activeRequest?.abort();
      activeRequest=null;
      loading=false;
      resetGrid();
    }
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
  const more=find('.media-more'), reload=find('.media-reload');
  reload.onclick = ()=>updateFeed(true);
  document.addEventListener('visibilitychange',()=>updateFeed());
  function syncStatus() {
    reload.disabled=loading;
    reload.hidden=filter===4;
    if(filter===4) {
      status.textContent=mine.length?'Мои · '+results.length:'Здесь появятся твои материалы. Нажми «Добавить».';
      return;
    }
    const label = results.length ? 'Pinterest · '+results.length+' пинов' :
      !shared.length ? 'Лента Pinterest недоступна. Попробуй обновить.' :
      filter===2 ? 'В ленте сейчас нет прямых GIF. Можно добавить свой.' :
      'Нет совпадений. Попробуй другой запрос или фильтр.';
    status.textContent=loading && !shared.length?'Загружаем Pinterest…':
      label+(loading?' · обновляем…':missing && shared.length?' · часть источников недоступна':'');
  }
  function typeOf(item) { return item.video ? 3 : kind(item.url); }
  // All pages share the same column heights. Preserve DOM and keyboard order.
  function layoutCards() {
    if (panel.hidden || !grid.clientWidth) return;
    const narrow = matchMedia('(max-width:760px)').matches;
    const gap = narrow ? 10 : 16;
    const width = grid.clientWidth;
    const count = narrow ? 2 : Math.max(2,Math.floor((width+gap)/(260+gap)));
    const column = (width-gap*(count-1))/count;
    grid.style.setProperty('--pin-width', column+'px');
    const bottoms = Array(count).fill(0);
    const cards = Array.from(grid.children);
    const heights = cards.map(card => card.getBoundingClientRect().height);
    cards.forEach((card,i)=>{
      const x = bottoms.indexOf(Math.min(...bottoms));
      card.style.left = x*(column+gap)+'px';
      card.style.top = bottoms[x]+'px';
      bottoms[x] += heights[i]+gap;
    });
    grid.style.height = Math.max(0,Math.max(...bottoms)-gap)+'px';
  }
  let layoutFrame;
  function scheduleLayout() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(layoutCards);
  }
  const cardSizes = new ResizeObserver(scheduleLayout);
  let measuredWidth = 0;
  new ResizeObserver(([entry])=>{
    if (measuredWidth === entry.contentRect.width) return;
    measuredWidth = entry.contentRect.width;
    layoutCards();
  }).observe(grid);
  window.addEventListener('resize',layoutCards);
  function resetGrid(){
    cardSizes.disconnect();
    grid.replaceChildren();
    grid.style.height='0px';
  }
  function render() {
    filters.forEach((b,i) => b.setAttribute('aria-pressed',String(i === filter)));
    const terms = normalize(search.value).split(/\s+/);
    results = (filter === 4 ? mine : shared).filter(item => {
      const type = typeOf(item);
      const text = normalize([item.title,item.tags,['','фото картинка','gif гиф','видео video'][type]].join(' '));
      return (!filter || filter === 4 || filter === type) && terms.every(t => text.includes(t));
    });
    syncStatus();
    resetGrid();
    appendPage(0);
  }
  function appendPage(start) {
    more.hidden=limit>=results.length;
    const batch=document.createDocumentFragment();
    for (const item of results.slice(start,limit)) {
      const card = document.createElement('button');
      card.className = 'media-card';
      const el = media(item,false), label = document.createElement('strong');
      label.textContent = item.title;
      if(item.ratio) el.style.aspectRatio=String(item.ratio);
      card.append(el,label);
      if (typeOf(item) !== 1) {
        const badge = document.createElement('small');
        badge.textContent = typeOf(item) === 3 ? '▶ Видео' : 'GIF';
        card.append(badge);
      }
      el.onerror = () => { label.textContent = item.title + ' · недоступно'; card.style.minHeight = '130px'; };
      if (el.tagName === 'VIDEO') {
        card.onpointerenter = () => el.play().catch(()=>{});
        card.onpointerleave = () => el.pause();
      }
      card.onclick = () => preview(item);
      batch.append(card);
      cardSizes.observe(card);
    }
    grid.append(batch);
    layoutCards();
  }
  more.onclick=()=>{
    if(more.hidden || panel.hidden)return;
    const start=limit;
    limit+=36;
    appendPage(start);
  };
  if('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      if(entries[0].isIntersecting)more.click();
    },{rootMargin:'500px'}).observe(more);
  }
  filters.forEach((b,i) => b.onclick = () => { filter = i; limit=36; render(); });
  search.oninput = ()=>{limit=36;render();};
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
    notice.textContent = item.author ? 'Pinterest · @'+item.author+(item.video?' · Видео доступно в оригинальном пине':'') : item.tags;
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
    const buttons = item.video ? [] : [action('На фон',()=>apply('background'))];
    if (typeOf(item) !== 3) buttons.push(action('На аватар',()=>apply('avatar')));
    buttons.forEach(b => b.disabled = true);
    el.addEventListener(kind(item.url) === 3 ? 'loadedmetadata' : 'load',()=>buttons.forEach(b => b.disabled = false));
    el.onerror = () => { notice.textContent = 'Файл недоступен по этой ссылке.'; };
    if (mine.includes(item)) action('Удалить из моих',()=>save(mine.filter(x=>x!==item),notice));
    if (item.id && !mine.some(x=>x.url===item.url)) action('В мои',()=>save([item,...mine],notice));
    const link = document.createElement('a');
    link.href = /^\d{5,24}$/.test(item.id) ? 'https://www.pinterest.com/pin/'+item.id+'/' : item.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = item.id ? (item.video ? 'Смотреть в Pinterest ↗' : 'Пин в Pinterest ↗') : 'Оригинал ↗';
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
      if (mine.some(x=>x.url===item.url)) { notice.textContent = 'Такая ссылка уже есть.'; return; }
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
