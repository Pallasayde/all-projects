
// ======================= Project files: export / import (2026-12-02) =======================
// A project file is JSON: {format:"rpg-studio-project", version:1, exported, collections:{coll:{id:doc}}, assets:{assetId:{type,data(base64 data: URL)}}, saves:{slot1..3}}
// Everything in the shared content (every collection), every sprite image, and the exporting person's own save slots.
// Importing REPLACES the project: docs not in the file are deleted, sprites get re-uploaded, save slots are replaced.
const PROJECT_FORMAT="rpg-studio-project";
const blobToDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
// decode a data: URL by hand — the online page's security rules block fetch() of data: URLs
const dataURLToBlob=async u=>{const m=/^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(u));if(!m)throw new Error("bad image data");
  const type=m[1]||"application/octet-stream";if(!m[2])return new Blob([decodeURIComponent(m[3])],{type});
  const bin=atob(m[3]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type})};
async function saveFile(filename,data){                 // online: the downloads capability; offline: a normal browser download
  let dl=null;try{dl=window.claude&&await claude.use("downloads")}catch(_){}
  if(dl){try{await dl.save({filename,data});return true}catch(e){if(e&&e.code==="declined")return false;if(e&&e.code==="host_unavailable"){notifyEd("This app can't save files — open 2D Tool in a browser or on a computer to export.");return false}throw e}}
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return true}
const stamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`};
let projectBusy=false;
async function buildProjectFiles(){                    // → {files, fileids, count} in the project format (format.js)
  const collections={};for(const c of COLLS)collections[c]=structuredClone(C[c]||{});
  collections.settings.world=worldDoc();                  // always written out in full (size + any base terrain)
  const A={},ids=[...new Set(Object.values(C.sprites||{}).map(s=>s.assetId).filter(Boolean))];let k=0;const missing=[];
  const get=async()=>{while(ids.length){const a=ids.shift();if(++k%20===0)status(`Packing sprites… ${k}`);try{const r=await fetch(blobURL(a));if(!r.ok)throw new Error(r.status);const b=await r.blob();A[a]=b.type?b:new Blob([b],{type:"image/png"})}catch(e){missing.push(a);console.warn("sprite file missing",a,e)}}};
  await Promise.all([get(),get(),get(),get()]);
  const saves={};try{const ref=await slotsRef();if(ref)for(let i=1;i<=SLOTS;i++){const s=await ref.doc("slot"+i).get();if(s.exists)saves["slot"+i]=s.data()}}catch(_){}
  const name=projectName(),out=FMT.toFiles({collections,assets:A,saves,fileids:(C.settings.fileids||{}).ids,name});
  return {...out,name,missing,images:Object.keys(A).length,saves:Object.keys(saves).length}}
const projectName=()=>String(settings().projectName||(window.__LOCAL&&window.__LOCAL.name)||"My game").trim()||"My game";
// remember which file name each entry got, so its file keeps that name after a rename
async function keepFileIds(ids){if(!canEdit||!db||JSON.stringify((C.settings.fileids||{}).ids||{})===JSON.stringify(ids))return;try{await db.collection("settings").doc("fileids").set({ids})}catch(e){console.warn(e)}}
async function exportProject(tag=""){
  if(projectBusy)return false;projectBusy=true;const L=window.__local,at=L&&L.edits();
  try{const f=await buildProjectFiles();
    if(f.missing.length&&!await askConfirm(`${f.missing.length} sprite picture${f.missing.length===1?"":"s"} couldn't be read, so the Zip would be missing ${f.missing.length===1?"it":"them"}. Save it anyway?`,"Save anyway"))return false;
    await keepFileIds(f.fileids);const z=await FMT.zip(f.files,(n,t)=>status(`Zipping… ${n}/${t}`));
    const ok=await saveFile(`${FMT.slugify(f.name)}${tag}_${stamp()}.zip`,z);
    if(ok&&L&&!f.missing.length)L.clean("zip",at);
    status(ok?`Zip saved — ${Object.keys(f.files).length} files, ${f.images} sprite images, ${f.saves} save slot(s)`:"Export cancelled");return ok}
  catch(e){console.error(e);status("Export failed: "+(e&&e.message||e),true);return false}
  finally{projectBusy=false}}
