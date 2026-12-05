begin;

create table if not exists private.referral_codes_v2 (
  owner_id uuid primary key references public.profile_accounts(user_id) on delete cascade,
  code text not null unique check (code ~ '^[a-f0-9]{32}$')
);

create table if not exists private.referral_invites_v2 (
  invited_id uuid primary key references public.profile_accounts(user_id) on delete cascade,
  owner_id uuid not null references public.profile_accounts(user_id) on delete cascade,
  registered_at timestamptz not null default now(),
  awarded_at timestamptz,
  check (invited_id <> owner_id)
);

create table if not exists private.referral_diamonds_v2 (
  id uuid primary key default gen_random_uuid(),
  invited_id uuid unique references private.referral_invites_v2(invited_id) on delete set null,
  owner_id uuid not null references public.profile_accounts(user_id) on delete cascade,
  invited_username text not null,
  color text not null default '#ffffff' check (color ~ '^#[a-f0-9]{6}$'),
  visible boolean not null default false,
  x integer not null default 50 check (x between 0 and 100),
  y integer not null default 50 check (y between 0 and 100),
  earned_at timestamptz not null default now()
);

revoke all on private.referral_codes_v2, private.referral_invites_v2, private.referral_diamonds_v2 from public, anon, authenticated;

create or replace function private.referral_record_v2(invited uuid, referral_code text)
returns void language plpgsql security definer set search_path = '' as $$
declare referrer uuid;
begin
  if referral_code is null or referral_code !~ '^[a-f0-9]{32}$' then return; end if;
  select owner_id into referrer from private.referral_codes_v2 where code = referral_code;
  if referrer is not null and referrer <> invited then
    insert into private.referral_invites_v2(invited_id, owner_id)
      values (invited, referrer) on conflict (invited_id) do nothing;
  end if;
end;
$$;

create or replace function private.referral_account_created_v2()
returns trigger language plpgsql security definer set search_path = '' as $$
declare metadata jsonb; provider text;
begin
  select raw_user_meta_data, raw_app_meta_data->>'provider' into metadata, provider
    from auth.users where id = new.user_id;
  if provider = 'email' then
    perform private.referral_record_v2(new.user_id, metadata->>'referral_code');
  end if;
  return new;
end;
$$;
drop trigger if exists iwtxz_referral_account_v2 on public.profile_accounts;
create trigger iwtxz_referral_account_v2 after insert on public.profile_accounts
  for each row execute function private.referral_account_created_v2();

create or replace function public.builder_complete_oauth_referral(requested_username text, referral_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); already_exists boolean; result jsonb;
begin
  if v_user_id is null then raise exception using errcode = '42501', message = 'Сначала войди в аккаунт.'; end if;
  perform 1 from auth.users where id = v_user_id for update;
  select exists(select 1 from public.profile_accounts where profile_accounts.user_id = v_user_id) into already_exists;
  result := public.builder_complete_oauth_profile(requested_username);
  if not already_exists then perform private.referral_record_v2(v_user_id, referral_code); end if;
  return result;
end;
$$;

create or replace function private.referral_published_v2()
returns trigger language plpgsql security definer set search_path = '' as $$
declare referrer uuid;
begin
  if btrim(coalesce(new.settings->>'description', '')) = ''
     or btrim(coalesce(new.settings->>'avatar', '')) = ''
     or split_part(new.settings->>'avatar', '?', 1) ~ '(^|/)img/mainavatar[.]gif$' then
    return new;
  end if;
  update private.referral_invites_v2 set awarded_at = now()
    where invited_id = new.user_id and awarded_at is null
    returning owner_id into referrer;
  if referrer is not null then
    insert into private.referral_diamonds_v2(invited_id, owner_id, invited_username) values(new.user_id, referrer, new.username)
      on conflict (invited_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists iwtxz_referral_published_v2 on public.profile_published;
create trigger iwtxz_referral_published_v2 after insert or update on public.profile_published
  for each row execute function private.referral_published_v2();

create or replace function public.builder_referral_dashboard()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); referral_code text;
begin
  if v_user_id is null or not exists(select 1 from public.profile_accounts where profile_accounts.user_id = v_user_id) then
    raise exception using errcode = '42501', message = 'Сначала войди в аккаунт.';
  end if;
  insert into private.referral_codes_v2(owner_id, code)
    values(v_user_id, replace(gen_random_uuid()::text, '-', ''))
    on conflict (owner_id) do nothing;
  select code into referral_code from private.referral_codes_v2 where owner_id = v_user_id;
  return jsonb_build_object(
    'code', referral_code,
    'invites', coalesce((select jsonb_agg(jsonb_build_object(
      'username', a.username, 'awarded', i.awarded_at is not null
    ) order by i.registered_at desc)
      from private.referral_invites_v2 i join public.profile_accounts a on a.user_id = i.invited_id
      where i.owner_id = v_user_id), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'username', d.invited_username, 'color', d.color, 'visible', d.visible, 'x', d.x, 'y', d.y
    ) order by d.earned_at desc)
      from private.referral_diamonds_v2 d
      where d.owner_id = v_user_id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.builder_referral_save_badge(badge_id uuid, badge_color text, badge_visible boolean, badge_x integer, badge_y integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception using errcode = '42501', message = 'Сначала войди в аккаунт.'; end if;
  if badge_color is null or badge_color !~ '^#[a-f0-9]{6}$' or badge_visible is null or badge_x not between 0 and 100 or badge_y not between 0 and 100 or badge_x is null or badge_y is null then
    raise exception using errcode = '22023', message = 'Проверь цвет и положение значка.';
  end if;
  update private.referral_diamonds_v2 set color = badge_color, visible = badge_visible, x = badge_x, y = badge_y
    where id = badge_id and owner_id = auth.uid();
  if not found then raise exception using errcode = '42501', message = 'Значок не найден.'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.builder_referral_public_badges(profile_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('color', d.color, 'x', d.x, 'y', d.y) order by d.earned_at), '[]'::jsonb)
    from private.referral_diamonds_v2 d
    join public.profile_accounts a on a.user_id = d.owner_id
    join public.profile_published p on p.user_id = a.user_id
    where a.username = lower(btrim(profile_username)) and d.visible;
$$;

revoke all on function private.referral_record_v2(uuid,text), private.referral_account_created_v2(), private.referral_published_v2() from public, anon, authenticated;
revoke all on function public.builder_complete_oauth_referral(text,text), public.builder_referral_dashboard(), public.builder_referral_save_badge(uuid,text,boolean,integer,integer), public.builder_referral_public_badges(text) from public, anon, authenticated;
grant execute on function public.builder_complete_oauth_referral(text,text), public.builder_referral_dashboard(), public.builder_referral_save_badge(uuid,text,boolean,integer,integer) to authenticated;
grant execute on function public.builder_referral_public_badges(text) to anon, authenticated;

commit;
