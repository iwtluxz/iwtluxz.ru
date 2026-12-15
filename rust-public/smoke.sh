#!/bin/bash
# Run as an unprivileged user with PostgreSQL tools on PATH.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
export PGHOST=127.0.0.1 PGPORT=55439 PGDATABASE=postgres MEDIA_ROOT=$work/media
initdb -D "$work/db" --no-locale -E UTF8 -A trust >/dev/null
pg_ctl -D "$work/db" -o "-h 127.0.0.1 -k '' -p 55439" -l "$work/log" start
trap 'if [[ -n ${pid:-} ]]; then kill "$pid" || true; fi; pg_ctl -D "$work/db" stop; rm -rf "$work"' EXIT
psql -v ON_ERROR_STOP=1 <<'SQL'
create role anon;
create role iwtxz_runtime login noinherit;
grant anon to iwtxz_runtime;
create table profile_published(username text primary key,settings jsonb,published_at timestamptz);
insert into profile_published values('alice','{"nickname":"Alice","backgroundType":"video"}',now()),('bob','{}',now()-interval '1 day');
grant select on profile_published to anon;
create function profile_leaderboard(text) returns jsonb language sql as $$select jsonb_build_array($1)$$;
create function builder_referral_public_badges(text) returns jsonb language sql as $$select jsonb_build_array($1)$$;
SQL
file=00000000-0000-0000-0000-000000000000/00000000000000000000000000000000.mp4
mkdir -p "$MEDIA_ROOT/${file%/*}"
printf abcdefghij >"$MEDIA_ROOT/$file"
target/debug/iwtxz-public &
pid=$!
sleep .4
kill -0 "$pid"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
const base='http://127.0.0.1:8817', gallery='/api/iw/gallery', profile='/api/iw/read/profile_published';
const post=(path,b={},headers={})=>fetch(base+path,{method:'POST',headers:{origin:'https://iwtxz.su','content-type':'application/json',...headers},body:JSON.stringify(b)});
const read=async(...args)=>{const res=await post(...args);assert.equal(res.status,200);return res.json()};
assert.deepEqual(await read('/api/iw/rpc/profile_leaderboard',{period:'week'}),['week']);
assert.equal((await post('/api/iw/rpc/profile_leaderboard',{period:'day'})).status,400);
assert.deepEqual(await read('/api/iw/rpc/builder_referral_public_badges',{profile_username:'bob'}),['bob']);
const list=await read(gallery,{count:1});
assert.equal(list.length,1);
assert.equal(list[0].backgroundType,'video');
assert.equal((await read(profile,{username:'alice'})).settings.nickname,'Alice');
assert.equal(await read(profile,{username:'nobody'}),null);
assert.equal((await post('/api/iw/read/profile_drafts')).status,404);
assert.equal((await post(gallery,{},{origin:'https://example.org'})).status,403);
assert.equal((await post(gallery,{},{authorization:'Bearer test'})).status,403);
const url=base+'/storage/v1/object/public/profile-assets/00000000-0000-0000-0000-000000000000/00000000000000000000000000000000.mp4';
const range=bytes=>fetch(url,{headers:{range:'bytes='+bytes}});
const res=await range('2-5');
assert.equal(res.status,206);
assert.equal(res.headers.get('content-range'),'bytes 2-5/10');
assert.equal(await res.text(),'cdef');
assert.equal(await (await range('-3')).text(),'hij');
assert.equal((await range('11-')).status,416);
assert.equal((await fetch(url,{method:'HEAD'})).headers.get('content-length'),'10');
assert.equal((await fetch(url+'.js')).status,404);
console.log('Public reads, isolation and media ranges passed');
JS
