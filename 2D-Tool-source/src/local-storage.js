// ======================= Offline 2D Tool backend =======================
// Stands in for the online database + sprite storage, keeping everything in this browser (IndexedDB).
// Same calls the Studio already makes: db.collection(c).doc(id).set/get/delete, onSnapshot, db.doc(p).acquire; assets.upload/delete; user.
(()=>{
  const CFG=window.__LOCAL||{},DBN=CFG.db||"rpg-studio-offline",store={},blobs={},urls={},subs={};let idb=null,memOnly=false;
  const K=(c,i)=>c+"\u0001"+i;
  const open=()=>new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains("docs"))d.createObjectStore("docs");if(!d.objectStoreNames.contains("blobs"))d.createObjectStore("blobs")};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  const all=(st)=>new Promise((res,rej)=>{const out=[];const tx=idb.transaction(st);const c=tx.objectStore(st).openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out.push([cur.key,cur.value]);cur.continue()}else res(out)};c.onerror=()=>rej(c.error)});
  const put=(st,k,v)=>memOnly?Promise.resolve():new Promise((res,rej)=>{const tx=idb.transaction(st,"readwrite");v===undefined?tx.objectStore(st).delete(k):tx.objectStore(st).put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)});
  // "changed since the last Zip / the last save to GitHub": kept beside the project as meta/changes
  const counts={zip:0,git:0},dirtySubs=[];let edits=0;
  const meta=(id,v)=>{if(v===undefined)return store.meta&&store.meta[id];(store.meta=store.meta||{})[id]=v;return put("docs",K("meta",id),v)};
  const touched=c=>{edits++;const m=meta("changes")||{};if(m.zip&&m.git)return dirtySubs.forEach(f=>f());meta("changes",{zip:true,git:true});dirtySubs.forEach(f=>f())};
  const isData=(c,i)=>c!=="meta"&&!(c==="settings"&&(i==="fileids"||i==="upgrade"));
  const api={cfg:CFG,meta,edits:()=>edits,isDirty:k=>!!(meta("changes")||{})[k],onDirty:f=>dirtySubs.push(f),
    clean:(k,at)=>{if(at!=null&&at!==edits)return;meta("changes",{...(meta("changes")||{}),[k]:false});dirtySubs.forEach(f=>f())},
    empty:()=>!Object.entries(store).some(([c,d])=>c!=="meta"&&Object.keys(d).length),
    // the whole project as it is now, in the shape FMT.toFiles wants
    project(){const collections={};for(const c in store)if(c!=="meta"&&!c.startsWith("data/users/"))collections[c]=store[c];const g=(store.settings||{}).game||{};
      return {collections,assets:blobs,saves:{...(store["data/users/local"]||{})},fileids:((store.settings||{}).fileids||{}).ids,name:g.projectName||CFG.name||""}},
    // replace everything in one go (before the app has started, or just before a reload)
    async replaceAll(P){const next={};for(const c in P.collections)next[c]={...P.collections[c]};if(P.saves&&Object.keys(P.saves).length)next["data/users/local"]={...P.saves};
      if(P.fileids&&Object.keys(P.fileids).length)(next.settings=next.settings||{}).fileids={ids:P.fileids};
      if(!memOnly)await new Promise((res,rej)=>{const tx=idb.transaction(["docs","blobs"],"readwrite"),D=tx.objectStore("docs"),B=tx.objectStore("blobs"),keep=store.meta||{};D.clear();B.clear();
        for(const i in keep)D.put(keep[i],K("meta",i));for(const c in next)for(const i in next[c])D.put(next[c][i],K(c,i));for(const k in P.assets)B.put(P.assets[k].blob,k);tx.oncomplete=()=>res();tx.onerror=tx.onabort=()=>rej(tx.error)});
      for(const c in store)if(c!=="meta")delete store[c];Object.assign(store,next);for(const k in blobs)delete blobs[k];for(const k in urls){URL.revokeObjectURL(urls[k]);delete urls[k]}for(const k in P.assets)blobs[k]=P.assets[k].blob}};
  window.__local=api;
  const ready=(async()=>{
    try{idb=await open();for(const [k,v] of await all("docs")){const [c,i]=String(k).split("\u0001");(store[c]=store[c]||{})[i]=v}for(const [k,v] of await all("blobs"))blobs[k]=v}
    catch(e){memOnly=true;console.warn("IndexedDB unavailable",e)}
    try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(_){}
    try{if(CFG.sync&&!memOnly)await CFG.sync(api)}catch(e){console.error(e)}
  })();
  window.__offlineBlobURL=id=>{if(!blobs[id])return "";return urls[id]||(urls[id]=URL.createObjectURL(blobs[id]))};
  const clone=d=>JSON.parse(JSON.stringify(d));
  const snap=c=>{const docs=Object.entries(store[c]||{}).map(([id,d])=>({id,exists:true,data:()=>clone(d)}));return {docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}};
  const pend=new Set();const fire=c=>{if(pend.has(c))return;pend.add(c);setTimeout(()=>{pend.delete(c);(subs[c]||[]).forEach(f=>f(snap(c)))},0)};
  const ref=(c,i)=>({
    set:async d=>{await ready;if(isData(c,i))touched(c);(store[c]=store[c]||{})[i]=clone(d);fire(c);await put("docs",K(c,i),clone(d))},
    delete:async()=>{await ready;if(isData(c,i))touched(c);if(store[c])delete store[c][i];fire(c);await put("docs",K(c,i),undefined)},
    get:async()=>{await ready;const d=store[c]&&store[c][i];return {exists:!!d,id:i,data:()=>d?clone(d):undefined}},
    acquire:async()=>({acquired:true}),release:async()=>{}});
  const db={doc:p=>{const j=p.lastIndexOf("/");return ref(p.slice(0,j),p.slice(j+1))},
    collection:c=>({doc:i=>ref(c,i),get:async()=>{await ready;return snap(c)},
      onSnapshot:(n,err)=>{(subs[c]=subs[c]||[]).push(n);ready.then(()=>n(snap(c)));return()=>{subs[c]=(subs[c]||[]).filter(f=>f!==n)}}})};
  const assets={upload:async f=>{await ready;const id="a_"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);const b=f instanceof Blob?f:new Blob([f]);blobs[id]=b;touched("blobs");await put("blobs",id,b);return {id,url:window.__offlineBlobURL(id)}},
    delete:async id=>{await ready;if(urls[id]){URL.revokeObjectURL(urls[id]);delete urls[id]}delete blobs[id];await put("blobs",id,undefined)},list:async()=>({assets:Object.keys(blobs).map(id=>({id}))})};
  const user={canEdit:async()=>true,isOwner:async()=>true,can:async()=>true,id:async()=>"local"};
  window.claude={use:async n=>{await ready;return n==="db"?db:n==="assets"?assets:n==="user"?user:null}};
  addEventListener("DOMContentLoaded",()=>{const s=document.getElementById("status");if(s&&!CFG.online)s.insertAdjacentHTML("beforebegin",'<span class="offbadge" title="Offline 2D Tool — the project is kept in this browser">OFFLINE</span>');
    ready.then(()=>setTimeout(()=>{const n=api.empty()?0:1;
      const S=window.__studio;if(!S)return;
      if(memOnly)S.status("This browser won't keep data for a file page — export before closing!",true);
      else if(!n&&!CFG.noStart)S.newProjectStart()},1200));
    ready.then(()=>{const s=document.getElementById("status");if(!s)return;const b=document.createElement("button");b.id="locChip";b.type="button";b.className="locchip";s.insertAdjacentElement("afterend",b);s.parentElement.classList.add("haschip");
      const draw=()=>{const k=CFG.sync?"git":"zip",d=api.isDirty(k);b.classList.toggle("dirty",d);b.textContent=CFG.sync?(d?"Save to GitHub":"Saved to GitHub"):(d?"Not in a Zip yet":"Zip up to date");b.title=CFG.sync?"Save, get the latest, or forget the key":"This project is only kept in this browser. Tap to save it as a Zip."};
      draw();api.onDirty(draw);b.onclick=()=>CFG.sync?window.__git.panel():document.getElementById("bExport").click()});
    if(navigator.locks)navigator.locks.request("2dtool:"+DBN,{ifAvailable:true},l=>{if(l)return new Promise(()=>{});const w=document.createElement("div");w.className="rbar";w.textContent="This project is already open in another tab. Close one of them, or they can overwrite each other's changes.";document.body.prepend(w)})});
})();