// Confirm a big change, with an optional backup download (ticked or not as you left it last time).
// Resolves true to go ahead (after saving the backup if ticked), false to cancel.
async function confirmWithBackup(text,yes,tag){
  let want=true;try{want=localStorage.getItem("rpgstudio.backupFirst")!=="0"}catch(_){}
  const r=await new Promise(res=>{const m=$("modal");
    $("modalIn").innerHTML=`<p style="margin:4px 0 12px">${esc(text)}</p><label style="display:flex;gap:8px;align-items:center;margin:0 0 14px"><input type="checkbox" id="mBk" ${want?"checked":""}> Save a backup project file first</label><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">${esc(yes)}</button></div>`;
    m.hidden=false;const done=v=>{m.hidden=true;res(v)};$("mNo").onclick=()=>done(null);$("mYes").onclick=()=>done({backup:$("mBk").checked});$("mYes").focus()});
  if(!r)return false;try{localStorage.setItem("rpgstudio.backupFirst",r.backup?"1":"0")}catch(_){}
  if(r.backup&&!await exportProject(tag))return await askConfirm("The backup wasn't saved. Go ahead anyway?","Go ahead");
  return true}
function pickProjectFile(){return new Promise(res=>{const i=document.createElement("input");i.type="file";i.accept=".zip,application/zip,application/x-zip-compressed,application/octet-stream,.json,application/json";i.onchange=()=>res(i.files[0]||null);i.click()})}
function normalizeProject(P0){
  if(!P0||P0.format!==PROJECT_FORMAT&&P0.format!==FMT.FORMAT||!P0.collections)return null;
  P0.collections.settings=P0.collections.settings||{};
  let note="";if(!P0.collections.settings.world&&P0.world)P0.collections.settings.world=P0.world;
  if(!P0.collections.settings.world){   // files from before world settings (2 Dec 2026, morning): the online game's world
    if(BUILTIN_G)P0.collections.settings.world={w:BUILTIN_G[0].length,h:BUILTIN_G.length,sub:32,base:{grid:BUILTIN_G.slice(),routes:BUILTIN_O.slice()}};
    else{P0.collections.settings.world={w:31,h:32,sub:32,base:null};note=" This file is from before project files carried the world, so its base terrain (default routes and towns) isn't in it — export it again from the online 2D Tool to bring that too."}}
  return note}
function projectSummary(P0){const W0=P0.collections.settings.world,n=Object.values(P0.collections).reduce((a,c)=>a+Object.keys(c||{}).length,0);
  return {n,text:`World ${W0.w}×${W0.h} cells of ${W0.sub}×${W0.sub} tiles${W0.base?" with base terrain":""}; ${n} entries, ${Object.keys(P0.assets||{}).length} sprite images, ${Object.keys(P0.saves||{}).length} save slot(s), exported ${P0.exported?new Date(P0.exported).toLocaleString():""}`.replace(/, exported $/,"")}}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Writes the project in, replacing what's here. Slow and steady (2 at a time, patient retries) and resumable:
