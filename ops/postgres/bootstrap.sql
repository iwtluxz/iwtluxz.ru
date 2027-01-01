-- Dedicated, empty PostgreSQL cluster. No external auth/storage services required for import.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create schema storage;
revoke all on schema auth,storage from public;
create table auth.users(
 id uuid primary key default gen_random_uuid(),email text,encrypted_password text,
 email_confirmed_at timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb,
 created_at timestamptz default now(),updated_at timestamptz,banned_until timestamptz,
 deleted_at timestamptz,last_sign_in_at timestamptz
);
create unique index live_email on auth.users(lower(email)) where deleted_at is null;
create table auth.identities(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 provider_id text not null,provider text not null,identity_data jsonb,created_at timestamptz,updated_at timestamptz,
 last_sign_in_at timestamptz, unique(provider_id,provider)
);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to anon,authenticated;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,metadata jsonb, unique(bucket_id,name));
alter table storage.objects enable row level security;
create function storage.foldername(value text) returns text[] language sql immutable as $$
 select (string_to_array(value,'/'))[1:greatest(array_length(string_to_array(value,'/'),1)-1,0)]
$$;
