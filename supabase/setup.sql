-- Run once in the SQL Editor of a dedicated Supabase project, as postgres.
-- Safe to run again: existing profiles and uploaded files are retained.
-- Auth configuration: enable password sign-ups and DISABLE Confirm email.
-- Addresses in accounts.iwtxz.ru are login aliases, never real mailboxes.
begin;

create schema if not exists private;

create table if not exists public.profile_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9_-]{2,31}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.profile_drafts (
  user_id uuid primary key references public.profile_accounts(user_id) on delete cascade,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);
create table if not exists public.profile_published (
  username text primary key references public.profile_accounts(username) on delete cascade,
  user_id uuid not null unique references public.profile_accounts(user_id) on delete cascade,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  published_at timestamptz not null default now()
);
create table if not exists private.profile_owner_claims (
  username text primary key,
  token_hash text not null,
  expires_at timestamptz not null,
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profile_accounts enable row level security;
alter table public.profile_drafts enable row level security;
alter table public.profile_published enable row level security;
alter table private.profile_owner_claims enable row level security;
revoke all on public.profile_accounts, public.profile_drafts, public.profile_published from public, anon, authenticated;
revoke all on private.profile_owner_claims from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.profile_accounts, public.profile_drafts to authenticated;
grant select (username, settings, published_at) on public.profile_published to anon, authenticated;

drop policy if exists iwtxz_accounts_read_own on public.profile_accounts;
create policy iwtxz_accounts_read_own on public.profile_accounts for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists iwtxz_drafts_read_own on public.profile_drafts;
create policy iwtxz_drafts_read_own on public.profile_drafts for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists iwtxz_published_read on public.profile_published;
create policy iwtxz_published_read on public.profile_published for select to anon, authenticated using (true);

create or replace function private.profile_username(value text)
returns text language plpgsql immutable set search_path = '' as $$
declare result text := lower(btrim(coalesce(value, '')));
begin
  if result !~ '^[a-z0-9][a-z0-9_-]{2,31}$' then
    raise exception using errcode = '22023', message = 'Логин: 3–32 латинские буквы, цифры, _ и -; первый символ — буква или цифра.';
  end if;
  return case when result = 'strelok' then 'strelokk' else result end;
end;
$$;
create or replace function private.profile_reserved(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value = any(array['iwtlu','shakzy','strelokk','strelok','icetearz','eris','admin','api','index','assets']);
$$;

-- Run SELECT private.issue_owner_claim('iwtlu') in the SQL Editor.
-- The returned code is shown once: use it in the owner's registration form.
-- This function is intentionally NOT callable through the public Data API.
create or replace function private.issue_owner_claim(requested_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_username text := private.profile_username(requested_username);
  token text;
begin
  if not private.profile_reserved(v_username) then
    raise exception using errcode = '22023', message = 'Код владельца нужен только для существующего профиля.';
  end if;
  if exists(select 1 from public.profile_accounts a where a.username = v_username) then
    raise exception using errcode = '23505', message = 'Аккаунт этого владельца уже создан.';
  end if;
  token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into private.profile_owner_claims(username, token_hash, expires_at)
    values (v_username, encode(sha256(convert_to(token, 'UTF8')), 'hex'), now() + interval '24 hours')
  on conflict (username) do update set token_hash = excluded.token_hash,
    expires_at = excluded.expires_at, used_by = null, used_at = null, created_at = now();
  return token;
end;
$$;
revoke all on function private.issue_owner_claim(text) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.issue_owner_claim(text) to service_role;

create or replace function private.profile_validate_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_username text;
  owner_code text;
  claimed_username text;
begin
  if jsonb_typeof(coalesce(new.raw_user_meta_data, '{}'::jsonb)) <> 'object' then
    raise exception using errcode = '22023', message = 'Некорректные данные регистрации.';
  end if;
  v_username := private.profile_username(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  if lower(coalesce(new.email, '')) <> v_username || '@accounts.iwtxz.ru' then
    raise exception using errcode = '22023', message = 'Используйте регистрацию с логином в кабинете iwtxz.';
  end if;
  if private.profile_reserved(v_username) and coalesce(new.raw_app_meta_data->>'profile_owner', 'false') <> 'true' then
    owner_code := coalesce(new.raw_user_meta_data->>'owner_claim', '');
    if owner_code !~ '^[a-f0-9]{64}$' then
      raise exception using errcode = '42501', message = 'Этот логин закреплён за владельцем. Нужен код владельца.';
    end if;
    update private.profile_owner_claims c set used_by = new.id, used_at = now()
      where c.username = v_username and c.used_at is null and c.expires_at > now()
        and c.token_hash = encode(sha256(convert_to(owner_code, 'UTF8')), 'hex')
      returning c.username into claimed_username;
    if claimed_username is null then
      raise exception using errcode = '42501', message = 'Код владельца неверный, уже использован или истёк.';
    end if;
  end if;
  new.raw_user_meta_data := (coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'owner_claim') || jsonb_build_object('username', v_username);
  return new;
end;
$$;
create or replace function private.profile_create_auth_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profile_accounts(user_id, username)
    values (new.id, private.profile_username(new.raw_user_meta_data->>'username'));
  return new;
end;
$$;
create or replace function private.profile_keep_login()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email and exists(select 1 from public.profile_accounts where user_id = old.id) then
    raise exception using errcode = '22023', message = 'Логин аккаунта нельзя изменить.';
  end if;
  return new;
end;
$$;
drop trigger if exists iwtxz_validate_auth_user on auth.users;
create trigger iwtxz_validate_auth_user before insert on auth.users for each row execute function private.profile_validate_auth_user();
drop trigger if exists iwtxz_create_auth_account on auth.users;
create trigger iwtxz_create_auth_account after insert on auth.users for each row execute function private.profile_create_auth_account();
drop trigger if exists iwtxz_keep_auth_login on auth.users;
create trigger iwtxz_keep_auth_login before update of email on auth.users for each row execute function private.profile_keep_login();
revoke all on function private.profile_username(text), private.profile_reserved(text), private.profile_validate_auth_user(), private.profile_create_auth_account(), private.profile_keep_login() from public, anon, authenticated;

create or replace function private.profile_default(username text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare result jsonb;
begin
  result := jsonb_build_object(
    'id', username, 'owner', username, 'title', username, 'nickname', username,
    'description', '', 'discord', '', 'telegram', '', 'steam', '',
    'avatar', 'img/mainavatar.gif?v=753a752807b3', 'background', 'img/background.mp4', 'backgroundType', 'video',
    'music', 'sound/sound.mp3?v=146f58f1ac20', 'musicTitle', 'one more time', 'musicCover', 'img/mysoundicon.png?v=452f20b76fc7',
    'avatarSize', 150, 'backgroundDim', 58, 'accentColor', '#f5f5f7', 'font', 'minecraft',
    'entryText', 'click to enter...', 'showDiscord', true, 'musicLoop', true,
    'customFont', '', 'musicPlayerStyle', 'classic', 'avatarShape', 'circle',
    'nicknameGradient', false, 'nicknameGradientStart', '#ffffff', 'nicknameGradientEnd', '#a1a1aa', 'nicknameGradientAngle', 90,
    'discordUserId', '', 'discordSync', false, 'discordCardStyle', 'glass', 'discordCardColor', '#111111',
    'discordCardOpacity', 65, 'discordCardRadius', 18, 'discordUseAvatar', true,
    'discordShowStatus', true, 'discordShowBadges', true, 'discordShowActivity', true,
    'showButterfly', false, 'profileBadges', '[]'::jsonb, 'settingsVersion', 3,
    'publicUrl', '/profile.html?u=' || username,
    'updatedAt', floor(extract(epoch from now()) * 1000)::bigint
  );
  result := result || jsonb_build_object('nicknameAnimation', 'none', 'avatarDecoration', 'none',
    'vk', '', 'youtube', '', 'twitch', '', 'tiktok', '', 'instagram', '', 'github', '',
    'spotify', '', 'x', '', 'soundcloud', '', 'reddit', '', 'boosty', '', 'website', '');
  result := result || jsonb_build_object('backgroundEffect','none','effectIntensity',50,
    'profileTilt',false,'cursorStyle','default','customCursor','','favicon','', 'avatarFit','cover');
  result := result || jsonb_build_object('profileScale',100,'nicknameSize',32,'discordShowCopyHint',true);
  result := result || jsonb_build_object('descriptionSize',16,'cursorSize',24,'cursorOpacity',100,'cursorColor','#ffffff',
    'cursorHotspot','center','typewriterEnabled',false,'typewriterText','','typewriterSpeed',70,
    'seasonalTheme','none','objectPositions','{}'::jsonb);
  result := result || jsonb_build_object('descriptionAnimation','none','layoutVersion',2,
    'descriptionColor','','showProfileViews',false,'discordBadgeLimit',6,
    'descriptionGradient',false,'descriptionGradientAnimated',false,'descriptionGradientStart','#ffffff',
    'descriptionGradientEnd','#8b5cf6','descriptionGradientAngle',90,'descriptionGradientSpeed',6,
    'profileViewsStyle','text','profileViewsSize',12,'profileViewsColor','#b6b4bd');
  if username not in ('iwtlu','shakzy','strelokk') then
    result := result || jsonb_build_object('avatar','','background','','music','','musicTitle','','musicCover','');
  end if;
  if username = 'iwtlu' then result := result || jsonb_build_object(
    'nickname', 'Ɨ ω ŧ Ł υ', 'description', 'малыш, ты знала, что все закончится так',
    'discord', 'iwtluz', 'telegram', 'https://t.me/iwtluz', 'steam', 'https://steamcommunity.com/id/meintofores');
  elsif username = 'shakzy' then result := result || jsonb_build_object(
    'description', 'Respect the past, create the future', 'discord', 'mrshakzzy',
    'avatar', 'img/avatar_shakzy.jpg', 'background', 'img/gif_shakzy.gif', 'backgroundType', 'image',
    'music', 'sound/sound2.mp3', 'musicTitle', 'RJ Pasin - Chad', 'musicCover', 'img/shakzysoundicon.png');
  elsif username = 'strelokk' then result := result || jsonb_build_object(
    'description', 'The only way to do great work is to love what you do', 'discord', 'phantom576.',
    'avatar', 'img/strelokkavatar.gif', 'background', 'img/artem.gif', 'backgroundType', 'image',
    'music', 'sound/sound1.mp3', 'musicTitle', 'whitek3d - STATUS', 'musicCover', 'img/strelokksoundicon.png');
  end if;
  result := result || jsonb_build_object('discordBadges', case
    when username='iwtlu' then '["nitro","house-bravery","server-booster","active-developer"]'::jsonb
    when username in ('shakzy','strelokk') then '["nitro","house-bravery"]'::jsonb
    else '[]'::jsonb end);
  result := result || jsonb_build_object('discordHiddenBadges','[]'::jsonb);
  return result;
end;
$$;

create or replace function private.profile_text(input jsonb, key text, fallback text, maximum integer)
returns text language plpgsql immutable set search_path = '' as $$
declare value text;
begin
  if not input ? key then return fallback; end if;
  if jsonb_typeof(input->key) <> 'string' then raise exception using errcode = '22023', message = 'Некорректное текстовое поле: ' || key; end if;
  value := btrim(input->>key);
  if char_length(value) > maximum then raise exception using errcode = '22023', message = 'Слишком длинное поле: ' || key; end if;
  return value;
end;
$$;
create or replace function private.profile_https(value text)
returns boolean language sql immutable set search_path = '' as $$
  select value ~ '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$';
$$;
create or replace function private.profile_asset(value text, user_id uuid)
returns text language plpgsql immutable set search_path = '' as $$
declare match text[];
begin
  if value = '' then return value; end if;
  if value ~ '^/?(img|sound|font)/[A-Za-z0-9_./-]+([?][A-Za-z0-9_=&.-]*)?$'
    and split_part(value, '?', 1) !~ '(^|/)[.][.](/|$)' then return value; end if;
  if not private.profile_https(value) then raise exception using errcode = '22023', message = 'Неверная ссылка на файл.'; end if;
  if value like '%/storage/v1/object/public/profile-assets/%' then
    match := regexp_match(value, '^https://[^/]+/storage/v1/object/public/profile-assets/([a-f0-9-]{36})/[a-f0-9]{32}[.](png|jpg|jpeg|gif|webp|mp3|ogg|wav|m4a|mp4|webm|woff|woff2|ttf|otf)$');
    if match is null or match[1] <> user_id::text then raise exception using errcode = '42501', message = 'Можно использовать только свои загруженные файлы.'; end if;
  end if;
  return value;
end;
$$;
create or replace function private.profile_number(input jsonb, key text, fallback integer, minimum integer, maximum integer)
returns integer language plpgsql immutable set search_path = '' as $$
declare value numeric;
begin
  if not input ? key then return fallback; end if;
  if jsonb_typeof(input->key) <> 'number' then raise exception using errcode = '22023', message = 'Некорректное числовое поле: ' || key; end if;
  value := (input->>key)::numeric;
  if value < minimum or value > maximum then raise exception using errcode = '22023', message = 'Значение вне допустимого диапазона: ' || key; end if;
  return round(value)::integer;
end;
$$;
create or replace function private.profile_boolean(input jsonb, key text, fallback boolean)
returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if not input ? key then return fallback; end if;
  if jsonb_typeof(input->key) <> 'boolean' then raise exception using errcode = '22023', message = 'Некорректный переключатель: ' || key; end if;
  return (input->>key)::boolean;
end;
$$;
create or replace function private.profile_discord_badges(input jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare item jsonb; result jsonb := '[]'::jsonb;
begin
  if input is null or jsonb_typeof(input) <> 'array' then
    raise exception using errcode='22023',message='Значки Discord должны быть списком.';
  end if;
  if jsonb_array_length(input) > 32 then
    raise exception using errcode='22023',message='Можно выбрать до 32 значков Discord.';
  end if;
  for item in select * from jsonb_array_elements(input) loop
    if jsonb_typeof(item) <> 'string' or (item #>> '{}') not in ('staff','partner','hypesquad-events','bug-hunter-level-1','bug-hunter-level-2','house-bravery','house-brilliance','house-balance','early-supporter','early-verified-developer','moderator-alumni','server-booster','nitro','active-developer','nitro-current','nitro-basic','nitro-bronze','nitro-silver','nitro-gold','nitro-platinum','nitro-diamond','nitro-emerald','nitro-ruby','nitro-opal','nitro-legacy-bronze','nitro-legacy-silver','nitro-legacy-gold','nitro-legacy-platinum','nitro-legacy-diamond','nitro-legacy-emerald','nitro-legacy-ruby','nitro-legacy-fire','server-booster-1','server-booster-2','server-booster-3','server-booster-6','server-booster-9','server-booster-12','server-booster-15','server-booster-18','server-booster-24','streaming-newcomer','streaming-fledgling','streaming-breakout','streaming-standout','streaming-trendsetter','streaming-headliner','streaming-star','streaming-sensation','streaming-visionary','streaming-phenomenon','account-age-seed','account-age-sprout','account-age-bud','account-age-sapling','account-age-blossom','account-age-redwood','account-age-sequoia','account-age-bristlecone','account-age-stromatolite','account-age-primordial','game-time-casual','game-time-recreational','game-time-dedicated','game-time-committed','game-time-serious','game-time-devoted','game-time-seasoned','game-time-ironclad','game-time-unshakeable','game-time-eternal','game-variety-sampler','game-variety-dabbler','game-variety-enthusiast','game-variety-ranger','game-variety-explorer','game-variety-adventurer','game-variety-voyager','game-variety-maverick','game-variety-polymath','game-variety-universalist','gifting-patron','gifting-champion','gifting-luminary','gifting-icon','gifting-hero','gifting-legend','quest','orbs','legacy-username','last-meadow','lootbox','moderator-legacy','partner-legacy','house-balance-gold','house-balance-koth','supports-commands','automod','verified-bot','premium-bot') then
      raise exception using errcode='22023',message='Неизвестный значок Discord.';
    end if;
    if not result @> jsonb_build_array(item) then result := result || jsonb_build_array(item); end if;
  end loop;
  return result;
end;
$$;

create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  defaults jsonb := private.profile_default(username);
  result jsonb;
  item record;
  value text;
  badge jsonb;
  badges jsonb := '[]'::jsonb;
  positions jsonb := '{}'::jsonb;
  point jsonb;
begin
  if input is null or jsonb_typeof(input) <> 'object' or octet_length(input::text) > 32768 then
    raise exception using errcode = '22023', message = 'Некорректные настройки страницы.';
  end if;
  if (input ? 'id' and input->>'id' <> username) or (input ? 'owner' and input->>'owner' <> username) then
    raise exception using errcode = '42501', message = 'Можно изменять только свою страницу.';
  end if;
  result := jsonb_build_object('id', username, 'owner', username, 'publicUrl', '/profile.html?u=' || username,
    'updatedAt', floor(extract(epoch from now()) * 1000)::bigint);
  for item in select * from (values ('title',80),('nickname',40),('description',500),('discord',60),('musicTitle',100),('entryText',80)) as fields(key, maximum) loop
    value := private.profile_text(input, item.key, defaults->>item.key, item.maximum);
    if value = '' and item.key in ('title','nickname') then value := username; end if;
    if value = '' and item.key = 'entryText' then value := defaults->>item.key; end if;
    result := result || jsonb_build_object(item.key, value);
  end loop;
  foreach value in array array['telegram','steam','vk','youtube','twitch','tiktok','instagram','github','spotify','x','soundcloud','reddit','boosty','website'] loop
    result := result || jsonb_build_object(value, private.profile_text(input, value, '', 500));
    if result->>value <> '' and not private.profile_https(result->>value) then
      raise exception using errcode = '22023', message = 'Ссылки на соцсети должны начинаться с https://.';
    end if;
  end loop;
  foreach value in array array['avatar','background','music','musicCover','customFont','customCursor','favicon'] loop
    result := result || jsonb_build_object(value, private.profile_asset(private.profile_text(input, value, defaults->>value, 2048), user_id));
  end loop;
  value := private.profile_text(input, 'backgroundType', defaults->>'backgroundType', 10);
  if value not in ('image','video') then raise exception using errcode = '22023', message = 'Неизвестный тип фона.'; end if;
  result := result || jsonb_build_object('backgroundType', value);
  value := private.profile_text(input, 'font', defaults->>'font', 20);
  if value not in ('minecraft','system','custom') then raise exception using errcode = '22023', message = 'Неизвестный шрифт.'; end if;
  result := result || jsonb_build_object('font', value);
  for item in select * from (values ('accentColor','#f5f5f7'),('nicknameGradientStart','#ffffff'),('nicknameGradientEnd','#a1a1aa'),('discordCardColor','#111111')) as colors(key, fallback) loop
    value := private.profile_text(input, item.key, item.fallback, 7);
    if value !~ '^#[a-fA-F0-9]{6}$' then raise exception using errcode = '22023', message = 'Некорректный цвет: ' || item.key; end if;
    result := result || jsonb_build_object(item.key, lower(value));
  end loop;
  value := private.profile_text(input, 'musicPlayerStyle', 'classic', 12);
  if value not in ('classic','compact') then raise exception using errcode = '22023', message = 'Неизвестный вид плеера.'; end if;
  result := result || jsonb_build_object('musicPlayerStyle', value);
  value := private.profile_text(input, 'avatarShape', 'circle', 12);
  if value not in ('circle','rounded','square') then raise exception using errcode = '22023', message = 'Неизвестная форма аватарки.'; end if;
  result := result || jsonb_build_object('avatarShape', value);
  value := private.profile_text(input, 'discordCardStyle', 'glass', 12);
  if value not in ('glass','solid','minimal') then raise exception using errcode = '22023', message = 'Неизвестный вид карточки Discord.'; end if;
  result := result || jsonb_build_object('discordCardStyle', value);
  value := private.profile_text(input, 'discordUserId', '', 20);
  if value <> '' and value !~ '^[0-9]{17,20}$' then raise exception using errcode = '22023', message = 'ID Discord должен содержать от 17 до 20 цифр.'; end if;
  result := result || jsonb_build_object('discordUserId', value);
  if input ? 'profileBadges' then
    if jsonb_typeof(input->'profileBadges') <> 'array' or jsonb_array_length(input->'profileBadges') > 7 then
      raise exception using errcode = '22023', message = 'Некорректный список украшений.';
    end if;
    for badge in select * from jsonb_array_elements(input->'profileBadges') loop
      if jsonb_typeof(badge) <> 'string' or (badge #>> '{}') not in ('star','heart','moon','sparkle','code','music','flower') then
        raise exception using errcode = '22023', message = 'Неизвестное украшение профиля.';
      end if;
      if not badges @> jsonb_build_array(badge) then badges := badges || jsonb_build_array(badge); end if;
    end loop;
  end if;
  value := private.profile_text(input, 'nicknameAnimation', 'none', 20);
  if value not in ('none','glow','pulse','float','shimmer','glitch','typewriter','blur','flicker','bounce','wave','neon','rainbow','outline','scanline','spotlight','echo','orbit','heartbeat') then
    raise exception using errcode = '22023', message = 'Неизвестная анимация ника.';
  end if;
  result := result || jsonb_build_object('nicknameAnimation', value);
  value := private.profile_text(input,'descriptionAnimation','none',20);
  if value not in ('none','glow','pulse','float','shimmer','reveal','flicker','wave','gradient') then
    raise exception using errcode='22023',message='Неизвестная анимация описания.';
  end if;
  result := result || jsonb_build_object('descriptionAnimation',value,'layoutVersion',private.profile_number(input,'layoutVersion',1,1,2));
  value := private.profile_text(input, 'avatarDecoration', 'none', 48);
  if value not in ('none','discord','phoenix','heartbloom','shy','sakura','moon','embers','aurora','cat','rainbow','firecrackers','flame-sword','steampunk-cat','potion','lotus','snowglobe','bubble-tea','black-hole','ufo','fox-hat','lovestruck','crystal-ball','hex-lights','solar-orbit','honeyblossom','heartstrings','chromawave','koi','portal-blue','cozy-cat','lightning','constellations','head-clouds','strawberry','neon-cat','runes','rainy-mood','glitch-frame') and value !~ '^discord-a_[a-f0-9]{32}$' then
    raise exception using errcode = '22023', message = 'Неизвестное украшение аватара.';
  end if;
  result := result || jsonb_build_object('avatarDecoration', value, 'profileBadges', badges, 'settingsVersion', 7);
  result := result || jsonb_build_object('profileScale',private.profile_number(input,'profileScale',100,70,120),'nicknameSize',private.profile_number(input,'nicknameSize',32,18,52),'discordShowCopyHint',private.profile_boolean(input,'discordShowCopyHint',true));
  result := result || jsonb_build_object('descriptionSize',private.profile_number(input,'descriptionSize',16,10,32),
    'cursorSize',private.profile_number(input,'cursorSize',24,12,96),
    'cursorOpacity',private.profile_number(input,'cursorOpacity',100,20,100),
    'typewriterSpeed',private.profile_number(input,'typewriterSpeed',70,20,200),
    'typewriterEnabled',private.profile_boolean(input,'typewriterEnabled',false),
    'typewriterText',private.profile_text(input,'typewriterText','',300));
  value := private.profile_text(input,'cursorColor','#ffffff',7);
  if value !~ '^#[a-fA-F0-9]{6}$' then raise exception using errcode='22023',message='Некорректный цвет курсора.'; end if;
  result := result || jsonb_build_object('cursorColor',lower(value));
  value := private.profile_text(input,'cursorHotspot','center',12);
  if value not in ('center','top-left') then raise exception using errcode='22023',message='Неизвестная точка курсора.'; end if;
  result := result || jsonb_build_object('cursorHotspot',value);
  value := private.profile_text(input,'seasonalTheme','none',12);
  if value not in ('none','halloween') then raise exception using errcode='22023',message='Неизвестная тема.'; end if;
  result := result || jsonb_build_object('seasonalTheme',value);
  if input ? 'objectPositions' then
    if jsonb_typeof(input->'objectPositions') <> 'object' then raise exception using errcode='22023',message='Некорректное расположение блоков.'; end if;
    for item in select * from jsonb_each(input->'objectPositions') loop
      point := item.value;
      if item.key not in ('avatar','name','description','socials','discord','player','typewriter','views') or jsonb_typeof(point) <> 'object' then
        raise exception using errcode='22023',message='Неизвестный блок страницы.';
      end if;
      if not (point ? 'x' and point ? 'y') or (point - 'x' - 'y') <> '{}'::jsonb then
        raise exception using errcode='22023',message='Укажи координаты блока.';
      end if;
      if jsonb_typeof(point->'x') <> 'number' or jsonb_typeof(point->'y') <> 'number' then
        raise exception using errcode='22023',message='Координаты должны быть числами.';
      end if;
      if abs((point->>'x')::numeric) > 40 or abs((point->>'y')::numeric) > 40 then
        raise exception using errcode='22023',message='Блок выходит за допустимые границы.';
      end if;
      positions := positions || jsonb_build_object(item.key,jsonb_build_object('x',round((point->>'x')::numeric,2),'y',round((point->>'y')::numeric,2)));
    end loop;
  end if;
  result := result || jsonb_build_object('objectPositions',positions);
  value := private.profile_text(input,'descriptionColor','',7);
  if value <> '' and value !~ '^#[a-fA-F0-9]{6}$' then raise exception using errcode='22023',message='Некорректный цвет описания.'; end if;
  result := result || jsonb_build_object('descriptionColor',lower(value),
    'showProfileViews',private.profile_boolean(input,'showProfileViews',false),
    'discordBadgeLimit',private.profile_number(input,'discordBadgeLimit',6,1,6));
  foreach value in array array['descriptionGradient','descriptionGradientAnimated'] loop
    result := result || jsonb_build_object(value,private.profile_boolean(input,value,false));
  end loop;
  for item in select * from (values ('descriptionGradientStart','#ffffff'),('descriptionGradientEnd','#8b5cf6'),('profileViewsColor','#b6b4bd')) as colors(key,fallback) loop
    value := private.profile_text(input,item.key,item.fallback,7);
    if value !~ '^#[a-fA-F0-9]{6}$' then raise exception using errcode='22023',message='Некорректный цвет.'; end if;
    result := result || jsonb_build_object(item.key,lower(value));
  end loop;
  value := private.profile_text(input,'profileViewsStyle','text',12);
  if value not in ('text','eye') then raise exception using errcode='22023',message='Неизвестный вид счётчика просмотров.'; end if;
  result := result || jsonb_build_object('profileViewsStyle',value,
    'profileViewsSize',private.profile_number(input,'profileViewsSize',12,10,24),
    'descriptionGradientAngle',private.profile_number(input,'descriptionGradientAngle',90,0,360),
    'descriptionGradientSpeed',private.profile_number(input,'descriptionGradientSpeed',6,2,30));
  value := private.profile_text(input,'backgroundEffect','none',16);
  if value not in ('none','snow','rain','matrix','glitch','parallax') then raise exception using errcode='22023',message='Неизвестный эффект фона.'; end if;
  result := result || jsonb_build_object('backgroundEffect',value,'effectIntensity',private.profile_number(input,'effectIntensity',50,10,100),'profileTilt',private.profile_boolean(input,'profileTilt',false));
  value := private.profile_text(input,'cursorStyle','default',16);
  if value not in ('default','dot','ring','crosshair') then raise exception using errcode='22023',message='Неизвестный курсор.'; end if;
  result := result || jsonb_build_object('cursorStyle',value);
  value := private.profile_text(input,'avatarFit','cover',12);
  if value not in ('cover','contain') then raise exception using errcode='22023',message='Неизвестный вид аватара.'; end if;
  result := result || jsonb_build_object('avatarFit',value);
  foreach value in array array['nicknameGradient','discordSync','discordUseAvatar','discordShowStatus','discordShowBadges','discordShowActivity','showButterfly'] loop
    result := result || jsonb_build_object(value, private.profile_boolean(input, value, coalesce((defaults->>value)::boolean, false)));
  end loop;
  result := result || jsonb_build_object('discordBadges',private.profile_discord_badges(coalesce(input->'discordBadges',defaults->'discordBadges','[]'::jsonb)));
  result := result || jsonb_build_object('discordHiddenBadges',private.profile_discord_badges(coalesce(input->'discordHiddenBadges',defaults->'discordHiddenBadges','[]'::jsonb)));
  return result || jsonb_build_object(
    'avatarSize', private.profile_number(input, 'avatarSize',150,80,220),
    'backgroundDim', private.profile_number(input, 'backgroundDim',58,0,85),
    'nicknameGradientAngle', private.profile_number(input, 'nicknameGradientAngle',90,0,360),
    'discordCardOpacity', private.profile_number(input, 'discordCardOpacity',65,0,100),
    'discordCardRadius', private.profile_number(input, 'discordCardRadius',18,0,32),
    'showDiscord', private.profile_boolean(input,'showDiscord',true),
    'musicLoop', private.profile_boolean(input,'musicLoop',true));
end;
$$;

create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion', 7, 'customFonts', true, 'profileEffects', true, 'interactiveEffects', true,'profileLayout',true,'freeLayout',true,'editorV2',true,'discordBadges',true,'discordBadgeVisibility',true,'profileViewSettings',true,'profileCatalogLayout',true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;

create or replace function public.builder_get_profile()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_username text; result jsonb; v_published_at timestamptz;
begin
  select a.username into v_username from public.profile_accounts a where a.user_id = v_user_id;
  if v_username is null then raise exception using errcode = '42501', message = 'Сначала войдите в аккаунт.'; end if;
  select d.settings into result from public.profile_drafts d where d.user_id = v_user_id;
  result := coalesce(result, private.profile_default(v_username));
  select p.published_at into v_published_at from public.profile_published p where p.user_id = v_user_id;
  return result || jsonb_build_object('publishedAt', case when v_published_at is null then null else floor(extract(epoch from v_published_at) * 1000)::bigint end);
end;
$$;
create or replace function public.builder_save_profile(input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_username text; result jsonb;
begin
  select a.username into v_username from public.profile_accounts a where a.user_id = v_user_id;
  if v_username is null then raise exception using errcode = '42501', message = 'Сначала войдите в аккаунт.'; end if;
  result := private.profile_normalize(input, v_username, v_user_id);
  insert into public.profile_drafts(user_id, settings) values(v_user_id, result)
    on conflict (user_id) do update set settings = excluded.settings, updated_at = now();
  return public.builder_get_profile();
end;
$$;
create or replace function public.builder_publish_profile()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_username text; result jsonb; v_published_at timestamptz := now(); stamp bigint;
begin
  select a.username into v_username from public.profile_accounts a where a.user_id = v_user_id;
  if v_username is null then raise exception using errcode = '42501', message = 'Сначала войдите в аккаунт.'; end if;
  select d.settings into result from public.profile_drafts d where d.user_id = v_user_id for update;
  if result is null then raise exception using errcode = '22023', message = 'Сначала сохраните черновик страницы.'; end if;
  stamp := floor(extract(epoch from v_published_at) * 1000)::bigint;
  result := private.profile_normalize(result, v_username, v_user_id) || jsonb_build_object('publishedAt', stamp);
  insert into public.profile_published(username, user_id, settings, published_at) values(v_username, v_user_id, result, v_published_at)
    on conflict (username) do update set settings = excluded.settings, published_at = excluded.published_at;
  return jsonb_build_object('ok', true, 'slug', v_username, 'url', '/profile.html?u=' || v_username, 'publishedAt', stamp);
end;
$$;
create or replace function public.builder_delete_profile()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not exists(select 1 from public.profile_accounts a where a.user_id = v_user_id) then
    raise exception using errcode = '42501', message = 'Сначала войдите в аккаунт.';
  end if;
  delete from public.profile_drafts d where d.user_id = v_user_id;
  delete from public.profile_published p where p.user_id = v_user_id;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function private.profile_default(text), private.profile_text(jsonb,text,text,integer), private.profile_https(text), private.profile_asset(text,uuid), private.profile_number(jsonb,text,integer,integer,integer), private.profile_boolean(jsonb,text,boolean), private.profile_normalize(jsonb,text,uuid) from public, anon, authenticated;
revoke all on function public.builder_get_profile(), public.builder_save_profile(jsonb), public.builder_publish_profile(), public.builder_delete_profile() from public, anon, authenticated;
grant execute on function public.builder_get_profile(), public.builder_save_profile(jsonb), public.builder_publish_profile(), public.builder_delete_profile() to authenticated;

-- Public objects are readable by URL, but clients cannot list all uploads.
-- An existing private bucket is deliberately not made public by this setup.
do $$ begin
  if exists(select 1 from storage.buckets where id = 'profile-assets' and not public) then
    raise exception 'An existing private profile-assets bucket must not be exposed. Use a dedicated project or explicitly review its contents first.';
  end if;
end $$;
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-assets','profile-assets',true,4194304,array['image/png','image/jpeg','image/gif','image/webp','audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/mp4','audio/webm','video/mp4','video/webm','font/woff','font/woff2','font/ttf','font/otf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists iwtxz_assets_insert_own on storage.objects;
create policy iwtxz_assets_insert_own on storage.objects for insert to authenticated with check (
  bucket_id = 'profile-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
  and name ~ '^[a-f0-9-]{36}/[a-f0-9]{32}[.](png|jpg|jpeg|gif|webp|mp3|ogg|wav|m4a|mp4|webm|woff|woff2|ttf|otf)$'
);
drop policy if exists iwtxz_assets_read_own on storage.objects;
create policy iwtxz_assets_read_own on storage.objects for select to authenticated using (
  bucket_id = 'profile-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists iwtxz_assets_delete_own on storage.objects;
create policy iwtxz_assets_delete_own on storage.objects for delete to authenticated using (
  bucket_id = 'profile-assets' and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists iwtxz_assets_guard on storage.objects;
create policy iwtxz_assets_guard on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'profile-assets' or (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id <> 'profile-assets' or (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[a-f0-9-]{36}/[a-f0-9]{32}[.](png|jpg|jpeg|gif|webp|mp3|ogg|wav|m4a|mp4|webm|woff|woff2|ttf|otf)$'
  ));
drop policy if exists iwtxz_assets_anonymous_guard on storage.objects;
create policy iwtxz_assets_anonymous_guard on storage.objects as restrictive for all to anon
  using (bucket_id <> 'profile-assets') with check (bucket_id <> 'profile-assets');

revoke all on function private.profile_discord_badges(jsonb) from public,anon,authenticated;

notify pgrst, 'reload schema';
commit;

-- Optional per-profile view counter.
create table if not exists private.profile_view_totals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  views bigint not null default 0
);
create table if not exists private.profile_daily_visitors (
  user_id uuid not null references auth.users(id) on delete cascade,
  visit_date date not null,
  visitor_id uuid not null,
  primary key (user_id, visit_date, visitor_id)
);
alter table private.profile_view_totals enable row level security;
alter table private.profile_daily_visitors enable row level security;
revoke all on private.profile_view_totals, private.profile_daily_visitors from public, anon, authenticated;

create or replace function public.profile_record_view(requested_username text, visitor uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  today date := (now() at time zone 'UTC')::date;
  added boolean := false;
  total bigint;
begin
  if requested_username !~ '^[a-z0-9][a-z0-9_-]{2,31}$' or visitor is null then
    raise exception using errcode = '22023', message = 'Некорректный запрос просмотров.';
  end if;
  select user_id into owner_id from public.profile_published
    where username = requested_username and settings->'showProfileViews' = 'true'::jsonb;
  if owner_id is null then return null; end if;

  if auth.uid() is distinct from owner_id then
    delete from private.profile_daily_visitors where user_id = owner_id and visit_date < today;
    insert into private.profile_daily_visitors(user_id, visit_date, visitor_id)
      values (owner_id, today, visitor)
      on conflict do nothing returning true into added;
    if added then
      insert into private.profile_view_totals(user_id, views) values (owner_id, 1)
        on conflict (user_id) do update set views = private.profile_view_totals.views + 1;
    end if;
  end if;
  select views into total from private.profile_view_totals where user_id = owner_id;
  return coalesce(total, 0);
end;
$$;
revoke all on function public.profile_record_view(text,uuid) from public;
grant execute on function public.profile_record_view(text,uuid) to anon, authenticated;

-- Apply after 20261117_profile_catalog_and_layout.sql. Existing profiles are not rewritten.
begin;

do $$ begin
  if to_regprocedure('private.profile_normalize_v7_base(jsonb,text,uuid)') is null then
    if to_regprocedure('private.profile_normalize(jsonb,text,uuid)') is null then
      raise exception 'Apply the profile customization migrations first.';
    end if;
    alter function private.profile_normalize(jsonb,text,uuid) rename to profile_normalize_v7_base;
  end if;
end $$;

create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select private.profile_normalize_v7_base(input, username, user_id) ||
    jsonb_build_object(
      'timeTheme', private.profile_boolean(input, 'timeTheme', false),
      'musicReactive', private.profile_boolean(input, 'musicReactive', false));
$$;
revoke all on function private.profile_normalize_v7_base(jsonb,text,uuid), private.profile_normalize(jsonb,text,uuid) from public, anon, authenticated;

create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion', 7, 'customFonts', true, 'profileEffects', true, 'interactiveEffects', true, 'profileLayout', true, 'freeLayout', true, 'editorV2', true, 'discordBadges', true, 'discordBadgeVisibility', true, 'profileViewSettings', true, 'profileCatalogLayout', true, 'profileAmbientAndRankings', true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;

create table if not exists private.profile_ranking_visitors (
  user_id uuid not null references auth.users(id) on delete cascade,
  visit_date date not null,
  visitor_id uuid not null,
  primary key (user_id, visit_date, visitor_id)
);
create index if not exists profile_ranking_visitors_date_idx on private.profile_ranking_visitors (visit_date);
alter table private.profile_ranking_visitors enable row level security;
revoke all on private.profile_ranking_visitors from public, anon, authenticated;

create or replace function private.profile_account_level(total bigint)
returns integer language sql immutable set search_path = '' as $$
  select case when total >= 3000 then 5 when total >= 1000 then 4 when total >= 500 then 3 when total >= 100 then 2 else 1 end;
$$;
revoke all on function private.profile_account_level(bigint) from public, anon, authenticated;

create or replace function private.profile_record_visit(requested_username text, visitor uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  today date := (now() at time zone 'Europe/Moscow')::date;
  oldest date := least(date_trunc('week', today::timestamp)::date, date_trunc('month', today::timestamp)::date);
  added boolean := false;
  total bigint;
begin
  if requested_username is null or requested_username !~ '^[a-z0-9][a-z0-9_-]{2,31}$' or visitor is null then
    raise exception using errcode = '22023', message = 'Некорректный запрос просмотров.';
  end if;
  select user_id into owner_id from public.profile_published where username = requested_username;
  if owner_id is null then return null; end if;
  if auth.uid() is distinct from owner_id then
    delete from private.profile_daily_visitors where user_id = owner_id and visit_date < today;
    insert into private.profile_daily_visitors(user_id, visit_date, visitor_id)
      values (owner_id, today, visitor) on conflict do nothing returning true into added;
    if added then
      insert into private.profile_view_totals(user_id, views) values (owner_id, 1)
        on conflict (user_id) do update set views = private.profile_view_totals.views + 1;
    end if;
    delete from private.profile_ranking_visitors where visit_date < oldest;
    insert into private.profile_ranking_visitors(user_id, visit_date, visitor_id)
      values (owner_id, today, visitor) on conflict do nothing;
  end if;
  select views into total from private.profile_view_totals where user_id = owner_id;
  return coalesce(total, 0);
end;
$$;
revoke all on function private.profile_record_visit(text,uuid) from public, anon, authenticated;

create or replace function public.profile_record_view(requested_username text, visitor uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profile_published where username = requested_username and settings->'showProfileViews' = 'true'::jsonb) then
    return null;
  end if;
  return private.profile_record_visit(requested_username, visitor);
end;
$$;

create or replace function public.profile_record_visit(requested_username text, visitor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare total bigint; visible boolean;
begin
  total := private.profile_record_visit(requested_username, visitor);
  if total is null then return null; end if;
  select settings->'showProfileViews' = 'true'::jsonb into visible from public.profile_published where username = requested_username;
  return jsonb_build_object('views', case when visible then total else null end,
    'level', private.profile_account_level(total));
end;
$$;

create or replace function public.builder_profile_level()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); total bigint; level integer;
begin
  if owner_id is null or not exists(select 1 from public.profile_accounts where user_id = owner_id) then
    raise exception using errcode = '42501', message = 'Сначала войди в аккаунт.';
  end if;
  select coalesce((select views from private.profile_view_totals where user_id = owner_id), 0) into total;
  level := private.profile_account_level(total);
  return jsonb_build_object('views', total, 'level', level,
    'next', case level when 1 then 100 when 2 then 500 when 3 then 1000 when 4 then 3000 else null end);
end;
$$;

create or replace function public.profile_leaderboard(period text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Europe/Moscow')::date; start_date date;
begin
  if period not in ('week', 'month') or period is null then
    raise exception using errcode = '22023', message = 'Неизвестный период рейтинга.';
  end if;
  start_date := date_trunc(case when period = 'week' then 'week' else 'month' end, today::timestamp)::date;
  return coalesce((
    select jsonb_agg(jsonb_build_object('username', ranked.username, 'nickname', ranked.nickname, 'avatar', ranked.avatar, 'visitors', ranked.visitors)
      order by ranked.visitors desc, ranked.username)
    from (
      select p.username, left(coalesce(p.settings->>'nickname', p.username), 40) as nickname,
        coalesce(p.settings->>'avatar', '') as avatar, count(distinct v.visitor_id) as visitors
      from public.profile_published p join private.profile_ranking_visitors v on v.user_id = p.user_id
      where v.visit_date >= start_date and v.visit_date <= today
      group by p.username, p.settings
      order by visitors desc, p.username
      limit 50
    ) ranked
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.profile_record_view(text,uuid), public.profile_record_visit(text,uuid), public.profile_leaderboard(text), public.builder_profile_level() from public;
grant execute on function public.profile_record_view(text,uuid), public.profile_record_visit(text,uuid), public.profile_leaderboard(text) to anon, authenticated;
grant execute on function public.builder_profile_level() to authenticated;
notify pgrst, 'reload schema';
commit;

-- Apply after 20261208_profile_ambient_and_rankings.sql.
begin;

create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare result jsonb; item record; value text;
begin
  result := private.profile_normalize_v7_base(input, username, user_id) ||
    jsonb_build_object(
      'timeTheme', private.profile_boolean(input, 'timeTheme', false),
      'musicReactive', private.profile_boolean(input, 'musicReactive', false),
      'showProfileLevel', private.profile_boolean(input, 'showProfileLevel', true));
  for item in select * from (values ('musicGlowColor', '#e1d8ff'), ('profileLevelColor', '#eee8ff')) as colors(key, fallback) loop
    value := private.profile_text(input, item.key, item.fallback, 7);
    if value !~ '^#[a-fA-F0-9]{6}$' then
      raise exception using errcode = '22023', message = 'Некорректный цвет: ' || item.key;
    end if;
    result := result || jsonb_build_object(item.key, lower(value));
  end loop;
  return result;
end;
$$;
revoke all on function private.profile_normalize(jsonb,text,uuid) from public, anon, authenticated;

create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion', 7, 'customFonts', true, 'profileEffects', true, 'interactiveEffects', true, 'profileLayout', true, 'freeLayout', true, 'editorV2', true, 'discordBadges', true, 'discordBadgeVisibility', true, 'profileViewSettings', true, 'profileCatalogLayout', true, 'profileAmbientAndRankings', true, 'profileAmbientAppearance', true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;
notify pgrst, 'reload schema';
commit;

-- Apply after 20261208_profile_level_appearance.sql.
begin;

do $$ begin
  if to_regprocedure('private.profile_normalize_discord_details_base(jsonb,text,uuid)') is null then
    alter function private.profile_normalize(jsonb,text,uuid) rename to profile_normalize_discord_details_base;
  end if;
end $$;

create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare result jsonb; panel_color text;
begin
  result := private.profile_normalize_discord_details_base(input, username, user_id);
  panel_color := private.profile_text(input, 'discordPanelColor', '#5865f2', 7);
  if panel_color !~ '^#[a-fA-F0-9]{6}$' then
    raise exception using errcode = '22023', message = 'Некорректный цвет Discord-профиля.';
  end if;
  return result || jsonb_build_object(
    'discordDetails', private.profile_boolean(input, 'discordDetails', false),
    'discordBio', private.profile_text(input, 'discordBio', '', 500),
    'discordGames', private.profile_text(input, 'discordGames', '', 1500),
    'discordFavoriteGame', private.profile_text(input, 'discordFavoriteGame', '', 1500),
    'discordFavoriteGames', private.profile_text(input, 'discordFavoriteGames', '', 4000),
    'discordWishlist', private.profile_text(input, 'discordWishlist', '', 4000),
    'discordMemberSince', private.profile_text(input, 'discordMemberSince', '', 10),
    'discordIntegrations', private.profile_text(input, 'discordIntegrations', '', 1500),
    'discordActivityNote', private.profile_text(input, 'discordActivityNote', '', 500),
    'discordPanelColor', lower(panel_color)
  );
end;
$$;
revoke all on function private.profile_normalize_discord_details_base(jsonb,text,uuid), private.profile_normalize(jsonb,text,uuid) from public, anon, authenticated;

create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion', 7, 'customFonts', true, 'profileEffects', true, 'interactiveEffects', true, 'profileLayout', true, 'freeLayout', true, 'editorV2', true, 'discordBadges', true, 'discordBadgeVisibility', true, 'profileViewSettings', true, 'profileCatalogLayout', true, 'profileAmbientAndRankings', true, 'profileAmbientAppearance', true, 'discordProfileDetails', true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;
notify pgrst, 'reload schema';
commit;

-- Ordered, opt-in music playlists. Apply after the Discord details migration.
begin;
do $$ begin
  if to_regprocedure('private.profile_normalize_playlist_base(jsonb,text,uuid)') is null then
    alter function private.profile_normalize(jsonb,text,uuid) rename to profile_normalize_playlist_base;
  end if;
end $$;

create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare result jsonb; queue jsonb := '[]'::jsonb; item jsonb; url text; title text; cover text;
begin
  result := private.profile_normalize_playlist_base(input, username, user_id);
  if input ? 'musicPlaylist' then
    if jsonb_typeof(input->'musicPlaylist') is distinct from 'array' then
      raise exception using errcode='22023', message='Некорректный плейлист.';
    end if;
    if jsonb_array_length(input->'musicPlaylist') > 30 then
      raise exception using errcode='22023', message='В плейлисте не больше 30 треков.';
    end if;
    for item in select value from jsonb_array_elements(input->'musicPlaylist') loop
      if jsonb_typeof(item) is distinct from 'object' then
        raise exception using errcode='22023', message='Некорректный трек.';
      end if;
      url := private.profile_asset(private.profile_text(item,'url','',2048),user_id);
      title := private.profile_text(item,'title','Трек',100);
      cover := private.profile_asset(private.profile_text(item,'cover','',2048),user_id);
      if url = '' or exists(select 1 from jsonb_array_elements(queue) as q(track) where q.track->>'url'=url) then
        raise exception using errcode='22023', message='Пустой или повторяющийся трек.';
      end if;
      queue := queue || jsonb_build_array(jsonb_build_object('url',url,'title',coalesce(nullif(title,''),'Трек'),'cover',cover));
    end loop;
  end if;
  return result || jsonb_build_object('musicPlaylist',queue);
end;
$$;
revoke all on function private.profile_normalize_playlist_base(jsonb,text,uuid), private.profile_normalize(jsonb,text,uuid) from public, anon, authenticated;

create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion',7,'customFonts',true,'profileEffects',true,'interactiveEffects',true,'profileLayout',true,'freeLayout',true,'editorV2',true,'discordBadges',true,'discordBadgeVisibility',true,'profileViewSettings',true,'profileCatalogLayout',true,'profileAmbientAndRankings',true,'profileAmbientAppearance',true,'discordProfileDetails',true,'musicPlaylist',true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
begin;
lock table public.profile_accounts in access exclusive mode;
create sequence if not exists private.profile_uid_seq as bigint minvalue 1 no cycle;
alter table public.profile_accounts add column if not exists profile_uid bigint;
-- The reserved developer account has no numeric identifier.
do $$
declare account_id uuid;
begin
  for account_id in select user_id from public.profile_accounts
      where username <> 'iwtlu' and profile_uid is null order by created_at,user_id loop
    update public.profile_accounts set profile_uid=nextval('private.profile_uid_seq') where user_id=account_id;
  end loop;
end $$;
create unique index if not exists profile_uid_unique on public.profile_accounts(profile_uid);
create or replace function private.assign_profile_uid()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    new.profile_uid:=case when new.username<>'iwtlu' then nextval('private.profile_uid_seq') end;
  elsif new.profile_uid is distinct from old.profile_uid or (new.username='iwtlu')<>(old.username='iwtlu') then
    raise exception 'Immutable profile UID';
  end if;
  return new;
end $$;
revoke all on function private.assign_profile_uid() from public,anon,authenticated;
drop trigger if exists profile_uid_guard on public.profile_accounts;
create trigger profile_uid_guard before insert or update on public.profile_accounts
for each row execute function private.assign_profile_uid();

do $$ begin
  if to_regprocedure('private.profile_normalize_before_colors(jsonb,text,uuid)') is null then
    alter function private.profile_normalize(jsonb,text,uuid) rename to profile_normalize_before_colors;
  end if;
end $$;
create or replace function private.profile_normalize(input jsonb, username text, user_id uuid)
returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb; colors jsonb:=coalesce(input->'profileBadgeColors','{}'::jsonb); uid text;
begin
  if jsonb_typeof(colors)<>'object' then raise exception 'Invalid badge colors'; end if;
  if exists(select from jsonb_each(colors) c where c.key not in ('star','heart','moon','sparkle','code','music','flower')
      or jsonb_typeof(c.value)<>'string' or (c.value #>> '{}') !~ '^#[0-9a-fA-F]{6}$') then
    raise exception 'Invalid badge color';
  end if;
  result:=private.profile_normalize_before_colors(input,username,user_id);
  select a.profile_uid::text into uid from public.profile_accounts a where a.user_id=$3;
  return (result-'profileUid') || jsonb_build_object('profileBadgeColors',colors)
    || case when uid is null then '{}'::jsonb else jsonb_build_object('profileUid',uid) end;
end $$;
revoke all on function private.profile_normalize_before_colors(jsonb,text,uuid),private.profile_normalize(jsonb,text,uuid) from public,anon,authenticated;
update public.profile_drafts d set settings=(d.settings-'profileUid') || jsonb_strip_nulls(jsonb_build_object('profileUid',a.profile_uid::text))
from public.profile_accounts a where d.user_id=a.user_id and d.settings->>'profileUid' is distinct from a.profile_uid::text;
update public.profile_published p set settings=(p.settings-'profileUid') || jsonb_strip_nulls(jsonb_build_object('profileUid',a.profile_uid::text))
from public.profile_accounts a where p.user_id=a.user_id and p.settings->>'profileUid' is distinct from a.profile_uid::text;
create or replace function public.builder_capabilities()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('profileSettingsVersion',7,'customFonts',true,'profileEffects',true,'interactiveEffects',true,'profileLayout',true,'freeLayout',true,'editorV2',true,'discordBadges',true,'discordBadgeVisibility',true,'profileViewSettings',true,'profileCatalogLayout',true,'profileAmbientAndRankings',true,'profileAmbientAppearance',true,'discordProfileDetails',true,'musicPlaylist',true,'profileBadgeColors',true);
$$;
revoke all on function public.builder_capabilities() from public;
grant execute on function public.builder_capabilities() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