// anything already matching is skipped, so running it again after an interruption just finishes the job.
async function applyProject(P0,label){
  if(window.__local)return applyLocal(P0,label);
  projectBusy=true;const oldAssets=new Set(Object.values(C.sprites||{}).map(s=>s.assetId).filter(Boolean));const {n}=projectSummary(P0);
  try{
    const map={},al=Object.entries(P0.assets||{});let k=0;
    for(const [old,a] of al){status(`Importing sprites… ${++k}/${al.length}`);
      const reuse=Object.values(C.sprites||{}).find(sp=>sp.importedFrom===old&&sp.assetId);if(reuse){map[old]=reuse.assetId;continue}
      const b=a.blob||await dataURLToBlob(a.data);const r=await assets.upload(new File([b],"sprite."+((a.type||"image/png").split("/")[1]||"png"),{type:a.type||"image/png"}));map[old]=r.id}
    const jobs=[];
    for(const coll of COLLS){const want=P0.collections[coll]||{},have=C[coll]||{};
      for(const id in want){const d=structuredClone(want[id]);if(coll==="sprites"&&d.assetId&&map[d.assetId]){d.importedFrom=d.assetId;d.assetId=map[d.assetId]}
        if(have[id]&&same(have[id],d))continue;jobs.push(()=>db.collection(coll).doc(id).set(d))}
      for(const id in have)if(!(id in want))jobs.push(()=>db.collection(coll).doc(id).delete())}
    const ref=await slotsRef();
    if(ref&&!P0.keepSaves)for(let i=1;i<=SLOTS;i++){const s=(P0.saves||{})["slot"+i];jobs.push(()=>s?ref.doc("slot"+i).set(s):ref.doc("slot"+i).delete().catch(()=>{}))}
    const total=jobs.length;let done=0;
    const next=async()=>{while(jobs.length){const j=jobs.shift();for(let t=0;;t++){try{await j();break}catch(e){if(t>=7)throw e;status(`Waiting to retry (${e&&(e.code||e.message)||"error"})…`);await sleep(Math.min(20000,1000*2**t))}}status(`Importing… ${++done}/${total}`)}};
    await Promise.all([next(),next()]);
    const keep=new Set(Object.values(map));for(const a of oldAssets)if(!keep.has(a)){try{await assets.delete(a)}catch(_){}}
    if(window.__local&&P0.fileids)window.__local.clean("zip");
    closeDraft&&dId&&closeDraft();menuSlots=null;
    setTimeout(()=>{try{const s0=startPos();placePlayer(s0.x,s0.y,s0.m);lastWorld=null}catch(_){}},400);   // start the imported game at its start position
    status(`Imported ${label} — ${n} entries`);notifyEd("Project imported. Restart a play-through (or load a save) to see it from the start.");return true
  }catch(e){console.error(e);const m="Import stopped partway ("+(e&&(e.code||e.message)||e)+"). Run it again — it picks up where it stopped.";status(m,true);notifyEd(m);return false}
  finally{projectBusy=false}}
// Kept in this browser: swap the whole project in one step, then start again from it.
async function applyLocal(P0,label){
  projectBusy=true;const L=window.__local;
  try{status("Importing…");const A={};for(const k in P0.assets||{}){const a=P0.assets[k];A[k]={blob:a.blob||await dataURLToBlob(a.data)}}
    const collections={};for(const c of COLLS)collections[c]=P0.collections[c]||{};
    clearTimeout(paintTimer);pendingPaint.clear();
    await L.replaceAll({collections,assets:A,saves:P0.keepSaves?L.project().saves:P0.saves,fileids:P0.fileids});await L.meta("changes",{zip:!P0.fileids,git:true});
    try{sessionStorage.setItem("2dtool.note",`Imported ${label} — ${projectSummary(P0).n} entries`)}catch(_){}
    location.reload();return true}
  catch(e){console.error(e);status("Import failed, so nothing was changed: "+(e&&e.message||e),true);projectBusy=false;return false}}
async function importProject(){
  if(projectBusy)return;if(!canEdit||!db){notifyEd("Importing needs edit access.");return}
  const file=await pickProjectFile();if(!file)return;let P0;
  const zipped=await file.slice(0,2).text()==="PK";
  try{P0=zipped?await FMT.fromFiles(await FMT.unzip(file)):JSON.parse(await file.text())}catch(e){console.error(e);notifyEd(zipped?`That Zip can't be opened: ${e.message}.`:"That file isn't a project file (it's neither a Zip nor JSON).",4500);return}
  const note=normalizeProject(P0);if(note==null){notifyEd("That file isn't a 2D Tool project file.");return}
  if(!await confirmWithBackup(`Replace this whole project with “${file.name}”? (${projectSummary(P0).text}.) Everything here that isn't in the file will be deleted.${note}`,"Import","_backup-before-import"))return;
  if(P0.fileids){P0.collections.settings=P0.collections.settings||{};P0.collections.settings.fileids={ids:P0.fileids}}
  await applyProject(P0,`“${file.name}”`)}
