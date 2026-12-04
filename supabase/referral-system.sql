-- Referral system tables and functions
-- Run this in the SQL Editor of Supabase after setup.sql

begin;

-- Referral invites table: tracks referral links and their usage
create table if not exists public.referral_links (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profile_accounts(user_id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{8,16}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Referral registrations: tracks who signed up via referral links
create table if not exists public.referral_registrations (
  id uuid primary key default gen_random_uuid(),
  invited_user_id uuid not null references public.profile_accounts(user_id) on delete cascade,
  referral_link_id uuid not null references public.referral_links(id) on delete cascade,
  registered_at timestamptz not null default now(),
  profile_completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Earned badges: diamond badges earned by referrers when invitees complete profiles
create table if not exists public.earned_badges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profile_accounts(user_id) on delete cascade,
  badge_type text not null check (badge_type = 'diamond'),
  glow_color text not null default '#ffffff' check (glow_color ~ '^#[0-9a-f]{6}$'),
  glow_intensity text not null default 'medium' check (glow_intensity in ('soft', 'medium', 'intense')),
  glow_speed text not null default 'normal' check (glow_speed in ('slow', 'normal', 'fast')),
  position text not null default 'hidden' check (position in ('hidden', 'name', 'sidebar', 'custom')),
  position_x integer default 0,
  position_y integer default 0,
  earned_from_user_id uuid references public.profile_accounts(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS policies for referral system
alter table public.referral_links enable row level security;
alter table public.referral_registrations enable row level security;
alter table public.earned_badges enable row level security;

revoke all on public.referral_links, public.referral_registrations, public.earned_badges from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.referral_links to authenticated;
grant select on public.referral_registrations to authenticated;
grant select on public.earned_badges to anon, authenticated;

-- View referral links
drop policy if exists iwtxz_referral_links_read_own on public.referral_links;
create policy iwtxz_referral_links_read_own on public.referral_links for select to authenticated
  using (referrer_id = (select auth.uid()));

-- View referral registrations
drop policy if exists iwtxz_referral_registrations_read_own on public.referral_registrations;
create policy iwtxz_referral_registrations_read_own on public.referral_registrations for select to authenticated
  using (invited_user_id = (select auth.uid()) or exists (
    select 1 from public.referral_links rl
    where rl.id = referral_link_id and rl.referrer_id = (select auth.uid())
  ));

-- View earned badges (public can see badges on profiles)
drop policy if exists iwtxz_earned_badges_read on public.earned_badges;
create policy iwtxz_earned_badges_read on public.earned_badges for select to anon, authenticated
  using (position <> 'hidden' or owner_id = (select auth.uid()));

-- Functions

-- Generate a referral code
create or replace function public.generate_referral_code()
returns text language plpgsql as $$
declare
  code text;
  attempts integer := 0;
begin
  loop
    code := translate(substring(encode(gen_random_bytes(6), 'base64'), 1, 8), '+/=', '0');
    code := lower(substring(code, 1, 8));
    if code ~ '^[a-z0-9]{8}$' and not exists(select 1 from public.referral_links where referral_links.code = generate_referral_code.code) then
      return code;
    end if;
    attempts := attempts + 1;
    if attempts > 10 then
      raise exception 'Could not generate unique referral code after 10 attempts';
    end if;
  end loop;
end;
$$;

-- Create referral link for authenticated user
create or replace function public.create_referral_link()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_link_id uuid;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Must be authenticated';
  end if;
  
  insert into public.referral_links(referrer_id, code)
    values (v_user_id, public.generate_referral_code())
  returning id into v_link_id;
  
  return v_link_id;
end;
$$;

-- Register invited user and check if referrer should get badge
create or replace function public.register_referral(
  p_invited_user_id uuid,
  p_referral_code text
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_link_id uuid;
  v_referrer_id uuid;
  v_exists boolean;
begin
  if not exists(select 1 from public.referral_registrations where invited_user_id = p_invited_user_id) then
    select rl.id, rl.referrer_id into v_link_id, v_referrer_id
      from public.referral_links rl
      where lower(rl.code) = lower(p_referral_code)
      limit 1;
    
    if v_link_id is not null then
      insert into public.referral_registrations(invited_user_id, referral_link_id)
        values (p_invited_user_id, v_link_id);
      return true;
    end if;
  end if;
  return false;
end;
$$;

-- Mark profile as completed and award badge if applicable
create or replace function public.mark_profile_completed(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_referral_id uuid;
  v_referrer_id uuid;
  v_badge_id uuid;
begin
  update public.referral_registrations rr
    set profile_completed_at = now()
    where invited_user_id = p_user_id and profile_completed_at is null
    returning id, (select referral_links.referrer_id from public.referral_links where public.referral_links.id = rr.referral_link_id)
      into v_referral_id, v_referrer_id;
  
  if v_referrer_id is not null then
    insert into public.earned_badges(owner_id, badge_type, earned_from_user_id)
      values (v_referrer_id, 'diamond', p_user_id);
    return true;
  end if;
  
  return false;
end;
$$;

-- Grant execution permissions
revoke all on function public.generate_referral_code() from public, anon, authenticated;
revoke all on function public.create_referral_link() from public, anon, authenticated;
revoke all on function public.register_referral(uuid, text) from public, anon, authenticated;
revoke all on function public.mark_profile_completed(uuid) from public, anon, authenticated;

grant execute on function public.generate_referral_code() to service_role;
grant execute on function public.create_referral_link() to authenticated;
grant execute on function public.register_referral(uuid, text) to authenticated, anon;
grant execute on function public.mark_profile_completed(uuid) to authenticated;

commit;
