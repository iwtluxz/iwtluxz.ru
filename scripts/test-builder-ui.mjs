import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../builder.js", import.meta.url), "utf8");
const markup = await readFile(new URL("../index.html", import.meta.url), "utf8");
const customization = await readFile(new URL("../profile-customization.js", import.meta.url), "utf8");
const featuresSource = await readFile(new URL("../profile-features.js", import.meta.url), "utf8");
const chromeSource = await readFile(new URL("../site-chrome.js", import.meta.url), "utf8");

class Element {
  constructor(tagName = "SPAN") {
    this.tagName = tagName.toUpperCase();
    this.value = ""; this.textContent = ""; this.checked = false; this.disabled = false;
    this.dataset = {}; this.style = { setProperty() {}, removeProperty() {} }; this.attributes = new Map(); this.listeners = new Map(); this.children = [];
    const classes = new Set();
    this.classList = { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name),
      toggle(name, enabled = !classes.has(name)) { if (enabled) classes.add(name); else classes.delete(name); } };
  }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
  setAttribute(key, value) { this.attributes.set(key, value); }
  hasAttribute(key) { return this.attributes.has(key); }
  removeAttribute(key) { this.attributes.delete(key); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  fire(type, event = { preventDefault() {} }) { return this.listeners.get(type)?.(event); }
  click() { return this.fire("click"); }
  focus() { this.focused = true; }
}

function loadBuilder(request, query = "", missingIds = [], staleBadgePicker = false, storage = new Map(), music = null, upload = null, fontCards = [], searchControls = []) {
  const elements = new Map([...markup.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
  for(const id of missingIds)elements.delete(id);
  const loginTab = new Element(), signupTab = new Element();
  loginTab.dataset.authMode = "login"; signupTab.dataset.authMode = "signup";
  const buttons = [elements.get("authSubmit"), elements.get("showPassword"), loginTab, signupTab];
  const previewMessages = [];
  elements.get("previewFrame").contentWindow = { postMessage(message) { previewMessages.push(message); } };
  const uploadKey=upload?.key || "avatar";
  const uploadInput=elements.get(uploadKey+"File"), uploadNote=new Element();
  const fontNote = new Element();
  const profileGroups = ["avatar", "identity", "stats", "page"].map(name => { const element = new Element(); element.dataset.profileGroup = name; return element; });
  const profileTabs = ["avatar", "identity", "stats", "page"].map(name => { const element = new Element("button"); element.dataset.profileTab = name; return element; });
  if(upload){uploadInput.dataset.upload=uploadKey;uploadInput.files=[upload.file];uploadNote.dataset.fileNote=uploadKey;}
  const body = new Element(); body.classList.add("auth-locked");
  const document = { body, createElement: tag => new Element(tag),
    querySelector(selector) { return selector === '[data-auth-mode="login"]' ? loginTab : selector === '[data-auth-mode="signup"]' ? signupTab : upload && selector === `[data-file-note="${uploadKey}"]` ? uploadNote : selector === '[data-file-note="customFont"]' ? fontNote : elements.get(selector.slice(1)); },
    querySelectorAll(selector) { return selector === "[data-auth-mode]" ? [loginTab, signupTab] : selector === "#authForm button, [data-auth-mode]" ? buttons : selector === "[data-library-font]" ? fontCards : selector === "[data-profile-group]" ? profileGroups : selector === "[data-profile-tab]" ? profileTabs : selector.startsWith(".settings-section input,") ? searchControls : upload && selector === "[data-upload]" ? [uploadInput] : upload && selector === "[data-file-note]" ? [uploadNote] : []; } };
  const location = new URL("https://example.test/" + query);
  const navigations=[];location.replace=url=>navigations.push(url);
  const window = { location, addEventListener() {}, localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }, IwtxzBackend: { isConfigured: () => true, request } };
  if(music){window.IwtxzMusicServices={source:value=>value===music.url?{url:value}:null};window.IwtxzMusicCatalog={create:handlers=>{music.handlers=handlers;return {open(){},close(){},reset(){}};}};}
  if(upload)window.IwtxzImageCompression={compress:upload.compress};
  if(staleBadgePicker){document.head={};window.IwtxzDiscordBadgePicker={read:()=>[],apply(){}};}
  const timers = new Set();
  const context = vm.createContext({ window, document, location, URL, URLSearchParams, Headers, AbortController,
    setTimeout(fn, ms) { const timer = setTimeout(fn, ms >= 5000 ? 20 : ms); timers.add(timer); return timer; }, clearTimeout });
  vm.runInContext(featuresSource, context);
  vm.runInContext(source, context);
  return { elements, body, buttons, profileGroups, profileTabs, navigations, previewMessages, close() { for (const timer of timers) clearTimeout(timer); }, async submit() {
    elements.get("username").value = "alice"; elements.get("password").value = "Test-password-123!";
    await elements.get("authForm").fire("submit");
  } };
}

const user = { username: "alice" };
const site = { title: "Saved page", nickname: "Alice" };
const response = path => path.endsWith("/me") ? { user: null } : path.endsWith("/list") ? { sites: [site] } : { user };

test("a library font is previewed and saved through the existing custom font setting", async () => {
  let submitted;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/save")) { submitted = JSON.parse(options.body).site; return { site: submitted }; }
    return response(path);
  });
  try {
    await ui.submit();
    const button = { dataset: { libraryFont: "manrope" }, textContent: "Привет, мир! Manrope" };
    ui.elements.get("fontLibrary").fire("click", { target: { closest: () => button } });
    await new Promise(resolve => setTimeout(resolve, 100));
    await ui.elements.get("saveButton").fire("click");
    assert.equal(submitted.font, "custom");
    assert.equal(submitted.customFont, "font/library/manrope.ttf");
    assert.ok(ui.previewMessages.some(message => message.site?.customFont === "font/library/manrope.ttf"));
  } finally { ui.close(); }
});

