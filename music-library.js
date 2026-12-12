(() => {
  "use strict";
  // Match a completed import only to the requested source or the server's
  // explicit job/track id. A different existing library row is never a fallback.
  function sameSource(a,b){
    if(typeof a!=="string"||typeof b!=="string")return false;
    const canonical=value=>window.IwtxzMusicServices?.source(value)?.url||value.trim();
    return canonical(a)===canonical(b);
  }
  function importedTrack(data,result,source,previousIds){
    const tracks=Array.isArray(data?.tracks)?data.tracks:[];
    const job=Array.isArray(data?.jobs)?data.jobs.find(item=>item.id===result.jobId):null;
    const id=result.trackId||(job?.state==="ready"&&job.track_id);
    if(id)return tracks.find(item=>item.id===id&&sameSource(item.source,source))||null;
    if(!result.jobId)return null;
    return tracks.find(item=>!previousIds.has(item.id)&&sameSource(item.source,source))||null;
  }
  function create({ onSelect, onAdd }) {
    const root = document.querySelector("#musicLibrary");
    if (!root) return null;
    const list = root.querySelector("[data-library-list]");
    const message = root.querySelector("[data-library-status]");
    const input = root.querySelector("[data-library-url]");
    const submit = root.querySelector("[data-library-import]");
    let version = 0, active = false, timer, controller, selected = "", importing = false;
    const configured = () => Boolean(window.IWTXZ_BACKEND_CONFIG?.musicApiUrl);
    const status = (text, failed = false) => { message.textContent = text; message.classList.toggle("error", failed); };
    const request = (path, body) => window.IwtxzBackend.request(`/api/builder/music/${path}`, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), signal: controller?.signal });
    function activate() {
      if (!configured()) throw new Error("Библиотека пока недоступна. Можно загрузить свой аудиофайл.");
      if (!active) { active = true; controller = new AbortController(); ++version; }
    }
    function render(data) {
      list.replaceChildren();
      for (const track of Array.isArray(data.tracks) ? data.tracks : []) {
        const row = document.createElement("li");
        const button = document.createElement("button"); button.type = "button"; button.className = "library-track";
        button.classList.toggle("selected", track.url === selected);
        const title = document.createElement("strong"); title.textContent = track.title;
        const hint = document.createElement("small");
        const duration = Number(track.duration); hint.textContent = duration > 0 ? `${Math.floor(duration/60)}:${String(Math.floor(duration%60)).padStart(2,"0")} · Выбрать` : "Выбрать трек";
        button.append(title,hint); button.addEventListener("click", () => { selected = track.url; onSelect(track); render(data); });
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "library-remove"; remove.textContent = "×"; remove.setAttribute("aria-label", `Убрать ${track.title} из списка`);
        remove.addEventListener("click", async () => {
          const current = version; remove.disabled = true;
          try { await request("remove",{id:track.id}); if(current===version)void refresh(); }
          catch(error) { if(current===version) { status(error.message,true); remove.disabled=false; } }
        });
        row.append(button);
        if(onAdd){const add=document.createElement("button");add.type="button";add.className="iwtxz-pl-button iwtxz-pl-library-add";add.textContent="+ В плейлист";add.title="Добавить в плейлист";add.setAttribute("aria-label","Добавить в плейлист: "+track.title);add.addEventListener("click",()=>onAdd(track));row.append(add);}
        row.append(remove); list.append(row);
      }
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];
      const running = jobs.find(job => ["queued","downloading"].includes(job.state));
      if (!importing) {
        if (running) status(running.state === "queued" ? "Трек в очереди…" : "Скачиваем аудио на сервер…");
        else if (!data.tracks?.length) status("Сохрани первый трек по ссылке или загрузи файл ниже.");
        else status(`${data.tracks.length} / 30 · Нажми «+ В плейлист» возле нужной песни`);
      }
      submit.disabled = importing || Boolean(running);
      clearTimeout(timer);
      if (running && !importing) timer = setTimeout(() => { if(active)void refresh(); }, 2500);
    }
    async function refresh() {
      if (!active) return;
      const current = version;
      try { const data=await request("library"); if (current===version&&active) render(data); }
      catch(error) { if (current===version&&active) { status(error.message,true); submit.disabled=false; } }
    }
    function pause(signal) {
      return new Promise((resolve,reject) => {
        const abort=()=>{clearTimeout(id);reject(new DOMException("Загрузка отменена", "AbortError"));};
        const id=setTimeout(()=>{signal.removeEventListener("abort",abort);resolve();},2500);
        signal.addEventListener("abort",abort,{once:true});
        if(signal.aborted)abort();
      });
    }
    async function importTrack(track, {onProgress} = {}) {
      activate();
      if (importing) throw new Error("Дождись загрузки предыдущего трека.");
      const source = (typeof track === "string" ? track : track?.url)?.trim();
      if (!source) throw new Error("Укажи ссылку на трек.");
      importing=true;submit.disabled=true;clearTimeout(timer);
      const current=version, signal=controller.signal;
      const report=text=>{status(text);onProgress?.(text);};
      report("Добавляем трек…");
      try {
        const before=await request("library");
        const previousIds=new Set((before.tracks||[]).map(item=>item.id));
        if(current!==version||signal.aborted)throw new DOMException("Загрузка отменена","AbortError");
        const result=await request("import",{url:source});
        if(!result.trackId&&!result.jobId)throw new Error("Сервер не подтвердил импорт.");
        const deadline=Date.now()+270000;
        while(current===version && !signal.aborted) {
          const data=await request("library");
          if(current!==version || signal.aborted)break;
          render(data);
          const downloaded=importedTrack(data,result,source,previousIds);
          if(downloaded) { render(data);report("Трек добавлен в библиотеку: "+downloaded.title);return downloaded; }
          const job=data.jobs?.find(item=>item.id===result.jobId);
          if(job?.state==="error")throw new Error(job.error||"Не удалось скачать трек.");
          if(Date.now()>=deadline)throw new Error("Загрузка ещё не завершена. Открой «Мою библиотеку» чуть позже.");
          report(job?.state==="queued" ? "Трек в очереди…" : "Скачиваем аудио на сервер…");
          await pause(signal);
        }
        throw new DOMException("Загрузка отменена", "AbortError");
      } catch(error) {
        if(current===version && error.name!=="AbortError")status(error.message,true);
        throw error;
      } finally {
        if(current===version) { importing=false;submit.disabled=false; }
      }
    }
    submit.addEventListener("click", async () => {
      const url=input.value.trim(); if (!url) { input.focus(); return; }
      try { const track=await importTrack(url);input.value="";status("Добавлен: "+track.title+". Нажми «+ В плейлист», чтобы включить его в очередь."); }
      catch(error) { if(error.name!=="AbortError")status(error.message,true); }
    });
    input.addEventListener("keydown",event=>{ if(event.key==="Enter") { event.preventDefault(); if(!submit.disabled)submit.click(); } });
    return {
      importTrack,
      open(url) {
        selected=url||"";
        try {activate();void refresh();}
        catch(error) {status(error.message);input.disabled=true;submit.disabled=true;}
      },
      reset() { active=false; ++version; controller?.abort(); clearTimeout(timer); list.replaceChildren();importing=false;submit.disabled=false;status(""); },
      async remember(url,title) {
        if(!configured())return;
        activate();const current=version;
        try { await request("remember",{url,title}); if(current===version)void refresh(); }
        catch(error) { if(current===version)status(`Файл загружен. ${error.message}`,true); }
      }
    };
  }
  window.IwtxzMusicLibrary=Object.freeze({create,importedTrack});
})();
