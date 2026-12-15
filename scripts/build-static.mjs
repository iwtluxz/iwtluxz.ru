import { readFile, writeFile, cp, mkdir, readdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
if (dirname(output) !== root || output === root) throw new Error("Invalid build directory");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const files = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && (/\.(?:html|css|js)$/.test(entry.name) || ["_redirects", ".nojekyll"].includes(entry.name)))
  .map((entry) => entry.name);
for (const name of [...files, "img", "font", "sound", "vendor", "assets", "data/discord-profiles"]) {
  await cp(join(root, name), join(output, name), { recursive: true });
}
// Hand-written originals remain untouched. Only published builder profiles
// use the editor's renderer in the production artifact.
const published=JSON.parse(await readFile(join(root,'.published-routes.json'),'utf8').catch(error=>{
  if(error.code==='ENOENT')return '[]';
  throw error;
}));
const template=await readFile(join(root,'profile.html'),'utf8');
for(const name of ['iwtlu','shakzy']){
  if(published.includes(name))await writeFile(join(output,name+'.html'),
    template.replace('<head>', '<head>\n  <meta name="iwtxz-profile" content="'+name+'">'));
}
if((await readFile(join(root,'backend-config.js'),'utf8')).includes('provider: "postgres"')){
  await import('../ops/postgres/local-build.mjs');
}
// The dynamic picker renders the current page itself. Keep the full
// fallback in the source tree for the standalone HTML and editor tools.
const page = join(output, "index.html");
const main = await readFile(page, "utf8");
const picker = await readFile(join(output,"profile-decorations.js"),"utf8");
if (main.includes('src="profile-decorations.js') && picker.includes('root.replaceChildren(shell)')) {
  await writeFile(page, main.replace(/<!-- decoration-picker:start -->[\s\S]*?<!-- decoration-picker:end -->/, ""));
}
console.log(`Static site built: ${files.length} pages and scripts, plus public assets. Private data excluded.`);