test("Discord detail settings are saved and cannot be published if the server drops them", async () => {
  let published = false, drop = false, submitted;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/save")) {
      submitted = JSON.parse(options.body).site;
      return { site: drop ? { ...submitted, discordDetails: false } : submitted };
    }
    if (path.endsWith("/publish")) { published = true; return {}; }
    return response(path);
  });
  try {
    await ui.submit();
    ui.elements.get("discordDetails").checked = true;
    ui.elements.get("discordBio").value = "Привет!";
    ui.elements.get("discordPanelColor").value = "#445566";
    ui.elements.get("discordGames").value = "Minecraft | https://example.com/cover.jpg\nDota 2";
    ui.elements.get("discordFavoriteGame").value = "Minecraft | | Favorite";
    ui.elements.get("discordWishlist").value = "Example";
    ui.elements.get("discordMemberSince").value = "2018-08-31";
    ui.elements.get("discordIntegrations").value = "Steam | https://example.com";
    await ui.elements.get("saveButton").fire("click");
    assert.equal(submitted.discordDetails, true);
    assert.equal(submitted.discordBio, "Привет!");
    assert.equal(submitted.discordPanelColor, "#445566");
    assert.equal(submitted.discordGames, "Minecraft | https://example.com/cover.jpg\nDota 2");
    assert.equal(submitted.discordFavoriteGame, "Minecraft | | Favorite");
    assert.equal(submitted.discordWishlist, "Example");
    assert.equal(submitted.discordMemberSince, "2018-08-31");
    assert.equal(submitted.discordIntegrations, "Steam | https://example.com");
    drop = true;
    await ui.elements.get("publishButton").fire("click");
    assert.equal(published, false);
    assert.match(ui.elements.get("editorStatus").textContent, /Сервер не подтвердил/);
  } finally { ui.close(); }
});

test("Discord game cards reject invalid covers and too many games", async () => {
  let saved = false;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/save")) { saved = true; return { site: JSON.parse(options.body).site }; }
    return response(path);
  });
  try {
    await ui.submit();
    for (const value of ["Game | javascript:alert(1)", Array(7).fill("Game").join("\n")]) {
      ui.elements.get("discordGames").value = value;
      await ui.elements.get("saveButton").fire("click");
      assert.equal(saved, false);
      assert.match(ui.elements.get("editorStatus").textContent, /Проверь поле/);
    }
  } finally { ui.close(); }
});

test("font search filters names without changing the saved selection", async () => {
  const cards = ["Manrope", "Open Sans", "Roboto"].map(name => {
    const card = new Element("button"); card.textContent = `Привет, мир! ${name}`;
    card.dataset.libraryFont = name.toLowerCase().replaceAll(" ", ""); return card;
  });
  const ui = loadBuilder(response, "", [], false, new Map(), null, null, cards);
  try {
    const input = ui.elements.get("fontSearch");
    input.value = "open sans"; input.fire("input");
    assert.deepEqual(cards.map(card => card.hidden), [true, false, true]);
    assert.equal(ui.elements.get("fontSearchCount").textContent, "Шрифтов: 1");
    input.value = "неизвестный"; input.fire("input");
    assert.equal(ui.elements.get("fontSearchCount").textContent, "Шрифты не найдены.");
    input.value = ""; input.fire("input");
    assert.deepEqual(cards.map(card => card.hidden), [false, false, false]);
  } finally { ui.close(); }
});

