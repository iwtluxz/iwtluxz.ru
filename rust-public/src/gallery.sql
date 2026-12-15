SELECT coalesce(json_agg(p)::text, '[]') FROM (
select username,published_at,settings->>'nickname' nickname,settings->>'description' description,settings->>'avatar' avatar,settings->>'background' background,settings->>'backgroundType' "backgroundType",settings->>'accentColor' accent,settings->>'nicknameGradient' gradient,settings->>'nicknameGradientStart' "gradientStart",settings->>'nicknameGradientEnd' "gradientEnd" from public.profile_published order by published_at desc limit $1
) p
