const origins = new Set(['https://iwtxz.su', 'https://www.iwtxz.su', 'http://localhost:49187', 'http://127.0.0.1:49187']);
const catalogLifetime = 6 * 60 * 60 * 1000;

export function createSteamGamesHandler({ key, authorize, fetchImpl = fetch, now = Date.now }) {
  let catalog = null, expires = 0, pending = null;
  async function loadCatalog() {
    if (catalog && now() < expires) return catalog;
    if (pending) return pending;
    pending = (async () => {
      const entries = [];
      let cursor = 0;
      for (let page = 0; page < 40; page++) {
        const url = new URL('https://api.steampowered.com/IStoreService/GetAppList/v1/');
        url.searchParams.set('key', key);
        url.searchParams.set('input_json', JSON.stringify({ include_games: true, max_results: 50000, last_appid: cursor }));
        let response;
        try {
          response = await fetchImpl(url, { signal: AbortSignal.timeout(20000) });
        } catch {
          throw new Error('Steam catalog request failed');
        }
        if (!response.ok) throw new Error(`Steam catalog returned ${response.status}`);
        const data = (await response.json())?.response;
        if (!Array.isArray(data?.apps)) throw new Error('Invalid Steam catalog response');
        for (const app of data.apps) {
          if (!Number.isSafeInteger(app.appid) || app.appid <= 0 || typeof app.name !== 'string') continue;
          const name = app.name.replace(/[|\r\n\u0000-\u001f]/g, ' ').trim().slice(0, 80);
          if (name) entries.push({ id: app.appid, name });
        }
        if (!data.have_more_results) {
          catalog = entries; expires = now() + catalogLifetime;
          return catalog;
        }
        if (!Number.isSafeInteger(data.last_appid) || data.last_appid <= cursor) throw new Error('Invalid Steam catalog cursor');
        cursor = data.last_appid;
      }
      throw new Error('Steam catalog exceeds page limit');
    })();
    try { return await pending; } finally { pending = null; }
  }
  return async request => {
    const origin = request.headers.get('origin');
    const headers = { 'cache-control': 'no-store', 'vary': 'Origin', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (origin && !origins.has(origin)) return Response.json({ error: 'Недопустимый адрес сайта.' }, { status: 403, headers });
    if (origin) headers['access-control-allow-origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return Response.json({ error: 'Используй POST.' }, { status: 405, headers });
    try {
      if (!authorize || !await authorize(request)) return Response.json({ error: 'Войди в аккаунт ещё раз.' }, { status: 401, headers });
    } catch (error) {
      console.error('Steam search authentication failed:', error.message);
      return Response.json({ error: 'Не удалось проверить вход. Попробуй позже.' }, { status: 503, headers });
    }
    if (!key) return Response.json({ error: 'Каталог Steam ещё не настроен.' }, { status: 503, headers });
    let input;
    try { input = await request.json(); } catch { return Response.json({ error: 'Укажи название игры.' }, { status: 400, headers }); }
    const query = typeof input?.query === 'string' ? input.query.trim().toLocaleLowerCase() : '';
    if (query.length < 2 || query.length > 80) return Response.json({ error: 'Введи от 2 до 80 символов.' }, { status: 400, headers });
    try {
      const groups = [[], [], []];
      for (const item of await loadCatalog()) {
        const name = item.name.toLocaleLowerCase();
        const rank = name === query ? 0 : name.startsWith(query) ? 1 : name.includes(query) ? 2 : -1;
        if (rank >= 0 && groups[rank].length < 30) groups[rank].push(item);
      }
      const results = groups.flat().slice(0, 30);
      return Response.json({ results }, { headers });
    } catch (error) {
      console.error('Steam catalog unavailable:', error.message);
      return Response.json({ error: 'Не удалось загрузить каталог Steam. Попробуй позже.' }, { status: 503, headers });
    }
  };
}