test("ambient settings are saved and an unconfirmed setting cannot be published", async () => {
  let published = false;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/save")) {
      const saved = JSON.parse(options.body).site;
      return { site: { ...saved, musicReactive: false } };
    }
    if (path.endsWith("/publish")) { published = true; return { ok: true }; }
    return response(path);
  });

  try {
    await ui.submit();
    ui.elements.get("timeTheme").checked = true;
    ui.elements.get("musicReactive").checked = true;
    await ui.elements.get("publishButton").fire("click");
    assert.equal(published, false);
    assert.match(ui.elements.get("editorStatus").textContent, /реакцию на музыку/);
    assert.equal(ui.elements.get("musicReactive").checked, true);
  } finally { ui.close(); }
});

test("level visibility and glow colors are sent and verified before publishing", async () => {
  let published = false;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/save")) {
      const saved = JSON.parse(options.body).site;
      assert.equal(saved.showProfileLevel, false);
      assert.equal(saved.musicGlowColor, "#123456");
      assert.equal(saved.profileLevelColor, "#abcdef");
      return { site: { ...saved, showProfileLevel: true } };
    }
    if (path.endsWith("/publish")) { published = true; return { ok: true }; }
    return response(path);
  });
  try {
    await ui.submit();
    ui.elements.get("showProfileLevel").checked = false;
    ui.elements.get("musicGlowColor").value = "#123456";
    ui.elements.get("profileLevelColor").value = "#abcdef";
    await ui.elements.get("publishButton").fire("click");
    assert.equal(published, false);
    assert.match(ui.elements.get("editorStatus").textContent, /показ уровня/);
  } finally { ui.close(); }
});

test("embedding a catalog track requires login and persists its service URL", async () => {
  const music={url:'https://soundcloud.com/artist/song'};
  const track={url:music.url,artist:'Artist',title:'Song',cover:''};
  let submitted;
  const ui=loadBuilder(async(path,options)=>{
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return {site:submitted};}
    return response(path);
  },'',[],false,new Map(),music);
  try{
    assert.throws(()=>music.handlers.onEmbed(track),/Сначала войди/);
    await ui.submit();
    music.handlers.onEmbed(track);
    await ui.elements.get('saveButton').fire('click');
    assert.equal(submitted.music,music.url);
    assert.equal(submitted.musicTitle,'Artist — Song');
  }finally{ui.close();}
});

test("gradient flow uses the existing shimmer effect and preserves static gradients until enabled", async () => {
  let submitted;
  const ui=loadBuilder(async(path,options)=>{
    if(path.endsWith('/list'))return {sites:[{...site,nicknameGradient:true,nicknameAnimation:'float'}]};
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return {site:submitted};}
    return response(path);
  });
  try{
    await ui.submit();
    const flow=ui.elements.get('nicknameGradientFlow');
    assert.equal(flow.checked,false);
    assert.equal(ui.elements.get('nicknameAnimation').value,'float');
    flow.checked=true;flow.fire('input');
    assert.equal(ui.elements.get('nicknameAnimation').value,'shimmer');
    await ui.elements.get('saveButton').fire('click');
    assert.equal(submitted.nicknameGradient,true);
    assert.equal(submitted.nicknameAnimation,'shimmer');
    const effect=ui.elements.get('nicknameAnimation');
    effect.value='pulse';
    ui.elements.get('editorForm').fire('input',{target:effect});
    assert.equal(flow.checked,false);
    effect.value='shimmer';
    ui.elements.get('editorForm').fire('input',{target:effect});
    assert.equal(flow.checked,true);
    flow.checked=false;flow.fire('input');
    assert.equal(ui.elements.get('nicknameAnimation').value,'none');
    assert.equal(ui.elements.get('nicknameGradient').checked,true);
  }finally{ui.close();}
});

test("description color, profile views and badge limit are saved and restored", async () => {
  let submitted;
  const ui=loadBuilder(async(path,options)=>{
    if(path.endsWith('/list'))return {sites:[{...site,descriptionColor:'#123456',showProfileViews:true,discordBadgeLimit:3}]};
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return {site:submitted};}
    return response(path);
  });
  try{
    await ui.submit();
    assert.equal(ui.elements.get('descriptionColorEnabled').checked,true);
    assert.equal(ui.elements.get('descriptionColor').value,'#123456');
    assert.equal(ui.elements.get('showProfileViews').checked,true);
    assert.equal(Number(ui.elements.get('discordBadgeLimit').value),3);
    ui.elements.get('descriptionColor').value='#abcdef';
    ui.elements.get('discordBadgeLimit').value='5';
    await ui.elements.get('saveButton').fire('click');
    assert.equal(submitted.descriptionColor,'#abcdef');
    assert.equal(submitted.showProfileViews,true);
    assert.equal(submitted.discordBadgeLimit,5);
    ui.elements.get('descriptionColorEnabled').checked=false;
    await ui.elements.get('saveButton').fire('click');
    assert.equal(submitted.descriptionColor,'');
  }finally{ui.close();}
});

