const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try {
const p=await browser.newPage();p.setDefaultTimeout(2800);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{
let u=new URL(r.request().url()),f=u.pathname.slice(1);
if(u.host==='widgets.pinterest.com'){
 if(process.env.LIVE_WIDGETS) return r.continue();
 const author=u.pathname.split('/')[4];
 const pins=Array.from({length:10},(_,i)=>({id:String(10000000+[...author].reduce((n,c)=>n+c.charCodeAt(0),0)*10+i),
   description:author==='unsplash' && !i?'Япония ночь':'Фотография '+i, is_video:i===2,
   images:{'564x':{url:'https://i.pinimg.com/564x/'+author+i+'.jpg',height:150+(author.length*37+i*51)%310,width:240}}}));
 return r.fulfill({json:{data:{pins}},headers:{'access-control-allow-origin':'*'}});
}
if(u.host==='test'&&['index.html','builder.css','winter-cabinet.css','site-chrome.css','site-chrome.js','media-catalog.css','media-catalog.js'].includes(f))return r.fulfill({path:f});
if(r.request().resourceType()==='image')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="100%" height="100%" fill="#384255"/></svg>'});
return r.abort()
});
await p.goto('https://test/index.html?check=1#test');
assert.equal(p.url(),'https://test/?check=1#test');
assert.equal(await p.getAttribute('.brand','href'),'/');
assert(!await p.isVisible('.media-nav'));
await p.evaluate(()=>{document.body.classList.remove('auth-locked');accountControls.classList.remove('hidden');userLine.textContent='@examplelongusername123456789';});
await p.click('.media-nav button');
await p.waitForSelector('.media-card',{timeout:20000});
await p.waitForSelector('.media-reload:enabled',{timeout:21000});
console.log('Catalog:',await p.locator('.media-info').innerText());
if(process.env.LIVE_WIDGETS){
 assert.ok(await p.locator('.media-card').count()>=10);
 await p.locator('.media-card').first().click();
 assert.match(await p.locator('dialog a').getAttribute('href'),/^https:\/\/www\.pinterest\.com\/pin\/[0-9]+\/$/);
 console.log('Live Pinterest feed OK');
 return;
}
assert.equal(await p.locator('.media-card').count(),36);
await p.locator('.media-more').scrollIntoViewIfNeeded();
await p.waitForSelector('.media-card:nth-child(72)');
for(const width of [1920,1280,390,320]) {
  await p.setViewportSize({width,height:820});
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
  const gaps=await p.evaluate(()=>{
    const columns=new Map(),errors=[];
    const gap=innerWidth<=760?10:16;
    for(const c of document.querySelectorAll('.media-card')){
      const {x,y,bottom}=c.getBoundingClientRect();
      if(columns.has(x) && Math.abs(y-columns.get(x)-gap)>.1)errors.push(y-columns.get(x));
      columns.set(x,bottom);
    }
    return errors;
  });
  assert.deepEqual(gaps,[]);
  console.log('Continuous columns OK',width);
}
await p.click('.media-filters button:text-is("Видео")');
assert.equal(await p.locator('.media-card').count(),13);
await p.click('.media-filters button:text-is("Все")');
for(let width of [1440,1161,980,768,390,320]){
await p.setViewportSize({width,height:820});
await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);console.log(width,await p.evaluate(()=>[document.documentElement.scrollWidth,...[...document.querySelectorAll('.topbar>*')].map(e=>[e.className.split(' ')[0],...['x','right','y'].map(k=>Math.round(e.getBoundingClientRect()[k]))])]));
}
await p.fill('.media-search input','япония ночь'); assert.equal(await p.locator('.media-card').count(),1);
await p.click('.media-card');await p.click('text=На фон');assert.match(await p.inputValue('#backgroundUrl'),/pinimg/);
await p.click('.media-nav button');await p.click('.media-tools .media-primary');
await p.fill('[name=url]','https://i.pinimg.com/example.gif');await p.fill('[name=titleText]','My gif');await p.click('.media-detail button');
await p.waitForSelector('dialog',{state:'hidden'});assert.equal(await p.locator('.media-card').count(),1);
await p.click('.media-card');await p.click('text=Удалить из моих');assert.equal(await p.locator('.media-card').count(),0);
assert.deepEqual(errors,[]); console.log('PASS');
}finally{await browser.close()}
})()
