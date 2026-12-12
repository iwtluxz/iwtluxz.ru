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
  function rename(rows,url,value){
    const title=typeof value==="string"?value.trim().slice(0,100):"";
    if(!title)return rows;
    return rows.map(track=>track.url===url?{...track,title}:track);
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
  function createEditor({getTracks,getCurrent,onChange,onMessage,onUpload}){
    const library=document.getElementById("musicLibrary");if(!library)return null;
    const root=el("section","iwtxz-pl-editor"),head=el("div","iwtxz-pl-head"),meta=el("div");
    meta.append(el("small","iwtxz-pl-kicker","МУЗЫКА ПРОФИЛЯ"),el("h3","","Плейлист"));
    const count=el("span","iwtxz-pl-count");head.append(meta,count);
    const hint=el("p","iwtxz-pl-hint","Первый трек играет при входе. Добавляй музыку из библиотеки или текущий трек, меняй порядок стрелками или перетаскиванием.");
    const addCurrent=button("+ Текущий трек","Добавить текущий трек в плейлист",()=>add(getCurrent()));
    addCurrent.classList.add("iwtxz-pl-primary");
    const list=el("ol","iwtxz-pl-list"),message=el("p","iwtxz-pl-message");message.setAttribute("role","status");
    const tools=el("div","iwtxz-pl-tools");
    tools.append(addCurrent);
    if(onUpload){
      const file=el("input");file.type="file";file.hidden=true;
      file.accept=document.getElementById("musicFile")?.accept||".mp3,.ogg,.wav,.m4a,.webm";
      const upload=button("Загрузить файл","Загрузить аудиофайл в плейлист",()=>{
        if(normalize(getTracks()).length>=LIMIT){notify("Плейлист вмещает до 30 треков.");return;}
        file.click();
      });
      upload.classList.add("iwtxz-pl-primary");
      file.addEventListener("change",async()=>{if(!file.files?.length)return;upload.disabled=true;try{await onUpload(file);}finally{upload.disabled=false;file.value="";}});
      tools.append(upload,file);
    }
    root.append(head,hint,tools,list,message);library.before(root);
    let drag=-1,editingUrl="";
    function focusRename(url){
      Array.from(list.children).find(row=>row.dataset.trackUrl===url)?.querySelector(".iwtxz-pl-rename")?.focus();
    }
    function finishRename(url,value){
      if(!value.trim())return false;
      editingUrl="";
      commit(rename(normalize(getTracks()),url,value));
      focusRename(url);notify("Название изменено. Сохрани или примени изменения.");return true;
    }
    const notify=value=>{message.textContent=value;onMessage?.(value);};
    function commit(rows){onChange(normalize(rows));render();}
    function add(track){
      const entry=normalize([track])[0],rows=normalize(getTracks());
      if(!entry){notify("Выбери или загрузи аудиофайл. Встроенный плеер сервиса нельзя добавить в очередь.");return false;}
      if(rows.some(item=>item.url===entry.url)){notify("Этот трек уже в плейлисте.");return false;}
      if(rows.length>=LIMIT){notify("Плейлист вмещает до 30 треков.");return false;}
      commit([...rows,entry]);notify("Трек добавлен. Сохрани или примени изменения.");return true;
    }
    function render(){
      const rows=normalize(getTracks());count.textContent=rows.length+" / "+LIMIT;list.replaceChildren();
      if(!rows.length){list.append(el("li","iwtxz-pl-empty","Пока пусто · обычный режим одного трека"));return;}
      rows.forEach((track,index)=>{
        const row=el("li","iwtxz-pl-row");const editing=editingUrl===track.url;
        row.draggable=!editing;row.dataset.index=String(index);row.dataset.trackUrl=track.url;row.classList.toggle("is-renaming",editing);
        const grip=el("span","iwtxz-pl-grip","⠿");grip.setAttribute("aria-hidden","true");
        const number=el("span","iwtxz-pl-number",String(index+1).padStart(2,"0"));
        const title=el("div","iwtxz-pl-track-name");title.append(el("strong","",track.title),el("small","",index===0?"Играет первым":"Трек "+(index+1)));
        const controls=el("div","iwtxz-pl-actions");
        const up=button("↑","Переместить выше: "+track.title,()=>commit(move(rows,index,index-1)));up.disabled=index===0;
        const down=button("↓","Переместить ниже: "+track.title,()=>commit(move(rows,index,index+1)));down.disabled=index===rows.length-1;
        const remove=button("×","Убрать из плейлиста: "+track.title,()=>commit(rows.filter((_,i)=>i!==index)));
        const edit=button("","Изменить название: "+track.title,()=>{
          editingUrl=track.url;render();
          const field=Array.from(list.children).find(item=>item.dataset.trackUrl===track.url)?.querySelector(".iwtxz-pl-title-input");
          field?.focus();field?.select();
        });
        edit.classList.add("iwtxz-pl-rename");
        const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
        svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.7");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");
        const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d","m15 5 4 4M4 20l4.8-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z");svg.append(path);edit.append(svg);
        edit.disabled=editing;
        controls.append(edit,up,down,remove);row.append(grip,number,art(track),title,controls);
        if(editing){
          const editor=el("div","iwtxz-pl-title-editor");
          const input=el("input","iwtxz-pl-title-input");input.type="text";input.maxLength=100;input.value=track.title;input.setAttribute("aria-label","Новое название трека");input.autocomplete="off";input.draggable=false;
          const cancel=()=>{editingUrl="";render();focusRename(track.url);};
          const save=()=>{if(!finishRename(track.url,input.value)){input.setAttribute("aria-invalid","true");input.focus();notify("Введи название трека.");}};
          const confirm=button("✓","Сохранить название",save),close=button("×","Отменить переименование",cancel);
          confirm.classList.add("iwtxz-pl-rename-save");
          input.addEventListener("input",event=>{event.stopPropagation();input.removeAttribute("aria-invalid");});
          input.addEventListener("change",event=>event.stopPropagation());
          input.addEventListener("keydown",event=>{
            if(event.key==="Enter"&&!event.isComposing){event.preventDefault();event.stopPropagation();save();}
            else if(event.key==="Escape"){event.preventDefault();event.stopPropagation();cancel();}
          });
          editor.append(input,confirm,close);row.append(editor);
        }
        row.addEventListener("dragstart",e=>{if(editing){e.preventDefault();return;}drag=index;e.dataTransfer?.setData("text/plain",String(index));row.classList.add("is-dragging");});
        row.addEventListener("dragover",e=>{if(drag>=0){e.preventDefault();row.classList.add("is-drop-target");}});
        row.addEventListener("dragleave",()=>row.classList.remove("is-drop-target"));
        row.addEventListener("drop",e=>{e.preventDefault();if(drag>=0)commit(move(rows,drag,index));drag=-1;});
        row.addEventListener("dragend",()=>{drag=-1;row.classList.remove("is-dragging");root.querySelectorAll(".is-drop-target").forEach(n=>n.classList.remove("is-drop-target"));});
        list.append(row);
      });
    }
    render();
    return {add,render,reset(){editingUrl="";message.textContent="";render();}};
  }
  function createPlayback({root,audio,onSelect,canPlay=()=>true}){
    if(!root||!audio)return null;
    let tracks=[],index=0,repeat=true,key="",owner="";
    // Reuse the existing previous/next buttons. Do not mount a public queue.
    const previous=root.querySelector(".music-previous, .track-card-action-prev");
    const next=root.querySelector(".music-next, .track-card-action-next");
    function render(){
      const multiple=tracks.length>1;
      root.classList.toggle("iwtxz-playlist-enabled",multiple);
      if(previous){
        previous.disabled=!multiple||nextIndex(index,tracks.length,-1,repeat)<0;
        previous.title=multiple?"Предыдущий трек":"В плеере один трек";
        previous.setAttribute("aria-label","Предыдущий трек");
      }
      if(next){
        next.disabled=!multiple||nextIndex(index,tracks.length,1,repeat)<0;
        next.title=multiple?"Следующий трек":"В плеере один трек";
        next.setAttribute("aria-label","Следующий трек");
      }
    }
    previous?.addEventListener("click",()=>step(-1,true));
    next?.addEventListener("click",()=>step(1,true));
    function select(i,play){
      if(i<0||i>=tracks.length||!canPlay())return false;
      index=i;onSelect(tracks[index],play);render();return true;
    }
    function step(direction,play){
      if(tracks.length<2)return false;
      return select(nextIndex(index,tracks.length,direction,repeat),play);
    }
    audio.addEventListener("ended",()=>{if(tracks.length>1)step(1,true);});

    return {
      configure(site){
        const incoming=normalize(site.musicPlaylist),nextKey=JSON.stringify(incoming.map(track=>track.url)),nextOwner=String(site.owner||"");
        repeat=site.musicLoop!==false;
        const changed=nextKey!==key||nextOwner!==owner;
        if(changed){key=nextKey;owner=nextOwner;index=0;}
        tracks=incoming;
        render();return tracks[index]||null;
      },
      count:()=>tracks.length,
      active:()=>tracks[index]||null,
      step,sync:render
    };
  }
  window.IwtxzMusicPlaylist=Object.freeze({normalize,move,rename,nextIndex,createEditor,createPlayback});
})();
