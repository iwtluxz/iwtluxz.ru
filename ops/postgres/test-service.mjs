import {PGlite} from '@electric-sql/pglite';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {provision} from './import.mjs';
import {application} from './service.mjs';
import assert from 'node:assert/strict';
const db=new PGlite(),dir=await mkdtemp(tmpdir()+'/iw-api-');
try{
  await provision(db);
  await db.exec(await readFile('../../supabase/migrations/20261214_profile_uid_colors.sql','utf8'));
  await db.exec(await readFile('runtime.sql','utf8'));
  await db.exec('set role iwtxz_runtime');
  let mailbox;
  const dispatch=application({pool:{connect:()=>({query:db.query.bind(db),release(){}})},env:{MEDIA_ROOT:dir},mail:{sendMail:async m=>{mailbox=m.text}}});
  const call=(path,body={},bearer)=>dispatch({path,body,bearer});
  const creds={email:'alice@accounts.iwtxz.ru',password:'correct-test-passphrase'};
  await call('signup',{...creds,options:{data:{username:'alice'}}});
  const {session:{access_token:key},user}=await call('login',creds);
  const own=(path,b)=>call(path,b,key);
  const other=await call('signup',{...creds,email:'bobby@accounts.iwtxz.ru',options:{data:{username:'bobby'}}});
  assert.equal((await own('read/profile_accounts')).username,'alice');
  assert.equal((await call('rpc/builder_capabilities')).profileBadgeColors,true);
  await own('rpc/builder_save_profile',{input:{profileBadges:['star'],profileBadgeColors:{star:'#987654'}}});
  assert.equal(await call('read/profile_drafts',{user_id:user.id},other.session.access_token),null);
  await assert.rejects(call('rpc/builder_save_profile',{input:{}}));
  await assert.rejects(call('rpc/builder_private_login_email',{requested_username:'alice'}));
  await own('rpc/builder_publish_profile');
  const site=(await call('read/profile_published',{username:'alice'})).settings;
  assert.equal(site.profileUid,'1');assert.equal(site.profileBadgeColors.star,'#987654');
  assert.equal((await call('gallery',{count:10})).length,1);
  const filename=user.id+'/0123456789abcdef0123456789abcdef.png';
  const file={path:filename,bytes:(await readFile('../../img/tree.png')).toString('base64')};
  await own('upload',file);
  await assert.rejects(call('upload',file,other.session.access_token));
  await own('account',{email:'alice@example.org'});
  await own('exchange',{code:mailbox.split('code=')[1].split('\n')[0]});
  await call('recover',{email:'alice@example.org'});
  const code=mailbox.split('code=')[1].split('\n')[0];
  const reset=(await call('exchange',{code})).session.access_token;
  await assert.rejects(call('exchange',{code}));
  await assert.rejects(call('read/profile_drafts',{},reset));
  await call('account',{password:'replacement-test-passphrase'},reset);
  await assert.rejects(own('session'));
  await assert.rejects(call('login',creds));
  assert.equal((await call('login',{...creds,password:'replacement-test-passphrase'})).user.id,user.id);
  // Use the same request wrapper and native adapter as the browser.
  const window={location:{href:'https://iwtxz.su/',origin:'https://iwtxz.su'},crypto:globalThis.crypto,
    dispatchEvent(){},addEventListener(){},fetch:async(url,opts)=>{
      const path=new URL(url).pathname.replace('/api/iw/','');
      const payload=await call(path,JSON.parse(opts.body||'{}'),opts.headers.authorization?.slice(7));
      return Response.json(payload);
    }};
  const vm=await import('node:vm');
  const context=vm.createContext({window,location:window.location,crypto:globalThis.crypto,URL,URLSearchParams,Response,Headers,
    AbortController,CustomEvent,atob,btoa,setTimeout,clearTimeout,console,navigator:{}});
  for(const name of ['../../backend-config.js','client.js','../../backend-client.js']){
    vm.runInContext(await readFile(name,'utf8'),context);
  }
  const api=window.IwtxzBackend;
  const post=(path,body)=>api.request('/api/builder/'+path,{method:'POST',body:JSON.stringify(body)});
  const login=await post('auth/login',{username:'alice',password:'replacement-test-passphrase'});
  assert.equal(login.user.username,'alice');
  const list=await api.request('/api/builder/sites/list');
  assert.equal(list.sites[0].profileUid,'1');
  assert.equal(await api.supportsBadgeColors(),true);
  assert.equal((await api.getPublishedProfile('alice')).profileBadgeColors.star,'#987654');
  await post('auth/password',{currentPassword:'replacement-test-passphrase',newPassword:'final-test-passphrase'});
  await post('auth/logout',{});
  assert.equal((await api.request('/api/builder/auth/me')).user,null);
  console.log('Verified password, account isolation, uploads, publishing, recovery and session revocation');
}catch(e){console.error(e.message,e.where,e.stack?.slice(0,600));process.exitCode=1;}
finally{await db.close();await rm(dir,{recursive:true});}
