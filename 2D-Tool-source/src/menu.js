
// ======================= Pause menu (Y): Party · Items · Map · Save · Load =======================
let menu=null,menuSlots=null,uidCache;const SLOTS=3;
const itemKind=it=>it&&(it.kind==="consumable"||it.kind==="equipment")?it.kind:"key";
async function myId(){if(uidCache!==undefined)return uidCache;try{const u=await claude.use("user");uidCache=u?await u.id():null}catch(_){uidCache=null}return uidCache}
async function slotsRef(){const id=await myId();return db&&id?db.collection("data/users/"+id):null}
async function loadSlots(){menuSlots=null;const ref=await slotsRef();const out={};
  if(ref){for(let i=1;i<=SLOTS;i++){try{const s=await ref.doc("slot"+i).get();if(s.exists)out[i]=s.data()}catch(_){}}}
  menuSlots=ref?out:"none";if(menu)renderMenu()}
function openMenu(){if(scriptRunning||dlg||mapOpen||battle)return;setDir(null);menu={stack:[{id:"main",sel:0}]};renderMenu()}
function closeMenu(){menu=null;renderMenu()}
const mtop=()=>menu.stack.at(-1);
function push(id,extra={}){menu.stack.push({id,sel:0,...extra});renderMenu()}
function back(){if(menu.stack.length>1){menu.stack.pop();renderMenu()}else closeMenu()}
const fmtTime=t=>{try{return new Date(t).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}catch(_){return""}};
function invList(){const ids=Object.keys(C.items).filter(id=>(S.items.get(id)||0)>0).sort((a,b)=>((C.items[a].order??0)-(C.items[b].order??0)));
  return ["consumable","equipment","key"].flatMap(k=>ids.filter(id=>itemKind(C.items[id])===k))}
