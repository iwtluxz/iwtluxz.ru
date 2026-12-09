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
