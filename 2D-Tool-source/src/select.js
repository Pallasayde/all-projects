// ======================= Editor lists: Select mode (tick several entries, then Duplicate All / Delete All) =======================
let selMode=false,selMsg="",bulkBusy=false;const selSet=new Set();      // keys: "coll:id", or "flagname:<name>" for a flag that only exists by being used
const selRows=()=>[...$("ebody").querySelectorAll("li[data-sk]")];
const selSplit=k=>{const i=k.indexOf(":");return [k.slice(0,i),k.slice(i+1)]};
const selExists=k=>{const [c,id]=selSplit(k);return c==="flagname"?!flagDocId(id):!!(C[c]&&C[c][id])};
function selOff(){selMode=false;selMsg="";selSet.clear()}
function drawSelect(){                                         // called at the end of every renderList
  const el=$("ebody");el.classList.toggle("selmode",selMode&&canEdit);if(!canEdit)return;
  let row=$("eFilter")&&$("eFilter").closest(".lrow");if(!row){row=document.createElement("div");row.className="lrow";row.innerHTML=`<span style="flex:1"></span>`;el.prepend(row)}
  const b=document.createElement("button");b.type="button";b.className="btn"+(selMode?" on":"");b.id="bSelect";b.textContent="Select";b.setAttribute("aria-pressed",selMode);b.disabled=bulkBusy;
  row.insertBefore(b,row.querySelector('[data-act="new"]'));
  if(!selMode)return;
  for(const li of el.querySelectorAll(".items li")){const o=li.dataset.open,k=o||(li.dataset.flagname!=null?"flagname:"+li.dataset.flagname:"");
    if(!k||o&&o.startsWith("zones:new:"))continue;              // a painted zone with no settings yet: nothing to copy or delete
    li.dataset.sk=k;li.setAttribute("role","checkbox")}
  for(const k of [...selSet])if(!selExists(k))selSet.delete(k);
  const bar=document.createElement("div");bar.className="selbar";bar.id="selBar";row.insertAdjacentElement("afterend",bar);const eh=document.querySelector("#tab-edit .ehead");bar.style.top=(eh?eh.offsetHeight:0)+"px";
  if(cat==="synth"&&!selMsg&&!el.querySelector("li[data-sk]"))selMsg="Only modules can be selected here, and there are none yet.";
  drawSelBar()}
function drawSelBar(){const bar=$("selBar");if(!bar)return;const rows=selRows(),shown=new Set(rows.map(r=>r.dataset.sk)),n=selSet.size,hid=[...selSet].filter(k=>!shown.has(k)).length;
  for(const r of rows){const on=selSet.has(r.dataset.sk);r.classList.toggle("picked",on);r.setAttribute("aria-checked",on)}
  const dis=x=>x||bulkBusy?"disabled":"",noDup=n>0&&[...selSet].every(k=>k.startsWith("zones:"));
  bar.innerHTML=`<b aria-live="polite">${selMsg?esc(selMsg):`${n} selected${hid?` (${hid} not shown by the current search or filters)`:""}`}</b>
    <button type="button" class="btn" data-sb="all" ${dis(!rows.some(r=>!selSet.has(r.dataset.sk)))}>Select All</button><button type="button" class="btn" data-sb="none" ${dis(!n)}>Deselect All</button>
    <button type="button" class="btn" data-sb="dup" ${dis(!n||noDup)} ${noDup?'title="A spawn zone\'s settings belong to its painted patch, so they can\'t be copied on their own"':""}>Duplicate All</button><button type="button" class="btn dang" data-sb="del" ${dis(!n)}>Delete All</button>`}
$("ebody").addEventListener("click",e=>{
  if(e.target.closest("#bSelect")){e.stopImmediatePropagation();if(bulkBusy)return;const on=!selMode;selOff();selMode=on;renderList();return}
  if(!selMode||draft)return;
  const sb=e.target.closest("[data-sb]");
  if(sb){e.stopImmediatePropagation();if(bulkBusy)return;selMsg="";const a=sb.dataset.sb;
    if(a==="all")selRows().forEach(r=>selSet.add(r.dataset.sk));else if(a==="none")selSet.clear();else if(a==="dup")return bulkDuplicate();else return bulkDelete();
    return drawSelBar()}
  const li=e.target.closest(".items li");if(!li)return;e.stopImmediatePropagation();e.preventDefault();if(bulkBusy||!li.dataset.sk)return;
  selMsg="";const k=li.dataset.sk;selSet.has(k)?selSet.delete(k):selSet.add(k);drawSelBar()},true);
