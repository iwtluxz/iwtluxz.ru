(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  // A cached HTML page can request a newer script after a deployment.
  const uiVersion = "20261209-discord-board";
  if (["discordDetails", "discordBio", "discordPanelColor", "discordGames", "discordFavoriteGame", "discordFavoriteGames", "discordWishlist", "discordMemberSince", "discordIntegrations", "discordActivityNote"].some(id => !$("#" + id))) {
    const fresh = new URL(location.href);
    if (fresh.searchParams.get("_ui") !== uiVersion) { fresh.searchParams.set("_ui", uiVersion); location.replace(fresh.href); }
    else if ($("#authStatus")) $("#authStatus").textContent = "Не удалось обновить интерфейс. Обнови страницу с очисткой кеша.";
    return;
  }
  if (["accountLevel", "timeTheme", "musicReactive", "musicGlowColor", "showProfileLevel", "profileLevelColor", "fontSearch", "fontLibrary", "fontSearchCount", "descriptionGradient", "descriptionGradientAnimated", "descriptionGradientStart", "descriptionGradientEnd", "descriptionGradientAngle", "descriptionGradientSpeed", "profileViewsStyle", "profileViewsSize", "profileViewsColor", "settingsSearch", "settingsSearchResults", "settingsSearchStatus", "effectIntensity", "backgroundEffect", "avatarFit", "ownMusicFiles", "discordDecorationHint", "profileScale", "nicknameSize", "discordShowCopyHint", "descriptionSize", "cursorSize", "typewriterText", "layoutEdit", "descriptionAnimation", "previewViewport", "previewStage", "previewCanvas", "previewZoom", "nicknameGradientFlow", "descriptionColor", "descriptionColorEnabled", "showProfileViews", "discordBadgeLimit"].some(id => !$("#"+id)) || (document.head && typeof window.IwtxzDiscordBadgePicker?.readSelected!=='function') || document.querySelector('script[src*="halloween.js"]')) {
    const fresh = new URL(location.href);
    if (fresh.searchParams.get("_ui") !== uiVersion) { fresh.searchParams.set("_ui",uiVersion);location.replace(fresh.href); }
    else if ($("#authStatus")) $("#authStatus").textContent="Не удалось обновить интерфейс. Обнови страницу с очисткой кеша.";
    return;
  }
  const features = window.IwtxzProfileFeatures;
  const socialFields = features?.socials.map(item => item.id) || ["discord", "telegram", "steam"];
  const textFields = ["title", "nickname", "description", "entryText", "musicTitle", ...socialFields, "discordUserId", "typewriterText", "discordBio", "discordGames", "discordFavoriteGame", "discordFavoriteGames", "discordWishlist", "discordMemberSince", "discordIntegrations", "discordActivityNote"];
  const numberFields = ["avatarSize", "backgroundDim", "nicknameGradientAngle", "discordCardOpacity", "discordCardRadius", "effectIntensity", "profileScale", "nicknameSize", "descriptionSize", "cursorSize", "cursorOpacity", "typewriterSpeed", "discordBadgeLimit", "descriptionGradientAngle", "descriptionGradientSpeed", "profileViewsSize"];
  const optionFields = ["font", "accentColor", "backgroundType", "nicknameGradientStart", "nicknameGradientEnd", "musicPlayerStyle", "discordCardStyle", "discordCardColor", "nicknameAnimation", "avatarDecoration", "backgroundEffect", "cursorStyle", "avatarFit", "cursorColor", "cursorHotspot", "descriptionAnimation", "descriptionGradientStart", "descriptionGradientEnd", "profileViewsStyle", "profileViewsColor", "musicGlowColor", "profileLevelColor", "discordPanelColor"];
  const boolFields = ["musicLoop", "showDiscord", "nicknameGradient", "discordSync", "discordUseAvatar", "discordShowStatus", "discordShowBadges", "discordShowActivity", "profileTilt", "discordShowCopyHint", "typewriterEnabled", "showProfileViews", "descriptionGradient", "descriptionGradientAnimated", "timeTheme", "musicReactive", "showProfileLevel", "discordDetails"];
  const assetFields = ["avatar", "background", "music", "musicCover", "customFont", "favicon", "customCursor"];
  const libraryFontIds = new Set(["manrope", "comfortaa", "literata", "rubik", "montserrat", "opensans", "ptserif", "ptsans", "notosans", "roboto", "lora", "merriweather", "oswald", "raleway", "bitter", "inter", "play", "russoone", "exo2", "caveat", "jura", "ibmplexsans", "nunito", "firasans", "cormorantgaramond", "vollkorn", "mulish", "spectral"]);
  const libraryFontPath = id => libraryFontIds.has(id) ? `font/library/${id}.ttf` : "";
  const decorativeBadges = new Set(["star", "heart", "moon", "sparkle", "code", "music", "flower"]);
  const defaults = {
    ...Object.fromEntries(socialFields.map(key => [key, ""])),
    title: "", nickname: "", description: "", entryText: "click to enter...", discord: "", telegram: "", steam: "",
    avatar: "", background: "", backgroundType: "image",
    music: "", musicTitle: "", musicCover: "", musicPlaylist: [], timeTheme: false, musicReactive: false, musicGlowColor: "#e1d8ff", showProfileLevel: true, profileLevelColor: "#eee8ff",
    avatarSize: 150, avatarShape: "circle", backgroundDim: 58, accentColor: "#f5f5f7", font: "minecraft", customFont: "", musicLoop: true, showDiscord: true,
    nicknameGradient: false, nicknameGradientStart: "#ffffff", nicknameGradientEnd: "#a1a1aa", nicknameGradientAngle: 90,
    musicPlayerStyle: "classic", showButterfly: false, profileBadges: [], discordUserId: "", discordSync: false,
    discordBadges: [],
    discordHiddenBadges: [],
    discordCardStyle: "glass", discordCardColor: "#111111", discordCardOpacity: 65, discordCardRadius: 18, discordDetails: false, discordBio: "", discordPanelColor: "#5865f2", discordGames: "",
    discordFavoriteGame: "", discordFavoriteGames: "", discordWishlist: "", discordMemberSince: "", discordIntegrations: "", discordActivityNote: "",
    discordUseAvatar: true, discordShowStatus: true, discordShowBadges: true, discordShowActivity: true,
    nicknameAnimation: "none", avatarDecoration: "none", avatarFit:"cover", backgroundEffect:"none",effectIntensity:50,profileTilt:false,cursorStyle:"default",customCursor:"",favicon:"",profileScale:100,nicknameSize:32,discordShowCopyHint:true,
    descriptionSize:16,descriptionColor:'',showProfileViews:false,discordBadgeLimit:6,cursorSize:24,cursorOpacity:100,cursorColor:'#ffffff',cursorHotspot:'center',typewriterEnabled:false,typewriterText:'',typewriterSpeed:70,seasonalTheme:'none',objectPositions:{},layoutVersion:1,descriptionAnimation:'none'
  };
  Object.assign(defaults,{descriptionGradient:false,descriptionGradientStart:'#ffffff',descriptionGradientEnd:'#8b5cf6',descriptionGradientAngle:90,descriptionGradientAnimated:false,descriptionGradientSpeed:6,profileViewsStyle:'text',profileViewsSize:12,profileViewsColor:'#b6b4bd'});
  const fileHints = Object.fromEntries(all("[data-file-note]").map((e) => [e.dataset.fileNote, e.textContent]));
  const previewFrame = $("#previewFrame");
  try {
    const invite = new URL(window.IWTXZ_BACKEND_CONFIG?.discordInviteUrl);
    if (invite.protocol === "https:" && !invite.username && !invite.password &&
        ((invite.hostname === "discord.gg" && /^\/[a-z0-9-]+\/?$/i.test(invite.pathname)) ||
         (invite.hostname === "discord.com" && /^\/invite\/[a-z0-9-]+\/?$/i.test(invite.pathname)))) {
      $("#discordJoinLink").href = invite.href;
    }
  } catch {}
  let currentUser = null;
  let currentSite = { ...defaults };
  let savedServiceMusic='';
  function musicServiceLink(value){
    const track=window.IwtxzMusicServices?.source(value);if(track)return track.url;
    try{const url=new URL(value);if(url.protocol==='https:'&&!url.username&&!url.password&&(/^(?:www\.)?(?:soundcloud\.com|vimeo\.com)$/.test(url.hostname)||/^[a-z0-9-]+\.bandcamp\.com$/.test(url.hostname)))return url.href;}catch{}
    return '';
  }
  let previousEffects = null;
  const musicCatalog = window.IwtxzMusicCatalog?.create({ onEmbed(track) {
    if (!accountReady) throw new Error('Сначала войди в аккаунт.');
    const source=window.IwtxzMusicServices?.source(track.url);
    if (!source) throw new Error('Ссылка на трек недействительна.');
    currentSite.music=source.url;
    savedServiceMusic=source.url;
    currentSite.musicCover=track.cover || currentSite.musicCover || "";
    $("#musicUrl").value=source.url;
    $("#musicTitle").value=track.metadataMissing?track.title:`${track.artist} — ${track.title}`;
    const coverField=document.querySelector('[data-asset-url="musicCover"]');
    if (coverField) coverField.value=currentSite.musicCover;
    updatePreview(); toast("Плеер сервиса выбран");
  }, async onSelect(track, options) {
    if (!accountReady) throw new Error('Сначала войди в аккаунт.');
    const version=sessionVersion;
    const previousMusic=currentSite.music;
    const downloaded = await musicLibrary.importTrack(track,options);
    if (!accountReady || version!==sessionVersion) throw new DOMException('Аккаунт изменился.','AbortError');
    if(currentSite.musicPlaylist?.length){playlistEditor?.add({...downloaded,cover:track.cover||""});return downloaded;}
    if(currentSite.music!==previousMusic)throw new Error('Трек скачан в библиотеку. Ты уже выбрал другую музыку; она осталась на странице.');
    currentSite.music = downloaded.url;
    currentSite.musicCover = track.cover || currentSite.musicCover || "";
    $("#musicUrl").value = downloaded.url;
    $("#musicTitle").value = track.metadataMissing?downloaded.title:`${track.artist} — ${track.title}`;
    const coverField = document.querySelector('[data-asset-url="musicCover"]');
    if (coverField) coverField.value = currentSite.musicCover;
    updatePreview(); toast("Трек скачан и выбран");
    return downloaded;
  } });
  const playlistEditor=window.IwtxzMusicPlaylist?.createEditor({
    getTracks:()=>currentSite.musicPlaylist,
    getCurrent:()=>({url:currentSite.music,title:$("#musicTitle").value,cover:""}),
    getSharedCover:()=>currentSite.musicCover,
    onUploadCover:(input,url)=>uploadFile(input,false,url),
    onUpload:input=>uploadFile(input,true),
    onChange(tracks){if(accountReady){currentSite.musicPlaylist=tracks;updatePreview();}},
    onMessage(message){if(accountReady)toast(message);}
  });
  const musicLibrary = window.IwtxzMusicLibrary?.create({ onAdd(track){if(accountReady)playlistEditor?.add(track);}, onSelect(track) {
    if (!accountReady) return;
    if(currentSite.musicPlaylist?.length){playlistEditor?.add(track);return;}
    currentSite.music = track.url;
    currentSite.musicCover=track.cover||currentSite.musicCover||"";
    $("#musicUrl").value = track.url;
    $("#musicTitle").value = track.title;
    const coverField=document.querySelector('[data-asset-url="musicCover"]');
    if(coverField)coverField.value=currentSite.musicCover;
    updatePreview(); toast("Трек выбран");
  } });
  let savedSnapshot = "";
  let dirty = false;
  let authMode = "login";
  let authPending = false;
  let authAttemptVersion = 0;
  const bootstrapAuthController = new AbortController();
  let busy = false;
  let uploadCount = 0;
  let sessionVersion = 0;
  let accountReady = false;
  let accountLoadController = null;
  let previewTimer;
  let toastTimer;
  let discordSnapshotStatus = null;
  let authUiBusy = false, authUiView = 'login';
  const authUi = window.IwtxzAuthUi?.create({
    api,
    async onAuthenticated(user) {
      bootstrapAuthController.abort();
      const attempt = ++authAttemptVersion;
      await enterAccount(user, attempt);
    },
    onAuthFlow({ view, busy }) {
      if ((!authUiBusy && busy && !authPending) || (view !== authUiView && view !== 'login')) {
        ++authAttemptVersion;
        bootstrapAuthController.abort();
      }
      authUiBusy = busy; authUiView = view;
    }
  });
  let layoutEditing = false;
  const positionKeys=['avatar','name','description','socials','discord','player','views'];
  let selectedLayoutBlock='',previewExpanded=false,previewMetrics=null;
  const gridDefaults={visible:false,step:24,snap:true,centerLines:true,color:'#ffffff',opacity:15};
  let gridSettings={...gridDefaults};
  try{const stored=JSON.parse(window.localStorage?.getItem('iwtxz:layout-grid')||'{}');gridSettings={...gridSettings,...stored};}catch{}
  function sendGrid(){previewFrame.contentWindow?.postMessage({type:'iwtxz-layout-grid',grid:gridSettings},location.origin);}
  function updateGrid(){
    gridSettings={visible:$('#layoutGridVisible').checked,snap:$('#layoutGridSnap').checked,centerLines:$('#layoutCenterLines').checked,step:Math.min(80,Math.max(8,Number($('#layoutGridStep').value)||24)),color:/^#[a-f0-9]{6}$/i.test($('#layoutGridColor').value)?$('#layoutGridColor').value:'#ffffff',opacity:Math.min(60,Math.max(5,Number($('#layoutGridOpacity').value)||15))};
    try{window.localStorage?.setItem('iwtxz:layout-grid',JSON.stringify(gridSettings));}catch{}sendGrid();
  }
  function resizePreview(options={}){
    const stage=$('#previewStage'),canvas=$('#previewCanvas'),mode=$('#previewViewport').value||'1280x800';
    const [width,height]=mode==='window'?[window.innerWidth||1280,window.innerHeight||800]:mode.split('x').map(Number);
    const available=stage.clientWidth||420;
    const vertical=previewExpanded?Math.max(180,(window.innerHeight||840)-((stage.getBoundingClientRect?.().top)||180)-62):Math.min(680,Math.max(500,(window.innerHeight||840)*.72));
    const zoom=$('#previewZoom').value||'0.75';
    const scale=zoom==='fit'?Math.min(available/width,vertical/height,1):Math.min(1.5,Math.max(.5,Number(zoom)||.75));
    const old=previewMetrics;
    const recenter=options?.center===true||!old||old.width!==width||old.height!==height;
    const anchorX=recenter?width/2:((stage.scrollLeft||0)+old.available/2-Math.max(0,(old.available-old.width*old.scale)/2))/old.scale;
    const anchorY=recenter?height/2:((stage.scrollTop||0)+old.stageHeight/2)/old.scale;
    const stageHeight=zoom==='fit'?Math.min(vertical,height*scale):vertical;
    Object.assign(previewFrame.style,{width:`${width}px`,height:`${height}px`,transform:`scale(${scale})`,left:'0px'});
    Object.assign(canvas.style,{width:`${Math.ceil(width*scale)}px`,height:`${Math.ceil(height*scale)}px`});
    stage.style.height=`${Math.ceil(stageHeight)}px`;
    const viewWidth=stage.clientWidth||available,viewHeight=stage.clientHeight||stageHeight;
    stage.scrollLeft=Math.max(0,anchorX*scale+Math.max(0,(viewWidth-width*scale)/2)-viewWidth/2);
    stage.scrollTop=Math.max(0,anchorY*scale-viewHeight/2);
    // The cabinet starts hidden before login; its scroll offsets cannot be set yet.
    // Recenter on the first real measurement instead of preserving that hidden origin.
    previewMetrics=stage.clientWidth>0?{width,height,scale,available:viewWidth,stageHeight:viewHeight}:null;
    $('#previewResolution').textContent=`${width} × ${height} · ${Math.round(scale*100)}%`;
  }
  function rememberPreview(){
    try{window.localStorage?.setItem('iwtxz:preview-view-v2',JSON.stringify({viewport:$('#previewViewport').value,zoom:$('#previewZoom').value}));}catch{}
  }
  function expandPreview(enabled){
    previewExpanded=Boolean(enabled);$('.preview-panel')?.classList.toggle('is-expanded',previewExpanded);document.body.classList.toggle('preview-expanded',previewExpanded);
    $('#previewExpand').setAttribute('aria-pressed',String(previewExpanded));$('#previewExpand').textContent=previewExpanded?'Свернуть превью ↓':'На весь экран ↗';resizePreview();
  }
  function normalizePositions(value) {
    if(!value || typeof value!=='object' || Array.isArray(value))return {};
    return Object.fromEntries(positionKeys.filter(key=>value[key]&&['x','y'].every(axis=>typeof value[key][axis]==='number'&&Number.isFinite(value[key][axis])&&Math.abs(value[key][axis])<=40)).map(key=>[key,{x:Math.round(value[key].x*100)/100,y:Math.round(value[key].y*100)/100}]));
  }
  function setLayoutEditing(enabled) {
    layoutEditing=Boolean(enabled&&accountReady&&!busy);
    $('#layoutEdit').setAttribute('aria-pressed',String(layoutEditing));
    $('#layoutEdit').textContent=layoutEditing?'Завершить перемещение':'Переместить блоки';
    $('#layoutHint').classList.toggle('hidden',!layoutEditing);
    $('#layoutHint').textContent='Перетаскивай блоки мышью или пальцем. Нажми Esc, чтобы закончить.';
    if(layoutEditing&&!previewExpanded)expandPreview(true);
    previewFrame.contentWindow?.postMessage({type:'iwtxz-layout-edit',enabled:layoutEditing},location.origin);
    if(layoutEditing&&window.IwtxzReferralPanel)void window.IwtxzReferralPanel.ensure().then(ok=>{if(!ok&&layoutEditing)$('#layoutHint').textContent='Не удалось загрузить значки Diamond. Открой вкладку «Реферальная система» и повтори попытку.';});
    sendGrid();
  }
  sendGrid();
  let previewVisible = true;
  function sendPreviewVisibility() {
    previewFrame.contentWindow?.postMessage({type:"iwtxz-preview-visibility",visible:previewVisible&&!document.hidden},location.origin);
  }
  if (typeof IntersectionObserver === "function") {
    const observer=new IntersectionObserver(entries=>{previewVisible=entries[0]?.isIntersecting!==false;sendPreviewVisibility();},{rootMargin:"80px"});
    observer.observe(previewFrame);
    document.addEventListener("visibilitychange",sendPreviewVisibility);
  }
  let decorationAvatarSource = "", decorationAvatarThumbnail = "", decorationAvatarVersion = 0, discordDecoration = null;
  function updateDecorationAvatars() {
    const images=all('[data-decoration-avatar]');if(!images.length)return;
    const source=currentSite.avatar||'img/tree.png';
    const show=value=>all('[data-decoration-avatar]').forEach(image=>{if(image.getAttribute('src')!==value)image.src=value;});
    if(source===decorationAvatarSource){show(decorationAvatarThumbnail||source);return;}
    decorationAvatarSource=source;decorationAvatarThumbnail='';const version=++decorationAvatarVersion;
    show(source);
    const picture=new Image();picture.crossOrigin='anonymous';
    picture.onload=()=>{if(version!==decorationAvatarVersion)return;try{const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const context=canvas.getContext('2d');const ratio=Math.max(96/picture.naturalWidth,96/picture.naturalHeight);context.drawImage(picture,(96-picture.naturalWidth*ratio)/2,(96-picture.naturalHeight*ratio)/2,picture.naturalWidth*ratio,picture.naturalHeight*ratio);decorationAvatarThumbnail=canvas.toDataURL('image/png');show(decorationAvatarThumbnail);}catch{}};
    picture.src=source;
  }
  function updateDiscordDecoration() {
    const tile=document.querySelector('[data-decoration="discord"]');if(!tile)return;
    let image=tile.querySelector('.decoration-art');const url=currentSite.discordSync?features?.decorationUrl('discord',discordDecoration):'';
    if(!image&&url){image=document.createElement('img');image.className='decoration-art';image.alt='';tile.querySelector('.decoration-preview').append(image);}
    if(image){image.hidden=!url;if(url&&image.getAttribute('src')!==url)image.src=url;}
    const mode=tile.querySelector('.decoration-mode');if(mode)mode.hidden=Boolean(url);
    $('#discordDecorationHint').textContent=!currentSite.discordSync?'Для «Из Discord» включи синхронизацию и укажи свой ID в соцсетях.':url?'Текущее украшение твоего аватара в Discord.':discordSnapshotStatus?.state==='ready'?'В Discord сейчас нет украшения аватара.':'Ждём данные Discord. Проверь ID и участие в сервере.';
  }

  function status(selector, message, type = "") {
    const element = $(selector);
    element.textContent = message;
    element.classList.toggle("error", type === "error");
    element.classList.toggle("ok", type === "ok");
  }

  const decorationPicker=window.IwtxzAvatarDecorations?.createPicker({root:$('#decorationPicker'),input:$('#avatarDecoration'),getAvatarSource:()=>currentSite.avatar||'img/tree.png',onSelect:()=>{updatePreview();clearTimeout(previewTimer);sendPreview();},onRender:()=>{updateDecorationAvatars();updateDiscordDecoration();}});

  for(const [id,key] of [['layoutGridVisible','visible'],['layoutGridSnap','snap'],['layoutCenterLines','centerLines']])$('#'+id).checked=gridSettings[key]===true;
  for(const [id,key] of [['layoutGridStep','step'],['layoutGridColor','color'],['layoutGridOpacity','opacity']])$('#'+id).value=gridSettings[key];
  ['layoutGridVisible','layoutGridSnap','layoutCenterLines','layoutGridStep','layoutGridColor','layoutGridOpacity'].forEach(id=>$('#'+id).addEventListener('input',updateGrid));
  try{
    const saved=JSON.parse(window.localStorage?.getItem('iwtxz:preview-view-v2')||'null');
    if(saved&&['1280x800','1920x1080','390x844','window'].includes(saved.viewport)&&['fit','0.5','0.75','1','1.25','1.5'].includes(saved.zoom)){$('#previewViewport').value=saved.viewport;$('#previewZoom').value=saved.zoom;}
    else {$('#previewViewport').value='window';$('#previewZoom').value='fit';}
  }catch{}
  $('#previewJump')?.addEventListener('click',()=>expandPreview(true));
  $('#previewViewport').addEventListener('change',()=>{rememberPreview();resizePreview({center:true});});
  $('#previewZoom').addEventListener('change',()=>{rememberPreview();resizePreview();});
  $('#previewCenter').addEventListener('click',()=>resizePreview({center:true}));
  $('.layout-grid-settings')?.addEventListener('toggle',resizePreview);
  $('#previewExpand').addEventListener('click',()=>expandPreview(!previewExpanded));
  for(const [id,axis] of [['layoutAlignHorizontal','horizontal'],['layoutAlignVertical','vertical'],['layoutAlignBoth','both']]){
    $('#'+id).disabled=true;$('#'+id).addEventListener('click',()=>{if(layoutEditing&&selectedLayoutBlock)previewFrame.contentWindow?.postMessage({type:'iwtxz-layout-align',axis},location.origin);});
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(resizePreview).observe($('#previewStage'));
  window.addEventListener('resize',resizePreview);
  window.addEventListener('keydown',event=>{if(event.key==='Escape'&&previewExpanded)expandPreview(false);});
  resizePreview();

  function toast(message) {
    $("#toast").textContent = message;
    $("#toast").classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 2600);
  }

  function friendlyError(error) {
    if (error.name === "AbortError") return "Сервер не ответил вовремя. Попробуй ещё раз.";
    if (error instanceof TypeError) return "Не удалось связаться с сервером. Проверь соединение.";
    return error.message || "Не получилось выполнить действие. Попробуй ещё раз.";
  }

  async function api(path, options = {}) {
    const controller = new AbortController();
    const cancel = () => controller.abort(options.signal?.reason);
    const cancelled = () => Object.assign(new Error("Запрос отменён."), { code: "request_cancelled" });
    let timeout;
    let abort;
    const interruption = new Promise((_, reject) => {
      abort = () => reject(cancelled());
      controller.signal.addEventListener("abort", abort, { once: true });
      timeout = setTimeout(() => {
        reject(Object.assign(new Error("Сервер не ответил вовремя. Попробуй ещё раз."), { code: "request_timeout" }));
        controller.abort();
      }, options.upload ? 65000 : 22000);
    });
    if (options.signal?.aborted) cancel();
    else options.signal?.addEventListener("abort", cancel, { once: true });
    try {
      return await Promise.race([
        Promise.resolve().then(() => {
          if (controller.signal.aborted) throw cancelled();
          return performApiRequest(path, { ...options, signal: controller.signal });
        }), interruption
      ]);
    } finally {
      clearTimeout(timeout);
      controller.signal.removeEventListener("abort", abort);
      options.signal?.removeEventListener("abort", cancel);
    }
  }

  async function performApiRequest(path, options) {
    if (location.protocol === "file:") throw new Error("Для входа открой кабинет через локальный сервер, а не как файл. Инструкция — в README-BUILDER.md.");
    if (window.IwtxzBackend?.isConfigured()) {
      try { return await window.IwtxzBackend.request(path, options); }
      catch (error) {
        if (options.signal.aborted) throw error;
        if (error.status === 401 && error.code === "unauthorized" && currentUser) {
          resetSession();
          status("#authStatus", "Время входа истекло. Войди ещё раз.", "error");
        }
        throw error;
      }
    }
    if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
      const error = new Error("Сервер кабинета ещё не подключён. Владелец сайта должен указать настройки Supabase в backend-config.js.");
      error.code = "backend_not_configured";
      throw error;
    }
    const headers = new Headers(options.headers);
    if (options.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    const response = await fetch(path, { ...options, headers, credentials: "same-origin", cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (options.signal.aborted) throw Object.assign(new Error("Запрос отменён."), { code: "request_cancelled" });
    if (!data) throw new Error("Сервис кабинета недоступен. Убедись, что сайт открыт через сервер с поддержкой входа.");
    if (!response.ok) {
      const error = new Error(data.error || "Не получилось выполнить действие.");
      error.status = response.status;
      error.code = data.code;
      if (response.status === 401 && data.code === "unauthorized" && currentUser) {
        resetSession();
        status("#authStatus", "Время входа истекло. Войди ещё раз.", "error");
      }
      throw error;
    }
    return data;
  }

  function readEditor() {
    const site = { ...currentSite };
    site.seasonalTheme='none';
    site.layoutVersion=site.layoutVersion===2?2:1;
    site.objectPositions=normalizePositions(site.objectPositions);
    textFields.forEach((key) => { site[key] = $("#" + key).value.trim(); });
    numberFields.forEach((key) => { site[key] = Number($("#" + key).value); });
    optionFields.forEach((key) => { site[key] = $("#" + key).value; });
    boolFields.forEach((key) => { site[key] = $("#" + key).checked; });
    site.descriptionColor = $("#descriptionColorEnabled").checked ? $("#descriptionColor").value : "";
    site.profileBadgeColors = Object.fromEntries(all('[data-badge-color]').filter(el=>el.value!=='#ffffff').map(el=>[el.dataset.badgeColor,el.value]));
    site.profileBadges = all("[data-profile-badge]:checked").map((input) => input.dataset.profileBadge).filter((badge) => decorativeBadges.has(badge));
    site.discordBadges = window.IwtxzDiscordBadgePicker?.readSelected?.() || currentSite.discordBadges || [];
    site.musicPlaylist=window.IwtxzMusicPlaylist?.normalize(site.musicPlaylist) || site.musicPlaylist || [];
    return site;
  }

  for(const picker of all('[data-badge-color]')){
    picker.addEventListener('input',()=>{
      const row=picker.closest('.badge-choice');
      row.style.setProperty('--badge-color',picker.value);
      row.querySelector('input[type=checkbox]').checked=true;
    });
  }

  function snapshot(site) {
    return JSON.stringify(Object.fromEntries([...textFields, ...numberFields, ...optionFields, ...boolFields, ...assetFields, "descriptionColor", "profileBadges", "profileBadgeColors", "discordBadges", "discordHiddenBadges", "objectPositions", "layoutVersion", "musicPlaylist"].map((key) => [key, key==='objectPositions'?normalizePositions(site[key]):site[key]])));
  }

  function writeEditor(site) {
    currentSite = { ...defaults, ...site };
    currentSite.musicPlaylist=window.IwtxzMusicPlaylist?.normalize(currentSite.musicPlaylist) || currentSite.musicPlaylist || [];
    currentSite.discordBadges = window.IwtxzDiscordBadges?.normalize(currentSite.discordBadges) || currentSite.discordBadges;
    currentSite.discordHiddenBadges = window.IwtxzDiscordBadges?.normalize(currentSite.discordHiddenBadges) || currentSite.discordHiddenBadges;
    window.IwtxzDiscordBadgePicker?.applySelected?.(currentSite.discordBadges);
    savedServiceMusic=musicServiceLink(site.music);
    textFields.concat(numberFields, optionFields).forEach((key) => { $("#" + key).value = currentSite[key] ?? ""; });
    boolFields.forEach((key) => { $("#" + key).checked = Boolean(currentSite[key]); });
    $("#descriptionColorEnabled").checked = Boolean(currentSite.descriptionColor);
    $("#descriptionColor").value = currentSite.descriptionColor || "#f5f5f7";
    all('[data-badge-color]').forEach(el=>{
      el.value=currentSite.profileBadgeColors?.[el.dataset.badgeColor] || '#ffffff';
      el.closest('.badge-choice').style.setProperty('--badge-color',el.value);
    });
    const badges = new Set(Array.isArray(currentSite.profileBadges) ? currentSite.profileBadges : []);
    all("[data-profile-badge]").forEach((input) => { input.checked = badges.has(input.dataset.profileBadge); });
    all("[data-asset-url]").forEach((field) => { field.value = /^https:\/\//i.test(currentSite[field.dataset.assetUrl] || "") ? currentSite[field.dataset.assetUrl] : ""; });
    all("[data-upload]").forEach((field) => { field.value = ""; });
    all("[data-file-note]").forEach((note) => { note.textContent = fileHints[note.dataset.fileNote]; });
    if (currentSite.customFont) document.querySelector('[data-file-note="customFont"]').textContent = "Свой шрифт добавлен · можно заменить другим файлом";
    playlistEditor?.reset();
    savedSnapshot = snapshot(readEditor());
    dirty = false;
    updatePreview();
    updatePublication();
  }

  function sendPreview() {
    if (currentUser && previewFrame.contentWindow) {
      previewFrame.contentWindow.postMessage({ type: "iwtxz-profile-preview", site: readEditor() }, location.origin);
      previewFrame.contentWindow.postMessage({type:'iwtxz-layout-edit',enabled:layoutEditing},location.origin);
      sendGrid();
      sendPreviewVisibility();
    }
  }

  function updatePreview() {
    currentSite = readEditor();
    playlistEditor?.syncCover();
    all("[data-library-font]").forEach((button) => {
      button.setAttribute("aria-pressed", String(currentSite.font === "custom" && currentSite.customFont === libraryFontPath(button.dataset.libraryFont)));
    });
    dirty = Boolean(currentUser) && snapshot(currentSite) !== savedSnapshot;
    $("#draftState").textContent = dirty ? "Есть изменения" : "Черновик сохранён";
    $("#draftState").classList.toggle("unsaved", dirty);
    $("#descriptionCount").textContent = `${$("#description").value.length} / 500`;
    $("#avatarSizeValue").value = `${currentSite.avatarSize} px`;
    $("#backgroundDimValue").value = `${currentSite.backgroundDim}%`;
    $("#nicknameGradientAngleValue").value = `${currentSite.nicknameGradientAngle}°`;
    all(".color-chip").forEach((chip) => {
      const value = chip.querySelector("input")?.value || "";
      chip.style.setProperty("--chip", value);
      const out = chip.querySelector("output");
      if (out) out.textContent = value;
    });
    const dcStyle = $(".description-color-preview")?.style;
    dcStyle?.setProperty("--dc", $("#descriptionColor").value);
    const dgStyle = $(".description-gradient-preview")?.style;
    dgStyle?.setProperty("--dg-start", $("#descriptionGradientStart").value);
    dgStyle?.setProperty("--dg-end", $("#descriptionGradientEnd").value);
    dgStyle?.setProperty("--dg-angle", `${$("#descriptionGradientAngle").value || 90}deg`);
    const gradientSample = $("#nicknameGradientSample");
    gradientSample.textContent = currentSite.nickname || "nickname";
    const gradientPreview = gradientSample.parentElement?.style;
    gradientPreview?.setProperty("--ng-start", currentSite.nicknameGradientStart);
    gradientPreview?.setProperty("--ng-end", currentSite.nicknameGradientEnd);
    gradientPreview?.setProperty("--ng-angle", `${currentSite.nicknameGradientAngle}deg`);
    $("#nicknameGradientFlow").checked = currentSite.nicknameAnimation === "shimmer";
    gradientSample.classList.toggle("gradient-flow-preview", currentSite.nicknameGradient && currentSite.nicknameAnimation === "shimmer");
    features?.applyGradientFlow?.(gradientSample, currentSite.nicknameGradientAngle);
    all('#editorForm input[type="range"]').forEach((range) => {
      const min = Number(range.min) || 0, max = Number(range.max) || 100;
      range.style.setProperty("--fill", `${((Number(range.value) - min) / (max - min)) * 100}%`);
    });
    $("#discordCardOpacityValue").value = `${currentSite.discordCardOpacity}%`;
    $("#discordCardRadiusValue").value = `${currentSite.discordCardRadius} px`;
    updateDiscordHint();
    for (const [id, source] of [["avatarThumbnail", currentSite.avatar], ["accountAvatar", currentSite.avatar], ["coverThumbnail", currentSite.musicCover]]) {
      const image = $("#" + id), value = source || "img/tree.png";
      if (image.getAttribute?.("src") !== value) image.src = value;
    }
    all("[data-social-field]").forEach(row => {
      const connected = Boolean(currentSite[row.dataset.socialField]);
      row.classList.toggle("connected", connected);
      row.querySelector("[data-social-state]").textContent = connected ? "Добавлено" : "Добавить";
    });
    all("[data-decoration]").forEach(button => {
      const selected = button.dataset.decoration === currentSite.avatarDecoration;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    $("#decorationLabel").textContent = currentSite.avatarDecoration === "discord" ? "Из Discord"
      : features?.decorations.find(item => item.id === currentSite.avatarDecoration)?.label || (/^discord-a_[a-f0-9]{32}$/.test(currentSite.avatarDecoration)?"Своё украшение Discord":"Без украшения");
    $("#nicknameEffectDemo").textContent = currentSite.nickname || "nickname";
    features?.applyNameAnimation($("#nicknameEffectDemo"), currentSite.nicknameAnimation);
    $('#descriptionEffectDemo').textContent=currentSite.description||'Твоё описание';
    if(features?.applyDescriptionStyle)features.applyDescriptionStyle($('#descriptionEffectDemo'),currentSite);
    else features?.applyDescriptionAnimation($('#descriptionEffectDemo'),currentSite.descriptionAnimation);
    decorationPicker?.update(currentSite.avatarDecoration,currentSite.avatar||'img/tree.png');
    const tabIcon=$('#previewTabIcon');if(tabIcon.getAttribute?.('src')!==(currentSite.favicon||'img/tree.png'))tabIcon.src=currentSite.favicon||'img/tree.png';
    updateDecorationAvatars();updateDiscordDecoration();
    clearTimeout(previewTimer);
    previewTimer = setTimeout(sendPreview, 70);
  }

  function updateDiscordHint() {
    const hint = $("#discordSyncHint");
    if (!currentSite.discordSync) {
      hint.textContent = "Синхронизация выключена. В карточке используются твои настройки.";
    } else if (!/^[0-9]{17,20}$/.test(currentSite.discordUserId)) {
      hint.textContent = "Укажи числовой ID Discord, чтобы обновлять карточку.";
    } else if (discordSnapshotStatus?.userId === currentSite.discordUserId) {
      const state = discordSnapshotStatus.state;
      if (state === "ready") {
        const time = Number(discordSnapshotStatus.updatedAt);
        hint.textContent = Number.isFinite(time) && time > 0
          ? `Данные Discord получены · ${new Date(time).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
          : "Данные Discord получены. Карточка обновляется автоматически.";
      } else if (state === "not-member") {
        hint.textContent = "Аккаунт пока не найден на сервере. Вступи по ссылке выше и дождись обновления.";
      } else {
        hint.textContent = "Данных пока нет. После вступления и публикации страницы дождись автоматического обновления.";
      }
    } else {
      hint.textContent = "Сохрани и примени настройки. После вступления на сервер данные появятся при следующем обновлении.";
    }
  }

  function profileUrl() {
    const username = currentUser?.username || "";
    return window.IwtxzProfileLinks?.urlForUser(username) || `/profile.html?u=${encodeURIComponent(username)}`;
  }

  function updatePublication() {
    if (!currentUser) return;
    const url = profileUrl();
    $("#pageAddress").textContent = `${location.host}${url}`;
    if (currentSite.publishedAt) $("#pageAddress").href = url;
    else $("#pageAddress").removeAttribute("href");
    $("#pageAddress").setAttribute("aria-disabled", String(!currentSite.publishedAt));
    $("#copyAddress").disabled = !currentSite.publishedAt;
    $("#openProfile").href = url;
    $("#openProfile").classList.toggle("hidden", !currentSite.publishedAt);
    $("#publishedStatus").textContent = currentSite.publishedAt
      ? "Опубликовано · " + new Date(currentSite.publishedAt).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "Страница ещё не опубликована";
  }

  function updateBusy() {
    $("#editorForm").inert = busy || !accountReady;
    $("#saveButton").disabled = busy || !accountReady || uploadCount > 0;
    $("#publishButton").disabled = busy || !accountReady || uploadCount > 0;
    $("#deleteButton").disabled = busy || !accountReady || uploadCount > 0;
    $("#logoutButton").disabled = busy;
    $('#layoutEdit').disabled=busy||!accountReady;
    $('#layoutReset').disabled=busy||!accountReady;
    if((busy||!accountReady)&&layoutEditing)setLayoutEditing(false);
  }

  function setProfileTab(name) {
    all("[data-profile-group]").forEach(group => { group.hidden = group.dataset.profileGroup !== name; });
    all("[data-profile-tab]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.profileTab === name)));
  }
  all("[data-profile-tab]").forEach(button => button.addEventListener("click", () => setProfileTab(button.dataset.profileTab)));

  function setSection(name) {
    if(name==='security') void authUi?.refreshAccount();
    if (name === "referral" && accountReady) void window.IwtxzReferralPanel?.open();
    musicCatalog?.close();
    if (name === "music" && accountReady) {
      musicCatalog?.open(currentSite.music);
      musicLibrary?.open(currentSite.music);
    }
    all("[data-settings-section]").forEach((section) => section.classList.toggle("hidden", section.dataset.settingsSection !== name));
    all("[data-section]").forEach((button) => {
      const active = button.dataset.section === name;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    $("#editorActions").classList.toggle("hidden", name === "security" || name === "referral");
    const panel = $(".editor-panel");
    if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth" });
  }

  function searchSettings() {
    const normalize = value => value.toLocaleLowerCase("ru-RU").replaceAll("ё", "е").replaceAll("дискорд", "discord");
    const query = normalize($("#settingsSearch").value.trim());
    const results = $("#settingsSearchResults");
    results.replaceChildren();
    results.hidden = !query;
    $("#settingsSearchStatus").textContent = "";
    if (!query) return;
    const words = query.split(/\s+/);
    const controls = all(".settings-section input, .settings-section select, .settings-section textarea, #discordSettingsDialog input, #discordSettingsDialog select, #discordSettingsDialog textarea, .layout-grid-settings input");
    let count = 0;
    for (const control of controls) {
      if (control.type === "hidden") continue;
      const dialog = control.closest("#discordSettingsDialog");
      const section = control.closest("[data-settings-section]");
      const preview = control.closest(".layout-grid-settings");
      if (!section && !dialog && !preview) continue;
      const sectionName = dialog ? "links" : preview ? "profile" : section.dataset.settingsSection;
      const sectionTitle = dialog ? "Соцсети · Discord" : preview ? "Превью · Сетка и выравнивание" : section.querySelector(".section-head h2")?.textContent.trim();
      const label = control.closest("label") || (control.id && document.querySelector(`label[for="${control.id}"]`));
      const labelText = label ? [...label.childNodes].map(node => node.nodeType === 3 ? node.textContent : node.nodeType === 1 && node.tagName === "SPAN" && !node.classList.contains("hint") && !node.classList.contains("switch-track") ? node.textContent : "").join(" ").replace(/\s+/g, " ").trim() : "";
      const group = control.closest(".settings-group");
      const groupTitle = group?.querySelector("h3, summary strong")?.textContent.trim() || "";
      const title = control.getAttribute("aria-label") || labelText || control.getAttribute("placeholder");
      if (!title) continue;
      const text = normalize(`${title} ${groupTitle} ${sectionTitle}`);
      if (!words.every(word => text.includes(word))) continue;
      count++;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = title;
      const context = document.createElement("small");
      context.textContent = [sectionTitle, groupTitle].filter(Boolean).join(" · ");
      button.append(context);
      button.addEventListener("click", () => {
        setSection(sectionName);
        const profileGroup = control.closest("[data-profile-group]");
        if (profileGroup) setProfileTab(profileGroup.dataset.profileGroup);
        for (let parent = control.parentElement; parent; parent = parent.parentElement) {
          if (parent.tagName === "DETAILS") parent.open = true;
        }
        if (dialog) window.IwtxzDiscordDialog?.open(control);
        else { control.scrollIntoView({ block: "center" }); control.focus({ preventScroll: true }); }
        $("#settingsSearch").value = "";
        results.replaceChildren();
        results.hidden = true;
        $("#settingsSearchStatus").textContent = "";
      });
      results.append(button);
    }
    $("#settingsSearchStatus").textContent = count ? `Найдено настроек: ${count}` : "Настройки не найдены. Попробуй другое название.";
  }
  $("#settingsSearch").addEventListener("input", searchSettings);
  function resetSession() {
    authUi?.reset();
    window.IwtxzReferralPanel?.reset();
    window.IwtxzDiscordDialog?.close({immediate:true,restoreFocus:false});
    if(previewExpanded)expandPreview(false);
    musicLibrary?.reset(); musicCatalog?.reset(); previousEffects = null;
    authAttemptVersion += 1;
    sessionVersion += 1;
    accountLoadController?.abort();
    accountLoadController = null;
    accountReady = false;
    setLayoutEditing(false);
    document.body.classList.remove("account-unavailable");
    $("#accountLoadState").classList.add("hidden");
    currentUser = null;
    discordSnapshotStatus = null;
    window.IwtxzDiscordBadgePicker?.reset();
    discordDecoration = null;decorationAvatarSource="";decorationAvatarThumbnail='';++decorationAvatarVersion;
    dirty = false;
    $("#settingsSearch").value = "";
    $("#settingsSearchResults").replaceChildren();
    $("#settingsSearchResults").hidden = true;
    $("#settingsSearchStatus").textContent = "";
    setProfileTab("avatar");
    savedSnapshot = "";
    document.body.classList.add("auth-locked");
    $("#accountControls").classList.add("hidden");
    $("#password").value = "";
    $("#password").type = "password";
    $("#showPassword").textContent = "Показать";
    $("#showPassword").setAttribute("aria-label", "Показать пароль");
    $("#showPassword").setAttribute("aria-pressed", "false");
    $("#confirmPassword").value = "";
    $("#passwordForm").reset();
    previewFrame.contentWindow?.postMessage({ type: "iwtxz-profile-preview", site: { ...defaults, avatar: "", background: "", music: "", title: "", nickname: "", showDiscord: false } }, location.origin);
    writeEditor(defaults);
    $("#pageAddress").textContent = "";
    $("#pageAddress").removeAttribute("href");
    $("#accountName").textContent = "";
    $("#accountLevel").textContent = "Уровень · —";
    $("#openProfile").removeAttribute("href");
  }

  async function enterAccount(user, attempt = authAttemptVersion) {
    if (attempt !== authAttemptVersion) return;
    accountLoadController?.abort();
    const controller = new AbortController();
    accountLoadController = controller;
    sessionVersion += 1;
    const version = sessionVersion;
    currentUser = user;
    if(window.IwtxzBackend?.supportsBadgeColors){
      const pickers=all('[data-badge-color]');
      pickers.forEach(el=>{el.hidden=true;});
      void window.IwtxzBackend.supportsBadgeColors().then(enabled=>{
        if(version===sessionVersion)pickers.forEach(el=>{el.hidden=!enabled;});
      }).catch(()=>{ /* Keep the standard badge controls available offline. */ });
    }
    authUi?.recordLogin();
    void authUi?.setAccount(user);
    accountReady = false;
    $("#userLine").textContent = `@${user.username}`;
    $("#accountName").textContent = `@${user.username}`;
    $("#accountLevel").textContent = "Уровень · загрузка…";
    if (typeof window.IwtxzBackend?.getAccountLevel === "function") {
      void window.IwtxzBackend.getAccountLevel().then(value => {
        if (version !== sessionVersion) return;
        const views = value.views.toLocaleString("ru-RU");
        $("#accountLevel").textContent = value.next === null
          ? `Уровень ${value.level} · ${views} просмотров`
          : `Уровень ${value.level} · ${views} / ${value.next.toLocaleString("ru-RU")}`;
      }).catch(error => {
        if (version !== sessionVersion) return;
        $("#accountLevel").textContent = "Уровень недоступен";
        console.warn("Не удалось загрузить уровень аккаунта:", error);
      });
    } else $("#accountLevel").textContent = "Уровень недоступен";
    $("#accountControls").classList.remove("hidden");
    document.body.classList.remove("auth-locked");
    document.body.classList.add("account-unavailable");
    status("#authStatus", "");
    $("#password").value = "";
    $("#confirmPassword").value = "";
    setSection("profile");
    $("#accountLoadState").classList.remove("hidden");
    $("#retryAccountLoad").classList.add("hidden");
    $("#retryAccountLoad").disabled = true;
    status("#accountLoadStatus", "Загружаем сохранённые настройки страницы…");
    updateBusy();
    try {
      const data = await api("/api/builder/sites/list", { signal: controller.signal });
      if (version !== sessionVersion || attempt !== authAttemptVersion) return;
      if (!Array.isArray(data.sites)) throw new Error("Сервер вернул неверные настройки страницы.");
      const site = data.sites[0] || { ...defaults, title: user.username, nickname: user.username };
      writeEditor(site);
      accountReady = true;
      document.body.classList.remove("account-unavailable");
      $("#accountLoadState").classList.add("hidden");
      status("#editorStatus", "Черновик виден только тебе. Изменения появятся на странице после применения.");
      sendPreview();
    } catch (error) {
      if (version !== sessionVersion || attempt !== authAttemptVersion) return;
      status("#accountLoadStatus", `Не удалось загрузить сохранённые настройки. ${friendlyError(error)}`, "error");
      $("#retryAccountLoad").classList.remove("hidden");
    } finally {
      if (version === sessionVersion) {
        accountLoadController = null;
        $("#retryAccountLoad").disabled = false;
        updateBusy();
      }
    }
  }

  $("#retryAccountLoad").addEventListener("click", () => {
    if (currentUser && !accountLoadController) void enterAccount(currentUser);
  });

  function validateSite() {
    const site = readEditor();
    const serviceMusic=musicServiceLink($('#musicUrl').value);
    if(serviceMusic&&serviceMusic!==savedServiceMusic){setSection('music');$('#ownMusicFiles').open=true;throw new Error('Это ссылка на музыкальный сервис. Вставь её в «Мою библиотеку» для скачивания или в поиск музыки выше.');}
    if (!site.nickname || !site.title) {
      setSection("profile");
      setProfileTab(site.nickname ? "page" : "identity");
      $(site.nickname ? "#title" : "#nickname").focus();
      throw new Error("Заполни ник и название вкладки.");
    }
    for (const key of socialFields.filter(key => key !== "discord")) {
      if (site[key]) {
        try { const url = new URL(site[key]); if (url.protocol !== "https:" || url.username || url.password) throw new Error(); }
        catch { setSection("links"); $("#" + key).focus(); throw new Error("Ссылка должна начинаться с https:// и вести на твою страницу."); }
      }
    }
    for (const input of all("[data-asset-url]")) {
      if (input.value && !/^https:\/\//i.test(input.value)) throw new Error("Для файлов по ссылке используй адрес с https://.");
    }
    if (site.font === "custom" && !site.customFont) {
      setSection("appearance");
      $("#customFontFile").focus();
      throw new Error("Загрузи свой шрифт или добавь прямую ссылку на него.");
    }
    if (site.discordUserId && !/^[0-9]{17,20}$/.test(site.discordUserId)) {
      setSection("links");
      window.IwtxzDiscordDialog?.open('#discordUserId');
      $("#discordUserId").focus();
      throw new Error("ID Discord должен состоять из 17–20 цифр.");
    }
    if (site.discordSync && !site.discordUserId) {
      setSection("links");
      window.IwtxzDiscordDialog?.open('#discordUserId');
      $("#discordUserId").focus();
      throw new Error("Для обновления карточки укажи ID пользователя Discord.");
    }
    for (const [field, limit] of [["discordFavoriteGame", 1], ["discordGames", 5], ["discordFavoriteGames", 20], ["discordWishlist", 20], ["discordIntegrations", 5]]) {
      const entries = site[field].split(/\r?\n/).filter(line => line.trim());
      const integration = field === "discordIntegrations";
      const invalid = entries.length > limit || entries.some(line => {
        const parts = line.split("|");
        if (parts.length > (integration ? 2 : 3) || !parts[0].trim() || parts[0].trim().length > 80 || (parts[2] && parts[2].length > 150)) return true;
        if (parts.length === 1 || !parts[1].trim()) return integration;
        try {
          const url = new URL(parts[1].trim());
          return url.protocol !== "https:" || Boolean(url.username || url.password);
        } catch { return true; }
      });
      if (invalid) {
        setSection("links"); window.IwtxzDiscordDialog?.open(`#${field}`); $(`#${field}`).focus();
        throw new Error(`Проверь поле: не больше ${limit} строк, название до 80 символов и корректная HTTPS-ссылка после |.`);
      }
    }
    if (site.avatarDecoration === "discord" && (!site.discordSync || !site.discordUserId)) {
      setSection("links"); window.IwtxzDiscordDialog?.open('#discordUserId'); $("#discordUserId").focus();
      throw new Error("Для украшения из Discord укажи ID и включи синхронизацию.");
    }
    return site;
  }

  async function saveDraft() {
    const site = validateSite();
    const submittedSnapshot = snapshot(site);
    const data = await api("/api/builder/sites/save", { method: "POST", body: JSON.stringify({ site }) });
    const labels={avatarDecoration:"украшение аватара",nicknameAnimation:"анимацию ника",backgroundEffect:"эффект фона",profileTilt:"наклон карточки",cursorStyle:"курсор",customCursor:"свой курсор",favicon:"иконку вкладки",music:"трек",musicCover:"обложку",nicknameSize:"размер ника",profileScale:"масштаб",discordShowCopyHint:"подсказку копирования"};
    Object.assign(labels,{descriptionSize:'размер описания',cursorSize:'размер курсора',cursorOpacity:'непрозрачность курсора',cursorColor:'цвет курсора',cursorHotspot:'точку нажатия',typewriterEnabled:'печатную строку',typewriterText:'текст печатной строки',typewriterSpeed:'скорость печати'});
    Object.assign(labels,{descriptionAnimation:'анимацию описания',descriptionColor:'цвет описания',showProfileViews:'просмотры профиля',discordBadgeLimit:'количество значков',descriptionGradient:'градиент описания',descriptionGradientStart:'первый цвет градиента',descriptionGradientEnd:'второй цвет градиента',descriptionGradientAngle:'направление градиента',descriptionGradientAnimated:'перелив описания',descriptionGradientSpeed:'скорость перелива',profileViewsStyle:'вид просмотров',profileViewsSize:'размер просмотров',profileViewsColor:'цвет просмотров'});if(Object.keys(site.objectPositions).length)labels.layoutVersion='координаты блоков';
    Object.assign(labels, { timeTheme: "тему по времени", musicReactive: "реакцию на музыку", musicGlowColor: "цвет свечения", showProfileLevel: "показ уровня", profileLevelColor: "цвет уровня" });
    Object.assign(labels, { discordDetails: "подробный профиль Discord", discordBio: "биографию Discord", discordPanelColor: "цвет Discord-профиля", discordGames: "карточки игр", discordFavoriteGame: "любимую игру", discordFavoriteGames: "любимые игры", discordWishlist: "вишлист", discordMemberSince: "дату профиля", discordIntegrations: "интеграции", discordActivityNote: "описание активности" });
    const lost=Object.keys(labels).filter(key=>Object.hasOwn(data.site||{},key)||site[key]!==defaults[key]).filter(key=>data.site?.[key]!==site[key]);
    if(JSON.stringify(data.site?.discordBadges||[])!==JSON.stringify(site.discordBadges||[]))lost.push('discordBadges');
    if([...decorativeBadges].some(id=>(site.profileBadgeColors?.[id]||'#ffffff')!==(data.site?.profileBadgeColors?.[id]||'#ffffff')))lost.push('profileBadgeColors');
    labels.profileBadgeColors='цвета значков';
    labels.discordBadges='значки Discord';
    if(JSON.stringify(window.IwtxzMusicPlaylist?.normalize(data.site?.musicPlaylist)||[])!==JSON.stringify(site.musicPlaylist||[]))lost.push("musicPlaylist");
    labels.musicPlaylist="плейлист";
    if(JSON.stringify(normalizePositions(data.site?.objectPositions))!==JSON.stringify(normalizePositions(site.objectPositions)))lost.push('objectPositions');
    labels.objectPositions='расположение блоков';
    if(lost.length)throw new Error(`Сервер не подтвердил ${lost.map(key=>labels[key]).join(", ")}. Выбор остался в редакторе. Попробуй сохранить ещё раз.`);
    if(snapshot(readEditor())!==submittedSnapshot){
      savedSnapshot=snapshot(data.site);updatePreview();
      throw new Error("Черновик сохранён, но за время запроса появились новые изменения. Они остались в редакторе — примени их ещё раз.");
    }
    writeEditor(data.site);
    return data.site;
  }

  async function saveOrPublish(publish) {
    if (!accountReady) return;
    if (!currentUser || busy || uploadCount) return;
    busy = true;
    updateBusy();
    try {
      status("#editorStatus", publish ? "Сохраняем и применяем изменения…" : "Сохраняем черновик…");
      await saveDraft();
      if (publish) {
        const result = await api("/api/builder/publish", { method: "POST", body: "{}" });
        currentSite.publishedAt = result.publishedAt || Date.now();
        updatePublication();
        status("#editorStatus", "Готово. Изменения появились на твоей странице.", "ok");
        toast("Страница обновлена");
      } else status("#editorStatus", "Черновик сохранён. Чтобы обновить страницу для посетителей, нажми «Применить к странице».", "ok");
    } catch (error) { status("#editorStatus", friendlyError(error), "error"); }
    finally { busy = false; updateBusy(); }
  }

  const mimeByExtension = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf" };
  async function uploadFile(input,addToPlaylist=false,coverTarget=undefined) {
    if (!accountReady) return;
    const file = input.files?.[0];
    if (!file || !currentUser) return;
    const key = coverTarget!==undefined?"musicCover":addToPlaylist?"music":input.dataset.upload;
    const version = sessionVersion;
    const extensionType = mimeByExtension[file.name.split(".").pop().toLowerCase()] || "";
    const type = key === "customFont" || (key === "music" && extensionType === "audio/mp4") ? extensionType : file.type || extensionType;
    const image = /^image\/(png|jpeg|gif|webp)$/.test(type);
    const allowed = key === "customFont" ? /^font\/(woff|woff2|ttf|otf)$/.test(type)
      : key === "music" ? /^audio\/(mpeg|mp3|ogg|wav|x-wav|mp4|webm)$/.test(type)
      : image || (key === "background" && /^video\/(mp4|webm)$/.test(type));
    if (!allowed || !file.size || (!image && file.size > 4 * 1024 * 1024)) {
      input.value = "";
      status("#editorStatus", !allowed ? "Этот формат не поддерживается. Выбери файл из списка под полем." : "Размер файла должен быть больше нуля и не больше 4 МБ.", "error");
      return;
    }
    input.disabled = true;
    uploadCount += 1;
    updateBusy();
    status("#editorStatus", image && file.size > 4 * 1024 * 1024 ? `Сжимаем «${file.name}»…` : `Загружаем «${file.name}»…`);
    try {
      if (image && file.size > 4 * 1024 * 1024 && !window.IwtxzImageCompression) throw new Error("Сжатие изображений недоступно. Обнови страницу.");
      const upload = image && file.size > 4 * 1024 * 1024 ? await window.IwtxzImageCompression.compress(file, type) : file;
      if (version !== sessionVersion) return;
      status("#editorStatus", `Загружаем «${file.name}»…`);
      const result = await api(`/api/builder/assets/upload?kind=${key}&name=${encodeURIComponent(upload.name)}`, { method: "POST", headers: { "content-type": image && upload !== file ? upload.type : type }, body: upload, upload: true });
      if (version !== sessionVersion) return;
      if(key==="musicCover"&&typeof coverTarget==="string"){
        if(playlistEditor?.setCover(coverTarget,result.url))status("#editorStatus","Обложка трека загружена. Примени изменения к странице.","ok");
        else status("#editorStatus","Трек больше не находится в плейлисте.","error");
        return;
      }
      const newTitle=String(file.name.replace(/\.[^.]+$/, "")).trim().slice(0,80)||"Мой трек";
      if(key==="music"&&(addToPlaylist||currentSite.musicPlaylist?.length)){
        const added=playlistEditor?.add({url:result.url,title:newTitle,cover:""});
        void musicLibrary?.remember(result.url,newTitle);
        status("#editorStatus",added?"Файл добавлен в плейлист. Примени изменения к странице.":"Файл загружен в библиотеку.","ok");
        return;
      }
      currentSite[key] = result.url;
      const urlInput = document.querySelector(`[data-asset-url="${key}"]`);
      if (urlInput) urlInput.value = "";
      if (key === "background") $("#backgroundType").value = type.startsWith("video/") ? "video" : "image";
      if (key === "music") {
        $("#musicTitle").value = newTitle;
        void musicLibrary?.remember(result.url,newTitle);
      }
      if (key === "customFont") $("#font").value = "custom";
      document.querySelector(`[data-file-note="${key}"]`).textContent = `${file.name} · ${(upload.size / 1024 / 1024).toFixed(1)} МБ · ${upload !== file ? "сжато и загружено" : "загружено"}`;
      updatePreview();
      status("#editorStatus", "Файл загружен. Сохрани черновик или примени изменения к странице.", "ok");
    } catch (error) { if (version === sessionVersion) status("#editorStatus", friendlyError(error), "error"); }
    finally { input.disabled = false; input.value = ""; uploadCount -= 1; updateBusy(); }
  }

  all("[data-auth-mode]").forEach((button) => button.addEventListener("click", () => {
    $("#switchToLogin").classList.add("hidden");
    authMode = button.dataset.authMode;
    all("[data-auth-mode]").forEach((tab) => { const active = tab === button; tab.classList.toggle("active", active); tab.setAttribute("aria-pressed", String(active)); });
    const signup = authMode === "signup";
    $("#confirmPasswordField").classList.toggle("hidden", !signup);
    $("#confirmPassword").required = signup;
    $("#password").minLength = signup ? 8 : 1;
    $("#password").autocomplete = signup ? "new-password" : "current-password";
    $("#authHeading").textContent = signup ? "Создать страницу" : "Войти";
    $("#authSubmit").textContent = signup ? "Создать страницу" : "Войти";
    status("#authStatus", "");
  }));

  $("#showPassword").addEventListener("click", () => {
    const show = $("#password").type === "password";
    $("#password").type = show ? "text" : "password";
    $("#showPassword").textContent = show ? "Скрыть" : "Показать";
    $("#showPassword").setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
    $("#showPassword").setAttribute("aria-pressed", String(show));
  });

  $("#authForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (authPending || authUi?.isBusy() || authUi?.isFlowActive()) return;
    if (authMode === "signup" && $("#password").value !== $("#confirmPassword").value) { status("#authStatus", "Пароли не совпадают.", "error"); return; }
    const mode = authMode;
    const attempt = ++authAttemptVersion;
    bootstrapAuthController.abort();
    authPending = true;
    authUi?.setOrdinaryBusy(true);
    $("#switchToLogin").classList.add("hidden");
    const credentials = { username: $("#username").value.trim(), password: $("#password").value };
    let signedIn = false;
    all("#authForm button, [data-auth-mode]").forEach((button) => { button.disabled = true; });
    try {
      status("#authStatus", mode === "signup" ? "Создаём аккаунт…" : "Входим…");
      const result = await api(`/api/builder/auth/${mode}`, { method: "POST", body: JSON.stringify(credentials) });
      if (attempt !== authAttemptVersion) return;
      signedIn = true;
      authUi?.recordLogin("password");
      status("#authStatus", mode === "signup" ? "Аккаунт создан. Загружаем кабинет…" : "Вход выполнен. Загружаем кабинет…");
      await enterAccount(result.user, attempt);
    } catch (error) {
      if (attempt !== authAttemptVersion) return;
      const duplicate = mode === "signup" && error.code === "username_taken";
      const timedOutSignup = mode === "signup" && error.code === "request_timeout";
      status("#authStatus", signedIn
        ? `Вход выполнен, но кабинет не загрузился. ${friendlyError(error)}`
        : duplicate
        ? "Этот логин уже зарегистрирован. Если ты уже создавал аккаунт, перейди ко входу и используй свой пароль."
        : timedOutSignup
          ? "Сервер не ответил вовремя. Аккаунт мог успеть создаться — попробуй войти с тем же логином и паролем."
          : friendlyError(error), "error");
      $("#switchToLogin").classList.toggle("hidden", !duplicate && !timedOutSignup);
    }
    finally { authPending = false; all("#authForm button, [data-auth-mode]").forEach((button) => { button.disabled = false; }); authUi?.setOrdinaryBusy(false); }
  });

  $("#switchToLogin").addEventListener("click", () => {
    document.querySelector('[data-auth-mode="login"]').click();
    $("#password").focus();
  });

  $("#logoutButton").addEventListener("click", async () => {
    if (uploadCount) { toast("Подожди, пока загрузятся файлы"); return; }
    if (dirty && !confirm("Есть несохранённые изменения. Выйти без сохранения?")) return;
    try { await api("/api/builder/auth/logout", { method: "POST", body: "{}" }); resetSession(); status("#authStatus", "Ты вышел из аккаунта."); }
    catch (error) { toast(friendlyError(error)); }
  });

  $("#editorForm").addEventListener("submit", (event) => event.preventDefault());
  $('#layoutEdit').addEventListener('click',()=>{setLayoutEditing(!layoutEditing);if(layoutEditing)resizePreview({center:true});});
  $('#layoutReset').addEventListener('click',async()=>{if(!accountReady||busy)return;currentSite.objectPositions={};updatePreview();clearTimeout(previewTimer);sendPreview();try{await window.IwtxzReferralPanel?.resetPositions();toast('Позиции блоков сброшены');}catch(error){toast(error.message||'Не удалось сбросить положение значков Diamond.');}});
  all("[data-social-remove]").forEach(button => button.addEventListener("click", () => {
    $("#" + button.dataset.socialRemove).value = "";
    button.closest("details").open = false;
    updatePreview();
  }));
  if(!decorationPicker)all("[data-decoration]").forEach(button => button.addEventListener("click", () => {
    $("#avatarDecoration").value = button.dataset.decoration;
    updatePreview();
    clearTimeout(previewTimer); sendPreview();
  }));
  $("#descriptionGradientAnimated").addEventListener("input",()=>{if($("#descriptionGradientAnimated").checked)$("#descriptionGradient").checked=true;updatePreview();});
  $("#nicknameGradientFlow").addEventListener("input", () => {
    if ($("#nicknameGradientFlow").checked) {
      $("#nicknameGradient").checked = true;
      $("#nicknameAnimation").value = "shimmer";
    } else if ($("#nicknameAnimation").value === "shimmer") $("#nicknameAnimation").value = "none";
    updatePreview();
  });
  $("#randomizeEffects").addEventListener("click", () => {
    previousEffects = { nicknameAnimation: $("#nicknameAnimation").value, avatarDecoration: $("#avatarDecoration").value };
    const choose = items => items[Math.floor(Math.random() * items.length)].id;
    $("#nicknameAnimation").value = choose(features.animations.filter(item => item.id !== "none" && item.id !== previousEffects.nicknameAnimation));
    $("#avatarDecoration").value = choose(features.decorations.filter(item => item.id !== previousEffects.avatarDecoration));
    $("#undoEffects").classList.remove("hidden");
    updatePreview(); clearTimeout(previewTimer); sendPreview();
  });
  $("#undoEffects").addEventListener("click", () => {
    if (!previousEffects) return;
    $("#nicknameAnimation").value = previousEffects.nicknameAnimation;
    $("#avatarDecoration").value = previousEffects.avatarDecoration;
    previousEffects = null; $("#undoEffects").classList.add("hidden"); updatePreview();
  });
  $('.service-catalog-section')?.addEventListener('toggle',()=>{if(!$('.service-catalog-section').open)musicCatalog?.close();});
  function filterLibraryFonts() {
    const query = $("#fontSearch").value.trim().toLocaleLowerCase("ru-RU").replace(/\s+/g, "");
    let count = 0;
    all("[data-library-font]").forEach((button) => {
      button.hidden = !button.textContent.toLocaleLowerCase("ru-RU").replace(/\s+/g, "").includes(query);
      if (!button.hidden) count++;
    });
    $("#fontSearchCount").textContent = count ? `Шрифтов: ${count}` : "Шрифты не найдены.";
  }
  $("#fontSearch")?.addEventListener("input", filterLibraryFonts);
  if ($("#fontSearch")) filterLibraryFonts();
  $("#fontLibrary")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-library-font]");
    const path = button && libraryFontPath(button.dataset.libraryFont);
    if (!path) return;
    currentSite.customFont = path;
    $("#font").value = "custom";
    $("#customFontUrl").value = "";
    document.querySelector('[data-file-note="customFont"]').textContent = "Выбран шрифт из библиотеки · можно заменить другим файлом";
    updatePreview();
  });
  $("#editorForm").addEventListener("input", (event) => {
    if (event.target.type === "file") return;
    const key = event.target.dataset.assetUrl;
    if (key && !(key==='music'&&musicServiceLink(event.target.value.trim()))) currentSite[key] = event.target.value.trim();
    if (key === "customFont" && currentSite.customFont) $("#font").value = "custom";
    updatePreview();
  });
  $("#editorForm").addEventListener("change", (event) => { if (event.target.type !== "file") updatePreview(); });
  all("[data-upload]").forEach((input) => input.addEventListener("change", () => uploadFile(input)));
  all("[data-remove]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.remove;
    if (uploadCount) return;
    currentSite[key] = "";
    if (key === "customFont" && $("#font").value === "custom") $("#font").value = "minecraft";
    const field = document.querySelector(`[data-asset-url="${key}"]`);
    if (field) field.value = "";
    document.querySelector(`[data-file-note="${key}"]`).textContent = "Файл убран. Можно загрузить другой.";
    updatePreview();
  }));
  all("[data-section]").forEach((button) => button.addEventListener("click", () => setSection(button.dataset.section)));
  $("#saveButton").addEventListener("click", () => saveOrPublish(false));
  $("#publishButton").addEventListener("click", () => saveOrPublish(true));
  $("#copyAddress").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(new URL(profileUrl(), location.origin).href); toast("Адрес скопирован"); }
    catch { toast("Не получилось скопировать адрес. Его можно выделить вручную."); }
  });
  $("#deleteButton").addEventListener("click", async () => {
    if (!accountReady || busy || uploadCount || !confirm("Удалить черновик и опубликованную страницу? Это действие нельзя отменить.")) return;
    busy = true; updateBusy();
    try {
      await api("/api/builder/sites/delete", { method: "POST", body: "{}" });
      const data = await api("/api/builder/sites/list");
      writeEditor(data.sites[0]);
      setSection("profile");
      status("#editorStatus", "Страница удалена. Можно настроить новую.", "ok");
    } catch (error) { status("#passwordStatus", friendlyError(error), "error"); }
    finally { busy = false; updateBusy(); }
  });
  $("#passwordForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || uploadCount) return;
    if ($("#newPassword").value !== $("#repeatNewPassword").value) { status("#passwordStatus", "Новые пароли не совпадают.", "error"); return; }
    const button = event.submitter;
    busy = true;
    updateBusy();
    if (button) button.disabled = true;
    try {
      await api("/api/builder/auth/password", { method: "POST", body: JSON.stringify({ currentPassword: $("#currentPassword").value, newPassword: $("#newPassword").value }) });
      $("#passwordForm").reset();
      status("#passwordStatus", "Пароль изменён.", "ok");
    } catch (error) { status("#passwordStatus", friendlyError(error), "error"); }
    finally { if (button) button.disabled = false; busy = false; updateBusy(); }
  });
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== previewFrame.contentWindow) return;
    if(event.data?.type==='iwtxz-layout-edit-ended')setLayoutEditing(false);
    if(event.data?.type==='iwtxz-layout-change'&&layoutEditing&&accountReady&&!busy){currentSite.objectPositions=normalizePositions(event.data.positions);currentSite.layoutVersion=event.data.layoutVersion===2?2:1;updatePreview();}
    if(event.data?.type==='iwtxz-referral-position'&&layoutEditing&&accountReady&&!busy){
      void window.IwtxzReferralPanel?.move(event.data.id,event.data.x,event.data.y).catch(async error=>{
        $('#layoutHint').textContent=error.message||'Не удалось сохранить положение Diamond.';
        await window.IwtxzReferralPanel.open();
      });
    }
    if(event.data?.type==='iwtxz-title-preview'&&typeof event.data.title==='string')$('#previewTabTitle').textContent=event.data.title.slice(0,140);
    if(event.data?.type==='iwtxz-layout-selected'){
      selectedLayoutBlock=positionKeys.includes(event.data.key)||/^diamond:[a-f0-9-]{36}$/.test(event.data.key||'')?event.data.key:'';
      $('#layoutSelection').textContent=selectedLayoutBlock?`Выбран блок: ${String(event.data.label||selectedLayoutBlock).slice(0,40)}`:'Выбери блок в режиме перемещения';
      ['layoutAlignHorizontal','layoutAlignVertical','layoutAlignBoth'].forEach(id=>$('#'+id).disabled=!selectedLayoutBlock||!layoutEditing);
    }
    if (event.data?.type === "iwtxz-profile-ready") { sendPreview(); window.IwtxzReferralPanel?.preview(); }
    if (event.data?.type === "iwtxz-font-status" && event.data.source === currentSite.customFont) {
      const labels = {
        loading: "Шрифт загружается в превью…", ready: "Свой шрифт загружен. Интерфейс кабинета остаётся в Minecraft.",
        unavailable: "Не удалось загрузить шрифт. Проверь файл и доступ по ссылке; пока используется Minecraft.", disabled: ""
      };
      $("#customFontStatus").textContent = labels[event.data.state] || "";
    }
    if (event.data?.type === "iwtxz-discord-status" && event.data.userId === currentSite.discordUserId) {
      discordSnapshotStatus = { userId: event.data.userId, state: event.data.state, updatedAt: event.data.updatedAt };
      updateDiscordHint();
      updateDiscordDecoration();
    }
    if(event.data?.type==='iwtxz-discord-decoration'&&event.data.userId===currentSite.discordUserId){discordDecoration=event.data.decoration;updateDiscordDecoration();}
  });
  previewFrame.addEventListener("load", () => { sendPreview(); window.IwtxzReferralPanel?.preview(); });
  window.addEventListener("iwtxz-auth-change", (event) => {
    if (event.detail?.event === "SIGNED_OUT" && currentUser) {
      resetSession();
      status("#authStatus", "Сеанс завершён. Войди ещё раз.");
    }
  });
  window.addEventListener("beforeunload", (event) => { if (dirty || uploadCount) { event.preventDefault(); event.returnValue = ""; } });
  ["#avatarThumbnail", "#accountAvatar", "#coverThumbnail"].forEach((selector) => $(selector).addEventListener("error", (event) => { if (!event.target.src.endsWith("/img/tree.png")) event.target.src = "img/tree.png"; }));

  if (new URLSearchParams(location.search).get("auth") === "signup") document.querySelector('[data-auth-mode="signup"]').click();
  (async () => {
    const attempt = authAttemptVersion;
    try {
      const data = await api("/api/builder/auth/me", { signal: bootstrapAuthController.signal });
      if (attempt !== authAttemptVersion) return;
      if (authUi?.handleAuthResult(data)) return;
      if (data.user) await enterAccount(data.user, attempt);
      else status("#authStatus", "");
    } catch (error) { if (attempt === authAttemptVersion) status("#authStatus", friendlyError(error), "error"); }
  })();
})();