test('description gradients and movable eye counters survive editor changes and server confirmation',async()=>{
  let submitted,drops=false,publishes=0;
  const settings={descriptionGradient:true,descriptionGradientStart:'#123456',descriptionGradientEnd:'#abcdef',descriptionGradientAngle:135,descriptionGradientAnimated:true,descriptionGradientSpeed:9,profileViewsStyle:'eye',profileViewsSize:18,profileViewsColor:'#aa11bb',showProfileViews:true,layoutVersion:2,objectPositions:{views:{x:0,y:0}}};
  const ui=loadBuilder(async(path,options)=>{
    if(path.endsWith('/list'))return {sites:[{...site,...settings}]};
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return {site:drops?{...submitted,descriptionGradientEnd:undefined}:submitted};}
    if(path.endsWith('/publish'))publishes++;
    return response(path);
  });
  try{
    await ui.submit();
    assert.equal(ui.elements.get('profileViewsStyle').value,'eye');
    assert.equal(ui.elements.get('descriptionGradientAnimated').checked,true);
    ui.elements.get('descriptionGradientSpeed').value='12';
    await ui.elements.get('saveButton').fire('click');
    assert.equal(submitted.descriptionGradientSpeed,12);
    for(const [key,value] of Object.entries(settings))if(key!=='descriptionGradientSpeed')assert.deepEqual(submitted[key],value);
    drops=true;ui.elements.get('descriptionGradientEnd').value='#765432';
    await ui.elements.get('publishButton').fire('click');
    assert.equal(publishes,0);
    assert.match(ui.elements.get('editorStatus').textContent,/Сервер не подтвердил второй цвет градиента/);
    assert.equal(ui.elements.get('descriptionGradientEnd').value,'#765432');
  }finally{ui.close();}
});

test("large uploaded pictures are compressed before the backend request", async () => {
  const file={name:"picture.png",size:5*1024*1024,type:"image/png"};
  const compressed={name:"picture.webp",size:500000,type:"image/webp"};
  let uploaded;
  const upload={file,compress:async input=>{assert.equal(input,file);return compressed;}};
  const ui=loadBuilder(async(path,options)=>{
    if(path.includes('/assets/upload')){uploaded={path,...options};return {url:'https://example.test/avatar.webp'};}
    return response(path);
  },'',[],false,new Map(),null,upload);
  try{
    await ui.submit();
    await ui.elements.get('avatarFile').fire('change');
    assert.equal(uploaded.body,compressed);
    assert.equal(uploaded.headers['content-type'],'image/webp');
    assert.match(uploaded.path,/picture\.webp/);
  }finally{ui.close();}
});

test("M4A uploads work when the browser reports a nonstandard MIME type", async () => {
  for (const type of ["audio/x-m4a", "video/mp4", "application/octet-stream", ""]) {
    const file={name:"track.m4a",size:1024,type};
    let uploaded;
    const ui=loadBuilder(async(path,options)=>{
      if(path.includes('/assets/upload')){uploaded=options;return {url:'https://example.test/track.m4a'};}
      return response(path);
    },'',[],false,new Map(),null,{key:"music",file});
    try {
      await ui.submit();
      await ui.elements.get("musicFile").fire("change");
      assert.equal(uploaded.body,file);
      assert.equal(uploaded.headers["content-type"],"audio/mp4");
    } finally {ui.close();}
  }
});

