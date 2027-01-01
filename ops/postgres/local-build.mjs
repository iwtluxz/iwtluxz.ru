// Build the same-origin browser adapter into the selected PostgreSQL release.
import {readFile,writeFile,readdir,copyFile,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../../dist');
const read=f=>readFile(join(root,f),'utf8');
const write=(f,s)=>writeFile(join(root,f),s);
const config=await read('backend-config.js');
if(!config.includes('provider: "postgres"')||config.includes('.supabase.co'))throw Error('Check config');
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
