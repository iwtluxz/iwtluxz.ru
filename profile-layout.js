(() => {
  'use strict';
  try { window.IwtxzHalloween?.create?.({cabinet:false})?.dispose?.(); } catch {}
  const retiredTheme=Object.freeze({apply(){},dispose(){}});
  window.IwtxzHalloween=Object.freeze({create:()=>retiredTheme});
  document.querySelectorAll?.('.halloween-scene,.halloween-controls,link[href*="halloween.css"]').forEach(node=>node.remove());
  document.body.classList.remove('iwtxz-halloween','halloween-paused','halloween-reduced-motion');
  if(document.body.dataset)delete document.body.dataset.halloweenSurface;
  try { window.localStorage?.setItem('iwtxz:halloween:enabled','0'); } catch {}
  window.iwtxzTabTitleManaged=true;
  const keys=Object.freeze(['avatar','name','description','socials','discord','player','views']);
  const labels={avatar:'Аватар',name:'Ник',description:'Описание',socials:'Соцсети',discord:'Discord',player:'Плеер',views:'Просмотры'};
  const selectors={avatar:'.profile-avatar-frame, main.panel .avatar',name:'.iwtxz-name-row, #profileName, main.panel .name',description:'.profile-description, main.panel .tagline',socials:'.profile-socials, main.panel .socials',discord:'.discord-profile, main.panel .discord-card',player:'.music-player, .track-card',views:'.iwtxz-profile-views'};
  const clamp=(value,min,max,fallback)=>Number.isFinite(Number(value))?Math.min(max,Math.max(min,Number(value))):fallback;
  const cleanPoint=(x,y)=>({x:Math.round(clamp(x,-40,40,0)*1000)/1000,y:Math.round(clamp(y,-40,40,0)*1000)/1000});
  function normalizePositions(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    const result={};
    for(const key of keys){
      const point=value[key];if(!point||typeof point!=='object'||Array.isArray(point))continue;
      // Zero is meaningful in v2: it anchors the block at the actual viewport center.
      result[key]=cleanPoint(point.x,point.y);
    }
    return result;
  }
  function typewriterPhrases(value){return typeof value==='string'?value.slice(0,300).split(/\r?\n/).map(line=>line.trim()).filter(Boolean).slice(0,12):[];}
  function normalizeGrid(value={}){
    return {visible:value.visible===true,snap:value.snap!==false,centerLines:value.centerLines!==false,step:Math.round(clamp(value.step,8,80,24)),opacity:clamp(value.opacity,0,100,15),color:/^#[0-9a-f]{6}$/i.test(value.color||'')?value.color:'#ffffff'};
  }
  function resolveOverlaps(blocks,height,allowOverflow){
    const gap=10,placed=[],result=new Map();
    for(const block of blocks){
      const {key,rect}=block,w=rect.width,h=rect.height,left=rect.left;
      const top=Math.max(gap,rect.top),ys=[top,gap];
      for(const other of placed)ys.push(other.rect.top-h-gap,other.rect.bottom+gap);
      let best=null,bestCost=Infinity;
      for(const y of ys){
        if(y<gap)continue;
        const candidate={left,top:y,right:left+w,bottom:y+h};
        if(placed.some(other=>{
          const occupied=other.rect;
          const overlapsHorizontally=candidate.left<occupied.right+gap&&candidate.right>occupied.left-gap;
          // A Discord card anchored below the socials must not jump above them
          // when a live presence update changes its measured height.
          if(block.key==='discord'&&other.block.key==='socials'&&block.order>=other.block.order&&overlapsHorizontally&&candidate.top<occupied.bottom+gap)return true;
          return overlapsHorizontally&&candidate.top<occupied.bottom+gap&&
            (block.order===other.block.order||candidate.bottom>occupied.top-gap);
        }))continue;
        const overflow=Math.max(0,candidate.bottom-(height-gap));
        const cost=(allowOverflow?0:overflow*overflow*1000000)+(y-top)**2;
        if(cost<bestCost){best=candidate;bestCost=cost;}
      }
      if(!best)throw new Error('Не удалось разместить блок профиля.');
      placed.push({block,rect:best});result.set(key,best);
    }
    return {positions:result,bottom:Math.max(0,...placed.map(item=>item.rect.bottom))};
  }
  function create(){
    const signal=new AbortController(),reduced=matchMedia('not all');
    const preview=window.parent!==window&&new URLSearchParams(location.search).get('preview')==='1';
    const nodes=new Map(),originals=new Map(),badgePositions=new Map(),initialTitle=document.title||'iwtxz';
    let site={},positions={},modelVersion=1,editing=false,selected='',drag=null,raf=0,timer=0,grid=normalizeGrid(),gridNode=null,guidesNode=null,overflow=false,layoutHeight=0,badgeHeight=0,spacer=null;
    let discordLayout=null,discordMotion=null,preparing=false,entryPrepared=false;
    const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
    let phrases=[],phrase=0,character=0,deleting=false,paused=false,typeKey='',baseTitle=initialTitle,disposed=false;
    const post=data=>{if(preview)window.parent.postMessage(data,location.origin);};
    function styleSnapshot(node){return {translate:node.style.getPropertyValue('translate'),tabindex:node.getAttribute('tabindex')};}
    function effectiveZoom(node){let zoom=1;for(let element=node;element;element=element.parentElement){const value=getComputedStyle(element).zoom,factor=value?.endsWith('%')?parseFloat(value)/100:parseFloat(value);if(Number.isFinite(factor)&&factor>0)zoom*=factor;}return zoom;}
    // Exclude the card's hover and additive animation from collision geometry.
    function translatePair(value){
      if(!value||value==='none')return [0,0];
      const parts=String(value).trim().split(/\s+/).map(parseFloat);
      return [Number.isFinite(parts[0])?parts[0]:0,Number.isFinite(parts[1])?parts[1]:0];
    }
    function discordGeometry(node){
      const rect=node.getBoundingClientRect(),style=getComputedStyle(node),zoom=effectiveZoom(node);
      const base=translatePair(node.style.getPropertyValue('translate'));
      const actual=translatePair(style.translate||node.style.getPropertyValue('translate'));
      const matrix=String(style.transform||'').match(/^matrix\(([^)]+)\)$/);
      const m=matrix?matrix[1].split(',').map(Number):[];
      const hoverX=m.length===6&&Number.isFinite(m[4])?m[4]:0;
      const hoverY=m.length===6&&Number.isFinite(m[5])?m[5]:0;
      const x=(actual[0]-base[0])*zoom,y=(actual[1]-base[1])*zoom;
      return {left:rect.left-x-hoverX*zoom,top:rect.top-y-hoverY*zoom,width:rect.width,height:rect.height,x,y,zoom};
    }
    function resetDiscordMotion(){
      discordMotion?.cancel();discordMotion=null;discordLayout=null;
    }
    function settleDiscord(){
      const node=nodes.get('discord');
      if(!node||node.hidden||getComputedStyle(node).display==='none'){resetDiscordMotion();return;}
      const next=discordGeometry(node),previous=discordLayout;
      if(!next.width||!next.height){resetDiscordMotion();return;}
      discordLayout={node,left:next.left,top:next.top};
      if(preparing||!previous||previous.node!==node||editing||motionPreference.matches||document.hidden||!document.body.classList.contains('is-entered')){
        discordMotion?.cancel();discordMotion=null;return;
      }
      // Identical destination: let an in-flight animation finish.
      if(Math.abs(previous.left-next.left)<.75&&Math.abs(previous.top-next.top)<.75)return;
      const dx=(previous.left+next.x-next.left)/next.zoom,dy=(previous.top+next.y-next.top)/next.zoom;
      discordMotion?.cancel();discordMotion=null;
      if(typeof node.animate!=='function'||Math.hypot(dx,dy)<.75)return;
      // Independent compositor offset, never changes text sizing or hover.
      try{
        discordMotion=node.animate([{translate:dx+'px '+dy+'px'},{translate:'0px 0px'}],{
          duration:240,easing:'cubic-bezier(.2,.8,.2,1)',composite:'add'
        });
      }catch{discordMotion=null;}
    }
    function coordinateHeight(key){return key.startsWith('diamond:')&&badgeHeight?badgeHeight:overflow?layoutHeight:innerHeight;}
    function centerPoint(node){const box=node.getBoundingClientRect(),height=coordinateHeight(node.dataset.layoutBlock||'');return cleanPoint(((box.left+box.width/2)/innerWidth-.5)*80,((box.top+box.height/2+(overflow?window.scrollY||0:0))/height-.5)*80);}
    function renderPoint(key){
      const node=nodes.get(key);if(!node)return;
      if(key.startsWith('diamond:')){
        const point=badgePositions.get(key);if(!point)return;
        node.style.setProperty('translate',originals.get(node)?.translate||'none');
        const margin=node.classList.contains('has-background')?22:15;
        node.style.left=`clamp(${margin}px, ${50+point.x*1.25}vw, calc(100vw - ${margin}px))`;
        const height=coordinateHeight(key);
        node.style.top=overflow?`${Math.max(margin,Math.min(height-margin,(.5+point.y/80)*height))}px`:`clamp(${margin}px, ${50+point.y*1.25}vh, calc(100vh - ${margin}px))`;
        node.dataset.tooltipSide=point.x < -24?'left':point.x > 24?'right':'center';
        node.querySelector?.('.referral-diamond-tooltip')?.classList.toggle('above',point.y > 24);
        return;
      }
      node.style.setProperty('translate',originals.get(node)?.translate||'none');
      const point=positions[key];if(!point)return;
      const box=key==='discord'?discordGeometry(node):node.getBoundingClientRect();if(!box.width&&!box.height)return;
      const zoom=effectiveZoom(node),margin=8,height=overflow?layoutHeight:innerHeight;let x,y;
      if(modelVersion>=2){
        x=(.5+point.x/80)*innerWidth-(box.left+box.width/2);
        y=(.5+point.y/80)*height-(box.top+box.height/2)-(overflow?window.scrollY||0:0);
      }else{x=innerWidth*point.x/40;y=innerHeight*point.y/40;}
      const minX=margin-box.left,maxX=innerWidth-margin-box.left-Math.min(box.width,innerWidth-margin*2);
      const scroll=overflow?window.scrollY||0:0;
      const minY=margin-box.top-scroll,maxY=height-margin-box.top-scroll-(overflow?box.height/2:Math.min(box.height,height-margin*2));
      x=Math.min(Math.max(x,minX),Math.max(minX,maxX));y=Math.min(Math.max(y,minY),Math.max(minY,maxY));
      node.style.setProperty('translate',`${x/zoom}px ${y/zoom}px`);
    }
    function renderGrid(){
      if(!preview)return;
      if(grid.visible&&!gridNode){
        gridNode=document.createElement('div');gridNode.className='iwtxz-layout-grid';gridNode.setAttribute('aria-hidden','true');
        guidesNode=document.createElement('div');guidesNode.className='iwtxz-layout-guides';guidesNode.setAttribute('aria-hidden','true');document.body.append(gridNode,guidesNode);
      }
      if(!gridNode)return;
      gridNode.hidden=!grid.visible;guidesNode.hidden=!grid.visible||!grid.centerLines;
      gridNode.style.setProperty('--layout-grid-step',`${grid.step}px`);gridNode.style.color=grid.color;gridNode.style.opacity=String(grid.opacity/100);
      gridNode.style.backgroundPosition=`${innerWidth/2}px ${innerHeight/2}px`;
      guidesNode.style.color=grid.color;guidesNode.style.opacity=String(Math.min(1,grid.opacity/100+.35));
    }
    function renderViewsDock(){
      const node=nodes.get('views');if(!node)return;
      // The counter lives outside the scaled profile and shares the player's viewport row.
      node.style.setProperty('translate',originals.get(node)?.translate||'none');
      node.style.setProperty('--views-dock-top','auto');
      node.style.setProperty('--views-dock-bottom','max(30px, env(safe-area-inset-bottom))');
      const box=node.getBoundingClientRect();if(!box.width||!box.height)return;
      const scroll=overflow?window.scrollY||0:0;
      const players=document.querySelectorAll?.('.music-player, .track-card, .service-player')||[];
      for(const player of players){
        if(player.hidden)continue;
        const style=getComputedStyle(player),rect=player.getBoundingClientRect();
        if(style.display==='none'||(!preparing&&style.visibility==='hidden')||!rect.width||!rect.height||rect.bottom+scroll<0||rect.top+scroll>innerHeight)continue;
        const overlaps=rect.left<box.right+14&&rect.right>box.left-14;
        const top=overlaps?rect.top+scroll-box.height-12:rect.top+scroll+(rect.height-box.height)/2;
        node.style.setProperty('--views-dock-top',Math.round(Math.max(8,Math.min(innerHeight-box.height-8,top)))+'px');
        node.style.setProperty('--views-dock-bottom','auto');
        break;
      }
    }
    function renderPositions(){
      raf=0;
      refreshPlayer();
      for(const key of nodes.keys())if(key!=='views')renderPoint(key);
      renderViewsDock();renderPoint('views');
      const scroll=overflow?window.scrollY||0:0,blocks=[],diamonds=[];
      const awaitingEntry=!document.body.classList.contains('is-entered')&&document.querySelector('#entryOverlay:not([hidden])');
      const profile=awaitingEntry?document.querySelector('#profile'):null;
      for(const [key,node] of nodes){
        const rect=key==='discord'?discordGeometry(node):node.getBoundingClientRect();
        if(!rect.width||!rect.height)continue;
        const style=getComputedStyle(node);
        if(style.display==='none'||(!preparing&&style.visibility==='hidden'&&!profile?.contains(node)))continue;
        if(key.startsWith('diamond:')){diamonds.push({node,bottom:rect.bottom+scroll});continue;}
        const point=positions[key];
        const order=modelVersion>=2&&point?(.5+point.y/80)*(overflow?layoutHeight:innerHeight):rect.top+scroll+rect.height/2;
        blocks.push({key,node,order,rect:{left:rect.left,top:rect.top+scroll,width:rect.width,height:rect.height}});
      }
      const rank=key=>key==='volume'?keys.length:keys.indexOf(key);
      const active=editing?selected:'';
      blocks.sort((a,b)=>Number(a.key===active)-Number(b.key===active)||rank(a.key)-rank(b.key));
      const requiredHeight=Math.max(innerHeight,Math.ceil(blocks.reduce((sum,block)=>sum+block.rect.height+10,10)));
      if(overflow&&layoutHeight!==requiredHeight){layoutHeight=requiredHeight;scheduleRender();return false;}
      const resolved=resolveOverlaps(blocks,overflow?layoutHeight:innerHeight,overflow);
      if(!overflow&&resolved.bottom>innerHeight-8){
        overflow=true;layoutHeight=requiredHeight;document.body.classList.add('iwtxz-layout-overflow');
        scheduleRender();return false;
      }
      for(const block of blocks){
        const target=resolved.positions.get(block.key),dx=target.left-block.rect.left,dy=target.top-block.rect.top;
        if(dx||dy){
          const values=(block.node.style.getPropertyValue('translate').match(/-?[\d.]+/g)||[]).map(Number),zoom=effectiveZoom(block.node);
          block.node.style.setProperty('translate',`${(values[0]||0)+dx/zoom}px ${(values[1]||0)+dy/zoom}px`);
        }
      }
      if(!badgeHeight)badgeHeight=overflow?layoutHeight:innerHeight;
      for(const diamond of diamonds)delete diamond.node.dataset.layoutPending;
      if(overflow){
        if(!spacer){spacer=document.createElement('div');spacer.className='iwtxz-layout-spacer';spacer.setAttribute('aria-hidden','true');document.body.append(spacer);}
        spacer.style.top=`${Math.max(innerHeight,resolved.bottom+8,...diamonds.map(diamond=>diamond.bottom+8))-1}px`;
      }
      settleDiscord();
      renderGrid();
      return true;
    }
    function prepare(){
      if(disposed)return;
      preparing=true;
      resetDiscordMotion();
      try{
        refreshNodes();
        for(let pass=0;pass<4;pass++){
          if(raf)cancelAnimationFrame(raf);
          raf=0;
          if(renderPositions())break;
        }
      }finally{
        if(raf)cancelAnimationFrame(raf);
        raf=0;
        preparing=false;
      }
    }
    function scheduleRender(){if(!disposed&&!raf)raf=requestAnimationFrame(renderPositions);}
    const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(scheduleRender):null;
    function refreshPlayer(){
      const current=nodes.get('player');
      const service=document.querySelector('.service-player:not([hidden])');
      const node=service||document.querySelector(selectors.player);
      if(node===current||!node)return;
      if(current){
        if(drag?.node===current)stopDrag(false);
        const initial=originals.get(current);
        current.style.setProperty('translate',initial?.translate||'');
        current.classList.remove('iwtxz-layout-block','iwtxz-layout-draggable','is-layout-selected');
        delete current.dataset.layoutBlock;resizeObserver?.unobserve(current);originals.delete(current);
      }
      nodes.set('player',node);originals.set(node,styleSnapshot(node));resizeObserver?.observe(node);
      node.dataset.layoutBlock='player';node.classList.add('iwtxz-layout-block');
      decorateEditing();
    }
    function refreshNodes(){
      for(const [key,selector] of Object.entries(selectors)){
        if(key==='player')continue;
        const node=document.querySelector(selector);if(!node)continue;
        nodes.set(key,node);if(!originals.has(node)){originals.set(node,styleSnapshot(node));resizeObserver?.observe(node);}
        node.dataset.layoutBlock=key;node.classList.add('iwtxz-layout-block');
      }
      const volume=document.querySelector('body > .music-volume, body > .entry-volume');
      if(volume&&!nodes.has('volume')){nodes.set('volume',volume);originals.set(volume,styleSnapshot(volume));resizeObserver?.observe(volume);}
      refreshPlayer();
      {
        const found=new Set();
        for(const node of document.querySelectorAll('.referral-diamond[data-referral-x][data-referral-y]')){
          const key=`diamond:${node.dataset.referralId||'public'}`;
          found.add(key);
          const previous=nodes.get(key);
          if(previous!==node){
            if(previous){if(drag?.node===previous)stopDrag(false);resizeObserver?.unobserve(previous);originals.delete(previous);}
            node.dataset.layoutPending='';
            nodes.set(key,node);badgePositions.set(key,cleanPoint((Number(node.dataset.referralX)-50)*.8,(Number(node.dataset.referralY)-50)*.8));
          }
          if(!originals.has(node)){originals.set(node,styleSnapshot(node));resizeObserver?.observe(node);}
          if(preview&&node.dataset.referralId){node.dataset.layoutBlock=key;node.classList.add('iwtxz-layout-block');}
        }
        for(const [key,node] of nodes)if(key.startsWith('diamond:')&&!found.has(key)){if(drag?.node===node)stopDrag(false);resizeObserver?.unobserve(node);originals.delete(node);nodes.delete(key);badgePositions.delete(key);}
      }
      decorateEditing();scheduleRender();
    }
    function setSelected(key){
      selected=nodes.has(key)?key:'';
      for(const [id,node] of nodes)node.classList.toggle('is-layout-selected',editing&&selected===id);
      post({type:'iwtxz-layout-selected',key:selected,label:selected.startsWith('diamond:')?'Diamond':labels[selected]||''});
    }
    function decorateEditing(){
      document.body.classList.toggle('iwtxz-layout-editing',editing);
      for(const [key,node] of nodes){
        if(key==='volume')continue;
        node.classList.toggle('iwtxz-layout-draggable',editing);node.classList.toggle('is-layout-selected',editing&&key===selected);
        if(editing){node.setAttribute('tabindex','0');node.dataset.layoutLabel=key.startsWith('diamond:')?'Diamond':labels[key];}
        else{const initial=originals.get(node);if(initial?.tabindex===null)node.removeAttribute('tabindex');else if(initial?.tabindex!==undefined)node.setAttribute('tabindex',initial.tabindex);delete node.dataset.layoutLabel;}
      }
    }
    function publish(){post({type:'iwtxz-layout-change',positions:normalizePositions(positions),layoutVersion:modelVersion});}
    function publishBlock(key){
      if(!key.startsWith('diamond:')){publish();return;}
      const point=badgePositions.get(key);if(point)post({type:'iwtxz-referral-position',id:key.slice(8),x:Math.round(50+point.x*1.25),y:Math.round(50+point.y*1.25)});
    }
    function setPoint(key,point){if(key.startsWith('diamond:'))badgePositions.set(key,point);else positions[key]=point;}
    function prepareBadgeEdit(node){
      const key=node.dataset.layoutBlock||'';
      if(!key.startsWith('diamond:')||!overflow||badgeHeight===layoutHeight)return;
      const point=centerPoint(node),box=node.getBoundingClientRect();
      badgeHeight=layoutHeight;
      setPoint(key,cleanPoint(point.x,((box.top+box.height/2+(window.scrollY||0))/layoutHeight-.5)*80));
    }
    function convertLegacy(){
      if(modelVersion>=2)return;
      renderPositions();const converted={};for(const key of Object.keys(positions)){const node=nodes.get(key);if(node)converted[key]=centerPoint(node);}
      positions=converted;modelVersion=2;publish();
    }
    function stopDrag(save=true){if(!drag)return;const active=drag;drag=null;active.node.classList.remove('is-layout-dragging');try{active.node.releasePointerCapture(active.pointerId);}catch{}if(save)publishBlock(active.key);scheduleRender();}
    function setEditing(value){editing=preview&&Boolean(value);if(editing){resetDiscordMotion();convertLegacy();}else{stopDrag();setSelected('');}decorateEditing();renderGrid();}
    function blockFrom(event){const target=event.target?.closest?.('[data-layout-block]');return target&&nodes.get(target.dataset.layoutBlock)===target?target:null;}
    function snappedPoint(x,y,key){
      const height=coordinateHeight(key),centerY=innerHeight/2+(overflow?window.scrollY||0:0);
      if(grid.snap){x=innerWidth/2+Math.round((x-innerWidth/2)/grid.step)*grid.step;y=centerY+Math.round((y-centerY)/grid.step)*grid.step;
        if(grid.centerLines){if(Math.abs(x-innerWidth/2)<=8)x=innerWidth/2;if(Math.abs(y-centerY)<=8)y=centerY;}}
      return cleanPoint((x/innerWidth-.5)*80,(y/height-.5)*80);
    }
    document.addEventListener('pointerdown',event=>{
      if(!editing||event.button!==0)return;const node=blockFrom(event);if(!node)return;
      event.preventDefault();event.stopPropagation();convertLegacy();prepareBadgeEdit(node);setSelected(node.dataset.layoutBlock);
      const box=node.getBoundingClientRect();drag={key:node.dataset.layoutBlock,node,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:box.left+box.width/2,y:box.top+box.height/2+(overflow?window.scrollY||0:0)};
      node.classList.add('is-layout-dragging');node.focus({preventScroll:true});try{node.setPointerCapture(event.pointerId);}catch{}
    },{capture:true,signal:signal.signal});
    document.addEventListener('pointermove',event=>{if(!drag||event.pointerId!==drag.pointerId)return;event.preventDefault();setPoint(drag.key,snappedPoint(drag.x+event.clientX-drag.startX,drag.y+event.clientY-drag.startY,drag.key));scheduleRender();},{passive:false,signal:signal.signal});
    document.addEventListener('pointerup',event=>{if(drag&&event.pointerId===drag.pointerId)stopDrag();},{signal:signal.signal});
    document.addEventListener('pointercancel',()=>stopDrag(),{signal:signal.signal});
    document.addEventListener('click',event=>{if(editing&&blockFrom(event)){event.preventDefault();event.stopPropagation();}},{capture:true,signal:signal.signal});
    document.addEventListener('focusin',event=>{if(editing){const node=blockFrom(event);if(node)setSelected(node.dataset.layoutBlock);}},{signal:signal.signal});
    document.addEventListener('keydown',event=>{
      if(!editing)return;if(event.key==='Escape'){setEditing(false);post({type:'iwtxz-layout-edit-ended'});return;}
      const node=blockFrom(event),direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];if(!node||!direction)return;
      event.preventDefault();event.stopPropagation();convertLegacy();prepareBadgeEdit(node);setSelected(node.dataset.layoutBlock);
      const point=centerPoint(node),step=event.shiftKey?(grid.snap?grid.step:10):1;
      setPoint(node.dataset.layoutBlock,cleanPoint(point.x+direction[0]*step/innerWidth*80,point.y+direction[1]*step/coordinateHeight(node.dataset.layoutBlock)*80));renderPoint(node.dataset.layoutBlock);publishBlock(node.dataset.layoutBlock);
    },{capture:true,signal:signal.signal});
    function setGrid(value){grid=normalizeGrid({...grid,...value});renderGrid();}
    function align(axis){
      if(!editing||!nodes.has(selected)||!['horizontal','vertical','both'].includes(axis))return;
      convertLegacy();prepareBadgeEdit(nodes.get(selected));const point=centerPoint(nodes.get(selected));if(axis==='horizontal'||axis==='both')point.x=0;if(axis==='vertical'||axis==='both')point.y=overflow?cleanPoint(0,((innerHeight/2+(window.scrollY||0))/coordinateHeight(selected)-.5)*80).y:0;
      setPoint(selected,point);renderPoint(selected);publishBlock(selected);
    }
    addEventListener('message',event=>{
      if(!preview||event.source!==window.parent||event.origin!==location.origin)return;
      if(event.data?.type==='iwtxz-layout-edit')setEditing(event.data.enabled===true);
      if(event.data?.type==='iwtxz-layout-grid')setGrid(event.data.grid||event.data);
      if(event.data?.type==='iwtxz-layout-align')align(event.data.axis);
    },{signal:signal.signal});
    function setTitle(prefix){
      const title=`${prefix} | iwtxz`;if(document.title!==title)document.title=title;
      if(window.parent!==window)window.parent.postMessage({type:preview?'iwtxz-title-preview':'iwtxz-public-profile-title',title},location.origin);
    }
    function stopTyping(){clearTimeout(timer);timer=0;}
    function canType(){return !disposed&&!document.hidden&&!paused&&site.typewriterEnabled===true&&phrases.length&&!reduced.matches;}
    function tick(){
      timer=0;if(!canType())return;const letters=Array.from(phrases[phrase]);character=Math.max(0,Math.min(letters.length,character+(deleting?-1:1)));setTitle(letters.slice(0,character).join(''));
      let delay=deleting?Math.max(20,clamp(site.typewriterSpeed,20,200,70)*.48):clamp(site.typewriterSpeed,20,200,70);
      if(!deleting&&character===letters.length){deleting=true;delay=1700;}else if(deleting&&character===0){deleting=false;phrase=(phrase+1)%phrases.length;delay=400;}
      timer=setTimeout(tick,delay);
    }
    function runTyping(){if(!canType()){stopTyping();if(site.typewriterEnabled&&phrases.length&&reduced.matches)setTitle(phrases[0]);return;}if(!timer)timer=setTimeout(tick,clamp(site.typewriterSpeed,20,200,70));}
    function applyTypewriter(){
      const prefix=String(site.title||site.nickname||initialTitle.replace(/\s*\|\s*iwtxz$/i,'')||'iwtxz').slice(0,80),list=typewriterPhrases(site.typewriterText);if(!list.length)list.push(prefix);
      const key=JSON.stringify([site.typewriterEnabled===true,list,site.typewriterSpeed,prefix]);if(key===typeKey)return;
      typeKey=key;baseTitle=prefix;phrases=list;phrase=0;character=0;deleting=false;stopTyping();setTitle(prefix);runTyping();
    }
    addEventListener('iwtxz-profile-views-ready',refreshNodes,{signal:signal.signal});
    addEventListener('iwtxz-referral-badges-ready',refreshNodes,{signal:signal.signal});
    addEventListener('resize',()=>{badgeHeight=0;if(overflow){overflow=false;document.body.classList.remove('iwtxz-layout-overflow');spacer?.remove();spacer=null;}scheduleRender();},{passive:true,signal:signal.signal});document.addEventListener('transitionend',event=>{if(event.target!==nodes.get('discord')&&!event.target?.classList?.contains('avatar-badge'))scheduleRender();},{capture:true,signal:signal.signal});document.addEventListener('animationend',scheduleRender,{capture:true,signal:signal.signal});document.addEventListener('load',scheduleRender,{capture:true,signal:signal.signal});
    document.fonts?.addEventListener?.('loadingdone',scheduleRender,{signal:signal.signal});document.fonts?.ready.then(scheduleRender);
    document.addEventListener('visibilitychange',runTyping,{signal:signal.signal});addEventListener('iwtxz-preview-visibility',event=>{paused=event.detail===false;runTyping();},{signal:signal.signal});reduced.addEventListener('change',runTyping,{signal:signal.signal});
    // Mutation observers run before painting. Resolve the first visible frame
    // synchronously, with animations disabled, rather than sliding into place.
    function onLayoutMutation(){
      const entered=document.body.classList.contains('is-entered');
      const pending=document.documentElement?.classList?.contains('iwtxz-profile-pending');
      if(!entered)entryPrepared=false;
      if(entered&&!pending&&!document.body.classList.contains('is-loading')&&!entryPrepared){
        entryPrepared=true;prepare();
      }else scheduleRender();
    }
    const observer=new MutationObserver(onLayoutMutation);observer.observe(document.body,{attributes:true,attributeFilter:['class'],childList:true});observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    function dispose(){
      if(disposed)return;disposed=true;document.body.classList.remove('iwtxz-layout-managed');resetDiscordMotion();stopTyping();signal.abort();observer.disconnect();resizeObserver?.disconnect();cancelAnimationFrame(raf);stopDrag(false);document.body.classList.remove('iwtxz-layout-editing','iwtxz-layout-overflow');spacer?.remove();
      for(const node of nodes.values()){const initial=originals.get(node);node.style.setProperty('translate',initial?.translate||'');node.classList.remove('iwtxz-layout-block','iwtxz-layout-draggable','is-layout-dragging','is-layout-selected');delete node.dataset.layoutBlock;delete node.dataset.layoutLabel;if(initial?.tabindex===null)node.removeAttribute('tabindex');else if(initial?.tabindex!==undefined)node.setAttribute('tabindex',initial.tabindex);}
      gridNode?.remove();guidesNode?.remove();document.title=`${baseTitle} | iwtxz`;
    }
    addEventListener('pagehide',event=>{if(event.persisted)stopTyping();else dispose();},{signal:signal.signal});addEventListener('pageshow',()=>{runTyping();scheduleRender();},{signal:signal.signal});
    return {apply(settings){
      if(disposed)return;
      const next=settings||{};if(drag&&next.owner!==site.owner)stopDrag(false);
      site=next;
      // A delayed editor echo must not replace coordinates during an active drag.
      if(!drag){positions=normalizePositions(site.objectPositions);modelVersion=Number(site.layoutVersion)>=2?2:1;}
      for(const element of document.querySelectorAll('.profile-description, main.panel .tagline, main.panel .tagline-text'))element.style.setProperty('font-size',`${clamp(site.descriptionSize,10,32,16)}px`);
      document.body.classList.add('iwtxz-layout-managed');
      applyTypewriter();refreshNodes();
    },prepare,setEditing,setGrid,align,reset(){positions={};modelVersion=2;renderPositions();publish();},dispose};
  }
  window.IwtxzProfileLayout=Object.freeze({create,normalizePositions,normalizeGrid,typewriterPhrases,keys});
})();