test("login and generic profile templates do not preload the 4 MB default avatar", async()=>{
  const profile=await readFile(new URL('../profile.html',import.meta.url),'utf8');
  for(const html of [markup,profile])assert.doesNotMatch(html,/<img[^>]+src="img\/mainavatar\.gif/);
  assert.match(markup,/<iframe[^>]+id="previewFrame"[^>]+loading="lazy"/);
});

test("cached markup missing new controls is refreshed before starting authentication",()=>{
  for (const id of ["profileScale", "settingsSearch", "settingsSearchResults", "nicknameGradientFlow", "descriptionColor", "showProfileViews", "discordBadgeLimit", "timeTheme", "musicReactive", "musicGlowColor", "showProfileLevel", "profileLevelColor", "fontSearch"]) {
    let calls=0;const ui=loadBuilder(()=>{calls++;return Promise.resolve({});},'', [id]);
    try{assert.equal(calls,0);assert.equal(ui.navigations.length,1);assert.equal(new URL(ui.navigations[0]).searchParams.get('_ui'),'20261209-discord-board');}finally{ui.close();}
  }
});

test('a cached restricted badge picker refreshes before authentication instead of breaking free selection',()=>{
  let calls=0;const ui=loadBuilder(()=>{calls++;return Promise.resolve({});},'',[],true);
  try{assert.equal(calls,0);assert.equal(ui.navigations.length,1);assert.equal(new URL(ui.navigations[0]).searchParams.get('_ui'),'20261209-discord-board');}finally{ui.close();}
});

test("profile tabs preserve settings and keep grid preferences available", async () => {
  const storage = new Map([["iwtxz:layout-grid", JSON.stringify({ visible: true, snap: true })]]);
  let submitted;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/list")) return { sites: [{ ...site, nicknameSize: 41, typewriterSpeed: 123 }] };
    if (path.endsWith("/save")) { submitted = JSON.parse(options.body).site; return { site: submitted }; }
    return response(path);
  }, "", [], false, storage);
  try {
    await ui.submit();
    assert.equal(ui.previewMessages.filter(message => message.type === "iwtxz-layout-grid").at(-1).grid.visible, true);
    ui.profileTabs[1].click();
    assert.equal(ui.profileTabs[1].attributes.get("aria-pressed"), "true");
    assert.equal(ui.profileGroups[0].hidden, true);
    assert.equal(ui.profileGroups[1].hidden, false);
    assert.equal(ui.elements.get("nicknameSize").value, 41);
    assert.equal(ui.elements.get("typewriterSpeed").value, 123);
    await ui.elements.get("saveButton").fire("click");
    assert.equal(submitted.nicknameSize, 41);
    assert.equal(submitted.typewriterSpeed, 123);
  } finally { ui.close(); }
});

test("settings search finds controls across tabs and opens the matching profile group", () => {
  const section = { dataset: { settingsSection: "profile" }, querySelector: () => ({ textContent: "Профиль" }) };
  const group = { dataset: { profileGroup: "identity" }, querySelector: () => ({ textContent: "Ник" }) };
  const label = { childNodes: [{ nodeType: 3, textContent: "Размер ника" }] };
  const control = {
    type: "number", parentElement: null,
    closest(selector) { return selector === "[data-settings-section]" ? section : selector === "[data-profile-group]" || selector === ".settings-group" ? group : selector === "label" ? label : null; },
    getAttribute() { return null; }, scrollIntoView() {}, focus() { this.focused = true; }
  };
  const ui = loadBuilder(path => Promise.resolve(response(path)), "", [], false, new Map(), null, null, [], [control]);
  try {
    ui.elements.get("settingsSearch").value = "РАЗМЕР ник";
    ui.elements.get("settingsSearch").fire("input");
    assert.equal(ui.elements.get("settingsSearchResults").children.length, 1);
    ui.elements.get("settingsSearchResults").children[0].click();
    assert.equal(ui.profileGroups[1].hidden, false);
    assert.equal(control.focused, true);
    ui.elements.get("settingsSearch").value = "неизвестное";
    ui.elements.get("settingsSearch").fire("input");
    assert.match(ui.elements.get("settingsSearchStatus").textContent, /не найдены/);
    ui.elements.get("settingsSearch").value = "";
    ui.elements.get("settingsSearch").fire("input");
    assert.equal(ui.elements.get("settingsSearchResults").hidden, true);
  } finally { ui.close(); }
});

test("validation opens the profile tab containing the missing required field", async () => {
  const ui = loadBuilder(path => Promise.resolve(response(path)));
  try {
    await ui.submit();
    ui.elements.get("nickname").value = "";
    await ui.elements.get("saveButton").fire("click");
    assert.equal(ui.profileGroups[1].hidden, false);
    assert.equal(ui.elements.get("nickname").focused, true);
    ui.elements.get("nickname").value = "Alice";
    ui.elements.get("title").value = "";
    await ui.elements.get("saveButton").fire("click");
    assert.equal(ui.profileGroups[3].hidden, false);
    assert.equal(ui.elements.get("title").focused, true);
  } finally { ui.close(); }
});

test("project Telegram is not added to public profile pages", () => {
  const window = {};
  window.parent = window;
  const document = { getElementById: () => null };
  vm.runInNewContext(chromeSource, { window, document });
  assert.equal(typeof window.IwtxzSiteChrome.create, "function");
  assert.equal(typeof window.IwtxzSiteChrome.create().dispose, "function");
});