// ---- one-time restore: a backup placed beside the page as restore.json (offered to editors in a banner) ----
async function checkRestore(){
  if(window.__offlineBlobURL||!canEdit||!db)return;let P0;
  try{const r=await fetch("restore.json",{cache:"no-store"});if(!r.ok)return;P0=await r.json()}catch(_){return}
  if(normalizeProject(P0)==null)return;const key="rpgstudio.restoreDone."+(P0.exported||"");try{if(localStorage.getItem(key))return}catch(_){}
  const bar=document.createElement("div");bar.className="rbar";bar.setAttribute("role","alert");
  bar.innerHTML=`<span><b>Backup ready to restore:</b> your project as it was at ${esc(new Date(P0.exported).toLocaleString())} (${esc(projectSummary(P0).text)}).</span><button type="button" class="pri" id="rGo">Restore it</button><button type="button" id="rNo">Not now</button>`;
  document.body.prepend(bar);
  $("rNo").onclick=()=>bar.remove();
  $("rGo").onclick=async()=>{if(projectBusy)return;
    if(!await confirmWithBackup(`Restore your project from ${new Date(P0.exported).toLocaleString()}? What's in 2D Tool now is replaced. This can take a few minutes — keep this page open. If it stops, tap Restore again and it carries on.`,"Restore","_backup-before-restore"))return;
    bar.querySelector("span").innerHTML="<b>Restoring…</b> keep this page open.";
    const ok=await applyProject(P0,"the backup");
    if(ok){try{localStorage.setItem(key,"1")}catch(_){}bar.remove()}else bar.querySelector("span").innerHTML="<b>The restore stopped partway.</b> Tap Restore it again — it carries on from where it stopped."}}
// ---- world size (Edit → Settings) ----
function askWorld(title,cur,extra=""){return new Promise(res=>{const m=$("modal"),ni=(id,v,min,max,lab)=>`<label style="display:flex;flex-direction:column;gap:4px;font-size:13px">${lab}<input id="${id}" type="number" min="${min}" max="${max}" value="${v}" style="width:110px;min-height:44px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:inherit;padding:0 10px;font-size:16px"></label>`;
  $("modalIn").innerHTML=`<p style="margin:4px 0 10px"><b>${esc(title)}</b></p><div style="display:flex;gap:10px;flex-wrap:wrap">${ni("wW",cur.w,1,200,"Cells across")}${ni("wH",cur.h,1,200,"Cells down")}${ni("wS",cur.sub,4,128,"Tiles per cell side")}</div><p class="muted" id="wInfo" style="font-size:12px;margin:8px 0 0"></p>${extra}<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">OK</button></div>`;
  const val=()=>({w:Math.round(+$("wW").value),h:Math.round(+$("wH").value),sub:Math.round(+$("wS").value)}),info=()=>{const v=val();$("wInfo").textContent=v.w>0&&v.h>0&&v.sub>=4?`${v.w*v.sub} × ${v.h*v.sub} tiles in all (each cell ${v.sub}×${v.sub}).`:"Cells: 1–200 · tiles per cell side: 4–128."};
  m.hidden=false;info();["wW","wH","wS"].forEach(id=>$(id).oninput=info);const done=v=>{m.hidden=true;res(v)};$("mNo").onclick=()=>done(null);
  $("mYes").onclick=()=>{const v=val();if(!(v.w>=1&&v.w<=200&&v.h>=1&&v.h<=200&&v.sub>=4&&v.sub<=128))return info();done(v)};const x=$("mImp");if(x)x.onclick=()=>done("import");$("wW").focus()})}