$("cats").addEventListener("click",e=>{if(e.target.closest("[data-cat]")&&!bulkBusy&&!draft)selOff()},true);

const plural=(n,one,many)=>n+" "+(n===1?one:many||one+"s");
const selPick=c=>[...selSet].map(selSplit).filter(([k])=>k===c).map(([,id])=>id);
async function bulkRun(label,jobs){                            // jobs: [fn]; carries on past a failure and counts them
  bulkBusy=true;let ok=0,bad=0;
  try{for(const j of jobs){selMsg=`${label} ${ok+bad+1} of ${jobs.length}…`;drawSelBar();try{await j();ok++}catch(e){console.error(e);bad++}}
    if(pendingPaint.size){clearTimeout(paintTimer);await flushPaint()}}
  finally{bulkBusy=false}
  return {ok,bad}}
function bulkEnd(msg,bad){rebuild();selSet.clear();selMsg=msg;renderList();status(msg,!!bad)}

async function duplicateSprite(id){const s=C.sprites[id],r0=await fetch(blobURL(s.assetId));if(!r0.ok)throw new Error("picture not found");const b=await r0.blob();
  const r=await assets.upload(new File([b],(s.name||"sprite").replace(/[^\w\- ]+/g,"")+".png",{type:b.type||"image/png"})),nid=uid("sp"),T={...structuredClone(s),name:(s.name||"Sprite")+" - Copy",assetId:r.id,order:Date.now()};delete T.importedFrom;
  await db.collection("sprites").doc(nid).set(T);C.sprites[nid]=T;
  const p=C.paproj&&C.paproj[id];if(p){let j=p.proj;try{const o=JSON.parse(p.proj);o.spriteId=nid;o.fname=T.name;j=JSON.stringify(o)}catch(_){}const P2={...p,proj:j,t:Date.now()};await db.collection("paproj").doc(nid).set(P2);C.paproj[nid]=P2}}   // its Pixel Art layers too
async function bulkDuplicate(){
  if(!canEdit||!db)return;const room=new Set(selPick("rooms")),skip=[];
  const need=[["tiletypes","tile type"],["locations","place"]];
  for(const [c,l] of need){const n=selPick(c).length,free=CODES.length-new Set(Object.values(C[c]).map(d=>d.code).filter(Boolean)).size;
    if(n>free){selMsg=`There's only room for ${plural(free,"more "+l)} (62 at most). Select fewer.`;return drawSelBar()}}
  const things=selPick("things").filter(id=>!room.has(mapOf(C.things[id]))),inRooms=selPick("things").length-things.length;   // a copied room already brings copies of what's in it
  const jobs=[];let o=Date.now();
  for(const id of selPick("rooms"))jobs.push(()=>duplicateRoom(id,true));
  for(const id of things)jobs.push(()=>duplicateThing(id,true));
  for(const c of ["items","enemies","abilities","anims","statuses","tiletypes"])for(const id of selPick(c))jobs.push(()=>duplicateDoc(c,id,true));
  for(const id of selPick("sprites"))jobs.push(()=>duplicateSprite(id));
  for(const id of selPick("locations"))jobs.push(async()=>{const d={...structuredClone(C.locations[id]),name:(C.locations[id].name||"Place")+" - Copy",code:nextPlaceCode(),seeded:true,order:Date.now()},n=uid("loc");C.locations[n]=d;await db.collection("locations").doc(n).set(d)});
  const names=new Set([...flagIndex().keys()]);
  for(const [c,id] of [...selSet].map(selSplit).filter(([c])=>c==="flags"||c==="flagname"))jobs.push(async()=>{const s=c==="flags"?C.flags[id]:{name:id};let n=s.name+" - Copy",i=2;while(names.has(n))n=s.name+" - Copy "+i++;names.add(n);const d={...structuredClone(s),name:n,order:Date.now()},k=uid("fl");C.flags[k]=d;await db.collection("flags").doc(k).set(d)});
  const z=selPick("zones").length;
  if(jobs.length>=20&&!(await askConfirm(`Duplicate ${jobs.length} entries?`,"Duplicate All")))return;
  const {ok,bad}=await bulkRun("Duplicating",jobs);
  bulkEnd(`Duplicated ${ok}.`+(bad?` ${bad} couldn't be duplicated.`:"")+(z?` ${plural(z,"spawn zone")} skipped: their settings belong to their painted patch.`:"")+(inRooms?` Things inside a duplicated room were copied with it.`:"")+(selPick("locations").length?" Copied places aren't painted anywhere yet.":""),bad)}

