import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../profile-layout.js',import.meta.url),'utf8');
function nodeFixture(box={left:100,top:100,width:200,height:50}){
  const values=new Map(),classes=new Set(),attributes=new Map();
  const node={style:{getPropertyValue:key=>values.get(key)||'',setProperty:(key,value)=>values.set(key,value)},getAttribute:key=>attributes.get(key)??null,setAttribute:(key,value)=>attributes.set(key,value),removeAttribute:key=>attributes.delete(key),dataset:{},classList:{add(...names){names.forEach(name=>classes.add(name));},toggle(name,on){on?classes.add(name):classes.delete(name);},contains:name=>classes.has(name),remove(...names){names.forEach(name=>classes.delete(name));}},parentElement:null,focus(){},setPointerCapture(){},releasePointerCapture(){},closest(){return node;},remove(){node.removed=true;},getBoundingClientRect(){const offsets=String(values.get('translate')||'').match(/-?[\d.]+/g)||[];const x=Number(offsets[0])||0,y=Number(offsets[1])||0;return {...box,left:box.left+x,top:box.top+y,right:box.left+x+box.width,bottom:box.top+y+box.height};}};
  return {node,values,box,classes};
}
function fixture(preview=true,nameNode=null,viewNode=null,diamonds=[],avatarNode=null,discordNode=null){
  const listeners=new Map(),messages=[],classes=new Set(),frames=new Map(),timers=new Map(),created=[];let sequence=0,resizeCallback,motionCallback;
  const body={classList:{add(...names){names.forEach(name=>classes.add(name));},toggle(name,on){on?classes.add(name):classes.delete(name);},contains:name=>classes.has(name),remove(...names){names.forEach(name=>classes.delete(name));}},append(...nodes){created.push(...nodes);}};
  const window={parent:preview?{postMessage:(data,origin)=>messages.push({...data,origin})}:null};if(!preview)window.parent=window;
  const addEventListener=(name,fn)=>{listeners.set(name,[...(listeners.get(name)||[]),fn]);};
  const document={title:'Original | iwtxz',body,hidden:false,addEventListener,querySelector:selector=>selector.includes('.profile-avatar-frame')?avatarNode:selector.includes('#profileName')?nameNode:selector.includes('.discord-profile')?discordNode:selector==='.iwtxz-profile-views'?viewNode:null,querySelectorAll:selector=>selector==='.referral-diamond[data-referral-x][data-referral-y]'?diamonds:[],createElement:()=>nodeFixture().node};
  const motion={matches:false,addEventListener:(name,callback)=>{motionCallback=callback;}};
  const context=vm.createContext({window,document,location:{search:preview?'?preview=1':'',origin:'https://iwtxz.su'},innerWidth:800,innerHeight:600,getComputedStyle:()=>({zoom:'1'}),URLSearchParams,AbortController,MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{constructor(callback){resizeCallback=callback;}observe(){}unobserve(){}disconnect(){}},matchMedia:()=>motion,addEventListener,requestAnimationFrame:callback=>{frames.set(++sequence,callback);return sequence;},cancelAnimationFrame:id=>frames.delete(id),setTimeout:callback=>{timers.set(++sequence,callback);return sequence;},clearTimeout:id=>timers.delete(id)});
  vm.runInContext(source,context);
  return {api:window.IwtxzProfileLayout,window,document,created,classes,messages,resize(width,height){context.innerWidth=width;context.innerHeight=height;resizeCallback?.();},flush(){const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn());},tick(){const [id,callback]=timers.entries().next().value||[];if(callback){timers.delete(id);callback();}},setReduced(value){motion.matches=value;motionCallback?.();},emit:(name,event)=>(listeners.get(name)||[]).forEach(fn=>fn(event))};
}

test('layout stores profile and view blocks, preserves centered zero coordinates and bounds offsets',()=>{
  const {api}=fixture();
  assert.equal(JSON.stringify(api.normalizePositions({avatar:{x:100,y:-200},name:{x:1.23456,y:Infinity},script:{x:2,y:3},player:[],description:{x:0,y:0},typewriter:{x:1,y:1}})),JSON.stringify({avatar:{x:40,y:-40},name:{x:1.235,y:0},description:{x:0,y:0}}));
  for(const value of [null,[],false,'anything'])assert.equal(JSON.stringify(api.normalizePositions(value)),'{}');
});

