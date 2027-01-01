begin;
create role iwtxz_runtime login noinherit;
grant anon, authenticated to iwtxz_runtime;
grant usage on schema auth to iwtxz_runtime;
grant select,insert,update on auth.users to iwtxz_runtime;
grant select,insert on auth.identities to iwtxz_runtime;
create schema runtime;
grant usage on schema runtime to iwtxz_runtime;
create table runtime.sessions (
 digest text primary key, user_id uuid not null references auth.users(id) on delete cascade,
 expires timestamptz not null, recovery boolean not null default false
);
create index on runtime.sessions(user_id);
create table runtime.challenges (
 digest text primary key, payload jsonb not null, expires timestamptz not null
);
create index on runtime.challenges(expires);
grant select,insert,update,delete on runtime.sessions,runtime.challenges to iwtxz_runtime;
grant usage on schema storage to iwtxz_runtime;
grant insert on storage.objects to iwtxz_runtime;
create policy iwtxz_runtime_media on storage.objects for insert to iwtxz_runtime with check(bucket_id='profile-assets');
grant usage on schema public to iwtxz_runtime;
grant select(user_id,username) on public.profile_accounts to iwtxz_runtime;
create policy runtime_login on public.profile_accounts for select to iwtxz_runtime using(true);
commit;
