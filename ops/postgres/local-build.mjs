// Applied only to the isolated build. No edit to the current production configuration.
import {readFile,writeFile,readdir,copyFile,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../../dist');
const read=f=>readFile(join(root,f),'utf8');
const write=(f,s)=>writeFile(join(root,f),s);
const config=(await read('backend-config.js')).replace('provider: "supabase"','provider: "postgres"')
  .replace(/url: "https:[^"]+\.supabase\.co"/,'url: "https://iwtxz.su"')
  .replace(/publishableKey: "[^"]+"/,'publishableKey: "public-site"')
  .replace(/usernameAuthUrl: "[^"]+"/,'usernameAuthUrl: "https://iwtxz.su/api/iw/email-ready"');
if(config.includes('.supabase.co'))throw Error('Check config');
await write('backend-config.js',config);
const client=(await read('backend-client.js')).replace('value.provider !== "supabase"','value.provider !== "postgres"')
  .replace('!key.startsWith("sb_publishable_") && legacyRole !== "anon"','key!=="public-site" || url.origin!=="https://iwtxz.su"')
  .replaceAll('window.supabase','window.IwtxzLocal')
  .replace('if (!emailLogin && ["invalid_credentials", "invalid_grant"].includes(result?.error?.code) && window.IWTXZ_BACKEND_CONFIG?.usernameAuthUrl)', 'if (false)')
  .replace(/      \/\/ Verify the old password[\s\S]*?const nonce = [^\n]+;[\s\S]*?      } finally \{[\s\S]*?\n      }\n/, `      throwIfError(await getClient().auth.updateUser({password:newPassword,currentPassword:body.currentPassword}),"password");
      return {ok:true,user:{username:account.username}};
`);
if(!client.includes('currentPassword:body.currentPassword')||!client.includes('window.IwtxzLocal.createClient'))throw Error('Check native client wiring');
await write('backend-client.js',client);
await copyFile(join(here,'client.js'),join(root,'iw-client.js'));
const hashes={};
for(const name of ['backend-client.js','backend-config.js','iw-client.js'])hashes[name]=createHash('sha256').update(await read(name)).digest('hex').slice(0,12);
for(const prefix of ['','assets/']){
  for(const name of await readdir(join(root,prefix))){
    if(!name.endsWith('.html'))continue;
    const html=(await read(prefix+name)).replace(/vendor\/supabase-[\d.]+\.min\.js/g,'iw-client.js')
      .replace(/(backend-client.js|backend-config.js|iw-client.js)(\?v=[a-f0-9]+)?/g,(_,n)=>n+'?v='+hashes[n]);
    await write(prefix+name,html);
  }
}
await rm(join(root,'vendor/supabase-2.102.0.min.js'),{force:true});