test('view counter shares centered drag coordinates, keyboard movement and reset with other blocks',()=>{
  const views=nodeFixture({left:16,top:550,width:110,height:18}),page=fixture(true,null,views.node),layout=page.api.create();
  layout.apply({owner:'alice',layoutVersion:2,objectPositions:{views:{x:0,y:0}}});page.flush();
  assert.equal(views.node.dataset.layoutBlock,'views');assert.ok(page.api.keys.includes('views'));
  let rect=views.node.getBoundingClientRect();assert.equal(rect.left+rect.width/2,400);assert.equal(rect.top+rect.height/2,300);
  layout.setEditing(true);page.emit('focusin',{target:views.node});
  assert.equal(page.messages.at(-1).label,'Просмотры');
  page.emit('keydown',{target:views.node,key:'ArrowRight',preventDefault(){},stopPropagation(){}});
  const moved=page.messages.findLast(message=>message.type==='iwtxz-layout-change');assert.equal(moved.positions.views.x,.1);assert.equal(moved.positions.views.y,0);
  layout.reset();page.flush();rect=views.node.getBoundingClientRect();assert.equal(rect.left,16);assert.equal(views.values.get('translate'),'none');layout.dispose();
});

test('typewriter animates only the browser tab, restores its title when disabled and sends preview titles',()=>{
  const page=fixture(),layout=page.api.create();
  layout.apply({title:'My page',typewriterEnabled:true,typewriterText:'AB\nCD',typewriterSpeed:30});
  assert.equal(page.document.title,'My page | iwtxz');page.tick();assert.equal(page.document.title,'A | iwtxz');
  assert.equal(page.created.length,0);assert.equal(page.messages.at(-1).type,'iwtxz-title-preview');
  page.setReduced(true);assert.equal(page.document.title,'AB | iwtxz');
  layout.apply({title:'My page',typewriterEnabled:false});assert.equal(page.document.title,'My page | iwtxz');
  layout.dispose();
});

test('typewriter phrases preserve safe text and emoji within the stored limit',()=>{
  const {api}=fixture();assert.equal(JSON.stringify(api.typewriterPhrases('  hello 👋 \r\n\n <script>x</script>  ')),JSON.stringify(['hello 👋','<script>x</script>']));
  assert.equal(api.typewriterPhrases('x'.repeat(600))[0].length,300);assert.equal(api.typewriterPhrases(Array(20).fill('hi').join('\n')).length,12);assert.equal(api.typewriterPhrases(null).length,0);
});

test('the same v2 centered coordinates remain centered across viewport sizes',()=>{
  const block=nodeFixture(),page=fixture(false,block.node),layout=page.api.create();
  layout.apply({layoutVersion:2,objectPositions:{name:{x:0,y:0}}});page.flush();
  let rect=block.node.getBoundingClientRect();assert.equal(rect.left+rect.width/2,400);assert.equal(rect.top+rect.height/2,300);
  block.box.left=440;block.box.top=300;page.resize(1280,800);page.flush();
  rect=block.node.getBoundingClientRect();assert.equal(rect.left+rect.width/2,640);assert.equal(rect.top+rect.height/2,400);layout.dispose();
});

test('editing migrates old relative offsets without moving the visible block',()=>{
  const block=nodeFixture(),page=fixture(true,block.node),layout=page.api.create();
  layout.apply({objectPositions:{name:{x:4,y:4}}});page.flush();const before=block.node.getBoundingClientRect();
  layout.setEditing(true);const migrated=page.messages.find(message=>message.type==='iwtxz-layout-change');assert.equal(migrated.layoutVersion,2);
  layout.apply({layoutVersion:2,objectPositions:migrated.positions});page.flush();const after=block.node.getBoundingClientRect();
  assert.ok(Math.abs(after.left-before.left)<.01);assert.ok(Math.abs(after.top-before.top)<.01);layout.dispose();
});