test("an edit made during a slow save is preserved and is not replaced by the earlier response",async()=>{
  let release,submitted,publishCalls=0;
  const ui=loadBuilder((path,options)=>{
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return new Promise(resolve=>{release=resolve;});}
    if(path.endsWith('/publish'))publishCalls++;
    return Promise.resolve(response(path));
  });
  try{
    await ui.submit();const saving=ui.elements.get('publishButton').fire('click');await new Promise(resolve=>setImmediate(resolve));
    ui.elements.get('nickname').value='A more recent edit';release({site:submitted});await saving;
    assert.equal(ui.elements.get('nickname').value,'A more recent edit');assert.equal(publishCalls,0);
    assert.match(ui.elements.get('editorStatus').textContent,/появились новые изменения/);
  }finally{ui.close();}
});

test("registration links open signup directly with password confirmation", async () => {
  const ui = loadBuilder(path => Promise.resolve(response(path)), "?auth=signup");
  try {
    assert.equal(ui.elements.get("authHeading").textContent, "Создать страницу");
    assert.equal(ui.elements.get("confirmPassword").required, true);
    assert.equal(ui.elements.get("password").autocomplete, "new-password");
  } finally { ui.close(); }
});

test("registration works without the removed owner code field", async () => {
  let credentials;
  const ui = loadBuilder(async (path, options) => {
    if (path.endsWith("/signup")) credentials = JSON.parse(options.body);
    return response(path);
  }, "?auth=signup");
  try {
    ui.elements.get("username").value = "alice";
    ui.elements.get("password").value = "Test-password-123!";
    ui.elements.get("confirmPassword").value = "Test-password-123!";
    await ui.elements.get("authForm").fire("submit");
    assert.deepEqual(credentials, { username: "alice", password: "Test-password-123!" });
    assert.equal(ui.body.classList.contains("auth-locked"), false);
  } finally { ui.close(); }
});

test("editor markup keeps Russian text readable", () => {
  assert.match(markup, /data-auth-mode="login"[^>]*>Вход</);
  assert.match(markup, /data-auth-mode="signup"[^>]*>Регистрация</);
  assert.match(markup, /data-section="profile"[^>]*.*?<span class="tab-label">Профиль<\/span>/);
  assert.doesNotMatch(markup, /Р[џќљµѕ°єїґѓёі]|С[ЂЃЏ‚„‹]|вЂ|�/);
});

test("a save that drops the selected decoration keeps the choice and never reports success", async () => {
  let publishCalls=0;
  const ui=loadBuilder(async path=>{
    if(path.endsWith('/save'))return {site:{...site,avatarDecoration:'none'}};
    if(path.endsWith('/publish'))publishCalls++;
    return response(path);
  });
  try{
    await ui.submit();
    ui.elements.get('avatarDecoration').value='moon';
    await ui.elements.get('publishButton').fire('click');
    assert.equal(ui.elements.get('avatarDecoration').value,'moon');
    assert.match(ui.elements.get('editorStatus').textContent,/Сервер не подтвердил украшение аватара/);
    assert.equal(publishCalls,0);
    assert.equal(ui.elements.get('publishButton').disabled,false);
  }finally{ui.close();}
});

test('a server dropping chosen Discord badges cannot publish, while a copied matching array can',async()=>{
  let drop=true,publishCalls=0,submitted;
  const selection=['nitro-opal','streaming-newcomer'];
  const ui=loadBuilder(async(path,options)=>{
    if(path.endsWith('/list'))return {sites:[{...site,discordBadges:selection}]};
    if(path.endsWith('/save')){submitted=JSON.parse(options.body).site;return{site:{...submitted,discordBadges:drop?[]:[...submitted.discordBadges]}};}
    if(path.endsWith('/publish')){publishCalls++;return {url:'/alice'};}
    return response(path);
  });
  try{
    await ui.submit();
    await ui.elements.get('publishButton').fire('click');
    assert.deepEqual(submitted.discordBadges,selection);
    assert.match(ui.elements.get('editorStatus').textContent,/Сервер не подтвердил значки Discord/);
    assert.equal(publishCalls,0);
    drop=false;
    await ui.elements.get('publishButton').fire('click');
    assert.equal(publishCalls,1);
  }finally{ui.close();}
});

