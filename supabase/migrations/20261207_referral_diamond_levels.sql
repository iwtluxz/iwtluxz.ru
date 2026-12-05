begin;

create table if not exists private.referral_primary_diamond_v3 (
  owner_id uuid primary key references public.profile_accounts(user_id) on delete cascade,
  badge_id uuid not null unique references private.referral_diamonds_v2(id) on delete cascade
);
revoke all on private.referral_primary_diamond_v3 from public, anon, authenticated;

create index if not exists referral_invites_v2_owner_idx on private.referral_invites_v2(owner_id);
create index if not exists referral_diamonds_v2_owner_idx on private.referral_diamonds_v2(owner_id);

create or replace function private.referral_level_v3(earned_count bigint)
returns integer language sql immutable set search_path = '' as $$
  select case when earned_count >= 25 then 4 when earned_count >= 10 then 3 when earned_count >= 5 then 2 else 1 end;
$$;
revoke all on function private.referral_level_v3(bigint) from public, anon, authenticated;

lock table private.referral_diamonds_v2 in share row exclusive mode;

insert into private.referral_primary_diamond_v3(owner_id, badge_id)
select distinct on (owner_id) owner_id, id from private.referral_diamonds_v2
order by owner_id, visible desc, earned_at, id
on conflict (owner_id) do nothing;

create or replace function private.referral_choose_primary_v3()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.referral_primary_diamond_v3(owner_id, badge_id)
    values(new.owner_id, new.id) on conflict (owner_id) do nothing;
  return new;
end;
$$;
revoke all on function private.referral_choose_primary_v3() from public, anon, authenticated;
drop trigger if exists iwtxz_referral_primary_v3 on private.referral_diamonds_v2;
create trigger iwtxz_referral_primary_v3 after insert on private.referral_diamonds_v2
  for each row execute function private.referral_choose_primary_v3();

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
      'id', d.id, 'username', d.invited_username, 'color', d.color, 'visible', d.visible,
      'x', d.x, 'y', d.y, 'background', d.background,
      'earnedCount', (select count(*) from private.referral_diamonds_v2 rewards where rewards.owner_id = v_user_id),
      'level', private.referral_level_v3((select count(*) from private.referral_diamonds_v2 rewards where rewards.owner_id = v_user_id))
    )) from private.referral_primary_diamond_v3 primary_badge
      join private.referral_diamonds_v2 d on d.id = primary_badge.badge_id
      where primary_badge.owner_id = v_user_id), '[]'::jsonb)
  );
end;
$$;

create or replace function public.builder_referral_save_badge_with_background(
  badge_id uuid, badge_color text, badge_visible boolean, badge_x integer, badge_y integer, badge_background boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if badge_background is null then
    raise exception using errcode = '22023', message = 'Проверь настройку фона значка.';
  end if;
  if not exists(select 1 from private.referral_primary_diamond_v3 p where p.owner_id = auth.uid() and p.badge_id = builder_referral_save_badge_with_background.badge_id) then
    raise exception using errcode = '42501', message = 'Значок не найден.';
  end if;
  perform public.builder_referral_save_badge(badge_id, badge_color, badge_visible, badge_x, badge_y);
  update private.referral_diamonds_v2 set background = badge_background
    where id = badge_id and owner_id = auth.uid();
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.builder_referral_public_badges(profile_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'color', d.color, 'x', d.x, 'y', d.y, 'background', d.background,
    'inviteCount', (select count(*) from private.referral_invites_v2 i where i.owner_id = a.user_id),
    'earnedCount', (select count(*) from private.referral_diamonds_v2 rewards where rewards.owner_id = a.user_id),
    'level', private.referral_level_v3((select count(*) from private.referral_diamonds_v2 rewards where rewards.owner_id = a.user_id))
  )), '[]'::jsonb)
    from public.profile_accounts a
    join public.profile_published p on p.user_id = a.user_id
    join private.referral_primary_diamond_v3 primary_badge on primary_badge.owner_id = a.user_id
    join private.referral_diamonds_v2 d on d.id = primary_badge.badge_id
    where a.username = lower(btrim(profile_username)) and d.visible;
$$;

commit;
