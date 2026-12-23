
// ======================= Drag & drop steps in the editor =======================
// Grab a step's number; drop it on a gap between steps or on a "+ Step" button. Moves the step with all its branches.
let sdrag=null;
function dropAt(x,y){const el=document.elementFromPoint(x,y);if(!el)return null;
  const dz=el.closest(".dz");if(dz){const [l,i]=dz.dataset.dz.split("|");return {list:l,index:+i,el:dz}}
  const ab=el.closest("[data-drop]");if(ab)return {list:ab.dataset.drop,index:Infinity,el:ab};
  const st=el.closest("[data-step]");if(st&&st.dataset.step!==sdrag.src){const r=st.getBoundingClientRect(),p=st.dataset.step,k=p.lastIndexOf(".");   // over a step: before/after it
    return {list:p.slice(0,k),index:+p.slice(k+1)+(y>r.top+r.height/2?1:0),el:st,edge:y>r.top+r.height/2?"after":"before"}}
  return null}
const badDrop=(src,t)=>!t||t.list===src||t.list.startsWith(src+".");        // can't drop a step inside itself
function sdClear(){document.querySelectorAll(".dzon,.dropon,.dropbefore,.dropafter").forEach(e=>e.classList.remove("dzon","dropon","dropbefore","dropafter"))}
$("ebody").addEventListener("pointerdown",e=>{const h=e.target.closest("[data-drag]");if(!h||!canEdit||!draft||e.button>0)return;
  e.preventDefault();sdrag={src:h.dataset.drag,x0:e.clientX,y0:e.clientY,on:false,id:e.pointerId,row:h.closest(".step")};try{h.setPointerCapture(e.pointerId)}catch(_){}});
$("ebody").addEventListener("pointermove",e=>{if(!sdrag||e.pointerId!==sdrag.id)return;
  if(!sdrag.on){if(Math.hypot(e.clientX-sdrag.x0,e.clientY-sdrag.y0)<6)return;sdrag.on=true;document.body.classList.add("sdragging");sdrag.row.classList.add("dragsrc");
    const g=document.createElement("div");g.className="sghost";const s=getPath(draft,sdrag.src)||{};g.textContent=(STEP_TYPES.find(t=>t[0]===s.type)||[0,"Step"])[1]+(s.text?" — "+String(s.text).split("\n")[0].slice(0,40):"");document.body.appendChild(g);sdrag.ghost=g}
  sdrag.ghost.style.left=(e.clientX+12)+"px";sdrag.ghost.style.top=(e.clientY+8)+"px";
  const sc=$("tab-edit"),r=sc.getBoundingClientRect();if(e.clientY<r.top+70)sc.scrollTop-=14;else if(e.clientY>r.bottom-90)sc.scrollTop+=14;   // scroll while dragging near the edges
  sdClear();const t=dropAt(e.clientX,e.clientY);sdrag.t=badDrop(sdrag.src,t)?null:t;
  if(sdrag.t){const el=sdrag.t.el;el.classList.add(el.classList.contains("dz")?"dzon":el.dataset.drop!=null?"dropon":sdrag.t.edge==="after"?"dropafter":"dropbefore")}});
function sdEnd(e,cancel){if(!sdrag||e.pointerId!==sdrag.id)return;const d=sdrag;sdrag=null;sdClear();document.body.classList.remove("sdragging");d.row&&d.row.classList.remove("dragsrc");d.ghost&&d.ghost.remove();
  if(cancel||!d.on||!d.t)return;moveStep(d.src,d.t.list,d.t.index)}
$("ebody").addEventListener("pointerup",e=>sdEnd(e,false));
$("ebody").addEventListener("pointercancel",e=>sdEnd(e,true));
function moveStep(src,list,index){
  const k=src.lastIndexOf("."),from=getPath(draft,src.slice(0,k)),fi=+src.slice(k+1),to=getPath(draft,list);
  if(!Array.isArray(from)||!from[fi])return;let dest=to;if(!Array.isArray(dest)){setPath(draft,list,[]);dest=getPath(draft,list)}
  let i=index===Infinity?dest.length:index;if(dest===from&&fi<i)i--;if(dest===from&&i===fi)return;
  const [step]=from.splice(fi,1);dest.splice(Math.min(i,dest.length),0,step);
  collapsed.clear();markDirty();renderForm();status("Step moved — Save to keep it")
}

