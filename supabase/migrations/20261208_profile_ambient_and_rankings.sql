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
