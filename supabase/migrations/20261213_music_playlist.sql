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