// ======================= Cut / copy / paste steps (right-click or long-press) =======================
// On a step's number: Cut · Copy · Paste (replaces this step). On the gap between steps: Paste here · + Step here.
// The clipboard is kept per device (localStorage), so a step can be pasted into another entry, page or item.
const CLIP_KEY="rpgstudio.stepclip";let stepClipMem=null;
function stepClip(){if(stepClipMem)return stepClipMem;try{const v=localStorage.getItem(CLIP_KEY);return v?JSON.parse(v):null}catch(_){return null}}
function setStepClip(s){stepClipMem=JSON.parse(JSON.stringify(s));try{localStorage.setItem(CLIP_KEY,JSON.stringify(s))}catch(_){}}
const stepLabel=s=>s&&s.type==="group"?`Folder “${s.name||"Folder"}” (${leafCount(s)} step${leafCount(s)===1?"":"s"})`:(STEP_TYPES.find(t=>t[0]===s.type)||[0,"Step"])[1]+(s.text?" — "+String(s.text).split("\n")[0].slice(0,30):"");
function splitStepPath(p){const k=p.lastIndexOf(".");return {list:p.slice(0,k),i:+p.slice(k+1)}}
function stepsAt(list){let a=getPath(draft,list);if(!Array.isArray(a)){setPath(draft,list,[]);a=getPath(draft,list)}return a}
function stepsChanged(msg){collapsed.clear();markDirty();renderForm();status(msg+" — Save to keep it")}
function cutStep(p){const {list,i}=splitStepPath(p),a=stepsAt(list);if(!a[i])return;setStepClip(a[i]);a.splice(i,1);stepsChanged("Step cut")}
function copyStep(p){const s=getPath(draft,p);if(!s)return;setStepClip(s);status("Step copied: "+stepLabel(s))}
const freshCopy=c=>{const x=JSON.parse(JSON.stringify(c));(function walk(o){if(Array.isArray(o))return o.forEach(walk);if(!o||typeof o!=="object")return;if(o.type==="group")o.gid=newGid();for(const k in o)walk(o[k])})(x);return x};   // pasted folders get their own open/closed state
function pasteOver(p){const c=stepClip();if(!c)return;const {list,i}=splitStepPath(p),a=stepsAt(list);a.splice(i,1,freshCopy(c));stepsChanged("Step replaced")}
// ---- folders ----
function folderOwning(listPath){if(!/\.steps$/.test(listPath))return null;const gp=listPath.slice(0,-6),g=gp&&getPath(draft,gp);return g&&g.type==="group"?gp:null}
function numBase(listPath){const gp=folderOwning(listPath);if(!gp)return 0;const {list,i}=splitStepPath(gp),a=getPath(draft,list)||[];let n=numBase(list);for(let j=0;j<i;j++)n+=leafCount(a[j]);return n}
async function startFolder(p){const name=await askText("Name this folder","New folder");if(name==null)return;const {list,i}=splitStepPath(p),a=stepsAt(list);
  const g={type:"group",name:name.trim()||"Folder",gid:newGid(),steps:[a[i]]};a.splice(i,1,g);stepsChanged("Folder made — drag the steps just before or after it into it")}
function removeFromFolder(p){const {list,i}=splitStepPath(p),gp=folderOwning(list);if(!gp)return;const g=getPath(draft,gp),{list:GL,i:gi}=splitStepPath(gp),A=stepsAt(GL);
  const first=i===0,item=g.steps.splice(i,1)[0];if(first){A.splice(gi,0,item);if(!g.steps.length)A.splice(gi+1,1)}else{A.splice(gi+1,0,item);if(!g.steps.length)A.splice(gi,1)}
  stepsChanged(g.steps.length?"Step taken out of the folder":"Step taken out — the folder was empty, so it's gone")}