for (const stage of ["login"]) {
  test(`cabinet UI: stalled ${stage} releases the form and a retry opens the saved profile`, async () => {
    let stall = true;
    const ui = loadBuilder(path => stall && path.endsWith(`/${stage}`) ? new Promise(() => {}) : Promise.resolve(response(path)));
    try {
      await ui.submit();
      assert.equal(ui.body.classList.contains("auth-locked"), true);
      assert.ok(ui.buttons.every(button => !button.disabled));
      const status = ui.elements.get("authStatus");
      assert.equal(status.classList.contains("error"), true);
      assert.match(status.textContent, stage === "login" ? /Сервер не ответил вовремя/ : /Вход выполнен, но кабинет не загрузился/);
      stall = false;
      await ui.submit();
      assert.equal(ui.body.classList.contains("auth-locked"), false);
      assert.equal(ui.elements.get("nickname").value, "Alice");
      assert.equal(ui.elements.get("authStatus").textContent, "");
    } finally { ui.close(); }
  });
}

test("cabinet UI: failed settings stay read-only and retry without a second login", async () => {
  let stall = true;
  const calls = [];
  const ui = loadBuilder(path => {
    calls.push(path);
    return stall && path.endsWith("/list") ? new Promise(() => {}) : Promise.resolve(response(path));
  });
  try {
    await ui.submit();
    assert.equal(ui.body.classList.contains("auth-locked"), false);
    assert.equal(ui.body.classList.contains("account-unavailable"), true);
    assert.equal(ui.elements.get("editorForm").inert, true);
    assert.equal(ui.elements.get("saveButton").disabled, true);
    assert.equal(ui.elements.get("publishButton").disabled, true);
    assert.equal(ui.elements.get("retryAccountLoad").classList.contains("hidden"), false);
    assert.match(ui.elements.get("accountLoadStatus").textContent, /Не удалось загрузить сохранённые настройки/);
    assert.equal(ui.elements.get("password").value, "");
    stall = false;
    ui.elements.get("retryAccountLoad").fire("click");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(ui.body.classList.contains("account-unavailable"), false);
    assert.equal(ui.elements.get("nickname").value, "Alice");
    assert.equal(ui.elements.get("saveButton").disabled, false);
    assert.equal(calls.filter(path => path.endsWith("/login")).length, 1);
  } finally { ui.close(); }
});

test("cabinet UI: an abandoned bootstrap cannot log out a successful manual login", async () => {
  let rejectBootstrap, bootstrapSignal;
  const ui = loadBuilder((path, options) => path.endsWith("/me")
    ? (bootstrapSignal = options.signal, new Promise((_, reject) => { rejectBootstrap = reject; }))
    : Promise.resolve(response(path)));
  try {
    await new Promise(resolve => setImmediate(resolve));
    await ui.submit();
    assert.equal(bootstrapSignal.aborted, true);
    rejectBootstrap(Object.assign(new Error("Old session"), { status: 401, code: "unauthorized" }));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(ui.body.classList.contains("auth-locked"), false);
    assert.equal(ui.elements.get("nickname").value, "Alice");
  } finally { ui.close(); }
});

test("Discord renderer uses original badges and server-tag artwork, deduplicates and honors visibility", async () => {
  const discordBadges = new Element();
  const document = { documentElement: new Element(), body: new Element(), createElement: name => new Element(name) };
  const window = { IWTXZ_BACKEND_CONFIG: { discordGuildId: "123456789012345678" } }; window.parent = window;
  const profile = { id: "484816707798564894", guildId: window.IWTXZ_BACKEND_CONFIG.discordGuildId, member: true, updatedAt: Date.now(),
    badges: [{ id: "house-bravery" }, { id: "house-bravery" }, { id: "__proto__" }, { id: "server-booster" }],
    primaryGuild: { guildId: "123456789012345678", tag: "DOTA", badge: "a".repeat(32) } };
  vm.runInNewContext(customization, { window, document, location: new URL("https://example.test/"), URL, AbortSignal,
    fetch: async () => Response.json(profile), setInterval: () => 1, clearInterval() {} });
  const renderer = window.IwtxzProfileCustomization.createCustomizer({ discordBadges });
  const settings = { discordSync: true, discordUserId: profile.id, showButterfly: true, discordBadges: ['house-bravery','house-bravery','__proto__','server-booster'] };
  try {
    renderer.apply(settings);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(discordBadges.children.length, 2);
    const [tag, strip] = discordBadges.children;
    assert.equal(tag.children[1].textContent, "DOTA");
    assert.equal(tag.children[0].src, `/img/discord-guild-badges/${profile.primaryGuild.guildId}/${profile.primaryGuild.badge}.png`);
    tag.children[0].onerror();
    assert.equal(tag.children[0].src, `https://cdn.discordapp.com/guild-tag-badges/${profile.primaryGuild.guildId}/${profile.primaryGuild.badge}.png?size=32`);
    assert.equal(tag.children[0].onerror,null);
    assert.deepEqual(strip.children.map(badge => badge.children[0].src), ["/img/discord-badges/house-bravery.png", "/img/discord-badges/server-booster.svg"]);
    assert.ok(strip.children.every(badge => badge.children[0].tagName === "IMG"));
    for (const badge of strip.children) await readFile(new URL(`..${badge.children[0].src}`, import.meta.url));
    renderer.apply({ ...settings, owner: "iwtlu" });
    const originals = discordBadges.children[1].children;
    assert.equal(originals.length, 2);
    assert.equal(new Set(originals.map(item => item.children[0].src)).size, 2);
    const nitro = originals.find(item => item.children[0].src.endsWith("/nitro.png"));
    assert.equal(nitro,undefined);
    assert.equal(originals.some(item => item.children[0].src.endsWith("/active-developer.svg")),false);
    renderer.apply({...settings,discordBadges:['nitro']});
    assert.equal(discordBadges.children[1].children.length,1);
    assert.equal(discordBadges.children[1].children[0].children[0].src,'/img/discord-badges/nitro.png');
    assert.match(discordBadges.children[1].children[0].title,/значок профиля/);
    renderer.apply({ ...settings, discordShowBadges: false });
    assert.equal(discordBadges.hidden, true);
    assert.equal(discordBadges.children.length, 0);
    renderer.apply({ ...settings, discordSync: false });
    assert.equal(discordBadges.children.length, 1);
    assert.deepEqual(discordBadges.children[0].children.map(item=>item.dataset.discordBadgeId),['house-bravery','server-booster']);
  } finally { renderer.dispose(); }
});

