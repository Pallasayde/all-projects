
// ======================= Flags tab =======================
// flags docs: {name, notes, order}. Flags also exist just by being used; the tab merges both.
const FLAG_COND="flag";
let flagReturn=null;                                          // Back from an entry opened from a flag goes back to that flag
function flagIndex(){                                         // name → {on:[], off:[], cond:[]} of {coll,id,label,where}
  const ix=new Map(),get=n=>{if(!ix.has(n))ix.set(n,{on:[],off:[],cond:[]});return ix.get(n)};
  const add=(n,kind,ref)=>{if(!n)return;const L=get(n)[kind];if(!L.some(r=>r.coll===ref.coll&&r.id===ref.id&&r.where===ref.where))L.push(ref)};
  const conds=(list,ref,where)=>{for(const c of list||[])if(c&&c.type===FLAG_COND&&c.flag)add(c.flag,"cond",{...ref,where:where+(c.is===false?" (is off)":" (is on)")})};
  const steps=(list,ref,where)=>{for(const s of flatSteps(list)){if(s.type==="flagOn"&&s.flag)add(s.flag,"on",{...ref,where});else if(s.type==="flagOff"&&s.flag)add(s.flag,"off",{...ref,where});if(s.type==="if")conds(s.when,ref,where+", If step")}};
  for(const id of byOrder("things")){const t=C.things[id],ref={coll:"things",id,label:`${TSING[thingCat(t)]} › ${t.name||"(unnamed)"}`};
    conds(t.appearsWhen,ref,"appears when");
    (t.pages||[]).forEach((p,i)=>{conds(p.when,ref,`page ${i+1} runs when`);steps(pageSteps(p),ref,`page ${i+1}`)});
    (t.battle&&t.battle.dismiss||[]).forEach((p,i)=>{conds(p.when,ref,`when dismissed, page ${i+1} runs when`);steps(p.steps,ref,`when dismissed, page ${i+1}`)});
    (t.synthPages||[]).forEach((p,i)=>{conds(p.when,ref,`synth page ${i+1} runs when`);steps(p.steps,ref,`synth page ${i+1}`)})}
  for(const id of byOrder("items")){const it=C.items[id];steps(it.use,{coll:"items",id,label:`Item › ${it.name||"(unnamed)"}`},"when used from the menu")}
  for(const id in C.flags||{})if(C.flags[id].name)get(C.flags[id].name);
  return ix;
}
const flagDocId=name=>Object.keys(C.flags||{}).find(id=>C.flags[id].name===name);
function flagsListHTML(head,match){
  const ix=flagIndex(),names=[...ix.keys()];
  const info=n=>{const r=ix.get(n);return {n,r,doc:flagDocId(n),order:+(C.flags?.[flagDocId(n)]?.order)||0}};
  let list=names.map(info).filter(x=>match(x.n)&&(!tf.use||(tf.use==="noon"?!x.r.on.length:tf.use==="nocond"?!x.r.cond.length:tf.use==="unused"?!x.r.on.length&&!x.r.off.length&&!x.r.cond.length:true)));
  list.sort(tf.sort==="new"?(a,b)=>b.order-a.order:tf.sort==="old"?(a,b)=>a.order-b.order:(a,b)=>a.n.localeCompare(b.n));
  const row=x=>{const {on,off,cond}=x.r,warn=!on.length&&cond.length?` · <span class="warn">never turned on</span>`:on.length&&!cond.length?` · <span class="muted">nothing checks it</span>`:"";
    return `<li tabindex="0" ${x.doc?`data-open="flags:${esc(x.doc)}"`:`data-flagname="${esc(x.n)}"`}><span class="ic" style="background:#b8860b">⚑</span><div><div class="nm">${esc(x.n)}</div><div class="sub">turned on by ${on.length} · off by ${off.length} · condition in ${cond.length}${warn}</div></div></li>`};
  return head("+ New flag")+genFilterHTML([["use","Show",[["","All flags"],["noon","Never turned on"],["nocond","Never checked"],["unused","Not used anywhere"]]]],[["name","Name A–Z"],["new","Newest first"],["old","Oldest first"]])
    +`<p class="help">Flags are on/off switches for story progress. Create them here, or just type a new name into a “Turn flag on” step or a condition anywhere. Tap a flag to see everything that turns it on or checks it.</p>`
    +`<p class="muted" style="margin:4px 0 8px">${list.length===names.length?`${names.length} flag${names.length===1?"":"s"}`:`Showing ${list.length} of ${names.length}`}</p>`
    +(list.length?`<ul class="items">${list.map(row).join("")}</ul>`:`<p class="muted">${names.length?"Nothing matches.":"No flags yet."}</p>`);
}
function flagFormHTML(d){
  const name=(d.name||"").trim(),r=name?flagIndex().get(name)||{on:[],off:[],cond:[]}:{on:[],off:[],cond:[]};
  const refList=(l,empty)=>l.length?`<ul class="items">${l.map(x=>`<li tabindex="0" data-open="${x.coll}:${esc(x.id)}"><span class="ic" style="background:${x.coll==="items"?"#3a6ea5":"#555"}">›</span><div><div class="nm">${esc(x.label)}</div><div class="sub">${esc(x.where)}</div></div></li>`).join("")}</ul>`:`<p class="muted">${empty}</p>`;
  return `<h2>⚑ ${esc(name||"New flag")}</h2>${fIn("Name","name",d.name)}<label class="f"><span>Notes (only you see these)</span><textarea data-p="notes" ${ro()}>${esc(d.notes||"")}</textarea></label>
    ${!dId&&name&&(r.on.length||r.cond.length||r.off.length)?`<p class="help">This flag is already used in the game; save to keep notes about it here.</p>`:""}
    <div class="sec">Turned on by</div>${refList(r.on,"Nothing turns this flag on yet — add a “Turn flag on” step somewhere.")}
    ${r.off.length?`<div class="sec">Turned off by</div>${refList(r.off,"")}`:""}
    <div class="sec">Is a condition for</div>${refList(r.cond,"Nothing checks this flag yet.")}
    <p class="help">Tap any entry to open it; Back brings you here. To change what turns a flag on, edit that entry's steps.${dId?" Renaming a flag here offers to rename it everywhere it's used.":""}</p>`;
}
async function renameFlagEverywhere(oldN,newN){
  const fix=v=>{let ch=false;if(Array.isArray(v)){for(const x of v)ch=fix(x)||ch;return ch}if(!v||typeof v!=="object")return false;
    if((v.type==="flag"||v.type==="flagOn"||v.type==="flagOff")&&v.flag===oldN){v.flag=newN;ch=true}
    for(const k in v)if(typeof v[k]==="object")ch=fix(v[k])||ch;return ch};
  let n=0;
  for(const coll of ["things","items"])for(const id in C[coll]){const d=normPages(structuredClone(C[coll][id]));if(fix(d)){C[coll][id]=d;await db.collection(coll).doc(id).set(d);n++}}
  return n;
}
$("ebody").addEventListener("click",e=>{const li=e.target.closest("[data-flagname]");if(!li)return;openEditorDraft("flags",null,{name:li.dataset.flagname,notes:"",order:Date.now()})});
$("ebody").addEventListener("keydown",e=>{const li=e.target.closest&&e.target.closest("[data-flagname]");if(li&&(e.key==="Enter"||e.key===" ")){e.preventDefault();li.click()}});
document.getElementById("ebody").addEventListener("click",e=>{if(dColl!=="flags")return;const o=e.target.closest("[data-open]");if(o&&!o.dataset.open.startsWith("flags:"))flagReturn=(draft&&draft.name||"").trim()||null},true);
