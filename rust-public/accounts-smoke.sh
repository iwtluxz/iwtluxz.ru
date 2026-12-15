#!/bin/bash
# Run as an unprivileged user with PostgreSQL tools on PATH.
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d)
export PGHOST=127.0.0.1 PGPORT=55439 PGDATABASE=postgres MEDIA_ROOT=$work/media
initdb -D "$work/db" --no-locale -E UTF8 -A trust >/dev/null
pg_ctl -D "$work/db" -o "-h 127.0.0.1 -k '' -p 55439" -l "$work/log" start
trap 'if [[ -n ${pid:-} ]]; then kill "$pid" || true; fi; pg_ctl -D "$work/db" stop; rm -rf "$work"' EXIT
mkdir -p "$MEDIA_ROOT"
python3 - <<'PY' | psql -v ON_ERROR_STOP=1 -q
from pathlib import Path
print("BEGIN;")
import re
r=Path('../supabase')
last=(r/'migrations/20261214_profile_uid_colors.sql').read_text()
setup=(r/'setup.sql').read_text()
assert setup.endswith(last)
for sql in [Path('../ops/postgres/bootstrap.sql').read_text(),setup[:-len(last)],*((r/'migrations'/name).read_text() for name in ['20261108_account_email_and_oauth.sql','20261205_referral_diamonds.sql','20261206_referral_badge_background.sql','20261207_referral_diamond_levels.sql']),last,Path('../ops/postgres/runtime.sql').read_text()]:
 print(re.sub(r'^(begin|commit);\s*$','',sql,flags=re.I|re.M))
print("COMMIT;")
PY
export GOOGLE_CLIENT_ID=test GOOGLE_CLIENT_SECRET=test DISCORD_CLIENT_ID=test DISCORD_CLIENT_SECRET=test
unset SMTP_USER SMTP_PASSWORD SMTP_HOST SMTP_FROM STEAM_WEB_API_KEY
target/debug/accounts &
pid=$!
for i in {1..120}; do
 if curl -sf http://127.0.0.1:8818/auth/v1/settings >/dev/null; then break; fi
 sleep 0.25
done
kill -0 "$pid"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const base='http://127.0.0.1:8818',origin='https://iwtxz.su';
const post=(path,b={},key)=>fetch(base+'/api/iw/'+path,{method:'POST',headers:{origin,'content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:JSON.stringify(b)});
async function call(...args){const r=await post(...args);const v=await r.json();assert.equal(r.status,200,args[0]+' '+JSON.stringify(v?.code));return v;}
const signup=username=>call('signup',{email:username+'@accounts.iwtxz.ru',password:'test-secret-2026',options:{data:{username}}});
const creds={email:'alice@accounts.iwtxz.ru',password:'test-secret-2026'};
const a=await signup('alice'),key=a.session.access_token;
const b=await signup('bobby');
const own=(path,data)=>call(path,data,key);
assert.equal((await call('login',creds)).user.id,a.user.id);
assert.equal((await own('read/profile_accounts')).username,'alice');
assert.equal((await call('rpc/builder_capabilities')).profileBadgeColors,true);
await own('rpc/builder_save_profile',{input:{profileBadges:['star'],profileBadgeColors:{star:'#987654'}}});
assert.equal(await call('read/profile_drafts',{user_id:a.user.id},b.session.access_token),null);
assert.equal((await post('read/profile_drafts')).status,401);
assert.equal((await post('rpc/builder_private_login_email',{requested_username:'alice'})).status,404);
await own('rpc/builder_publish_profile');
const site=(await call('read/profile_published',{username:'alice'})).settings;
assert.equal(site.profileUid,'1');assert.equal(site.profileBadgeColors.star,'#987654');
assert.equal((await call('gallery',{count:10})).length,1);
assert.equal((await (await fetch(base+'/rest/v1/profile_published?select=username,settings')).json())[0].username,'alice');
const filename=a.user.id+'/0123456789abcdef0123456789abcdef.png';
const file={path:filename,bytes:readFileSync('../img/tree.png').toString('base64')};
await own('upload',file);
const media=await fetch(base+'/storage/v1/object/public/profile-assets/'+filename,{headers:{Range:'bytes=0-7'}});
assert.equal(media.status,206);
assert.deepEqual(Buffer.from(await media.arrayBuffer()),readFileSync('../img/tree.png').subarray(0,8));
assert.equal((await post('upload',file,b.session.access_token)).status,400);
assert.equal((await post('upload',{...file,bytes:'Zm9v'},key)).status,415);
assert.equal((await post('upload',file,key)).status,400);
for(const provider of ['google','discord']){
 const r=await post('oauth',{provider});
 const cookie=r.headers.get('set-cookie').split(';')[0];
 const url=new URL((await r.json()).url);
 assert.equal((await fetch(base+url.pathname+url.search)).status,403);
 const redirect=await fetch(base+url.pathname+url.search,{redirect:'manual',headers:{cookie}});
 assert.equal(redirect.status,302);
 const location=new URL(redirect.headers.get('location'));
 assert.equal(location.hostname,provider==='google'?'accounts.google.com':'discord.com');
 assert.equal(location.searchParams.get('code_challenge_method'),'S256');
}
const code='z'.repeat(43),digest=createHash('sha256').update(code).digest('hex');
const sql="update auth.users set email='alice@example.org',email_confirmed_at=now() where id='"+a.user.id+"'; insert into runtime.challenges values('"+digest+"','"+JSON.stringify({id:a.user.id,email:'alice@example.org',kind:'recovery'})+"',now()+interval '10 minutes')";
execFileSync('psql',['-v','ON_ERROR_STOP=1','-c',sql]);
const reset=(await call('exchange',{code})).session.access_token;
assert.equal((await post('exchange',{code})).status,400);
assert.equal((await post('read/profile_drafts',{},reset)).status,403);
await call('account',{password:'replacement-test-passphrase'},reset);
assert.equal((await post('session',{},key)).status,401);
assert.equal((await post('login',creds)).status,401);
assert.equal((await call('login',{...creds,password:'replacement-test-passphrase'})).user.id,a.user.id);
console.log('Account, publishing, authorization, upload, OAuth start and recovery checks passed');
JS