test('grid and alignment commands accept only the trusted preview parent',()=>{
  const block=nodeFixture(),page=fixture(true,block.node),layout=page.api.create();layout.apply({layoutVersion:2});page.flush();
  const command={type:'iwtxz-layout-grid',grid:{visible:true,step:40,color:'#aabbcc',opacity:20,snap:true}};
  page.emit('message',{source:{},origin:'https://iwtxz.su',data:command});assert.equal(page.created.length,0);
  page.emit('message',{source:page.window.parent,origin:'https://other.test',data:command});assert.equal(page.created.length,0);
  page.emit('message',{source:page.window.parent,origin:'https://iwtxz.su',data:command});assert.equal(page.created.length,2);
  layout.setEditing(true);page.emit('focusin',{target:block.node});assert.equal(page.messages.at(-1).type,'iwtxz-layout-selected');
  page.emit('message',{source:page.window.parent,origin:'https://iwtxz.su',data:{type:'iwtxz-layout-align',axis:'both'}});
  const change=page.messages.findLast(message=>message.type==='iwtxz-layout-change');assert.equal(JSON.stringify(change.positions.name),'{"x":0,"y":0}');layout.dispose();
});

test('public profiles cannot enable the drag editor, display a grid or publish layout changes',()=>{
  const page=fixture(false),layout=page.api.create();layout.setEditing(true);layout.setGrid({visible:true});layout.reset();assert.equal(page.classes.has('iwtxz-layout-editing'),false);assert.equal(page.created.length,0);assert.equal(page.messages.length,0);layout.dispose();
});

test('a delayed editor echo cannot overwrite an in-progress pointer drag',()=>{
  const block=nodeFixture(),page=fixture(true,block.node),layout=page.api.create();
  const site={owner:'alice',layoutVersion:2,objectPositions:{name:{x:0,y:0}}};
  layout.apply(site);page.flush();layout.setEditing(true);layout.setGrid({snap:false});
  const event={target:block.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:400,clientY:300});
  page.emit('pointermove',{...event,clientX:500,clientY:350});page.flush();
  layout.apply(site);page.flush();page.emit('pointerup',event);
  const changed=page.messages.findLast(message=>message.type==='iwtxz-layout-change');
  assert.equal(changed.positions.name.x,10);assert.equal(changed.positions.name.y,6.667);layout.dispose();
});

test('colliding blocks are separated without changing saved positions and restore when there is room',()=>{
  const name=nodeFixture({left:300,top:200,width:180,height:60}),views=nodeFixture({left:300,top:200,width:180,height:60});
  const page=fixture(false,name.node,views.node),layout=page.api.create();
  const site={layoutVersion:2,objectPositions:{name:{x:0,y:0},views:{x:0,y:0}}};
  layout.apply(site);page.flush();
  const a=name.node.getBoundingClientRect(),b=views.node.getBoundingClientRect();
  assert.ok(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top);
  assert.equal(JSON.stringify(site.objectPositions),'{"name":{"x":0,"y":0},"views":{"x":0,"y":0}}');
  layout.apply({layoutVersion:2,objectPositions:{name:{x:-20,y:0},views:{x:20,y:0}}});page.flush();
  assert.equal(name.node.getBoundingClientRect().left+90,200);
  assert.equal(views.node.getBoundingClientRect().left+90,600);
  layout.dispose();
});

test('collision avoidance preserves horizontal placement across screen sizes',()=>{
  const name=nodeFixture({left:280,top:170,width:240,height:260}),views=nodeFixture({left:380,top:280,width:40,height:40});
  const page=fixture(false,name.node,views.node),layout=page.api.create();
  const positions={name:{x:0,y:0},views:{x:0,y:0}};
  layout.apply({layoutVersion:2,objectPositions:positions});
  for(const [width,height] of [[800,600],[320,480],[1280,800]]){
    page.resize(width,height);page.flush();page.flush();
    const a=name.node.getBoundingClientRect(),b=views.node.getBoundingClientRect();
    assert.ok(Math.abs(a.left+a.width/2-width/2)<.01);
    assert.ok(Math.abs(b.left+b.width/2-width/2)<.01);
    assert.ok(a.bottom<=b.top,'same-position blocks keep their order across screen sizes');
  }
  layout.apply({layoutVersion:2,objectPositions:{name:{x:-15,y:0},views:{x:-15,y:0}}});page.flush();
  assert.ok(Math.abs(name.node.getBoundingClientRect().left+120-400)<.01);
  assert.ok(Math.abs(views.node.getBoundingClientRect().left+20-400)<.01);
  layout.dispose();
});

