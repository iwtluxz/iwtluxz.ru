begin;

alter table private.referral_diamonds_v2
  add column if not exists background boolean not null default false;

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
      'id', d.id, 'username', d.invited_username, 'color', d.color, 'visible', d.visible, 'x', d.x, 'y', d.y, 'background', d.background
    ) order by d.earned_at desc)
      from private.referral_diamonds_v2 d
      where d.owner_id = v_user_id), '[]'::jsonb)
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
    'inviteCount', (select count(*) from private.referral_invites_v2 i where i.owner_id = a.user_id)
  ) order by d.earned_at), '[]'::jsonb)
    from private.referral_diamonds_v2 d
    join public.profile_accounts a on a.user_id = d.owner_id
    join public.profile_published p on p.user_id = a.user_id
    where a.username = lower(btrim(profile_username)) and d.visible;
$$;

revoke all on function public.builder_referral_save_badge_with_background(uuid,text,boolean,integer,integer,boolean) from public, anon, authenticated;
grant execute on function public.builder_referral_save_badge_with_background(uuid,text,boolean,integer,integer,boolean) to authenticated;

commit;
