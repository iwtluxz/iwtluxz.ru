import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root='http://127.0.0.1:'+process.env.PORT;
const origin='https://iwtxz.su';
async function call(path,body={}){
  return fetch(root+'/api/iw/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
}
let ready=false;
for(let i=0;i<30;i++){
  try{if((await fetch(root+'/auth/v1/settings')).ok){ready=true;break;}}catch{}
  await new Promise(r=>setTimeout(r,300));
}
assert(ready);
const capabilities=await (await call('rpc/builder_capabilities')).json();
assert(capabilities.profileBadgeColors);
assert.equal((await call('read/profile_drafts')).status,401);
const rows=await (await fetch(root+'/rest/v1/profile_published?select=username,settings&limit=1000')).json();
assert(rows.length>0);
const seen=new Set();
for(const row of rows){
  if(row.username==='iwtlu')assert.equal(row.settings.profileUid,undefined);
  else{
    const uid=row.settings.profileUid;
    assert(/^[1-9][0-9]*$/.test(uid));
    assert(!seen.has(uid));seen.add(uid);
  }
}
const site=await (await call('read/profile_published',{username:rows[0].username})).json();
assert(site.settings);
const manifest=JSON.parse(await readFile(process.env.MEDIA_ROOT+'.manifest.json','utf8'));
const media=manifest.media[0];
assert(media);
const response=await fetch(root+'/storage/v1/object/public/profile-assets/'+media.name,{headers:{Range:'bytes=0-7'}});
assert.equal(response.status,206);
assert.equal((await response.arrayBuffer()).byteLength,8);
console.log('Verified public API, draft isolation, unique UIDs and media byte ranges');