test('collision adjustment stays stable when a dragged block is released',()=>{
  const name=nodeFixture({left:310,top:270,width:180,height:60}),views=nodeFixture({left:310,top:270,width:180,height:60});
  const page=fixture(true,name.node,views.node),layout=page.api.create();
  layout.apply({owner:'alice',layoutVersion:2,objectPositions:{name:{x:0,y:0},views:{x:0,y:0}}});page.flush();
  layout.setEditing(true);layout.setGrid({snap:false});
  const start=views.node.getBoundingClientRect(),event={target:views.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:start.left+90,clientY:start.top+30});
  page.emit('pointermove',{...event,clientX:400,clientY:300});page.flush();
  const during=views.node.getBoundingClientRect();
  page.emit('pointerup',event);page.flush();
  const after=views.node.getBoundingClientRect();
  assert.ok(Math.abs(during.left-after.left)<1&&Math.abs(during.top-after.top)<1);
  layout.dispose();
});

test('overflow allows scrolling and dragging with document-relative coordinates',()=>{
  const name=nodeFixture({left:10,top:10,width:300,height:130}),views=nodeFixture({left:10,top:10,width:300,height:130});
  const page=fixture(true,name.node,views.node),layout=page.api.create();
  page.resize(320,180);layout.apply({owner:'alice',layoutVersion:2,objectPositions:{name:{x:0,y:-20},views:{x:0,y:20}}});
  page.flush();page.flush();
  assert.equal(page.classes.has('iwtxz-layout-overflow'),true);
  const a=name.node.getBoundingClientRect(),b=views.node.getBoundingClientRect();
  assert.ok(a.bottom<=b.top||b.bottom<=a.top);
  assert.ok(Number.parseFloat(page.created.at(-1).style.top)>180);
  layout.setEditing(true);layout.setGrid({snap:false});
  page.window.scrollY=100;name.box.top-=100;views.box.top-=100;
  const before=views.node.getBoundingClientRect(),event={target:views.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:before.left+150,clientY:before.top+65});
  page.emit('pointermove',{...event,clientX:before.left+150,clientY:before.top+85});page.flush();
  const during=views.node.getBoundingClientRect();
  page.emit('pointerup',event);
  const changed=page.messages.findLast(message=>message.type==='iwtxz-layout-change');
  assert.ok(Math.abs((during.top-before.top)-20)<1,`before=${before.top}, during=${during.top}, translate=${views.values.get('translate')}, saved=${JSON.stringify(changed)}`);
  assert.ok(changed.positions.views.y>-40&&changed.positions.views.y<=40);
  layout.dispose();
});

test('a public Diamond stays at its saved position even when other blocks overlap it',()=>{
  const name=nodeFixture({left:280,top:170,width:240,height:260}),diamond=nodeFixture({left:385,top:285,width:30,height:30});
  Object.assign(diamond.node.dataset,{referralX:'50',referralY:'50'});
  const page=fixture(false,name.node,null,[diamond.node]),layout=page.api.create();
  layout.apply({layoutVersion:2,objectPositions:{name:{x:0,y:0}}});
  assert.ok('layoutPending' in diamond.node.dataset,'the badge waits for its first resolved position');
  page.flush();
  assert.ok(!('layoutPending' in diamond.node.dataset));
  const a=name.node.getBoundingClientRect(),b=diamond.node.getBoundingClientRect();
  assert.equal(b.top,285);
  assert.ok(b.top<a.bottom&&b.bottom>a.top);
  assert.equal(b.left+b.width/2,400);
  assert.equal(diamond.node.dataset.layoutBlock,undefined);
  assert.equal(page.messages.length,0);
  layout.dispose();
});

test('a Diamond stays fixed when nearby blocks move or finish loading',()=>{
  const name=nodeFixture({left:310,top:270,width:180,height:60}),diamond=nodeFixture({left:385,top:255,width:30,height:30});
  Object.assign(diamond.node.dataset,{referralX:'50',referralY:'45'});
  const page=fixture(false,name.node,null,[diamond.node]),layout=page.api.create();
  layout.apply({layoutVersion:2});page.flush();
  const before=diamond.node.getBoundingClientRect();
  assert.equal(before.top,255);
  name.box.top+=4;page.resize(800,600);page.flush();
  assert.equal(diamond.node.getBoundingClientRect().top,before.top);
  name.box.top-=40;page.resize(800,600);page.flush();
  assert.equal(diamond.node.getBoundingClientRect().top,before.top);
  name.box.left=50;page.resize(800,600);page.flush();
  assert.equal(diamond.node.getBoundingClientRect().top,255);
  layout.dispose();
});

