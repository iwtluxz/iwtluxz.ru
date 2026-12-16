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