async function bulkDelete(){
  if(!canEdit||!db)return;const all=[...selSet].map(selSplit),undef=all.filter(([c])=>c==="flagname").length,docs=all.filter(([c])=>c!=="flagname"&&c!=="sprites"),spr=selPick("sprites"),notes=[];
  // a sprite can go if nothing that stays behind still uses it
  const held=()=>spr.filter(id=>usesOfSprite(id).length);
  const cut=docs.map(([c,id])=>[c,id,C[c][id]]);for(const [c,id] of cut)delete C[c][id];spriteUseIx=null;let kept;try{kept=new Set(held())}finally{for(const [c,id,d] of cut)C[c][id]=d;spriteUseIx=null}
  const n=docs.length+spr.length-kept.size;
  if(!n){selMsg=kept.size?`Nothing deleted: ${kept.size===1?"that sprite is":"those sprites are"} still used by something. Change that first.`:`Nothing to delete: ${undef===1?"this flag only exists":"these flags only exist"} because something uses ${undef===1?"it":"them"}.`;return drawSelBar()}
  const shown=new Set(selRows().map(r=>r.dataset.sk)),hid=[...selSet].filter(k=>!shown.has(k)).length;
  if(hid)notes.push(`${hid} of the selected entries ${hid===1?"isn't":"aren't"} shown by the current search or filters.`);
  const rs=selPick("rooms"),gone=new Set(selPick("things")),inside=Object.keys(C.things).filter(id=>rs.includes(mapOf(C.things[id]))&&!gone.has(id)).length,doors=new Set(rs.flatMap(r=>entrancesOf(r).map(x=>Array.isArray(x)?x[0]:x))).size;
  if(inside)notes.push(`${plural(inside,"thing")} inside the deleted rooms will be hidden.`);if(doors)notes.push(`${plural(doors,"door")} lead${doors===1?"s":""} into them.`);
  const tt=selPick("tiletypes").filter(id=>tileUse(C.tiletypes[id].code)).length;if(tt)notes.push(`${plural(tt,"tile type")} ${tt===1?"is":"are"} painted on the map; those tiles go back to their default look.`);
  const it=selPick("items").filter(itemInUse).length;if(it)notes.push(`${plural(it,"item")} ${it===1?"is":"are"} used in conditions or steps.`);
  const pl=selPick("locations").filter(id=>placeInfo[id]).length;if(pl)notes.push(`${plural(pl,"place")} will lose ${pl===1?"its":"their"} painted tiles.`);
  const tr=[...gone].filter(id=>isPaintedTrig(C.things[id])&&C.things[id].code).length;if(tr)notes.push(`${plural(tr,"painted trigger")} will be erased from the map.`);
  const ix=flagIndex(),fl=selPick("flags").filter(id=>{const r=ix.get(C.flags[id].name);return r&&(r.on.length||r.off.length||r.cond.length)}).length;if(fl)notes.push(`${plural(fl,"flag")} ${fl===1?"is":"are"} still used, so ${fl===1?"it":"they"} will keep showing in the Flags tab.`);
  if(kept.size)notes.push(`${plural(kept.size,"sprite")} will be kept, because something still uses ${kept.size===1?"it":"them"}.`);
  if(!(await askConfirm(`Delete ${n===1?"1 entry":n+" entries"} for good? ${notes.join(" ")}`.trim(),n===1?"Delete":`Delete ${n}`)))return;
  const jobs=docs.map(([c,id])=>async()=>{const d=C[c][id];if(!d)return;await deleteEntry(c,id,d);delete C[c][id]});
  for(const id of spr)if(!kept.has(id))jobs.push(async()=>{if(usesOfSprite(id).length)throw new Error("still used");await deleteEntry("sprites",id,C.sprites[id]);delete C.sprites[id]});
  const {ok,bad}=await bulkRun("Deleting",jobs);
  bulkEnd(`Deleted ${ok}.`+(bad?` ${bad} couldn't be deleted.`:"")+(kept.size?` ${plural(kept.size,"sprite")} kept (still in use).`:""),bad)}