const LAYER_COLLS=["tiles","spawns","trigs","placemap","tdeco","tover"];
async function changeWorldSize(){
  if(!canEdit||!db)return;
  if(window.__offlineBlobURL&&!C.settings.world&&!Object.values(C).some(c=>Object.keys(c).length)){const v=await askWorld("New project — how big is the world?",{w:AW,h:AH,sub:SUB},NEWPROJ_HELP);if(v&&v!=="import")await createProject(v);return}const v=await askWorld("World size",{w:AW,h:AH,sub:SUB});if(!v||v==="import")return;
  if(v.w===AW&&v.h===AH&&v.sub===SUB)return;
  const lost=[];if(v.w<AW||v.h<AH)lost.push("anything painted or placed in cells beyond the new edge stays saved but can't be reached");
  if(v.sub!==SUB)lost.push(`every cell's painting is ${v.sub<SUB?"cropped":"padded"} to ${v.sub}×${v.sub} from its top-left corner — people, objects and Move steps keep their cell and x/y, so anything past ${v.sub} ends up off its cell`);
  if(!await confirmWithBackup(`Change the world from ${AW}×${AH} cells of ${SUB}×${SUB} tiles to ${v.w}×${v.h} cells of ${v.sub}×${v.sub}?${lost.length?" Note: "+lost.join("; ")+".":""}`,"Change size","_backup-before-resize"))return;
  const old=SUB,doc=worldDoc();doc.w=v.w;doc.h=v.h;doc.sub=v.sub;
  if(doc.base){const fit=(rows,f)=>Array.from({length:v.h},(_,y)=>(String(rows[y]||"")+f.repeat(v.w)).slice(0,v.w));doc.base={grid:fit(doc.base.grid,"_"),routes:fit(doc.base.routes,".")}}
  try{if(v.sub!==old){let k=0;for(const coll of LAYER_COLLS)for(const id in C[coll]){const d=C[coll][id];if(!d||typeof d.t!=="string"||d.room||d.c==null)continue;
      const blank=coll==="spawns"?".":".";let t="";for(let y=0;y<v.sub;y++)for(let x=0;x<v.sub;x++)t+=x<old&&y<old?(d.t[y*old+x]||blank):blank;
      status(`Re-cutting painted cells… ${++k}`);await db.collection(coll).doc(id).set({...d,t})}}
    await db.collection("settings").doc("world").set(doc);status(`World is now ${v.w}×${v.h} cells of ${v.sub}×${v.sub} tiles`)}
  catch(e){console.error(e);status("Resize stopped partway: "+(e&&e.message||e),true)}}
// ---- world bar at the top of the Map tab ----
function renderWorldBar(){const el=$("mWorld");if(!el)return;
  el.innerHTML=`<span class="wtx"><b>World:</b> ${AW} × ${AH} cells, each ${SUB} × ${SUB} tiles (${TW} × ${TH} in all) · ${BASE_KIND==="none"?"no base terrain (unpainted tiles are empty)":"base terrain: routes &amp; towns"}</span>`
    +(canEdit&&db?`<button type="button" id="bWorld">Change world size…</button>`:"")+(canEdit&&db?`<button type="button" id="bNewProj">New empty project…</button>`:"")}
worldChanged.push(renderWorldBar);
document.addEventListener("click",e=>{if(e.target&&e.target.id==="bNewProj")newEmptyProject()});
async function createProject(v){
  await db.collection("settings").doc("world").set({w:v.w,h:v.h,sub:v.sub,base:null});
  await db.collection("settings").doc("game").set({start:{c:1,r:1,x:Math.ceil(v.sub/2),y:Math.ceil(v.sub/2)},playerSprite:""});
  status(`New project: ${v.w}×${v.h} cells of ${v.sub}×${v.sub} tiles — make tile types, then paint`);setTimeout(()=>{const s0=startPos();placePlayer(s0.x,s0.y,s0.m);lastWorld=null;renderWorldBar()},300)}
