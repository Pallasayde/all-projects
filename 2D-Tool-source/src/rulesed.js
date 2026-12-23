
// ======================= Editor: Statuses tab, Battle rules (Settings) =======================
function renderStatusList(head,match){
  let html=head("+ New")+`<p class="help">Statuses like Burn, Freeze or Shock. Abilities and items can cause or cure them; so can cutscene steps (Select and affect party member). An icon, if set, shows before the character's name while they have it.</p>`;
  const ids=byOrder("statuses").filter(id=>match(C.statuses[id].name||""));
  html+=`<ul class="items">${ids.map(id=>{const sd=C.statuses[id],sp=sd.icon&&C.sprites[sd.icon];
    return `<li tabindex="0" data-open="statuses:${esc(id)}"><span class="ic" style="${sp?`background-image:url('${blobURL(sp.assetId)}')`:"background:#8a3a3a"}">${sp?"":"☍"}</span><div><div class="nm">${esc(sd.name||"(unnamed)")}</div><div class="sub">${esc(statusSummary(sd))}</div></div></li>`}).join("")}</ul>`;
  if(!Object.keys(C.statuses||{}).length)html+=`<p class="muted">No statuses yet.</p>`;
  return html}
function statusSummary(sd){const t=(+sd.tmin||1)===(+sd.tmax||sd.tmin||1)?`${+sd.tmin||1} turn${(+sd.tmin||1)==1?"":"s"}`:`${+sd.tmin||1}–${+sd.tmax} turns`;
  const fx=(sd.effects||[]).map(e=>e.kind==="hp"?`−${+e.amount||0} HP/turn`:e.kind==="hpPct"?`−${+e.amount||0}% HP/turn`:e.kind==="healPct"?`+${+e.amount||0}% HP/turn`:e.kind==="skip"?`${+e.amount||0}% skip turn`:e.kind==="stat"?`${statName(e.stat)} ${+e.amount>0?"+":""}${+e.amount||0}`:"").filter(Boolean);
  return [t,...fx,sd.after==="stay"?"stays after battle":"ends with the battle"].join(" · ")}
function statusFormHTML(d){
  const icon=d.icon&&C.sprites[d.icon];
  return `<h2>${esc(d.name||"New status")}</h2>${dupBtn()}${fIn("Name","name",d.name)}<label class="f"><span>Description (for you)</span><textarea data-p="description" ${ro()}>${esc(d.description||"")}</textarea></label>
  <label class="f"><span>Icon (shown before the character's name)</span><div style="display:flex;gap:10px;align-items:center">${sel("icon",d.icon||"",[["","— none —"],...spriteOpts().slice(1)],{rr:1,aria:"Icon"})}${icon?`<span class="prev" style="background-image:url('${blobURL(icon.assetId)}');width:32px;height:32px;flex:none"></span>`:""}</div></label>
  <div class="sec">How long it lasts</div><div class="help">In battle turns. A random number between the two each time it's caused (same number = always that long). Causing it again while it's on keeps the longer of the two.</div>
  <div class="grid4">${fIn("At least (turns)","tmin",d.tmin??2,{k:"n"})}${fIn("At most (turns)","tmax",d.tmax??(d.tmin??3),{k:"n"})}</div>
  <div class="sec">What it does in battle</div><div class="help">Turn effects happen at the end of each round. “Lose their turn” is checked at the start of the character's turn. Stat changes last while the status does (Dodge % and ACC can be changed too).</div>
  <div class="rows">${(d.effects||[]).map((e,i)=>`<div class="row" style="flex-wrap:wrap;gap:6px">${sel(`effects.${i}.kind`,e.kind||"hpPct",STATUS_FX,{rr:1,aria:"Effect"})}${e.kind==="stat"?sel(`effects.${i}.stat`,e.stat||"spd",BUFF_STATS,{aria:"Stat"}):""}<label class="muted" style="display:flex;align-items:center;gap:4px">${e.kind==="stat"?"by":"amount"}<input class="n" data-p="effects.${i}.amount" data-k="n" type="number" value="${esc(e.amount??5)}" aria-label="Amount" ${ro()}></label>${xBtn(`effects.${i}`)}</div>`).join("")}</div>${addBtn("effects","stFx","+ Effect")}
  <div class="sec">Outside battle</div>
  ${fSel("After the battle it","after",d.after||"end",[["end","ends"],["stay","stays until cured (or its turns run out in a later battle)"]],{rr:1})}
  ${d.after==="stay"?`<div class="help">While it stays, walking can hurt (never below 1 HP). Leave “every” at 0 for no effect.</div>
  <div class="grid4">${fIn("Every … steps","walk.every",d.walk?.every??0,{k:"n"})}${fIn("Lose","walk.amount",d.walk?.amount??1,{k:"n"})}${fSel("Of","walk.pct",d.walk?.pct?"1":"0",[["0","HP"],["1","% of max HP"]],{k:"b"})}</div>`:""}
  <p class="muted">Used by: ${esc(usesOfStatus(dId).join(", ")||"nothing yet")}</p>`}
