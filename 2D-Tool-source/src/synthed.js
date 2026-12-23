
// ======================= Editor: Synth tab (settings/synth), modules, samples =======================
let synthView="";                                                // "" = general settings, else a function code
function openSynth(code){const d=structuredClone((C.settings||{}).synth||{});synthView=code||"";
  if(code){d.functions=d.functions||{};d.functions[code]=structuredClone(synthFn(code,d))}
  openEditorDraft("settings","synth",d);cat="synth";renderCats()}
function renderSynthList(head,match){
  const mods=byOrder("items").filter(id=>C.items[id].kind==="module");
  let html=`<p class="help">The Serpent Synth. Its <b>modules</b> are items (Items → Kind: Synth module), so you decide where the player finds each one. Here you set how every function works and what each filter adds. Battle effects are ordinary Abilities.</p>
  <ul class="items"><li tabindex="0" data-act="synthopen" data-code=""><span class="ic" style="background:#2f5d62">⚙</span><div><div class="nm">General settings</div><div class="sub">Battery ${batteryMaxOf()} · up to ${+synthCfg().filterCap||3} of a filter · ${synthCfg().rack.sizes.map(s=>s[1]+"×"+s[0]).join(" → ")} · sampling</div></div></li></ul>
  <div class="sec">Functions</div><ul class="items">${SYNTH_CODES.filter(c=>match(synthFn(c).name+" "+c)).map(c=>{const fn=synthFn(c),A=fn.ability&&C.abilities[fn.ability];
    return `<li tabindex="0" data-act="synthopen" data-code="${c}"><span class="ic" style="background:${fn.on?"#4b3f72":"#444"};font-size:12px">${c}</span><div><div class="nm">${esc(fn.on?fn.name||c:"(empty slot)")}</div><div class="sub">${fn.on?esc(OW_KIND_TEXT[OW_KINDS[c]].split(" (")[0])+" · Battle: "+(A?esc(A.name||"ability"):"no ability yet"):"Not in use"}</div></div></li>`}).join("")}</ul>
  <div class="sec">Modules (${mods.length})</div>${mods.length?`<ul class="items">${mods.map(id=>{const it=C.items[id];return `<li tabindex="0" data-open="items:${esc(id)}"><span class="ic" style="background:#3d5a3a;font-size:11px">${esc(famName(it.family).slice(0,3))}</span><div><div class="nm">${esc(it.name||"(unnamed)")}</div><div class="sub">${esc(famName(it.family))}${it.cross?" · crossing version":""} · battery ${+it.cost||0}</div></div></li>`}).join("")}</ul>`:`<p class="muted">No module items yet.</p>`}
  ${canEdit?`<button class="btn" type="button" data-act="synthmods">Make the 10 standard modules</button> <span class="muted" style="font-size:12px">(one item per family that doesn't have one yet)</span>`:""}`;
  return html}
const batteryMaxOf=()=>Math.max(1,Math.round(+synthCfg().battery.max||100));
function synthFormHTML(d){
  if(synthView)return synthFnHTML(d,synthView);
  const b={...DEF_SYNTH.battery,...(d.battery||{})},rk={...DEF_SYNTH.rack,...(d.rack||{})},bo={...DEF_SYNTH.bolts,...(d.bolts||{})},sp={...DEF_SYNTH.sampling,...(d.sampling||{})};
  if(!d.rack||!Array.isArray(d.rack.sizes)){d.rack={...rk,sizes:structuredClone(rk.sizes)}}
  return `<h2>Synth — general settings</h2><p class="help"><a href="#" data-act="synthlist">← All functions</a></p>
  <div class="sec">Battery</div><div class="help">Shared by the synth and sampling. Battle uses drain it; overworld uses are free while it's above 0. A “Change battery” step refills or drains it.</div>
  <div class="grid4">${fIn("Battery size","battery.max",b.max,{k:"n"})}${fIn("A new game starts with","battery.start",b.start,{k:"n"})}</div>
  <div class="sec">Filters</div>${fIn("Most copies of one filter that count on a path (later copies do nothing)","filterCap",d.filterCap??3,{k:"n"})}
  <div class="sec">Rack sizes</div><div class="help">Rows × columns, smallest first. A “Set synth rack size” step moves the player to one of these.</div>
  <div class="rows">${d.rack.sizes.map((s,i)=>`<div class="row"><span class="muted" style="flex:none">Size ${i+1}</span><input class="n" data-p="rack.sizes.${i}.1" data-k="n" type="number" min="1" max="8" value="${esc(s[1])}" aria-label="Rows" ${ro()}><span class="muted" style="flex:none">rows ×</span><input class="n" data-p="rack.sizes.${i}.0" data-k="n" type="number" min="1" max="8" value="${esc(s[0])}" aria-label="Columns" ${ro()}><span class="muted" style="flex:none">columns</span>${d.rack.sizes.length>1?xBtn(`rack.sizes.${i}`):""}</div>`).join("")}</div>${addBtn("rack.sizes","rackSize","+ Size")}
  ${fSel("A new game starts with","rack.start",String(rk.start||0),d.rack.sizes.map((s,i)=>[String(i),`Size ${i+1} (${s[1]}×${s[0]})`]),{k:"n"})}
  <div class="sec">Bolts</div><div class="help">What changes cost away from a Mod Station (they're free at one).</div>
  <div class="grid4">${fIn("Move or swap a module","bolts.move",bo.move,{k:"n"})}${fIn("Remove a module","bolts.remove",bo.remove,{k:"n"})}${fIn("Move a patch cord","bolts.cord",bo.cord,{k:"n"})}</div>
  <div class="sec">Sampling in battle</div><div class="help">Chance = the monster's own rate + (share of HP lost × HP weight) + status bonus × number of statuses on it + Amplifier bonuses, kept between the lowest and highest.</div>
  <div class="grid4">${fIn("HP weight (%)","sampling.hpWeight",sp.hpWeight,{k:"n"})}${fIn("Bonus per status (%)","sampling.statusBonus",sp.statusBonus,{k:"n"})}${fIn("Lowest chance (%)","sampling.min",sp.min,{k:"n"})}${fIn("Highest chance (%)","sampling.max",sp.max,{k:"n"})}</div>
  <p class="help">Example: a monster with rate 20 at half HP with one status → ${Math.round(clamp(20+.5*(+sp.hpWeight||0)+(+sp.statusBonus||0),+sp.min||0,+sp.max||100))}%.</p>
  <div class="sec">Objects</div>${fIn("Objects' Temp and Charge go back to normal when the player is more than this many tiles away","resetDist",d.resetDist??40,{k:"n"})}`}
function modRows(p,list,fields,bt){return `<div class="rows">${(list||[]).map((m,i)=>`<div class="row" style="flex-wrap:wrap">${sel(`${p}.${i}.field`,m.field||fields[0][0],fields,{rr:1,aria:"What"})}${m.field==="grant"?sel(`${p}.${i}.element`,m.element||"",elemOpts(),{aria:"Element"}):""}<label class="muted" style="display:flex;align-items:center;gap:4px">${m.field==="grant"?"turns":"+"}<input class="n" data-p="${p}.${i}.amount" data-k="n" type="number" value="${esc(m.amount??1)}" aria-label="Amount" ${ro()}></label>${xBtn(`${p}.${i}`)}</div>`).join("")}</div>${addBtn(p,bt?"btMod":"owMod",bt?"+ Battle bonus":"+ Overworld bonus")}`}
function synthFnHTML(d,code){
  const fn=d.functions[code],kind=OW_KINDS[code],uses=OW_USES[kind],A=fn.ability&&C.abilities[fn.ability];
  const owF=OW_FIELDS.filter(f=>uses.includes(f[0])),owFields=owF.length?owF:OW_FIELDS;
  return `<h2>${esc(code)} — ${esc(fn.name||"(empty slot)")}</h2><p class="help"><a href="#" data-act="synthlist">← All functions</a> · ${esc(famName(codeOsc(code)))}${code.includes("I")?" + Inverter":""}${code.endsWith("R")?" + Reflector":""}</p>
  <label style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><input type="checkbox" data-p="functions.${code}.on" data-k="c" ${fn.on?"checked":""} ${ro()}><span>This function is in use</span></label>
  ${fIn("Name (shown in the synth menus)",`functions.${code}.name`,fn.name)}
  <div class="sec">Overworld</div><p class="help">${esc(OW_KIND_TEXT[kind])} The behaviour is built in; its numbers are yours.</p>
  ${uses.length?`<div class="grid4">${uses.map(k=>fIn((OW_FIELDS.find(f=>f[0]===k)||[0,k])[1],`functions.${code}.ow.${k}`,fn.ow[k]??0,{k:"n"})).join("")}</div>`:`<p class="muted">No numbers to set.</p>`}
  <div class="sec">Battle</div><div class="help">The Ability this function uses in battle (make it in Abilities: element, damage, statuses, stat changes, healing…). ${code[0]==="S"?"Sonic functions use the loaded sample's ability instead, where there is one; set one here as a fallback if you like.":""}</div>
  ${fSel("Ability",`functions.${code}.ability`,fn.ability||"",[["","— none —"],...abilOpts().filter(o=>o[0])])}${A?`<p class="help">${esc(abilSummary(A))}</p>`:""}
  <div class="sec">Filters</div><div class="help">What one copy of each filter adds to this function. Each copy adds it again, up to the cap (${+synthCfg().filterCap||3}). Leave a filter empty if it does nothing here — the synth screen will say so.</div>
  ${FILTERS.map(([f,nm,w])=>`<div class="card" style="padding:10px;margin:8px 0"><b>${esc(nm)}</b> <span class="muted">(${w})</span>
    <div class="muted" style="margin:6px 0 2px">Overworld</div>${modRows(`functions.${code}.filters.${f}.ow`,fn.filters[f].ow,owFields,false)}
    <div class="muted" style="margin:6px 0 2px">Battle</div>${modRows(`functions.${code}.filters.${f}.bt`,fn.filters[f].bt,BT_FIELDS,true)}</div>`).join("")}`}
function cleanSynth(d,num){
  const b=d.battery||{};d.battery={max:num(b.max,1,99999,100)};d.battery.start=num(b.start,0,d.battery.max,d.battery.max);
  d.filterCap=num(d.filterCap,1,12,3);
  const rk=d.rack||{};const sizes=(rk.sizes||[]).map(s=>[num(s&&s[0],1,8,2),num(s&&s[1],1,8,2)]);d.rack={sizes:sizes.length?sizes:structuredClone(DEF_SYNTH.rack.sizes)};d.rack.start=num(rk.start,0,d.rack.sizes.length-1,0);
  const bo=d.bolts||{};d.bolts={move:num(bo.move,0,9999,1),remove:num(bo.remove,0,9999,1),cord:num(bo.cord,0,9999,2)};
  const sp=d.sampling||{};d.sampling={hpWeight:num(sp.hpWeight,0,100,50),statusBonus:num(sp.statusBonus,0,100,15),min:num(sp.min,0,100,1),max:num(sp.max,0,100,95)};
  d.resetDist=num(d.resetDist,1,999,40);
  const fns={};for(const c of SYNTH_CODES){const f=(d.functions||{})[c];if(!f)continue;const ow={};for(const k of OW_USES[OW_KINDS[c]])ow[k]=num(f.ow&&f.ow[k],0,9999,DEF_OW[c][k]??0);
    const filters={};for(const [fm] of FILTERS){const x=(f.filters||{})[fm]||{};const cm=(l,flds)=>(l||[]).filter(m=>flds.some(q=>q[0]===m.field)).map(m=>{const o={field:m.field,amount:num(m.amount,-9999,9999,1)};if(m.field==="grant")o.element=elemOr(m.element);return o});
      filters[fm]={ow:cm(x.ow,OW_FIELDS),bt:cm(x.bt,BT_FIELDS)}}
    fns[c]={name:String(f.name||"").trim(),on:!!f.on,ow,ability:C.abilities[f.ability]?f.ability:"",filters}}
  d.functions={...((C.settings||{}).synth||{}).functions,...fns}}
// ---- Items: Synth module kind ----
function moduleItemHTML(d){return `${fSel("Family","family",d.family||"amplifier",SYNTH_FAMILIES.map(f=>[f[0],f[1]]),{rr:1})}
  <label style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><input type="checkbox" data-p="cross" data-k="c" ${d.cross?"checked":""} ${ro()}><span>Crossing version — with signals coming in from the top and the left at once, the top one goes on down and the left one goes on right, both changed by this module</span></label>
  ${fIn("Battery cost (added to every path it's on, each time a path is used in battle)","cost",d.cost??1,{k:"n"})}
  <p class="help">The player owns it by having the item. ${famKind(d.family)==="osc"?"Only one oscillator of each kind counts — don't give the player two.":""}</p>`}
// ---- Samples on enemies, people and objects ----
function sampleHTML(d,isEnemy){const s=d.sample||{},on=isEnemy?s.on!==false:!!s.on,boost=s.boost||{};
  return `<div class="sec">Sample (Sonic oscillator)</div>
  <label style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><input type="checkbox" data-p="sample.on" data-k="c" ${on?"checked":""} ${ro()}><span>Can be sampled${isEnemy?"":" (with Rec sample)"}</span></label>
  ${on?`${fIn("Sample name (blank = its own name)","sample.name",s.name||"")}
  ${isEnemy?fIn("Base sample rate in battle (%)","sample.rate",s.rate??20,{k:"n"}):""}
  ${fSel("In battle (Play sample on an opponent / Listen to sample on yourself)","sample.ability",s.ability||"",[["","— no battle effect —"],...abilOpts().filter(o=>o[0])])}
  <div class="grid2">${fSel("Also gives an element for that battle to","sample.imbueSlot",s.imbueSlot||"",[["","— nothing —"],["weapon","the player's weapon"],["armour","the player's armour"]])}${s.imbueSlot?fSel("Element","sample.imbueEl",elemOr(s.imbueEl),elemOpts()):""}</div>
  <div class="muted" style="margin-top:8px">In the overworld (Listen to sample: runs on the player)</div><div class="help">Steps that run when the player listens to this sample. People, objects and floor triggers react to it being played at them through their own “When the synth hits it” pages (condition: Synth function used → Play sample, with this sample).</div>
  ${stepList("sample.steps",s.steps||[])}
  ${isEnemy?`<label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" data-p="sample.rare" data-k="c" ${s.rare?"checked":""} ${ro()}><span>Rare sample — can also be loaded into the Kinetic, Thermal and Electric oscillators</span></label>
  ${s.rare?["kinetic","thermal","electric"].map(o=>`<div class="card" style="padding:10px;margin:6px 0"><b>Loaded in the ${esc(famName(o))}</b><div class="help">Added to that oscillator's battle functions.</div>${modRows(`sample.boost.${o}`,boost[o]||[],BT_FIELDS,true)}</div>`).join(""):""}`:""}`:""}`}
function cleanSample(d,num,isEnemy){const s=d.sample;if(!s)return;const on=isEnemy?s.on!==false:!!s.on;if(!on){d.sample={on:false};return}
  const o={on:true,name:String(s.name||"").trim(),ability:C.abilities[s.ability]?s.ability:"",steps:s.steps||[]};
  if(isEnemy){o.rate=num(s.rate,0,100,20);if(s.rare){o.rare=true;o.boost={};for(const k of ["kinetic","thermal","electric"])o.boost[k]=((s.boost||{})[k]||[]).filter(m=>BT_FIELDS.some(q=>q[0]===m.field)).map(m=>{const x={field:m.field,amount:num(m.amount,-9999,9999,1)};if(m.field==="grant")x.element=elemOr(m.element);return x})}}
  if(s.imbueSlot==="weapon"||s.imbueSlot==="armour"){o.imbueSlot=s.imbueSlot;o.imbueEl=elemOr(s.imbueEl)}
  d.sample=o}
const sampleOpts=()=>[...byOrder("enemies").filter(id=>sampleOf("en:"+id)).map(id=>["en:"+id,"Monster › "+sampleName("en:"+id)]),...byOrder("things").filter(id=>sampleOf("th:"+id)).map(id=>["th:"+id,(C.things[id].kind==="object"?"Object › ":"Person › ")+sampleName("th:"+id)])];
async function makeStdModules(){if(!canEdit)return;const have=new Set(Object.values(C.items).filter(it=>it.kind==="module").map(it=>it.family));let n=0,o=Date.now();
  for(const [f,nm,k] of SYNTH_FAMILIES){if(have.has(f))continue;const id=uid("it");
    await db.collection("items").doc(id).set({name:nm,kind:"module",family:f,cross:false,cost:k==="osc"?2:1,description:"",buyPrice:0,sellPrice:0,use:[],order:o++});n++}
  notify(n?`Made ${n} module item${n>1?"s":""}.`:"Every family already has a module.");renderList()}
// ---- Synth on things (phase 3): weight / Temp / Charge on objects, and "When the synth hits it" pages on people, objects and floor triggers ----
const fnCodeOpts=()=>SYNTH_CODES.filter(c=>synthFn(c).on).map(c=>[c,`${synthFn(c).name||c} (${c})`]);
function synthThingHTML(d){const s=d.synth||{},obj=d.kind==="object";
  const val=(k,label)=>{const v=s[k]||{};return `<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-p="synth.${k}.on" data-k="c" data-rr="1" ${v.on?"checked":""} ${ro()}> Has ${label}</label>
    ${v.on?`<div class="grid2">${fIn(`Resting ${label}`,`synth.${k}.rest`,v.rest??0,{k:"n"})}</div>`:""}`};
  return `<div class="sec">Synth</div>
  ${obj?`${fIn("Weight — Push / Pull moves it if this is no more than the function's “Heaviest object” (blank = can't be moved; only 1×1 objects move)","synth.weight",s.weight??"",{k:"n",rr:1,ph:"can't be moved"})}
  ${s.weight!==""&&s.weight!=null?`<label style="display:flex;gap:8px;align-items:center;margin:0 0 10px"><input type="checkbox" data-p="synth.stays" data-k="c" ${s.stays?"checked":""} ${ro()}> Stays where it's pushed (otherwise it goes back when the player is far away)</label>`:""}
  ${val("temp","Temp")}${val("charge","Charge")}
  <p class="help">Heat / Cool and Power up / down move these: one use takes it straight to resting ± the function's power (never past it); the opposite function walks it back one power step per use. Pushed positions, Temp and Charge go back to normal when the player is more than ${Math.round(+synthCfg().resetDist||40)} tiles away (Synth → General settings) or leaves the map.</p>
  ${fIn("Reset distance for this object (tiles; blank = the Synth setting)","synth.reset",s.reset??"",{k:"n",ph:String(Math.round(+synthCfg().resetDist||40))})}`:""}
  <div class="muted" style="margin-top:8px">When the synth hits it</div>
  ${pagesHTML("synthPages",d.synthPages||[],"Runs right after any synth function lands on its tile (after the built-in effect: the sample is recorded, it's pushed, its Temp changed…). Use the condition “Synth function used” to react to one function or one sample — e.g. Play sample with “Bell” — and “Temp” / “Charge” to check its new value. With no page, the player just sees a short message.")}`}
function cleanSynthThing(d,num){
  if(d.synth){const s=d.synth,o={};
    if(d.kind==="object"){if(s.weight!==""&&s.weight!=null&&Number.isFinite(+s.weight)){o.weight=num(s.weight,0,99,1);if(s.stays)o.stays=true}
      for(const k of ["temp","charge"])if(s[k]&&s[k].on)o[k]={on:true,rest:num(s[k].rest??0,-99,99,0)};
      if(s.reset!==""&&s.reset!=null&&+s.reset>0)o.reset=num(s.reset,1,999,40)}
    if(Object.keys(o).length)d.synth=o;else delete d.synth}
  if(Array.isArray(d.synthPages)){if(!d.synthPages.length)delete d.synthPages}
  if(d.kind==="auto")delete d.synthPages}
function synthCondHTML(p,c){
  if(c.type==="synthUse"){const fns=c.fns||[];
    const val=`<div style="display:flex;flex-direction:column;gap:4px;width:100%">${fns.map((v,j)=>`<div style="display:flex;gap:4px">${sel(`${p}.fns.${j}`,v,fnCodeOpts(),{aria:"Function"})}${xBtn(`${p}.fns.${j}`)}</div>`).join("")}${addBtn(`${p}.fns`,"fnRef",fns.length?"+ Or another function":"+ Only these functions (none = any)")}
      ${sel(`${p}.sample`,c.sample||"",[["","with any sample (or none)"],...sampleOpts().map(([v,l])=>[v,"with sample: "+l])],{aria:"Sample"})}
      <span class="muted" style="font-size:12px">Only true in “When the synth hits it” pages (and steps inside them).</span></div>`;
    return [val,sel(`${p}.is`,c.is===false?"0":"1",[["1","was used on it"],["0","wasn't used on it"]],{k:"b"})]}
  if(c.type==="temp"||c.type==="charge"){const objs=byOrder("things").filter(id=>C.things[id].kind==="object"&&C.things[id].synth&&C.things[id].synth[c.type]);
    const val=sel(`${p}.who`,c.who||"self",[["self","This object"],...objs.map(id=>[id,(C.things[id].name||"(unnamed)")+" — "+whereThing(C.things[id])])],{aria:"Which object"})
      +sel(`${p}.op`,c.op||"ge",[["ge","is at least"],["le","is at most"],["eq","is exactly"]],{aria:"Compare"})+`<input class="n" data-p="${p}.n" data-k="n" type="number" value="${esc(c.n??1)}" aria-label="Value" ${ro()}>`;
    return [val,sel(`${p}.is`,c.is===false?"0":"1",[["1","true"],["0","not true"]],{k:"b"})]}
  return null}
function synthValStepHTML(p,s){const k=s.type==="setTemp"?"temp":"charge",objs=byOrder("things").filter(id=>C.things[id].kind==="object"&&C.things[id].synth&&C.things[id].synth[k]);
  return sel(`${p}.who`,s.who||"self",[["self","This object"],...objs.map(id=>[id,C.things[id].name||"(unnamed)"])],{aria:"Object"})+sel(`${p}.mode`,s.mode||"set",[["set","Set to"],["add","Add (negative lowers)"],["reset","Back to resting"]],{rr:1,aria:"How"})
    +(s.mode==="reset"?"":`<input class="n" data-p="${p}.n" data-k="n" type="number" value="${esc(s.n??1)}" aria-label="Value" ${ro()}>`)
    +`<span class="muted" style="flex:1 1 100%;font-size:12px">Only objects with ${k==="temp"?"Temp":"Charge"} turned on (in their Synth section). Not limited by the synth's power; it still goes back to resting when the player is far away.</span>`}
function placeTempHTML(d){const t=+d.temp||0;
  return `<div class="sec">Temperature</div><div class="grid2">${fIn("Temp (0 = normal; below 0 = cold, above 0 = hot)","temp",d.temp??0,{k:"n",rr:1})}${t?fIn("HP lost each time","tempDmg",d.tempDmg??1,{k:"n"})+fIn("Every (seconds)","tempRate",d.tempRate??2,{k:"n"}):""}</div>
  ${t?`<p class="help">While the player is in this place (its painted tiles, or a room that's part of it) every party member loses this much HP — never below 1 — unless ${t<0?"Cold":"Heat"} resist is on with a power of at least ${Math.abs(t)}.</p>`:""}`}
