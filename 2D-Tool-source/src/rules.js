
// ======================= Battle rules: elements, damage maths, statuses =======================
// All editable in the Studio: Settings → Battle rules (elements, type chart, maths) and the Statuses list.
const DEF_ELEMENTS=[["neutral","Neutral","#e6c8c0"],["fire","Fire","#e8392e"],["ice","Ice","#9b2ff0"],["electric","Electric","#f2e01a"],["earth","Earth","#b8860b"],["plant","Plant","#36d13a"],["water","Water","#4a86e8"]];
const DEF_CHART={neutral:{ice:.75,water:1.25},fire:{ice:1.25,earth:.75},ice:{electric:.75,plant:1.25},electric:{neutral:1.25,fire:.75},earth:{electric:1.25,water:.75},plant:{neutral:.75,earth:1.25},water:{fire:1.25,plant:.75}};
function elements(){const l=settings().elements;return Array.isArray(l)&&l.length?l:DEF_ELEMENTS.map(([id,name,color])=>({id,name,color}))}
const elemOpts=()=>elements().map(e=>[e.id,e.name||"(unnamed)"]);
const baseElem=()=>elements()[0].id;                              // the first type in the list is everyone's default (Neutral)
const elemOK=id=>!!id&&elements().some(e=>e.id===id);
const elemOr=id=>elemOK(id)?id:baseElem();
const elemName=id=>(elements().find(e=>e.id===id)||elements()[0]).name||"?";
function typeChart(){return settings().typeChart||DEF_CHART}
function typeMult(att,def){const v=Number(((typeChart()[att])||{})[def]);return Number.isFinite(v)&&v>=0?v:1}

// ---- damage maths: (power + STR + synth boosts) × defence × type effectiveness × a small bell-curve spread ----
const DMG_FORMULAS=[["hyper","× K ÷ (K + DEF) — never reaches 0; K = the DEF that halves damage"],["expo","× base ^ DEF — each DEF point keeps that share of the damage"],["subtract","− DEF × factor — the old way"]];
const DEF_MATH={formula:"hyper",K:100,base:.95,sub:.5,spread:3,minDmg:1};
const bmath=()=>({...DEF_MATH,...(settings().battleMath||{})});
function gauss(){let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
const rollSpread=()=>1+clamp(gauss(),-3,3)*Math.max(0,+bmath().spread||0)/100;   // spread = standard deviation in %; capped at 3 deviations
function defenceMult(def){const m=bmath(),d=Math.max(0,def||0);
  if(m.formula==="expo")return Math.pow(clamp(+m.base||0,0,1),d);
  if(m.formula==="subtract")return null;
  const K=Math.max(1,+m.K||100);return K/(K+d)}
function calcDamage(power,str,boost,def,eff){const m=bmath();let raw=(+power||0)+(+str||0)+(+boost||0);
  const dm=defenceMult(def);raw=dm==null?raw-Math.max(0,def||0)*(+m.sub||0):raw*dm;
  return Math.max(Math.max(0,Math.round(+m.minDmg||0)),Math.round(raw*eff*rollSpread()))}

// ---- statuses: {name, icon (sprite), tmin, tmax, effects:[{kind, amount, stat}], after:"end"|"stay", walk:{every, amount, pct}} ----
const STATUS_FX=[["hpPct","Lose % of max HP each turn"],["hp","Lose HP each turn"],["healPct","Gain % of max HP each turn"],["skip","Chance to lose their turn (%)"],["stat","Change a stat while it lasts"]];
const statusDef=id=>(C.statuses||{})[id]||null;
const statusName=id=>statusDef(id)?.name||"(missing status)";
const statusOpts=(none)=>[...(none?[["",none]]:[]),...byOrder("statuses").map(id=>[id,C.statuses[id].name||"(unnamed)"])];
function statusTurns(sd){const a=Math.max(1,Math.round(+sd.tmin||1)),b=Math.max(a,Math.round(+sd.tmax||a));return a+Math.floor(Math.random()*(b-a+1))}
const statusIcon=id=>{const sd=statusDef(id),sp=sd&&sd.icon&&C.sprites[sd.icon];return sp?`<span class="sticon" title="${esc(sd.name||"")}" style="background-image:url('${blobURL(sp.assetId)}')"></span>`:""};
const stIcons=list=>(list||[]).filter(s=>statusDef(s.id)).map(s=>statusIcon(s.id)).join("");
function statusStatMods(list){const o={};for(const s of list||[]){const sd=statusDef(s.id);if(!sd)continue;for(const e of sd.effects||[])if(e.kind==="stat"&&e.stat)o[e.stat]=(o[e.stat]||0)+Math.round(+e.amount||0)}return o}
function addStatus(list,id){const sd=statusDef(id);if(!sd)return false;const cur=list.find(s=>s.id===id);const t=statusTurns(sd);if(cur){cur.turns=Math.max(cur.turns,t);return "again"}list.push({id,turns:t,fresh:true});return true}
function cureStatus(list,id){const before=list.length;for(let i=list.length-1;i>=0;i--)if(!id||list[i].id===id)list.splice(i,1);return before-list.length}
// Outside battle: statuses marked "stays" keep going; walking can hurt (never below 1 HP)
let stepsWalked=0;
function statusWalkTick(){stepsWalked++;let msgs=[];
  for(const id of partyIds()){const c=S.chars[id];if(!c||!(c.sts||[]).length)continue;
    for(const s of c.sts){const sd=statusDef(s.id),w=sd&&sd.walk;if(!w||!(+w.every>0)||!(+w.amount>0)||stepsWalked%Math.round(+w.every))continue;
      const mx=maxStats(id).hp,a=Math.min(c.hp-1,w.pct?Math.max(1,Math.round(mx*w.amount/100)):Math.round(+w.amount));if(a>0){c.hp-=a;msgs.push(`${charDef(id).name} lost ${a} HP (${sd.name})`)}}}
  if(msgs.length){notify(msgs.join(" · "),1400);S.ver++}}
