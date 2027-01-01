import {media} from './media.mjs';
import {createServer} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {Google,Discord,generateCodeVerifier} from 'arctic';
import nodemailer from 'nodemailer';
import {sniffType} from './file-type.mjs';
import {createSteamGamesHandler} from '../../supabase/functions/steam-games/handler.mjs';

const origin='https://iwtxz.su';
const token=()=>randomBytes(32).toString('base64url');
const digest=text=>createHash('sha256').update(text).digest('hex');
const fail=(status=400,code='invalid_request')=>{throw Object.assign(new Error(code),{status,code});};
const rpc={
  builder_capabilities:[],builder_save_profile:['input'],builder_delete_profile:[],builder_publish_profile:[],
  builder_profile_level:[],profile_record_visit:['requested_username','visitor'],
  profile_record_view:['requested_username','visitor'],profile_leaderboard:['period'],
  builder_complete_oauth_profile:['requested_username'],builder_complete_oauth_referral:['requested_username','referral_code'],
  builder_referral_dashboard:[],builder_referral_public_badges:['profile_username'],
  builder_referral_save_badge_with_background:['badge_id','badge_color','badge_visible','badge_x','badge_y','badge_background']
};
const gallery="select username,published_at,settings->>'nickname' nickname,settings->>'description' description,settings->>'avatar' avatar,settings->>'background' background,settings->>'backgroundType' \"backgroundType\",settings->>'accentColor' accent,settings->>'nicknameGradient' gradient,settings->>'nicknameGradientStart' \"gradientStart\",settings->>'nicknameGradientEnd' \"gradientEnd\" from public.profile_published order by published_at desc limit $1";
const ext={png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4',webm:'video/webm',mp4:'video/mp4',ttf:'font/ttf',otf:'font/otf',woff:'font/woff',woff2:'font/woff2'};
const validMail=v=>typeof v==='string' && v.length<=254 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)&&!v.endsWith('@accounts.iwtxz.ru');
const passwordHash=async s=>{
  if(typeof s!=='string'||s.length<8||Buffer.byteLength(s)>72)fail(400,'weak_password');
  return bcrypt.hash(s,12);
};
const fallbackHash=await bcrypt.hash(token(),12);
const one=async(db,sql,...params)=>(await db.query(sql,params)).rows[0];
async function userInfo(db,id){
  const u=await one(db,`select id,email,email_confirmed_at,encrypted_password<>'' as password,
    array(select provider from auth.identities where user_id=u.id) providers
    from auth.users u where id=$1 and deleted_at is null and (banned_until is null or banned_until<now())`,id);
  if(!u)fail(401,'invalid_credentials');
  const providers=[...new Set([...u.providers,...(u.password?['email']:[])])];
  return {id:u.id,email:u.email,email_confirmed_at:u.email_confirmed_at,identities:providers.map(provider=>({provider})),app_metadata:{providers}};
}
async function issue(db,id,recovery=false){
  const value=token(),user=await userInfo(db,id);
  await db.query("insert into runtime.sessions values($1,$2,now()+$3::interval,$4)",[digest(value),id,recovery?'20 minutes':'14 days',recovery]);
  return {session:{user,access_token:value},user,redirectType:recovery?'recovery':null};
}
async function challenge(db,data){
  const code=token();
  await db.query("insert into runtime.challenges values($1,$2,now()+interval '15 minutes')",[digest(code),JSON.stringify(data)]);
  return code;
}
async function redeem(db,code){
  if(typeof code!=='string'||code.length!==43)fail();
  const row=await one(db,'delete from runtime.challenges where digest=$1 and expires>now() returning payload',digest(code));
  if(!row)fail(400,'invalid_grant');
  return row.payload;
}
export function application({pool,env=process.env,mail}){
  const providers={};
  for(const [name,Provider] of [['google',Google],['discord',Discord]]){
    const id=env[name.toUpperCase()+'_CLIENT_ID'],secret=env[name.toUpperCase()+'_CLIENT_SECRET'];
    if(id&&secret)providers[name]=new Provider(id,secret,origin+'/api/iw/callback/'+name);
  }
  if(!mail&&env.SMTP_HOST&&env.SMTP_FROM&&env.SMTP_PASSWORD&&env.SMTP_USER){
    const port=Number(env.SMTP_PORT||587);
    mail=nodemailer.createTransport({host:env.SMTP_HOST,port,secure:port===465,requireTLS:true,
      auth:{user:env.SMTP_USER,pass:env.SMTP_PASSWORD},connectionTimeout:8000,socketTimeout:10000});
  }
  const steam=createSteamGamesHandler({key:env.STEAM_WEB_API_KEY,authorize:async()=>true});
  async function execute(db,{path,body:b={},bearer='',cookie='',query,headers={}}){
    const sid=digest(bearer);
    const session=bearer&&await one(db,`select s.user_id,s.recovery from runtime.sessions s join auth.users u on u.id=s.user_id
      where s.digest=$1 and s.expires>now() and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())`,sid);
    const id=session?.user_id;
    const requireUser=()=>{if(!id)fail(401,'unauthorized');};
    if(session?.recovery&&!['session','account','logout'].includes(path))fail(403,'recovery_required');
    if(path==='settings')return {external:{google:!!providers.google,discord:!!providers.discord}};
    if(path==='email-ready')return {ready:!!mail};
    if(path==='session'){requireUser();return {user:await userInfo(db,id)};}
    if(path==='music-user'){requireUser();return {id};}
    if(path==='music-account'){
      requireUser();
      if(query.get('user_id')!=='eq.'+id)fail(403);
      return (await db.query('select username from public.profile_accounts where user_id=$1',[id])).rows;
    }
    if(path==='signup'){
      const input=b.options?.data||{};
      if(typeof input.username!=='string'||b.email!==input.username+'@accounts.iwtxz.ru')fail();
      const data={username:input.username,owner_claim:input.owner_claim,referral_code:input.referral_code};
      const user=await one(db,`insert into auth.users(email,encrypted_password,raw_user_meta_data,raw_app_meta_data)
        values($1,$2,$3,'{"provider":"email"}') returning id`,b.email,await passwordHash(b.password),JSON.stringify(data));
      return issue(db,user.id);
    }
    if(path==='login'){
      if(typeof b.email!=='string'||typeof b.password!=='string'||b.password.length>128)fail(401,'invalid_credentials');
      const email=b.email.toLowerCase(),alias=email.endsWith('@accounts.iwtxz.ru');
      const user=await one(db,`select u.id,u.encrypted_password from auth.users u left join public.profile_accounts a on a.user_id=u.id
        where u.deleted_at is null and ${alias?'a.username=$1':'lower(u.email)=$1 and u.email_confirmed_at is not null'}`,alias?email.split('@')[0]:email);
      if(!await bcrypt.compare(b.password,user?.encrypted_password||fallbackHash)||!user?.encrypted_password)fail(401,'invalid_credentials');
      return issue(db,user.id);
    }
    if(path==='logout'){
      if(id)await db.query(b.scope==='others'?'delete from runtime.sessions where digest<>$1 and user_id=$2':'delete from runtime.sessions where digest=$1 and user_id=$2',[sid,id]);
      return {};
    }
    if(path==='account'&&b.password!==undefined){
      requireUser();
      const row=await one(db,'select encrypted_password from auth.users where id=$1 for update',id);
      if(!session.recovery&&(!b.currentPassword||!await bcrypt.compare(String(b.currentPassword),row.encrypted_password||fallbackHash)))fail(401,'invalid_credentials');
      await db.query('update auth.users set encrypted_password=$1,updated_at=now() where id=$2',[await passwordHash(b.password),id]);
      await db.query('delete from runtime.sessions where user_id=$1 and digest<>$2',[id,sid]);
      await db.query("delete from runtime.challenges where payload->>'id'=$1",[id]);
      await db.query("update runtime.sessions set recovery=false,expires=now()+interval '14 days' where digest=$1",[sid]);
      return {user:await userInfo(db,id)};
    }
    if(path==='recover'||path==='account'){
      if(path==='account'){requireUser();if(session.recovery)fail(403);}
      const email=String(b.email||'').trim().toLowerCase();
      if(!mail)fail(503,'mail_unavailable');
      if(!validMail(email))fail();
      const recovery=path==='recover';
      const owner=recovery?(await one(db,'select id from auth.users where lower(email)=$1 and email_confirmed_at is not null and deleted_at is null',email))?.id:id;
      if(owner){
        const kind=recovery?'recovery':'email';
        const code=await challenge(db,{kind,id:owner,email});
        const subject=recovery?'Восстановление пароля iwtxz':'Подтверждение почты iwtxz';
        await mail.sendMail({from:env.SMTP_FROM,to:email,subject,text:subject+'\n'+origin+'/?auth='+kind+'&code='+code+'\nСсылка действует 15 минут. Если это не вы, игнорируйте письмо.'});
      }
      return recovery?{}:{user:{...await userInfo(db,id),new_email:email}};
    }
    if(path==='oauth'){
      if(!Object.hasOwn(providers,b.provider))fail(503);
      if(b.link)requireUser();
      const nonce=token(),verifier=generateCodeVerifier();
      const state=await challenge(db,{kind:'oauth',provider:b.provider,verifier,nonce:digest(nonce),link:b.link?id:null});
      headers['set-cookie']='__Host-iwstate='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=900';
      return {url:origin+'/api/iw/start/'+b.provider+'?state='+state};
    }
    if(path.startsWith('start/')||path.startsWith('callback/')){
      const provider=path.split('/')[1],state=query.get('state');
      if(!Object.hasOwn(providers,provider)||!state)fail();
      const data=(await one(db,'select payload from runtime.challenges where digest=$1 and expires>now()',digest(state)))?.payload;
      const nonce=cookie.match(/(?:^|; *)__Host-iwstate=([\w-]+)/)?.[1];
      if(!nonce||data?.nonce!==digest(nonce)||data.provider!==provider)fail(403);
      if(path.startsWith('start/')){
        headers.location=providers[provider].createAuthorizationURL(state,data.verifier,provider==='google'?['openid','email']:['identify','email']).href;
        return {};
      }
      await redeem(db,state);
      const tokens=await providers[provider].validateAuthorizationCode(query.get('code'),data.verifier);
      const response=await fetch(provider==='google'?'https://openidconnect.googleapis.com/v1/userinfo':'https://discord.com/api/users/@me',
        {headers:{authorization:'Bearer '+tokens.accessToken()},signal:AbortSignal.timeout(8000)});
      if(!response.ok)fail(401);
      const info=await response.json(),key=provider==='google'?info.sub:info.id;
      if(typeof key!=='string'||!key)fail(401);
      const identity=await one(db,'select user_id from auth.identities where provider=$1 and provider_id=$2',provider,key);
      let owner=identity?.user_id||data.link;
      if(data.link&&owner!==data.link)fail(409,'identity_already_exists');
      if(!owner){
        const email=String(info.email||'').toLowerCase();
        if(!(provider==='google'?info.email_verified:info.verified)||!validMail(email))fail(403);
        owner=(await one(db,"insert into auth.users(email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data) values($1,now(),'{}',$2) returning id",email,JSON.stringify({provider}))).id;
      }
      if(!identity)await db.query('insert into auth.identities(user_id,provider,provider_id,created_at) values($1,$2,$3,now())',[owner,provider,key]);
      const kind=data.link?'link':'callback';
      const code=await challenge(db,{kind,id:owner,nonce:data.nonce});
      headers.location=origin+'/?auth='+kind+'&code='+code;
      return {};
    }
    if(path==='exchange'){
      const data=await redeem(db,b.code);
      if(!['email','recovery','callback','link'].includes(data.kind))fail();
      if(data.nonce){
        const nonce=cookie.match(/(?:^|; *)__Host-iwstate=([\w-]+)/)?.[1];
        if(!nonce||digest(nonce)!==data.nonce)fail(403);
        headers['set-cookie']='__Host-iwstate=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
      }
      if(data.kind==='email'){
        if(id!==data.id)fail(403);
        await db.query('update auth.users set email=$1,email_confirmed_at=now() where id=$2',[data.email,id]);
        await db.query("delete from runtime.challenges where payload->>'id'=$1",[id]);
      }
      if(data.kind==='recovery'&&(await userInfo(db,data.id)).email!==data.email)fail(403);
      return issue(db,data.id,data.kind==='recovery');
    }
    if(path==='steam-games'){
      requireUser();
      const result=await steam(new Request(origin,{method:'POST',body:JSON.stringify(b)}));
      if(!result.ok)fail(result.status);
      return result.json();
    }
    if(path==='upload'){
      requireUser();
      if(!b.path?.startsWith(id+'/')||!/^[-a-f0-9]{36}\/[a-f0-9]{32}\.[a-z0-9]{3,5}$/.test(b.path)||typeof b.bytes!=='string')fail();
      const bytes=Buffer.from(b.bytes,'base64'),suffix=b.path.split('.')[1];
      if(!bytes.length||bytes.length>4194304||!Object.hasOwn(ext,suffix))fail(413);
      const kind=ext[suffix].startsWith('font/')?'customFont':ext[suffix].startsWith('audio/')?'music':'background';
      if(sniffType(new Uint8Array(bytes),kind)!==ext[suffix])fail(415);
      const dest=join(env.MEDIA_ROOT,b.path);
      await mkdir(join(env.MEDIA_ROOT,id),{recursive:true,mode:0o700});
      await writeFile(dest,bytes,{flag:'wx',mode:0o600});
      try{await db.query("insert into storage.objects(bucket_id,name,metadata) values('profile-assets',$1,$2)",[b.path,JSON.stringify({size:bytes.length,mimetype:ext[suffix]})]);}
      catch(e){await unlink(dest);throw e;}
      return {};
    }
    await db.query(id?'set local role authenticated':'set local role anon');
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id||'']);
    if(path==='read/profile_accounts'){requireUser();return await one(db,'select username from public.profile_accounts where user_id=$1',id)||null;}
    if(path==='read/profile_drafts'){requireUser();return await one(db,'select settings from public.profile_drafts where user_id=$1',id)||null;}
    if(path==='read/profile_published')return await one(db,'select username,settings,published_at from public.profile_published where username=$1',b.username)||null;
    if(path==='routes'){
      const limit=Math.min(1000,Math.max(1,Number(query.get('limit'))||1000));
      const offset=Math.max(0,Number(query.get('offset'))||0);
      const fields=query.get('select')==='username,settings'?'username,settings':'username';
      return (await db.query('select '+fields+' from public.profile_published order by username limit $1 offset $2',[limit,offset])).rows;
    }
    if(path==='gallery')return (await db.query(gallery,[Math.min(100,Math.max(1,Number(b.count)||40))])).rows;
    if(path.startsWith('rpc/')){
      const name=path.slice(4);
      if(!Object.hasOwn(rpc,name))fail(404);
      const args=rpc[name].map(k=>b[k]);
      if(args.includes(undefined))fail();
      const parameters=args.map((_,i)=>'$'+(i+1)).join(',');
      return (await one(db,'select public.'+name+'('+parameters+') as result',...args)).result;
    }
    fail(404);
  }
  async function dispatch(input){
    const db=await pool.connect();
    try{
      await db.query('begin');
      const result=await execute(db,input);
      await db.query('commit');
      return result;
    }catch(e){await db.query('rollback');throw e;}
    finally{db.release();}
  }
  return dispatch;
}

