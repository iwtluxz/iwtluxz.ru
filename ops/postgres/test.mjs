import {PGlite} from '@electric-sql/pglite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {copy,provision} from './import.mjs';
const a=new PGlite(),b=new PGlite();
const dir=await mkdtemp(tmpdir()+'/iwtxz-');
try{
  await provision(a);
  const id='967385a2-8f95-4499-97b1-8ff92d973cfe';
  const file=id+'/0123456789abcdef0123456789abcdef.jpg';
  await a.exec(`insert into auth.users(id,email,raw_user_meta_data) values('${id}','alice@accounts.iwtxz.ru','{"username":"alice"}');
    insert into storage.objects(bucket_id,name,metadata) values ('profile-assets','${file}','{"size":3}');
    select set_config('request.jwt.claim.sub','${id}',false);
    select public.builder_save_profile('{"nickname":"Alice","avatar":"https://hxgboekmqvhpuotddart.supabase.co/storage/v1/object/public/profile-assets/${file}"}');
    select public.builder_publish_profile();`);
  await copy(a,b,dir+'/media','https://iwtxz.su',async()=>new Response('abc'));
  const site=(await b.query('select settings from public.profile_published')).rows[0].settings;
  assert.equal(site.profileUid,'1');
  assert.equal(site.avatar,'https://iwtxz.su/storage/v1/object/public/profile-assets/'+file);
  assert.equal(site.nickname,'Alice');
  console.log('Verified staging import, file rewrite and UID');
} catch(e){console.error(e.message,e.where,e.stack?.slice(0,600));process.exitCode=1;}
finally{await a.close();await b.close();await rm(dir,{recursive:true});}