const NEWPROJ_HELP=`<p class="help" style="margin-top:10px">The overworld is a grid of cells; each cell is a square of tiles. Every tile starts empty (solid) — make tile types in Edit, then paint the world in Paint. You can change the size later at the top of the Map tab.</p>`;
async function newEmptyProject(){                       // wipe the whole project (online or offline) and start blank
  if(projectBusy||!canEdit||!db)return;
  const v=await askWorld("New project — how big is the world?",{w:8,h:8,sub:16},NEWPROJ_HELP);if(!v||v==="import")return;
  if(!await confirmWithBackup(`Start a new, empty ${v.w}×${v.h}-cell project? Everything in ${window.__offlineBlobURL?"this offline 2D Tool":"2D Tool"} — the map, all entries, painting, sprites and your save slots — will be deleted.`,"Delete everything and start","_backup-before-new-project"))return;
  projectBusy=true;try{let k=0;
    const del=[];for(const coll of COLLS)for(const id of Object.keys(C[coll]||{}))del.push([coll,id]);const tot=del.length;
    const worker=async()=>{while(del.length){const [coll,id]=del.shift();for(let t=0;;t++){try{await db.collection(coll).doc(id).delete();break}catch(e){if(t>=7)throw e;await sleep(Math.min(20000,1000*2**t))}}if(++k%25===0)status(`Clearing… ${k}/${tot}`)}};
    await Promise.all(Array.from({length:8},worker));
    const ref=await slotsRef();if(ref)for(let i=1;i<=SLOTS;i++)await ref.doc("slot"+i).delete().catch(()=>{});
    try{const L=await assets.list();for(const a of (L&&L.assets)||[])await assets.delete(a.id)}catch(_){}
    closeDraft&&dId&&closeDraft();menuSlots=null;Object.assign(S,{flags:new Set(),party:["player"],gone:new Set(),pos:{},home:{},ties:{},visited:new Set(),items:new Map(),chars:{},face:{},passed:new Set()});await createProject(v)}
  catch(e){console.error(e);status("Couldn't start a new project: "+(e&&e.message||e),true)}finally{projectBusy=false}}
// ---- plain offline 2D Tool: an empty project starts here ----
async function newProjectStart(){
  if(C.settings.world||Object.values(C).some(c=>Object.keys(c).length))return;
  const v=await askWorld("New project — how big is the world?",{w:8,h:8,sub:16},NEWPROJ_HELP+`<button class="btn" type="button" id="mImp" style="margin-top:6px">Import a project file instead…</button>`);
  if(v==="import")return importProject();if(!v)return status("Empty project — set its size at the top of the Map tab, or tap ⤒ to import",true);
  await createProject(v)}
document.addEventListener("click",e=>{if(e.target&&e.target.id==="bWorld")changeWorldSize()});
if(window.__local)setTimeout(()=>{try{const n=sessionStorage.getItem("2dtool.note");if(n){sessionStorage.removeItem("2dtool.note");status(n)}}catch(_){}},1500);
window.__studio={status,newProjectStart,files:buildProjectFiles,keepIds:keepFileIds,flush:async()=>{if(pendingPaint.size){clearTimeout(paintTimer);await flushPaint()}}};   // for the offline and GitHub backends
async function downloadOfflineStudio(){
  try{const r=await fetch((window.__LOCAL&&window.__LOCAL.root||"")+"offline.html",{cache:"no-store"});if(!r.ok)throw new Error(r.status);const ok=await saveFile("2D Tool (offline).html",await r.blob());status(ok?"Offline 2D Tool saved — open it in Chrome, Edge or Firefox":"Cancelled")}
  catch(e){status("Couldn't get the offline 2D Tool: "+(e&&e.message||e),true)}}
$("bExport").addEventListener("click",()=>exportProject());
document.addEventListener("click",e=>{if(e.target&&e.target.id==="bOffline")downloadOfflineStudio()});
$("bImport").addEventListener("click",()=>importProject());
