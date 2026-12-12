(() => {
  "use strict";
  const LIMIT=30;
  function cleanUrl(value){
    if(typeof value!=="string"||!value.trim()||value.length>2048)return "";
    const raw=value.trim();
    if(/^\/?(?:sound|img)\/[a-z0-9_./-]+(?:\?[a-z0-9_=&.-]*)?$/i.test(raw)&&!raw.split(/[/?]/).includes(".."))return raw;
    if(/^\/api\/builder\/assets\/file\/[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(raw))return raw;
    try{const u=new URL(raw);if(u.protocol==="https:"&&!u.username&&!u.password)return raw;}catch{}
    return "";
  }
  function normalize(value){
    const rows=[],seen=new Set();
    for(const entry of Array.isArray(value)?value:[]){
      const url=cleanUrl(entry?.url);
      if(!url||seen.has(url)||window.IwtxzMusicServices?.source(url))continue;
      seen.add(url);
      rows.push({url,title:typeof entry.title==="string"?entry.title.trim().slice(0,100)||"Трек":"Трек",cover:cleanUrl(entry.cover)});
      if(rows.length===LIMIT)break;
    }
    return rows;
  }
  function move(rows,from,to){
    const next=rows.slice();
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=next.length||to>=next.length||from===to)return next;
    next.splice(to,0,next.splice(from,1)[0]);return next;
  }
  function nextIndex(index,length,direction,repeat){
    if(!length)return -1;
    const target=index+direction;
    return target>=0&&target<length?target:repeat?(target+length)%length:-1;
  }
  function el(tag,cls,value){
    const node=document.createElement(tag);if(cls)node.className=cls;if(value!==undefined)node.textContent=value;return node;
  }
  function button(label,title,action){
    const b=el("button","iwtxz-pl-button",label);b.type="button";b.title=title;b.setAttribute("aria-label",title);b.addEventListener("click",action);return b;
  }
  function art(track){
    const node=el("span","iwtxz-pl-art","♪");
    if(track.cover){const img=el("img");img.alt="";img.loading="lazy";img.src=track.cover;img.addEventListener("error",()=>img.remove(),{once:true});node.append(img);}
    return node;
  }
  function createEditor({getTracks,getCurrent,onChange,onMessage}){
    const library=document.getElementById("musicLibrary");if(!library)return null;
    const root=el("section","iwtxz-pl-editor"),head=el("div","iwtxz-pl-head"),meta=el("div");
    meta.append(el("small","iwtxz-pl-kicker","МУЗЫКА ПРОФИЛЯ"),el("h3","","Плейлист"));
    const count=el("span","iwtxz-pl-count");head.append(meta,count);
    const hint=el("p","iwtxz-pl-hint","Первый трек играет при входе. Добавляй музыку из библиотеки или текущий трек, меняй порядок стрелками или перетаскиванием.");
    const addCurrent=button("+ Текущий трек","Добавить текущий трек в плейлист",()=>add(getCurrent()));
    addCurrent.classList.add("iwtxz-pl-primary");
    const list=el("ol","iwtxz-pl-list"),message=el("p","iwtxz-pl-message");message.setAttribute("role","status");
    root.append(head,hint,addCurrent,list,message);library.before(root);
    let drag=-1;
    const notify=value=>{message.textContent=value;onMessage?.(value);};
    function commit(rows){onChange(normalize(rows));render();}
    function add(track){
      const entry=normalize([track])[0],rows=normalize(getTracks());
      if(!entry){notify("Выбери или загрузи аудиофайл. Встроенный плеер сервиса нельзя добавить в очередь.");return;}
      if(rows.some(item=>item.url===entry.url)){notify("Этот трек уже в плейлисте.");return;}
      if(rows.length>=LIMIT){notify("Плейлист вмещает до 30 треков.");return;}
      commit([...rows,entry]);notify("Трек добавлен. Сохрани или примени изменения.");
    }
    function render(){
      const rows=normalize(getTracks());count.textContent=rows.length+" / "+LIMIT;list.replaceChildren();
      if(!rows.length){list.append(el("li","iwtxz-pl-empty","Пока пусто · обычный режим одного трека"));return;}
      rows.forEach((track,index)=>{
        const row=el("li","iwtxz-pl-row");row.draggable=true;row.dataset.index=String(index);
        const grip=el("span","iwtxz-pl-grip","⠿");grip.setAttribute("aria-hidden","true");
        const number=el("span","iwtxz-pl-number",String(index+1).padStart(2,"0"));
        const title=el("div","iwtxz-pl-track-name");title.append(el("strong","",track.title),el("small","",index===0?"Играет первым":"Трек "+(index+1)));
        const controls=el("div","iwtxz-pl-actions");
        const up=button("↑","Переместить выше: "+track.title,()=>commit(move(rows,index,index-1)));up.disabled=index===0;
        const down=button("↓","Переместить ниже: "+track.title,()=>commit(move(rows,index,index+1)));down.disabled=index===rows.length-1;
        const remove=button("×","Убрать из плейлиста: "+track.title,()=>commit(rows.filter((_,i)=>i!==index)));
        controls.append(up,down,remove);row.append(grip,number,art(track),title,controls);
        row.addEventListener("dragstart",e=>{drag=index;e.dataTransfer?.setData("text/plain",String(index));row.classList.add("is-dragging");});
        row.addEventListener("dragover",e=>{if(drag>=0){e.preventDefault();row.classList.add("is-drop-target");}});
        row.addEventListener("dragleave",()=>row.classList.remove("is-drop-target"));
        row.addEventListener("drop",e=>{e.preventDefault();if(drag>=0)commit(move(rows,drag,index));drag=-1;});
        row.addEventListener("dragend",()=>{drag=-1;row.classList.remove("is-dragging");root.querySelectorAll(".is-drop-target").forEach(n=>n.classList.remove("is-drop-target"));});
        list.append(row);
      });
    }
    render();
    return {add,render,reset(){message.textContent="";render();}};
  }
  function createPlayback({root,audio,onSelect,canPlay=()=>true}){
    if(!root||!audio)return null;
    let tracks=[],index=0,repeat=true,key="",owner="";
    const bar=el("div","iwtxz-pl-controls");bar.hidden=true;
    const previous=button("","Предыдущий трек",()=>step(-1,true));
    const next=button("","Следующий трек",()=>step(1,true));
    function setIcon(b,d){
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
      const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",d);svg.append(path);b.append(svg);
    }
    setIcon(previous,"M6 5h2v14H6zm12 0L8 12l10 7Z");setIcon(next,"M16 5h2v14h-2zM6 5l10 7-10 7Z");
    const details=el("details","iwtxz-pl-menu"),summary=el("summary","iwtxz-pl-summary"),counter=el("span","iwtxz-pl-counter");
    const list=el("div","iwtxz-pl-queue");list.setAttribute("role","group");list.setAttribute("aria-label","Треки плейлиста");
    summary.append(el("span","","Плейлист"),counter);details.append(summary,list);bar.append(previous,details,next);root.append(bar);
    function render(rebuild=false){
      const active=tracks.length>0;
      bar.hidden=!active;root.classList.toggle("iwtxz-playlist-enabled",active);
      if(!active){details.open=false;list.replaceChildren();return;}
      counter.textContent=(index+1)+" / "+tracks.length;
      previous.disabled=tracks.length<2||nextIndex(index,tracks.length,-1,repeat)<0;
      next.disabled=tracks.length<2||nextIndex(index,tracks.length,1,repeat)<0;
      if(rebuild){
        list.replaceChildren();
        tracks.forEach((track,i)=>{
          const row=button("","Включить "+track.title,()=>{select(i,true);details.open=false;});
          row.classList.add("iwtxz-pl-queue-row");
          row.append(el("span","iwtxz-pl-number",String(i+1).padStart(2,"0")),art(track),el("span","iwtxz-pl-queue-title",track.title),el("span","iwtxz-pl-playing","▶"));
          list.append(row);
        });
      }
      Array.from(list.children).forEach((row,i)=>row.setAttribute("aria-current",String(i===index)));
    }
    function select(i,play){
      if(i<0||i>=tracks.length||!canPlay())return false;
      index=i;render();onSelect(tracks[index],play);return true;
    }
    function step(direction,play){
      if(tracks.length<2)return false;
      return select(nextIndex(index,tracks.length,direction,repeat),play);
    }
    audio.addEventListener("ended",()=>{if(tracks.length>1)step(1,true);});
    document.addEventListener("pointerdown",e=>{if(details.open&&!details.contains(e.target))details.open=false;});
    details.addEventListener("keydown",e=>{if(e.key==="Escape"){details.open=false;summary.focus();}});
    return {
      configure(site){
        const incoming=normalize(site.musicPlaylist),nextKey=JSON.stringify(incoming),nextOwner=String(site.owner||"");
        repeat=site.musicLoop!==false;
        const changed=nextKey!==key||nextOwner!==owner;
        if(changed){tracks=incoming;key=nextKey;owner=nextOwner;index=0;}
        render(changed);return tracks[index]||null;
      },
      count:()=>tracks.length,
      active:()=>tracks[index]||null,
      step
    };
  }
  window.IwtxzMusicPlaylist=Object.freeze({normalize,move,nextIndex,createEditor,createPlayback});
})();
