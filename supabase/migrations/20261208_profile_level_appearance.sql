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
