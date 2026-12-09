import test from 'node:test';
import assert from 'node:assert/strict';
import { createSteamGamesHandler } from '../supabase/functions/steam-games/handler.mjs';

const request = query => new Request('https://example.test/steam-games', {
  method: 'POST', headers: { origin: 'https://iwtxz.su', 'content-type': 'application/json' }, body: JSON.stringify({ query })
});

test('Steam catalog search follows pages, preserves names and caches the result', async () => {
  const calls = [];
  const handler = createSteamGamesHandler({ key: 'test-key', authorize: async () => true, fetchImpl: async (url) => {
    const input = JSON.parse(url.searchParams.get('input_json'));
    assert.equal(url.searchParams.get('key'), 'test-key');
    calls.push(input.last_appid);
    return Response.json({ response: input.last_appid === 0
      ? { apps: [{ appid: 400, name: 'Portal' }], have_more_results: true, last_appid: 400 }
      : { apps: [{ appid: 620, name: 'Portal 2' }, { appid: 999, name: 'Other' }], have_more_results: false } });
  } });
  const result = await handler(request('portal'));
  assert.equal(result.status, 200);
  assert.deepEqual((await result.json()).results, [{ id: 400, name: 'Portal' }, { id: 620, name: 'Portal 2' }]);
  assert.equal((await handler(request('other'))).status, 200);
  assert.deepEqual(calls, [0, 400]);
});

test('Steam search rejects invalid input and surfaces upstream failures', async () => {
  let calls = 0;
  const handler = createSteamGamesHandler({ key: 'test-key', authorize: async () => true, fetchImpl: async () => {
    calls++; return new Response('', { status: 503 });
  } });
  assert.equal((await handler(request('x'))).status, 400);
  assert.equal(calls, 0);
  assert.equal((await handler(request('portal'))).status, 503);
  assert.equal((await handler(request('portal'))).status, 503);
  assert.equal(calls, 2);
  assert.equal((await createSteamGamesHandler({ authorize: async () => true })(request('portal'))).status, 503);
  assert.equal((await createSteamGamesHandler({ key: 'test-key', authorize: async () => false })(request('portal'))).status, 401);
});

test('concurrent searches share catalog loading and rank exact names first', async () => {
  let calls = 0;
  const handler = createSteamGamesHandler({ key: 'test-key', authorize: async () => true, fetchImpl: async () => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 10));
    return Response.json({ response: { apps: [
      { appid: 1, name: 'Other Portal' }, { appid: 2, name: 'Portal 2' }, { appid: 3, name: 'Portal' }
    ] } });
  } });
  const [first, second] = await Promise.all([handler(request('portal')), handler(request('portal'))]);
  assert.deepEqual((await first.json()).results.map(game => game.id), [3, 2, 1]);
  assert.equal((await second.json()).results.length, 3);
  assert.equal(calls, 1);
});

test('invalid Steam pagination is reported and retried', async () => {
  let calls = 0;
  const handler = createSteamGamesHandler({ key: 'test-key', authorize: async () => true, fetchImpl: async () => {
    calls++;
    return Response.json({ response: { apps: [], have_more_results: true, last_appid: 0 } });
  } });
  assert.equal((await handler(request('portal'))).status, 503);
  assert.equal((await handler(request('portal'))).status, 503);
  assert.equal(calls, 2);
});