function disbandFolder(p){const {list,i}=splitStepPath(p),a=stepsAt(list),g=a[i];if(!g||g.type!=="group")return;a.splice(i,1,...(g.steps||[]));stepsChanged("Folder removed — its steps are still there, in the same order")}
async function renameFolder(p){const g=getPath(draft,p);if(!g)return;const name=await askText("Folder name",g.name||"Folder");if(name==null)return;g.name=name.trim()||"Folder";stepsChanged("Folder renamed")}
async function rangeFolder(p){const g=getPath(draft,p);if(!g)return;const {list,i}=splitStepPath(p),a=stepsAt(list),base=numBase(list),total=a.reduce((n,x)=>n+leafCount(x),0);
  let first=base+1;for(let j=0;j<i;j++)first+=leafCount(a[j]);const cnt=leafCount(g);
  const r=await askRange(`Which steps should “${g.name||"Folder"}” hold?`,cnt?first:first,cnt?first+cnt-1:first,base+1,base+total);if(!r)return;let [from,to]=r;if(from>to)[from,to]=[to,from];
  const outer=folderOwning(list),lim=`${base+1}–${base+total}`+(outer?` (inside “${getPath(draft,outer).name||"Folder"}”)`:"");
  if(from<base+1||to>base+total){notifyEd(`Pick steps between ${lim}.`);return}
  const flat=[...a.slice(0,i),...(g.steps||[]),...a.slice(i+1)];let n=base,ai=-1,bi=-1,blocker=null;
  for(let j=0;j<flat.length;j++){const s0=n+1,e0=n+leafCount(flat[j]);n=e0;if(!leafCount(flat[j]))continue;
    if(s0===from)ai=j;if(e0===to)bi=j;if(flat[j].type==="group"&&((from>s0&&from<=e0)||(to>=s0&&to<e0)))blocker=flat[j]}
  if(blocker){notifyEd(`That would split the folder “${blocker.name||"Folder"}” — include all of it or none of it.`);return}
  if(ai<0||bi<0){notifyEd("Couldn't find those steps.");return}
  a.splice(0,a.length,...flat.slice(0,ai),{...g,steps:flat.slice(ai,bi+1)},...flat.slice(bi+1));stepsChanged(`“${g.name||"Folder"}” now holds steps ${from}–${to}`)}
function askRange(text,a,b,min,max){return new Promise(res=>{const m=$("modal"),ni=(id,v)=>`<input id="${id}" type="number" min="${min}" max="${max}" value="${v}" style="width:90px;min-height:44px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:inherit;padding:0 10px;font-size:16px">`;
  $("modalIn").innerHTML=`<p style="margin:4px 0 10px">${esc(text)}</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">Step ${ni("rA",a)} thru Step ${ni("rB",b)}</div><p class="muted" style="font-size:12px;margin:8px 0 0">Steps ${min}–${max} can go in it. Order never changes — this only moves the folder's edges.</p><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">OK</button></div>`;
  m.hidden=false;const done=v=>{m.hidden=true;res(v)};$("mNo").onclick=()=>done(null);const ok=()=>{const x=Math.round(+$("rA").value),y=Math.round(+$("rB").value);if(!x||!y)return;done([x,y])};$("mYes").onclick=ok;
  for(const id of ["rA","rB"])$(id).onkeydown=e=>{if(e.key==="Enter")ok()};$("rA").focus();$("rA").select()})}
function insertStep(list,i,s){const a=stepsAt(list);a.splice(Math.min(i,a.length),0,s);stepsChanged(s===undefined?"":"Step added")}
let ctxMenu=null;
function closeCtx(){if(!ctxMenu)return;ctxMenu.el.remove();ctxMenu.mark&&ctxMenu.mark.classList.remove("ctxon");ctxMenu=null}
function openCtx(x,y,mark,head,items){closeCtx();const m=document.createElement("div");m.className="ctxm";m.setAttribute("role","menu");
  m.innerHTML=`<div class="ctxh">${esc(head)}</div>`+items.map((it,k)=>`<button type="button" role="menuitem" data-k="${k}" ${it.off?"disabled":""}>${esc(it.label)}</button>`).join("");
  document.body.appendChild(m);const r=m.getBoundingClientRect();
  m.style.left=Math.max(6,Math.min(x+4,innerWidth-r.width-6))+"px";m.style.top=Math.max(6,Math.min(y+8,innerHeight-r.height-6))+"px";
  mark&&mark.classList.add("ctxon");ctxMenu={el:m,mark,items,t0:performance.now()};
  m.addEventListener("click",e=>{const b=e.target.closest("button[data-k]");if(!b||b.disabled)return;if(performance.now()-ctxMenu.t0<350)return;   // ignore the finger lifting from a long-press
    const it=items[+b.dataset.k];closeCtx();it.run()});
  const f=m.querySelector("button:not([disabled])");f&&f.focus({preventScroll:true})}
