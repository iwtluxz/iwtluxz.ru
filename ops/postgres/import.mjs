import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';

const root=dirname(fileURLToPath(import.meta.url));
const read=path=>readFile(resolve(root,path),'utf8');
const origin='https://hxgboekmqvhpuotddart.supabase.co';
const prefix='/storage/v1/object/public/profile-assets/';
const identity='20261214_profile_uid_colors.sql';
const migrations=['20261108_account_email_and_oauth.sql','20261205_referral_diamonds.sql',
  '20261206_referral_badge_background.sql','20261207_referral_diamond_levels.sql'];
const tables=['auth.users','auth.identities','public.profile_accounts','private.profile_owner_claims',
  'public.profile_drafts','public.profile_published','private.profile_view_totals','private.profile_daily_visitors',
  'private.profile_ranking_visitors','private.referral_codes_v2','private.referral_invites_v2',
  'private.referral_diamonds_v2','private.referral_primary_diamond_v3','storage.objects'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const stripTx=sql=>sql.replace(/^(begin|commit);\s*$/gim,'');
const columns=async(db,table)=>(await db.query("select attname from pg_attribute where attrelid=$1::regclass and attnum>0 and not attisdropped order by attnum",[table])).rows.map(r=>r.attname);
const count=async(db,table,where)=>(await db.query('select count(*)::text as n from '+table+where)).rows[0].n;

export async function provision(db){
  const setups=await read('../../supabase/setup.sql');
  const uid=await read('../../supabase/migrations/'+identity);
  if(!setups.endsWith(uid))throw Error('Check setup version before import');
  await db.exec(stripTx(await read('bootstrap.sql')));
  await db.exec(stripTx(setups.slice(0,-uid.length)));
  for(const name of migrations)await db.exec(stripTx(await read('../../supabase/migrations/'+name)));
}

export async function copy(source,target,folder,publicOrigin,download=fetch){
  const report={tables:{},media:[]};
  const known=(await source.query("select schemaname||'.'||tablename as name from pg_tables where schemaname in ('public','private')")).rows;
  if(known.some(({name})=>!tables.includes(name)&&name!=='private.profile_login_attempts'))throw Error('Review extra application tables before import');
  if((await source.query("select id from storage.buckets where id!='profile-assets' or not public")).rows.length)throw Error('Review extra or private buckets before import');
  await provision(target);
  console.log('Created staging schema');
  const hasUid=(await columns(source,'public.profile_accounts')).includes('profile_uid');
  if(hasUid)await target.exec('alter table public.profile_accounts add column profile_uid bigint');
  for(const table of tables){
    const names=await columns(target,table);
    const original=await columns(source,table);
    if(names.some(k=>!original.includes(k)) || (!/^(auth|storage)\./.test(table)&&original.some(k=>!names.includes(k))))throw Error('Schema mismatch: '+table);
    const list=names.join(',');
    const where=table==='storage.objects'?" where bucket_id='profile-assets'":'';
    const n=await count(source,table,where);
    await target.exec('alter table '+table+' disable trigger user');
    const order=(await source.query("select string_agg(a.attname,',' order by a.attnum) as keys from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum=any(i.indkey) where i.indrelid=$1::regclass and i.indisprimary",[table])).rows[0].keys;
    if(!order||!order.split(',').every(key=>names.includes(key)))throw Error('Missing primary key: '+table);
    for(let offset=0;offset<Number(n);offset+=500){
      const rows=(await source.query('select row_to_json(t)::text as data from (select '+list+' from '+table+where+' order by '+order+' limit 500 offset '+offset+') t')).rows;
      const batch='['+rows.map(row=>row.data).join(',')+']';
      await target.query('insert into '+table+' ('+list+') select '+list+' from json_populate_recordset(null::'+table+',$1::json)',[batch]);
    }
    await target.exec('alter table '+table+' enable trigger user');
    if(await count(target,table,where)!==n)throw Error('Row count mismatch: '+table);
    report.tables[table]=n;
    console.log('Verified',table);
  }
  await mkdir(folder,{mode:0o700});
  const files=(await target.query('select name,metadata from storage.objects')).rows;
  for(const {name,metadata} of files){
    if(!/^[a-f0-9-]{36}\/[a-f0-9]{32}\.(png|jpe?g|gif|webp|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf)$/.test(name))throw Error('Review nonstandard media path');
    const response=await download(origin+prefix+name,{redirect:'error',signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw Error('Media read failed');
    const bytes=Buffer.from(await response.arrayBuffer());
    if(!bytes.length||bytes.length!==Number(metadata?.size))throw Error('Media size mismatch');
    const dest=resolve(folder,name);
    await mkdir(dirname(dest),{recursive:true,mode:0o700});
    await writeFile(dest,bytes,{flag:'wx',mode:0o600});
    const digest=hash(bytes);
    if(hash(await readFile(dest))!==digest)throw Error('Media checksum mismatch');
    report.media.push({name,sha256:digest});
  }
  await target.exec('alter table public.profile_published disable trigger iwtxz_referral_published_v2');
  for(const table of ['public.profile_published','public.profile_drafts']){
    await target.query('update '+table+' set settings=replace(settings::text,$1,$2)::jsonb where strpos(settings::text,$1)>0',[origin+prefix,publicOrigin+prefix]);
    for(const {settings} of (await target.query('select settings::text from '+table)).rows){
      for(const path of settings.split(publicOrigin+prefix).slice(1)){
        if(!files.some(f=>f.name===path.split(/[?"#]/)[0]))throw Error('Missing linked asset');
      }
    }
  }
  await target.exec(stripTx(await read('../../supabase/migrations/'+identity)));
  if(hasUid){
    const seq=(await source.query('select last_value::text as value,is_called from private.profile_uid_seq')).rows[0];
    await target.query("select setval('private.profile_uid_seq',$1,$2)",[seq.value,seq.is_called]);
  }
  await target.exec('alter table public.profile_published enable trigger iwtxz_referral_published_v2');
  await writeFile(resolve(folder,'../'+folder.split('/').at(-1)+'.manifest.json'),JSON.stringify(report),{flag:'wx',mode:0o600});
  return report;
}

async function run(){
  const raw=process.env.SUPABASE_DB_URL.trim();
  const split=raw.lastIndexOf('@');
  if(split<0 || !/^postgres(ql)?:\/\//.test(raw))throw Error('Use Session pooler URI');
  const account=raw.slice(raw.indexOf('://')+3,split);
  const [user,...password]=account.split(':');
  const url=new URL('postgres://'+raw.slice(split+1));
  if(!url.hostname.endsWith('.pooler.supabase.com')&&url.hostname!=='db.hxgboekmqvhpuotddart.supabase.co')throw Error('Invalid source host');
  const source=new pg.Client({host:url.hostname,port:Number(url.port||5432),user:decodeURIComponent(user),
    password:process.env.SUPABASE_DB_PASSWORD||decodeURIComponent(password.join(':')).replace(/^\[(.*)\]$/,'$1'),database:'postgres',ssl:{rejectUnauthorized:true}});
  const target=new pg.Client({connectionString:process.env.TARGET_DATABASE_URL});
  if((!['127.0.0.1','localhost','::1'].includes(target.host)&&target.host!==process.env.RUNNER_TEMP+'/iw')||target.database!=='iwtxz_stage')throw Error('Expected local iwtxz_stage');
  target.exec=sql=>target.query(sql);
  await source.connect();
  try{
    await target.connect();
    await source.query('begin isolation level repeatable read read only');
    await target.query('begin');
    await copy(source,target,resolve(process.env.MEDIA_STAGE),'https://iwtxz.su');
    await target.query('commit');
    console.log('Staging import verified. No production switch.');
  }finally{await Promise.allSettled([source.end(),target.end()]);}
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url))run().catch(e=>{
  if(/^(Schema mismatch: |Missing primary key: |Row count mismatch: |Media |Review |Missing linked asset)/.test(e.message))console.error(e.message.slice(0,80));
  console.error('Import stopped. Check source, schema and empty destination.',/^[A-Z0-9_]+$/.test(e.code)?e.code:'');process.exitCode=1;
});