function usesOfStatus(id){if(!id)return [];const u=[];
  for(const a in C.abilities)if(abilEffects(C.abilities[a]).some(e=>(e.type==="status"||e.type==="cure")&&e.status===id))u.push(C.abilities[a].name||"ability");
  for(const i in C.items)if(((C.items[i].battle||{}).effects||[]).some(e=>(e.effect==="status"||e.effect==="cure")&&e.status===id))u.push(C.items[i].name||"item");
  return u}
function cleanStatus(d,num){d.tmin=num(d.tmin,1,99,2);d.tmax=num(d.tmax,d.tmin,99,d.tmin);d.after=d.after==="stay"?"stay":"end";
  d.effects=(d.effects||[]).filter(e=>STATUS_FX.some(f=>f[0]===e.kind)).map(e=>{const o={kind:e.kind,amount:num(e.amount,-999,999,0)};if(e.kind==="stat")o.stat=BUFF_STATS.some(s=>s[0]===e.stat)?e.stat:"spd";return o});
  if(d.after==="stay"){const w=d.walk||{};d.walk={every:num(w.every,0,9999,0),amount:num(w.amount,0,9999,1),pct:!!w.pct}}else delete d.walk;
  if(d.icon&&!C.sprites[d.icon])d.icon=""}

// ---- Settings → Battle rules ----
function battleRulesHTML(d){
  if(!Array.isArray(d.elements)||!d.elements.length)d.elements=structuredClone(elements());
  if(!d.typeChart)d.typeChart=structuredClone(typeChart());
  const els=d.elements,m={...DEF_MATH,...(d.battleMath||{})};
  const cell=(a,b)=>{const v=(d.typeChart[a]||{})[b];const n=v==null||v===""?1:+v;return `<td><input class="n tchart${n>1?" up":n<1?" dn":""}" data-p="typeChart.${a}.${b}" data-k="n" type="number" step="0.05" min="0" value="${esc(v??1)}" aria-label="${esc((els.find(e=>e.id===a)||{}).name)} attacking ${esc((els.find(e=>e.id===b)||{}).name)}" ${ro()}></td>`};
  return `<div class="sec">Battle rules</div>
  <div class="muted" style="margin:6px 0 4px">Types (elements)</div><div class="help">Every fighter has a type, and so does every ability. The first type is everyone's default (Neutral). Renaming a type is safe; deleting one turns things of that type into the default.</div>
  <div class="rows">${els.map((e,i)=>`<div class="row"><input type="color" data-p="elements.${i}.color" value="${esc(/^#[0-9a-f]{6}$/i.test(e.color||"")?e.color:"#888888")}" aria-label="Colour" ${ro()} style="width:44px;height:36px;padding:2px;flex:none"><input data-p="elements.${i}.name" value="${esc(e.name||"")}" aria-label="Type name" ${ro()}>${i?xBtn(`elements.${i}`):`<span class="muted" style="flex:none;font-size:12px">default</span>`}</div>`).join("")}</div>${addBtn("elements","element","+ Type")}
  <div class="muted" style="margin:12px 0 4px">Type chart</div><div class="help">How much damage a move of the row's type does to a fighter of the column's type (1 = normal, 1.25 = 25% more, 0.75 = 25% less).</div>
  <div style="overflow-x:auto"><table class="tchartt"><tr><th class="corner">Move ↓ / Target →</th>${els.map(e=>`<th style="background:${esc(e.color)}">${esc(e.name)}</th>`).join("")}</tr>${els.map(a=>`<tr><th style="background:${esc(a.color)}">${esc(a.name)}</th>${els.map(b=>cell(a.id,b.id)).join("")}</tr>`).join("")}</table></div>
  <div class="muted" style="margin:12px 0 4px">Damage maths</div><div class="help">Damage = (power + STR + synth boosts), then the target's DEF, × the type chart, × a small random spread (a bell curve: most hits land close to the middle), never below the minimum.</div>
  ${fSel("DEF works by","battleMath.formula",m.formula,DMG_FORMULAS,{rr:1})}
  <div class="grid4">${m.formula==="hyper"?fIn("K (the DEF that halves damage)","battleMath.K",m.K,{k:"n"}):m.formula==="expo"?fIn("Base (0–1, e.g. 0.95)","battleMath.base",m.base,{k:"n"}).replace('inputmode="numeric"','inputmode="decimal" step="any"'):fIn("Factor (e.g. 0.5 = half of DEF)","battleMath.sub",m.sub,{k:"n"}).replace('inputmode="numeric"','inputmode="decimal" step="any"')}${fIn("Random spread (% — one standard deviation)","battleMath.spread",m.spread,{k:"n"}).replace('inputmode="numeric"','inputmode="decimal" step="any"')}${fIn("Minimum damage","battleMath.minDmg",m.minDmg,{k:"n"})}</div>
  <p class="help">${mathExample(m)}</p>`}
function mathExample(m){const dm=d=>{const K=Math.max(1,+m.K||100);return m.formula==="expo"?Math.pow(clamp(+m.base||0,0,1),d):m.formula==="subtract"?null:K/(K+d)};
  const ex=[0,10,25,50,100].map(d=>{const x=dm(d);return x==null?`DEF ${d}: −${Math.round(d*(+m.sub||0)*10)/10}`:`DEF ${d}: ${Math.round(x*100)}%`});
  return "Example — share of damage that gets through: "+ex.join(" · ")+`. With a spread of ${+m.spread||0}%, about 2 in 3 hits land within ±${+m.spread||0}% of the middle.`}
function cleanRules(d){
  const els=(d.elements||[]).filter(e=>e&&e.id).map(e=>({id:String(e.id),name:String(e.name||"").trim()||"Unnamed",color:/^#[0-9a-f]{6}$/i.test(e.color||"")?e.color:"#888888"}));
  if(els.length){d.elements=els;const ok=new Set(els.map(e=>e.id)),ch={};
    for(const a of els){const row={};for(const b of els){const v=Number(((d.typeChart||{})[a.id]||{})[b.id]);if(Number.isFinite(v)&&v>=0&&v!==1)row[b.id]=Math.round(v*100)/100}if(Object.keys(row).length)ch[a.id]=row}
    d.typeChart=ch;void ok}
  const m={...DEF_MATH,...(d.battleMath||{})},f=(v,a,b,def)=>{v=Number(v);return Number.isFinite(v)?clamp(v,a,b):def};
  d.battleMath={formula:DMG_FORMULAS.some(x=>x[0]===m.formula)?m.formula:"hyper",K:f(m.K,1,99999,100),base:f(m.base,0,1,.95),sub:f(m.sub,0,10,.5),spread:f(m.spread,0,50,3),minDmg:Math.round(f(m.minDmg,0,9999,1))}}
// "learns at level N" list (player in Settings, people under Battle)
function learnListHTML(p,list){return `<div class="rows">${(list||[]).map((r,i)=>`<div class="row"><label class="muted" style="display:flex;align-items:center;gap:4px;flex:none">Lv<input class="n" data-p="${p}.${i}.lvl" data-k="n" type="number" min="1" max="99" value="${esc(r.lvl??2)}" aria-label="Level" ${ro()}></label>${sel(`${p}.${i}.ability`,r.ability||"",abilOpts(),{aria:"Ability"})}${xBtn(`${p}.${i}`)}</div>`).join("")}</div>${addBtn(p,"learnRow","+ Ability at a level")}`}
const cleanLearn=(l,num)=>(l||[]).filter(r=>r&&C.abilities[r.ability]).map(r=>({lvl:num(r.lvl,1,99,2),ability:r.ability})).sort((a,b)=>a.lvl-b.lvl);
