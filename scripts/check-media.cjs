const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
try {
const p=await browser.newPage();p.setDefaultTimeout(2800);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{
let u=new URL(r.request().url()),f=u.pathname.slice(1);
if(u.host==='test'&&['index.html','builder.css','winter-cabinet.css','site-chrome.css','site-chrome.js','media-catalog.css','media-catalog.js'].includes(f))return r.fulfill({path:f});
if(r.request().resourceType()==='image')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="100%" height="100%" fill="#384255"/></svg>'});
return r.abort()
});
await p.goto('https://test/index.html');
assert(!await p.isVisible('.media-nav'));
await p.evaluate(()=>{document.body.classList.remove('auth-locked');accountControls.classList.remove('hidden');userLine.textContent='@examplelongusername123456789';});
await p.click('.media-nav button');
for(let width of [1440,1161,980,768,390,320]){
await p.setViewportSize({width,height:820});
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