test("Discord presence exposes each synchronized status and hides without a profile", async () => {
  for (const [status, expected, label] of [
    ["online", "online", "В сети"], ["idle", "idle", "Неактивен"],
    ["dnd", "dnd", "Не беспокоить"], ["offline", "offline", "Не в сети"],
    ["unexpected", "offline", "Не в сети"]
  ]) {
    const presence = new Element(), card = new Element();
    const document = { documentElement: new Element(), body: new Element(), createElement: name => new Element(name) };
    const window = { IWTXZ_BACKEND_CONFIG: { discordGuildId: "123456789012345678" } }; window.parent = window;
    const profile = { id: "484816707798564894", guildId: window.IWTXZ_BACKEND_CONFIG.discordGuildId, member: true, updatedAt: Date.now(), username: "alice", status };
    vm.runInNewContext(customization, { window, document, location: new URL("https://example.test/"), URL, AbortSignal,
      fetch: async () => Response.json(profile), setInterval: () => 1, clearInterval() {} });
    const renderer = window.IwtxzProfileCustomization.createCustomizer({ discordPresence: presence, discordCard: card });
    try {
      renderer.apply({ discordSync: true, discordUserId: profile.id });
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(presence.hidden, false);
      assert.equal(presence.dataset.presence, expected);
      assert.equal(presence.attributes.get("aria-label"), label);
      assert.match(card.attributes.get("aria-label"), new RegExp(label));
      renderer.apply({ discordSync: false });
      assert.equal(presence.hidden, true);
      assert.equal(card.attributes.get("aria-label"), "Discord");
    } finally { renderer.dispose(); }
  }
});

test("offline live updates retain a previously synchronized status without reviving a cleared status", async () => {
  const status = new Element();
  const document = { documentElement: new Element(), body: new Element(), createElement: name => new Element(name) };
  let stream;
  class LiveStream {
    constructor() { this.listeners = {}; stream = this; }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    close() {}
    send(data) { this.listeners.profile({ data: JSON.stringify(data) }); }
  }
  const window = { IWTXZ_BACKEND_CONFIG: { discordGuildId: "123456789012345678", discordLiveUrl: "https://example.test" }, EventSource: LiveStream }; window.parent = window;
  const profile = { id: "484816707798564894", guildId: window.IWTXZ_BACKEND_CONFIG.discordGuildId, member: true, updatedAt: Date.now(), username: "alice", status: "offline", statusText: "Сохранённый статус" };
  vm.runInNewContext(customization, { window, document, location: new URL("https://example.test/"), URL, AbortSignal,
    fetch: async () => Response.json(profile), setInterval: () => 1, clearInterval() {}, console });
  const renderer = window.IwtxzProfileCustomization.createCustomizer({ discordStatus: status });
  try {
    renderer.apply({ discordSync: true, discordUserId: profile.id });
    stream.send({ ...profile, statusText: null });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(status.textContent, "Сохранённый статус");
    stream.send({ ...profile, status: "online", statusText: "" });
    stream.send({ ...profile, statusText: null });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(status.textContent, "");
    assert.equal(status.hidden, true);
  } finally { renderer.dispose(); }
});