test('a Diamond stays fixed and remains draggable when changing content enables scrolling',()=>{
  const name=nodeFixture({left:10,top:10,width:300,height:50}),views=nodeFixture({left:10,top:110,width:300,height:30}),diamond=nodeFixture({left:145,top:105,width:30,height:30});
  Object.assign(diamond.node.dataset,{referralId:'abc',referralX:'50',referralY:'67'});
  const page=fixture(true,name.node,views.node,[diamond.node]),layout=page.api.create();
  const viewportHeight=180;
  diamond.node.getBoundingClientRect=()=>{
    const top=diamond.node.style.top||'';
    const center=top.endsWith('px')?Number.parseFloat(top):viewportHeight*Number((top.match(/,\s*([\d.]+)vh/)||[])[1]||67)/100;
    return {left:145,right:175,top:center-15-(page.window.scrollY||0),bottom:center+15-(page.window.scrollY||0),width:30,height:30};
  };
  page.resize(320,viewportHeight);layout.apply({owner:'alice',layoutVersion:2});page.flush();
  const before=diamond.node.getBoundingClientRect().top;
  name.box.height=130;views.box.height=130;page.resize(320,viewportHeight);page.flush();page.flush();
  assert.equal(page.classes.has('iwtxz-layout-overflow'),true);
  assert.ok(Math.abs(diamond.node.getBoundingClientRect().top-before)<.01);
  name.box.height=190;page.resize(320,viewportHeight);page.flush();page.flush();
  assert.ok(Math.abs(diamond.node.getBoundingClientRect().top-before)<.01);
  layout.setEditing(true);layout.setGrid({snap:false});
  const event={target:diamond.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:160,clientY:before+15});
  page.emit('pointermove',{...event,clientX:160,clientY:before+25});page.flush();
  assert.ok(Math.abs(diamond.node.getBoundingClientRect().top-before-10)<.01);
  page.emit('pointermove',{...event,clientX:160,clientY:before+115});page.flush();
  assert.ok(diamond.node.getBoundingClientRect().top>viewportHeight,'Diamond can be dragged below the viewport');
  page.emit('pointerup',event);page.flush();
  assert.ok(page.messages.some(message=>message.type==='iwtxz-referral-position'&&message.id==='abc'));
  layout.dispose();
});

test('the developer tooltip does not move the avatar or Diamond',()=>{
  const avatar=nodeFixture({left:370,top:270,width:60,height:60}),diamond=nodeFixture({left:385,top:225,width:30,height:30});
  let shown=false;
  const tooltip={getBoundingClientRect(){const r=avatar.node.getBoundingClientRect(),top=r.top-(shown?41:35);return {left:r.left-20,right:r.right+20,top,bottom:top+30,width:100,height:30};}};
  avatar.node.querySelector=selector=>selector==='.avatar-badge'?tooltip:null;
  Object.assign(diamond.node.dataset,{referralX:'50',referralY:'40'});
  const page=fixture(false,null,null,[diamond.node],avatar.node),layout=page.api.create();
  layout.apply({layoutVersion:2,objectPositions:{avatar:{x:0,y:0}}});page.flush();
  const badge=diamond.node.getBoundingClientRect(),hint=tooltip.getBoundingClientRect(),avatarRect=avatar.node.getBoundingClientRect();
  assert.equal(badge.left+badge.width/2,400);
  assert.equal(avatarRect.top+avatarRect.height/2,300,'Diamond must not move the avatar or its tooltip');
  assert.ok(badge.bottom>hint.top,'the tooltip may overlap Diamond');
  shown=true;
  page.emit('transitionend',{target:{classList:{contains:name=>name==='avatar-badge'}}});page.flush();
  assert.equal(avatar.node.getBoundingClientRect().top,avatarRect.top);
  assert.equal(diamond.node.getBoundingClientRect().top,badge.top);
  layout.dispose();
});

