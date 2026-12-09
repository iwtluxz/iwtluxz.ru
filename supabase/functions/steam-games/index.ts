import { createSteamGamesHandler } from './handler.mjs';

Deno.serve(createSteamGamesHandler({
  key: Deno.env.get('STEAM_WEB_API_KEY'),
  authorize: async (request: Request) => {
    const authorization = request.headers.get('authorization');
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !anonKey) throw new Error('Supabase authentication is not configured');
    if (!authorization) return false;
    const response = await fetch(`${url}/auth/v1/user`, {
      headers: { authorization, apikey: anonKey },
      signal: AbortSignal.timeout(10000)
    });
    if (response.status === 401 || response.status === 403) return false;
    if (!response.ok) throw new Error(`Supabase authentication returned ${response.status}`);
    const user = await response.json();
    return typeof user.id === 'string' && user.id.length > 0;
  }
}));