const goldLine=()=>`<div class="mgold">Gold <b>${goldNow().toLocaleString()}</b></div>`;
const whoHas=iid=>partyIds().filter(id=>equippedItems(id).includes(iid)).map(id=>charDef(id).name);
// each screen: {title, opts:[{label, sub, disabled, run}], body (html under the list)}
const SCREENS={
  main:()=>({title:"Menu",opts:[
    {label:"Party",run:()=>push("party")},{label:"Items",run:()=>push("items")},{label:"Map",run:()=>{closeMenu();setMap(true)}},
    {label:"Save Game",run:()=>{push("save");loadSlots()}},{label:"Load Save",run:()=>{push("load");loadSlots()}},{label:"Settings",run:()=>push("settings")},{label:"Close",run:closeMenu}],body:goldLine()}),
  settings:()=>({title:"Settings",opts:[{label:"Remap keys",sub:"Choose which keyboard keys work as each button",run:()=>push("keys")},{label:"Back",run:back}]}),
  keys:()=>({title:"Remap keys",opts:[...CONTROLS.map(([c,l])=>({label:l,right:remapWait===c?"Press a key…":keysOf(c).map(keyName).join(", ")||"—",run:()=>{remapWait=c;renderMenu()}})),
      {label:"Reset to defaults",run:()=>{resetRemap();remapWait=null;renderMenu()}},{label:"Back",run:()=>{remapWait=null;back()}}],
    body:`<div class="mdesc msub">${remapWait?`Press the key you want for <b>${esc((CONTROLS.find(x=>x[0]===remapWait)||[0,""])[1])}</b>…${remapWait!=="B"?" (Esc cancels)":""}`:"Pick a control here, or tap a button on the on-screen controller, then press the key you want for it. Saved on this device."}</div>`}),
  party:()=>({title:"Party",opts:partyIds().map((id,i)=>{const c=charSt(id),mx=maxStats(id);return {label:charDef(id).name,sub:`Lv ${c.lvl} · HP ${c.hp}/${mx.hp}${i===0?" · Leader":""}`,run:()=>push("member",{who:id})}}),body:goldLine()}),
  member:t=>{const id=t.who,d=charDef(id),c=charSt(id),mx=maxStats(id),npc=id!=="player";
    return {title:d.name,opts:[{label:"Overview",run:()=>push("overview",{who:id})},{label:"Equip",run:()=>push("equip",{who:id})},
      {label:"Use Item",run:()=>push("useon",{who:id})},{label:"Abilities",run:()=>push("abils",{who:id})},
      {label:"Monster",sub:"Coming later",disabled:true},...(npc?[{label:"Dismiss From Party",run:()=>dismissMember(id)}]:[]),{label:"Back",run:back}],
      body:`<div class="mcard"><span class="mav" style="background:${esc(d.color)}"></span><div>${stIcons(c.sts)}<b>${esc(d.name)}</b> · Lv ${c.lvl}<div class="msub">HP ${c.hp}/${mx.hp}</div></div></div>`}},
  overview:t=>{const id=t.who,d=charDef(id),c=charSt(id),mx=maxStats(id),act=activeAbilities(id).filter(a=>a!=="@punch");
    return {title:`${d.name} — Overview`,opts:[{label:"Back",run:back}],
      body:`<div class="mcard"><span class="mav" style="background:${esc(d.color)}"></span><div><b>${esc(d.name)}</b> · Lv ${c.lvl}<div class="msub">EXP ${c.exp}/${expNeed(c.lvl)} · HP ${c.hp}/${mx.hp}</div></div></div>
      <div class="mstats">${STATS.slice(1).map(([k,l])=>`<span>${l} <b>${mx[k]}</b></span>`).join("")}</div>
      <div class="mdesc"><span class="msub">Type:</span> ${esc(elemName(defType({side:"party",id})))}${(c.sts||[]).filter(x=>statusDef(x.id)).length?` · <span class="msub">Status:</span> ${c.sts.filter(x=>statusDef(x.id)).map(x=>statusIcon(x.id)+esc(statusName(x.id))).join(", ")}`:""}</div>
      <div class="mdesc">${SLOTS_EQ.map(([k,l])=>{const iid=c.equip[k];if(k==="hand2"&&iid&&iid===c.equip.hand1)return"";return `<div><span class="msub">${l}:</span> ${iid?esc(itemName(iid)):"—"}</div>`}).join("")}</div>
      <div class="mdesc"><span class="msub">Abilities:</span> ${act.length?act.map(a=>esc(abilName(a))).join(" · "):"—"}</div>`}},
  equip:t=>{const id=t.who,c=charSt(id);
    return {title:`${charDef(id).name} — Equip`,opts:[...SLOTS_EQ.map(([k,l])=>{const iid=c.equip[k],two=k==="hand2"&&iid&&iid===c.equip.hand1;
      return {label:`${l}: ${iid?itemName(iid):"—"}`,sub:two?"(two-handed item in Hand 1)":"",run:()=>push("equipslot",{who:id,slot:k})}}),{label:"Back",run:back}],
      body:`<div class="mstats">${STATS.slice(1).map(([k,l])=>`<span>${l} <b>${maxStats(id)[k]}</b></span>`).join("")}</div>`}},
  equipslot:t=>{const id=t.who,slot=t.slot,c=charSt(id),cur=c.equip[slot];
    const fits=it=>slot==="armour"?it.slot==="Armour":slot==="accessory"?it.slot==="Accessory":it.slot!=="Armour"&&it.slot!=="Accessory";
    const mine=new Set(Object.values(c.equip));
    const ids=Object.keys(C.items).filter(i=>{const it=C.items[i];return itemKind(it)==="equipment"&&fits(it)&&(S.items.get(i)||0)>0}).sort((a,b)=>(C.items[a].order??0)-(C.items[b].order??0));
    const bonus=(it,iid)=>[...STATS.filter(([k])=>+(it.bonus||{})[k]).map(([k,l])=>`${l} ${+it.bonus[k]>0?"+":""}${+it.bonus[k]}`),...(iid&&gearElem(iid)?[elemName(gearElem(iid))]:[]),...(it.grants||[]).filter(a=>C.abilities[a]).map(a=>"gives "+abilName(a))].join(" · ");
    const opts=ids.map(i=>{const it=C.items[i],free=ownedFree(i)>0||mine.has(i),others=whoHas(i).filter(n=>n!==charDef(id).name);
      return {label:it.name||"?",sub:(twoH(it)?"Both hands · ":"")+(bonus(it,i)||((EQ_TYPES.find(t=>t[0]===eqType(it))||[0,""])[1])),right:i===cur?"On":!free&&others.length?others[0]:"",disabled:i===cur||!free,
        run:()=>{equipTo(id,slot,i);notify(`${charDef(id).name} equipped ${it.name}`,1400);back()}}});
    return {title:SLOTS_EQ.find(s=>s[0]===slot)[1],opts:[...opts,...(cur?[{label:"(take it off)",run:()=>{unequipSlot(id,slot);back()}}]:[]),{label:"Back",run:back}],empty:"",
      body:ids.length?"":`<div class="mdesc msub">You don't have anything that goes here.</div>`}},
  useon:t=>{const id=t.who,list=invList().filter(i=>itemKind(C.items[i])==="consumable"&&(C.items[i].use||[]).length);
    return {title:`Use on ${charDef(id).name}`,opts:[...list.map(i=>({label:C.items[i].name||"?",right:"×"+S.items.get(i),sub:C.items[i].description||"",run:()=>useItem(i,id)})),{label:"Back",run:back}],
      body:list.length?"":`<div class="mdesc msub">You don't have any items that can be used here.</div>`}},
  abils:t=>{const id=t.who,c=charSt(id),pool=abilityPool(id),act=(c.abil||[]).filter(a=>pool.includes(a));
    return {title:`${charDef(id).name} — Abilities`,opts:[...[0,1,2,3].map(i=>({label:`Slot ${i+1}: ${act[i]?abilName(act[i]):"—"}`,sub:act[i]?abilSummary(C.abilities[act[i]]):"",run:()=>push("abilpick",{who:id,slot:i})})),{label:"Back",run:back}],
      body:`<div class="mdesc msub">${pool.length} abilit${pool.length===1?"y":"ies"} to choose from (from equipment and the character).</div>`}},
  abilpick:t=>{const id=t.who,pool=abilityPool(id),c=charSt(id);
    const set=a=>{const cur=(c.abil||[]).filter(x=>pool.includes(x));
      if(!a)cur.splice(t.slot,1);else{const j=cur.indexOf(a);if(j>=0)cur.splice(j,1);const i=Math.min(t.slot,cur.length);if(j<0&&i<cur.length)cur[i]=a;else cur.splice(i,0,a)}
      c.abil=cur.slice(0,4);back()};
    return {title:`Ability ${t.slot+1}`,opts:[...pool.map(a=>({label:abilName(a),sub:C.abilities[a].description||"",run:()=>set(a)})),{label:"(empty)",run:()=>set(null)},{label:"Back",run:back}],
      empty:"",body:pool.length?"":`<div class="mdesc msub">No abilities to choose from yet — they come from equipment and the character.</div>`}},
  items:t=>{const list=invList();
    const opts=list.map(id=>{const it=C.items[id],k=itemKind(it),w=k==="equipment"?whoHas(id):[];return {label:it.name||"(unnamed)",sub:w.length?"Equipped: "+w.join(", "):"",right:k==="key"?"Key":k==="equipment"?(S.items.get(id)>1?"×"+S.items.get(id):"Gear"):"×"+S.items.get(id),run:()=>push("item",{item:id})}});
    const cur=list[t.sel];
    return {title:"Items",opts,empty:"You're not carrying anything.",body:(cur?`<div class="mdesc">${esc(C.items[cur].description||"")}</div>`:"")+goldLine()}},
  item:t=>{const it=C.items[t.item],usable=itemKind(it)!=="equipment"&&(it.use||[]).length>0;
    return {title:it.name||"Item",opts:[{label:"Use",disabled:!usable,run:()=>useItem(t.item)},{label:"Back",run:back}],
      body:`<div class="mdesc">${esc(it.description||"")}${itemFx(it).length?`<br><span class="msub">In battle: ${esc(itemFx(it).map(itemFxText).join(" · "))}</span>`:""}${usable?"":`<br><span class="msub">${itemFx(it).length?"Only usable in battle.":"This can't be used right now."}</span>`}</div>`}},
  save:()=>slotScreen("Save Game",(i,d)=>d?push("confirm",{q:`Overwrite slot ${i}?`,yes:()=>saveTo(i)}):saveTo(i)),
  load:()=>slotScreen("Load Save",(i,d)=>d&&push("confirm",{q:`Load slot ${i}? Unsaved progress will be lost.`,yes:()=>loadFrom(i)}),true),
  confirm:t=>({title:t.q,opts:[{label:"Yes",run:t.yes},{label:"No",run:back}]}),
};
function slotScreen(title,pick,needData){
  if(menuSlots===null)return {title,opts:[],empty:"Loading…"};
  if(menuSlots==="none")return {title,opts:[],empty:"Saving needs you to be signed in to Claude."};
  return {title,opts:Array.from({length:SLOTS},(_,k)=>{const i=k+1,d=menuSlots[i];
    return {label:`Slot ${i}`,sub:d?`${d.label||""} · ${fmtTime(d.savedAt)}`:"Empty",disabled:needData&&!d,run:()=>pick(i,d)}})}
}
function renderMenu(){
  const el=$("menu");if(!menu){el.hidden=true;return}
  const t=mtop(),sc=SCREENS[t.id](t);t.opts=sc.opts;if(t.sel>=sc.opts.length)t.sel=Math.max(0,sc.opts.length-1);
  el.hidden=false;
  el.innerHTML=`<div class="mpanel"><div class="mtitle">${esc(sc.title)}</div><ul class="mlist">${sc.opts.map((o,i)=>`<li data-mi="${i}" class="${i===t.sel?"on":""} ${o.disabled?"dis":""}"><span>${esc(o.label)}${o.sub?`<small>${esc(o.sub)}</small>`:""}</span>${o.right?`<em>${esc(o.right)}</em>`:""}</li>`).join("")||`<li class="dis"><span>${esc(sc.empty||"")}</span></li>`}</ul>${sc.body||""}<div class="mhint">A select · B back${menu.stack.length===1?" · Y close":""}</div></div>`;
}
function menuMove(d){const t=mtop(),n=(t.opts||[]).length;if(!n)return;t.sel=(t.sel+d+n)%n;renderMenu()}
function menuA(){const t=mtop(),o=(t.opts||[])[t.sel];if(o&&!o.disabled&&o.run)o.run()}
$("menu").addEventListener("click",e=>{const li=e.target.closest("[data-mi]");if(!li){if(e.target.id==="menu")closeMenu();return}const t=mtop();t.sel=+li.dataset.mi;renderMenu();menuA()});
function equipTo(id,slot,iid){                     // like equipItem, but a one-handed item goes into the hand slot that was picked
  const it=C.items[iid],c=charSt(id),e=c.equip;
  if((slot==="hand1"||slot==="hand2")&&it&&!twoH(it)){const hpBefore=maxStats(id).hp;
    for(const k of ["hand1","hand2","armour","accessory"])if(e[k]===iid&&k!==slot)delete e[k];               // moving it between hands
    const cur=e[slot];if(cur&&twoH(C.items[cur])){delete e.hand1;delete e.hand2}
    const other=slot==="hand1"?"hand2":"hand1";if(e[other]&&twoH(C.items[e[other]])){delete e.hand1;delete e.hand2}
    e[slot]=iid;autoAssign(id,it.grants||[]);const hpAfter=maxStats(id).hp;c.hp=Math.max(1,Math.min(hpAfter,c.hp+(hpAfter-hpBefore)));return true}
  return equipItem(id,iid);
}
async function dismissMember(id){
  const t=C.things[id],name=charDef(id)?.name||"?";closeMenu();
  const page=((t&&t.battle&&t.battle.dismiss)||[]).find(p=>allOK(p.when));
  if(page){await runScript(page.steps||[],{self:id,speaker:name});return}
  if(t&&t.battle&&(t.battle.dismiss||[]).length)return;              // pages exist but none apply right now
  await runScript([{type:"ask",text:`Dismiss ${name} from the party?`,yes:[{type:"leave",who:"self"}],no:[]}],{self:id,speaker:name});
}
async function useItem(id,target){
  const it=C.items[id];closeMenu();
  const done=await runScript(it.use||[],{self:null,speaker:"",target:target||null});
  if(done!==false&&itemKind(it)==="consumable"){const n=(S.items.get(id)||0)-1;n>0?S.items.set(id,n):S.items.delete(id);S.ver++;renderProgress()}   // "End cutscene" = not used up
}
// ---- save / load (private per player: data/users/<id>/slotN) ----
function snapshotState(){
  return {gone:[...S.gone],flags:[...S.flags],items:Object.fromEntries(S.items),visited:[...S.visited],passed:[...S.passed],pos:restingPositions(),home:S.home||{},face:S.face,ties:S.ties,
    player:{map:P.map,x:P.x,y:P.y,face:P.face},lastWorld:lastWorld||null,party:S.party,chars:S.chars,gold:goldNow(),imbue:S.imbue||{},battery:batteryNow(),rackSize:S.rackSize??null,lib:S.lib||[],selfSample:S.selfSample||null,temp:S.temp||{},charge:S.charge||{},synthHome:S.synthHome||{},safe:S.safe||null,synthTest:S.synthTest||null};
}
function placeLabel(){if(P.map!=="world")return roomName(P.map);const id=placeIdAt(P.x,P.y);if(id)return locName(id);const p=fromWorld(P.x,P.y);return placeOf(p.c,p.r)}
async function saveTo(i){
  const ref=await slotsRef();if(!ref){notify("Saving needs you to be signed in");return}
  try{const data=JSON.parse(JSON.stringify({savedAt:Date.now(),label:placeLabel(),state:snapshotState()}));await ref.doc("slot"+i).set(data);
    menuSlots[i]=data;closeMenu();notify(`Saved to slot ${i}`,1600)}
  catch(e){notify(e&&e.code==="quota_exceeded"?"Storage is full":"Couldn't save — try again",2000)}
}
async function loadFrom(i){
  const d=menuSlots&&menuSlots[i];if(!d||!d.state)return;
  const st=JSON.parse(JSON.stringify(d.state));   // own copy: saved data comes back read-only, and the game must be free to change it
  closeMenu();closeDlg();setMap(false);
  S.flags.clear();(st.flags||[]).forEach(f=>S.flags.add(f));S.gone=new Set(st.gone||[]);S.imbue=st.imbue||{};S.battery=st.battery??null;S.rackSize=st.rackSize??null;S.lib=st.lib||[];S.selfSample=st.selfSample||null;S.temp=st.temp||{};S.charge=st.charge||{};S.synthHome=st.synthHome||{};S.safe=st.safe||null;if(st.synthTest)S.synthTest=st.synthTest;
  S.items.clear();for(const [k,v] of Object.entries(st.items||{}))if(+v>0)S.items.set(k,+v);
  S.visited.clear();(st.visited||[]).forEach(v=>S.visited.add(v));
  S.passed.clear();(st.passed||[]).forEach(v=>S.passed.add(v));
  clearMoves();for(const k in anim)delete anim[k];S.ties={};S.pos={};clearBlobs();
  const p=st.player||{};const m=p.map&&p.map!=="world"&&!C.rooms[p.map]?"world":(p.map||"world");
  placePlayer(+p.x||0,+p.y||0,m);P.face=Array.isArray(p.face)?p.face:[0,1];
  S.pos=st.pos||{};S.home=st.home||{};clearIdle();S.face=st.face||{};S.ties=st.ties||{};lastWorld=st.lastWorld||null;
  S.party=Array.isArray(st.party)&&st.party.length?st.party:["player"];S.chars=st.chars&&typeof st.chars==="object"?st.chars:{};
  S.gold=Number.isFinite(+st.gold)&&st.gold!=null?Math.max(0,Math.round(+st.gold)):null;S.goldShown=false;renderGoldHud();
  S.ver++;autoRan.clear();lastLoc=undefined;lastHud="";hud(true);renderProgress();notify(`Loaded slot ${i}`,1600);
}