function ctxFor(target,x,y){if(!canEdit||!draft)return false;const c=stepClip(),cl=c?stepLabel(c):"";
  const h=target.closest("[data-drag]");
  if(h){const p=h.dataset.drag,s=getPath(draft,p)||{},{list,i}=splitStepPath(p),inF=folderOwning(list),sib=getPath(draft,list)||[],isG=s.type==="group";
    const items=[{label:"Cut",run:()=>cutStep(p)},{label:"Copy",run:()=>copyStep(p)},{label:c?(isG?"Paste (replace this folder): ":"Paste (replace this step): ")+cl:"Paste (nothing copied)",off:!c,run:()=>pasteOver(p)}];
    if(isG)items.push({label:"Rename folder…",run:()=>renameFolder(p)},{label:"Choose its steps (Step … thru Step …)…",run:()=>rangeFolder(p)},{label:"Disband folder (keeps the steps)",run:()=>disbandFolder(p)});
    items.push({label:isG?"Put this folder in a new folder…":"Start folder here…",run:()=>startFolder(p)});
    if(inF&&(i===0||i===sib.length-1))items.push({label:"Remove from folder"+(sib.length>1?i===0?" (goes just before it)":" (goes just after it)":""),run:()=>removeFromFolder(p)});
    openCtx(x,y,h.closest(".step"),(isG?"":"Step "+(h.dataset.num||i+1)+" · ")+stepLabel(s),items);return true}
  const dz=target.closest(".dz");
  if(dz){const [list,i]=dz.dataset.dz.split("|");
    const L=getPath(draft,list)||[];let at=numBase(list)+1;for(let j=0;j<+i;j++)at+=leafCount(L[j]);
    openCtx(x,y,dz,"Insert as step "+at+(folderOwning(list)?" (in “"+(getPath(draft,folderOwning(list)).name||"Folder")+"”)":""),[{label:c?"Paste here: "+cl:"Paste (nothing copied)",off:!c,run:()=>insertStep(list,+i,freshCopy(stepClip()))},{label:"+ Step here",run:()=>insertStep(list,+i,TPL.step())}]);return true}
  return false}
$("ebody").addEventListener("contextmenu",e=>{if(e.target.closest("[data-drag],.dz")&&canEdit&&draft){e.preventDefault();if(lp&&lp.fired)return;ctxFor(e.target,e.clientX,e.clientY)}});
// long-press (touch / pen): hold still for 0.5 s
let lp=null;
$("ebody").addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"||!canEdit||!draft)return;const t=e.target.closest("[data-drag],.dz");if(!t)return;
  const me={x:e.clientX,y:e.clientY,id:e.pointerId,fired:false};lp=me;
  me.timer=setTimeout(()=>{if(lp!==me||sdrag&&sdrag.on)return;me.fired=true;if(sdrag&&!sdrag.on)sdrag=null;navigator.vibrate&&navigator.vibrate(15);ctxFor(t,me.x,me.y)},500)},true);
const lpStop=e=>{if(!lp||e.pointerId!==lp.id)return;if(e.type==="pointermove"&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)<8)return;clearTimeout(lp.timer);if(e.type!=="pointermove"){const f=lp;setTimeout(()=>{if(lp===f)lp=null},600)}else lp=null};
["pointermove","pointerup","pointercancel"].forEach(t=>$("ebody").addEventListener(t,lpStop,true));
document.addEventListener("pointerdown",e=>{if(ctxMenu&&!ctxMenu.el.contains(e.target))closeCtx()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&ctxMenu){closeCtx();e.stopPropagation()}},true);
addEventListener("resize",closeCtx);$("tab-edit").addEventListener("scroll",()=>{if(ctxMenu&&performance.now()-ctxMenu.t0>300)closeCtx()});