test('dragging the Discord card does not push other profile blocks',()=>{
  const name=nodeFixture({left:310,top:270,width:180,height:60}),discord=nodeFixture({left:310,top:430,width:180,height:60});
  const page=fixture(true,name.node,null,[],null,discord.node),layout=page.api.create();
  layout.apply({owner:'alice',layoutVersion:2,objectPositions:{name:{x:0,y:0},discord:{x:0,y:20}}});page.flush();
  layout.setEditing(true);layout.setGrid({snap:false});
  const nameBefore=name.node.getBoundingClientRect(),start=discord.node.getBoundingClientRect(),event={target:discord.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:start.left+90,clientY:start.top+30});
  page.emit('pointermove',{...event,clientX:400,clientY:280});page.flush();
  const moved=discord.node.getBoundingClientRect();
  assert.equal(name.node.getBoundingClientRect().top,nameBefore.top);
  page.emit('pointerup',event);page.flush();
  assert.equal(name.node.getBoundingClientRect().top,nameBefore.top);
  assert.equal(discord.node.getBoundingClientRect().top,moved.top);
  assert.ok(moved.bottom<=nameBefore.top||moved.top>=nameBefore.bottom);
  layout.setEditing(false);page.flush();
  assert.equal(name.node.getBoundingClientRect().top,nameBefore.top);
  assert.equal(discord.node.getBoundingClientRect().top,moved.top);
  layout.dispose();
});

test('the editor does not clear a public badge before its referral dashboard loads',async()=>{
  const referralSource=await readFile(new URL('../referral-init.js',import.meta.url),'utf8');
  const messages=[],node=()=>({style:{},classList:{toggle(){}},append(){},replaceChildren(){},setAttribute(){},addEventListener(){}});
  const content=node(),frame={contentWindow:{postMessage:data=>messages.push(data)}};
  let requests=0;
  const window={IwtxzBackend:{request:async()=>{requests+=1;return {code:'a'.repeat(32),invites:[],badges:[]};}}};
  const document={getElementById:id=>id==='referralContent'?content:id==='previewFrame'?frame:null,createElement:node};
  vm.runInNewContext(referralSource,{window,document,location:{origin:'https://iwtxz.su'},Promise,Map});
  window.IwtxzReferralPanel.preview();
  assert.equal(messages.length,0);
  assert.equal(await window.IwtxzReferralPanel.open(),true);
  assert.equal(messages.length,1);
  assert.equal(await window.IwtxzReferralPanel.open(),true);
  assert.equal(requests,1);
  window.IwtxzReferralPanel.preview();
  assert.equal(messages.length,2);
  window.IwtxzReferralPanel.reset();
  assert.equal(messages.length,3);
});

test('the referral panel shows cached data when the dashboard request is unavailable',async()=>{
  const referralSource=await readFile(new URL('../referral-init.js',import.meta.url),'utf8');
  const node=()=>({style:{},classList:{toggle(){}},append(){},replaceChildren(){},setAttribute(){},addEventListener(){}});
  const content=node(),frame={contentWindow:{postMessage(){}}};
  const key='iwtxz-referral-dashboard-v1';
  const cached={savedAt:Date.now(),data:{code:'b'.repeat(32),invites:[],badges:[]}};
  const values=new Map([[key,JSON.stringify(cached)]]);
  const sessionStorage={getItem:name=>values.get(name)||null,setItem:(name,value)=>values.set(name,value),removeItem:name=>values.delete(name)};
  let requests=0;
  const window={sessionStorage,IwtxzBackend:{request:async()=>{requests+=1;throw new Error('offline');}}};
  const document={getElementById:id=>id==='referralContent'?content:id==='previewFrame'?frame:null,createElement:node};
  vm.runInNewContext(referralSource,{window,document,location:{origin:'https://iwtxz.su'},Promise,Map});
  assert.equal(await window.IwtxzReferralPanel.open(),true);
  assert.equal(requests,1);
  assert.equal(await window.IwtxzReferralPanel.ensure(),true);
});