export function httpApi(options){
  const dispatch=application(options);
  const routes=new Map([
    ['/auth/v1/settings','settings'],['/auth/v1/user','music-user'],
    ['/rest/v1/profile_accounts','music-account'],['/rest/v1/profile_published','routes'],
    ['/api/iw/email-ready','email-ready']
  ]);
  const rates=new Map();
  const server=createServer(async(req,res)=>{
    const headers={'content-type':'application/json','cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
    function send(status,data){
      res.writeHead(status,headers);
      res.end(JSON.stringify(data));
    }
    let url;
    try{
      url=new URL(req.url,origin);
      const mediaPrefix='/storage/v1/object/public/profile-assets/';
      if(url.pathname.startsWith(mediaPrefix)){
        await media(req,res,(options.env||process.env).MEDIA_ROOT,url.pathname.slice(mediaPrefix.length),ext);
        return;
      }
      const path=routes.get(url.pathname)||url.pathname.replace(/^\/api\/iw\//,'');
      const isGet=routes.has(url.pathname)||/^(start|callback)\/(google|discord)$/.test(path);
      if(req.method!==(isGet?'GET':'POST'))fail(405);
      if(!isGet&&(req.headers.origin!==origin||req.headers['content-type']?.split(';')[0]!=='application/json'))fail(403);
      if(/^(login|signup|recover|exchange|account|oauth|upload)$/.test(path)){
        const key=(req.headers['x-real-ip']||req.socket.remoteAddress)+':'+path;
        const now=Date.now();
        if(rates.size>10000)for(const [k,v] of rates)if(v.until<now)rates.delete(k);
        const entry=rates.get(key);
        if(!entry||entry.until<now)rates.set(key,{until:now+60000,count:1});
        else if(++entry.count>(path==='recover'?3:15))fail(429,'rate_limited');
      }
      const chunks=[];let size=0;
      for await(const part of req){
        size+=part.length;
        if(size>(path==='upload'?5600000:262144))fail(413);
        chunks.push(part);
      }
      const body=size?JSON.parse(Buffer.concat(chunks).toString()):{};
      if(!body||typeof body!=='object'||Array.isArray(body))fail();
      const bearer=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
      const result=await dispatch({path,body,query:url.searchParams,bearer,headers,cookie:req.headers.cookie});
      send(headers.location?302:200,result);
    }catch(error){
      if(res.headersSent){res.destroy();return;}
      if(url?.pathname.startsWith('/api/iw/callback/')){
        headers.location=origin+'/?auth=callback&error=oauth_failed';
        return send(302,{});
      }
      const code=error.code;
      if(error.status&&error.status<600)return send(error.status,{code});
      if(code==='23505')return send(409,{code:'user_already_exists'});
      if(code==='42501'||code?.startsWith('22')||error instanceof SyntaxError)return send(400,{code:'invalid_request'});
      send(500,{code:'service_error'});
    }
  });
  return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const pool=new pg.Pool({host:process.env.PGHOST,user:'iwtxz_runtime',database:'iwtxz_stage',max:10,statement_timeout:12000});
  if(!process.env.PGHOST?.startsWith('/')||!process.env.MEDIA_ROOT?.startsWith('/'))throw Error('Missing private socket or media directory');
  const server=httpApi({pool});
  server.listen(Number(process.env.PORT||8816),'127.0.0.1');
  setInterval(()=>pool.query('delete from runtime.sessions where expires<now();delete from runtime.challenges where expires<now()').catch(()=>{}),3600000).unref();
  process.on('SIGTERM',()=>server.close(()=>pool.end().then(()=>process.exit(0))));
}