test('each Diamond is draggable in the block editor and saves its own position',()=>{
  const first=nodeFixture({left:385,top:285,width:30,height:30}),second=nodeFixture({left:100,top:100,width:30,height:30});
  const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
  Object.assign(first.node.dataset,{referralId:id,referralX:'50',referralY:'50'});
  Object.assign(second.node.dataset,{referralId:other,referralX:'14',referralY:'19'});
  const page=fixture(true,null,null,[first.node,second.node]),layout=page.api.create();
  layout.apply({owner:'alice',layoutVersion:2});page.flush();layout.setEditing(true);layout.setGrid({snap:false});
  const event={target:first.node,pointerId:1,button:0,preventDefault(){},stopPropagation(){}};
  page.emit('pointerdown',{...event,clientX:400,clientY:300});
  assert.equal(page.messages.at(-1).label,'Diamond');
  page.emit('pointermove',{...event,clientX:480,clientY:360});page.flush();page.emit('pointerup',event);
  assert.match(first.node.style.left,/60vw/);
  assert.match(first.node.style.top,/60vh/);
  const moved=page.messages.findLast(message=>message.type==='iwtxz-referral-position');
  assert.deepEqual({id:moved.id,x:moved.x,y:moved.y},{id,x:60,y:60});
  assert.equal(page.messages.some(message=>message.type==='iwtxz-layout-change'),false);
  assert.equal(second.node.dataset.layoutBlock,`diamond:${other}`);
  layout.dispose();
});


test('Discord collision resolution never flips a card above its socials when anchored below them',()=>{
  const helper=source.slice(source.indexOf('  function resolveOverlaps('),source.indexOf('  function create(){'));
  const resolve=vm.runInNewContext(helper+';resolveOverlaps');
  const blocks=[
    {key:'name',order:200,rect:{left:300,top:150,width:200,height:100}},
    {key:'socials',order:110,rect:{left:300,top:100,width:200,height:20}},
    {key:'discord',order:145,rect:{left:300,top:125,width:200,height:40}}
  ];
  for(const height of [40,60,44]){
    blocks[2].rect.height=height;
    const result=resolve(blocks,600,false).positions;
    assert.ok(result.get('discord').top>=result.get('socials').bottom+10);
  }
  const above=[{key:'socials',order:330,rect:{left:300,top:320,width:200,height:20}},{key:'discord',order:250,rect:{left:300,top:230,width:200,height:40}}];
  assert.equal(resolve(above,600,false).positions.get('discord').top,230);
});


test('Discord layout changes animate independently of hover and identical targets are not restarted',()=>{
  const discord=nodeFixture({left:310,top:360,width:180,height:60});
  const page=fixture(false,null,null,[],null,discord.node),layout=page.api.create(),animations=[];
  page.classes.add('is-entered');
  discord.node.animate=(frames,options)=>{const entry={frames,options,cancelled:false,cancel(){this.cancelled=true;}};animations.push(entry);return entry;};
  layout.apply({layoutVersion:2});page.flush();
  assert.equal(animations.length,0);
  discord.box.top-=40;page.resize(800,600);page.flush();
  assert.equal(animations.length,1);
  assert.equal(animations[0].frames[0].translate,'0px 40px');
  assert.equal(animations[0].options.composite,'add');
  assert.equal(discord.node.getBoundingClientRect().top,320);
  page.resize(800,600);page.flush();
  assert.equal(animations.length,1);
  assert.equal(animations[0].cancelled,false);
  layout.dispose();assert.equal(animations[0].cancelled,true);
});

test('views keep their anchor when the player is dragged across them',()=>{
  for(const preview of [true,false]){
    const views=nodeFixture({left:16,top:540,width:100,height:30});
    const player=nodeFixture({left:180,top:518,width:440,height:60});
    const page=fixture(preview,null,views.node);
    const query=page.document.querySelector;
    page.document.querySelector=selector=>selector.includes('.music-player')?player.node:query(selector);
    page.document.querySelectorAll=selector=>selector.includes('.music-player')?[player.node]:[];
    const layout=page.api.create();
    for(const y of [10,34,0]){
      layout.apply({layoutVersion:2,objectPositions:{player:{x:-16,y}}});
      if(preview)layout.setEditing(true);
      page.flush();page.flush();
      assert.equal(views.node.getBoundingClientRect().top,540);
      assert.equal(views.node.getBoundingClientRect().left,16);
    }
    layout.dispose();
  }
});
