
// ======================= Characters, stats, equipment, abilities =======================
// Fighters: "player" (stats in Settings) and people (things) with battle stats. Enemies come from the enemies collection.
const STATS=[["hp","HP"],["spd","SPD"],["str","STR"],["def","DEF"],["acc","ACC"]];   // base stats (MST/MDF removed 2026-12-11)
const NOGROW=new Set(["acc"]);                                   // ACC starts at 0 and doesn't rise with levels; it can go below 0
const statMin=k=>k==="hp"?1:k==="acc"?-99:k==="dod"?-100:0;
const ACC_STEP=5;                                                // each point of ACC = ±5 percentage points to hit (stand-in)
const SLOTS_EQ=[["hand1","Hand 1"],["hand2","Hand 2"],["armour","Armour"],["accessory","Accessory"]];
const EQ_TYPES=[["1H","1-Handed weapon (one hand)"],["2H","2-Handed weapon (both hands)"],["Projectile","Projectile weapon"],["Armour","Armour"],["Accessory","Accessory"]];
const WEAPON_TYPES=new Set(["1H","2H","Projectile"]);
const OLD_SLOT={Spear:"2H",Bow:"Projectile",Magical:"1H",Shield:"1H"};      // weapon types before 2026-12-11
const eqType=it=>OLD_SLOT[it&&it.slot]||(it&&it.slot)||"1H";
const twoH=it=>{const t=eqType(it);return t==="2H"||t==="Projectile"&&+(it.hands??2)===2};   // projectiles: both hands unless set to one
const isWeapon=it=>!!it&&it.kind==="equipment"&&WEAPON_TYPES.has(eqType(it));
const DEF_STATS={player:{hp:30,spd:6,str:6,def:4,acc:0},npc:{hp:24,spd:5,str:4,def:3,acc:0}};
const PUNCH={name:"Punch",accuracy:95,description:"A basic hit, used when no abilities are set.",effects:[{type:"damage",target:"enemy",power:2}]};
const EFFECT_TYPES=[["damage","Damage"],["heal","Heal HP"],["stat","Raise / lower stats"],["status","Cause a status"],["cure","Cure a status"],["resist","Resist an element"],["grant","Give attacks an element"]];
const HEAL_MODES=[["fixed","a number of HP"],["pct","% of the target's max HP"],["dmg","% of the damage this ability dealt"]];
const TARGETS=[["enemy","One enemy (chosen)"],["allEnemies","All enemies"],["ally","One party member (chosen)"],["allAllies","Whole party"],["self","The user"]];
const BUFF_STATS=[...STATS.filter(s=>s[0]!=="hp"),["dod","Dodge %"]];      // Dodge: hidden, 0 for everyone; only abilities, items and statuses change it
function abilEffects(A){                                         // abilities have a list of effects; old single-effect abilities read as one
  if(!A)return [];const l=Array.isArray(A.effects)?A.effects:[A.effect==="heal"?{type:"heal",target:A.target==="self"?"self":"ally",power:+A.power||1}:{type:"damage",target:A.target==="allEnemies"?"allEnemies":"enemy",power:+A.power||1}];
  return l.map(e=>e&&e.type==="heal"&&!e.mode?{...e,mode:"fixed",amount:e.amount??e.power??8}:e);   // old heals: power → a fixed number of HP
}
const statName=k=>(BUFF_STATS.find(s=>s[0]===k)||STATS.find(s=>s[0]===k)||[0,k])[1];
const tgtWord0={enemy:"one enemy",allEnemies:"all enemies",ally:"one ally",allAllies:"the party",self:"self"};
function healText(e){const a=+e.amount||0;return e.mode==="pct"?`${a}% of max HP`:e.mode==="dmg"?`${a}% of damage dealt`:`${a} HP`}
function effectText(e){
  const tw=tgtWord0[e.target]||"";
  if(e.type==="heal")return `heals ${tw} (${healText(e)})`;
  if(e.type==="stat")return (e.mods||[]).filter(m=>m.stat&&+m.amount).map(m=>`${statName(m.stat)} ${+m.amount>0?"+":""}${+m.amount}`).join(", ")+` on ${tw} for ${e.turns||3} turn${(e.turns||3)==1?"":"s"}`;
  if(e.type==="status")return `${+e.chance||0}% ${statusName(e.status)} on ${tw}`;
  if(e.type==="cure")return `cures ${e.status?statusName(e.status):"every status"} on ${tw}`;
  if(e.type==="resist")return `${elemName(e.element)} damage −${+e.amount||0}% on ${tw} for ${e.turns||2} turns`;
  if(e.type==="grant")return `${tw}'s attacks become ${elemName(e.element)} for ${e.turns||2} turns`;
  return `${e.power} damage to ${tw}`;
}
const abilSummary=A=>{const fx=abilEffects(A);return (fx.some(e=>e.type==="damage")?elemName(elemOr(A&&A.element))+" · ":"")+fx.map(effectText).join(" · ")};
const ability=id=>C.abilities[id]||(id==="@punch"?PUNCH:null);
const abilName=id=>ability(id)?.name||"(missing ability)";
const isFighterThing=t=>t&&t.kind==="npc"&&!!t.battle;
function charDef(id){                                           // the fixed (editor) side of a fighter
  if(id==="player"){const st=settings();return {name:st.playerName||"Hero",color:st.playerColor||"#f4d03f",base:{...DEF_STATS.player,...(st.playerStats||{})},innate:st.playerAbilities||[],learn:st.playerLearn||[],type:elemOr(st.playerType)}}
  const t=C.things[id];if(!t)return null;const b=t.battle||{};
  return {name:t.name||"(unnamed)",color:t.color||"#8a63d2",base:{...DEF_STATS.npc,...(b.stats||{})},innate:b.abilities||[],learn:b.learn||[],type:elemOr(b.type)};
}
const expNeed=l=>20*l;                                          // stand-in curve: Lv1→2 needs 20 EXP, Lv2→3 needs 40…
const grow=(v,l)=>Math.max(1,Math.round(v*(1+.12*(l-1))));     // stand-in growth: +12% of base per level
function charSt(id){                                            // the saved (play) side: level, EXP, HP, equipment, chosen abilities
  if(!S.chars[id]){const d=charDef(id);S.chars[id]={lvl:1,exp:0,hp:null,equip:{},abil:[],learned:[],forgot:[],sts:[]};if(d)S.chars[id].hp=maxStats(id).hp}
  const c=S.chars[id];c.equip=c.equip||{};c.abil=c.abil||[];c.learned=c.learned||[];c.forgot=c.forgot||[];c.sts=c.sts||[];delete c.pro;if(c.hp==null)c.hp=maxStats(id).hp;
  if(!c.own){c.own=1;autoAssign(id,charDef(id)?.innate||[])}            // a fighter's own abilities fill empty slots the first time
  return c;
}
function equipBonus(id){const out={};const c=S.chars[id];if(!c)return out;const seen=new Set();
  for(const [slot] of SLOTS_EQ){const iid=c.equip&&c.equip[slot];if(!iid||seen.has(iid+slot.slice(0,4)))continue;const it=C.items[iid];if(!it||it.kind!=="equipment")continue;
    if(slot==="hand2"&&c.equip.hand1===iid&&twoH(it))continue;   // a two-hander counts once
    for(const [k] of STATS)out[k]=(out[k]||0)+(+(it.bonus||{})[k]||0)}
  return out}
function maxStats(id){const d=charDef(id);if(!d)return {hp:1,spd:1,str:1,def:1,acc:0};const l=S.chars[id]?.lvl||1,b=equipBonus(id),o={};
  for(const [k] of STATS)o[k]=Math.max(statMin(k),(NOGROW.has(k)?Math.round(+d.base[k]||0):grow(+d.base[k]||1,l))+(b[k]||0));return o}
function equippedItems(id){const c=S.chars[id];if(!c)return [];return [...new Set(Object.values(c.equip||{}).filter(Boolean))]}
// Ability pool = own list + "learns at level N" (up to their level) + Learn ability steps + equipment − Forget ability steps
const levelAbils=(id,lvl)=>(charDef(id)?.learn||[]).filter(r=>r&&C.abilities[r.ability]&&(+r.lvl||1)<=lvl).map(r=>r.ability);
function abilityPool(id){const d=charDef(id);if(!d)return [];const c=S.chars[id]||{},forgot=new Set(c.forgot||[]);
  const s=new Set([...d.innate,...levelAbils(id,c.lvl||1),...(c.learned||[])].filter(a=>C.abilities[a]&&!forgot.has(a)));
  for(const iid of equippedItems(id))for(const a of (C.items[iid]?.grants||[]))if(C.abilities[a])s.add(a);return [...s]}
function learnAbility(id,a){if(!C.abilities[a]||!charDef(id))return false;const c=charSt(id),had=abilityPool(id).includes(a);c.forgot=c.forgot.filter(x=>x!==a);if(!c.learned.includes(a))c.learned.push(a);autoAssign(id,[a]);return !had}
function forgetAbility(id,a){if(!charDef(id))return false;const c=charSt(id),had=abilityPool(id).includes(a);c.learned=c.learned.filter(x=>x!==a);if(!c.forgot.includes(a))c.forgot.push(a);c.abil=c.abil.filter(x=>x!==a);return had&&!abilityPool(id).includes(a)}
// Level ups: returns lines like "Hero reached Lv 3!" and "Hero learned Fire Kick!"
function gainExp(id,amt){const c=charSt(id),nm=charDef(id).name,lines=[];c.exp+=amt;
  while(c.exp>=expNeed(c.lvl)&&c.lvl<99){const before=maxStats(id).hp,pool0=new Set(abilityPool(id));c.exp-=expNeed(c.lvl);c.lvl++;c.hp+=maxStats(id).hp-before;lines.push(`${nm} reached Lv ${c.lvl}!`);
    const fresh=abilityPool(id).filter(a=>!pool0.has(a));autoAssign(id,fresh);for(const a of fresh)lines.push(`${nm} learned ${abilName(a)}!`)}
  return lines}
function activeAbilities(id){const pool=new Set(abilityPool(id));const a=(charSt(id).abil||[]).filter(x=>x&&pool.has(x));return a.length?a:["@punch"]}
function autoAssign(id,abils){const c=charSt(id);c.abil=(c.abil||[]).filter(Boolean);for(const a of abils)if(C.abilities[a]&&!c.abil.includes(a)&&c.abil.length<4)c.abil.push(a)}
function ownedFree(iid){let used=0;for(const k in S.chars)for(const v of new Set(Object.values(S.chars[k].equip||{})))if(v===iid)used++;return (S.items.get(iid)||0)-used}
function equipItem(id,iid){                                     // put an owned equipment item on someone; returns false if it can't be
  const it=C.items[iid];if(!it||it.kind!=="equipment"||!charDef(id))return false;const c=charSt(id),e=c.equip,hpBefore=maxStats(id).hp;
  if(ownedFree(iid)<1&&!Object.values(e).includes(iid))return false;
  const clear=slot=>{const cur=e[slot];if(!cur)return;const ci=C.items[cur];if(ci&&twoH(ci)){delete e.hand1;delete e.hand2}else delete e[slot]};
  if(it.slot==="Armour"){clear("armour");e.armour=iid}
  else if(it.slot==="Accessory"){clear("accessory");e.accessory=iid}
  else if(twoH(it)){clear("hand1");clear("hand2");e.hand1=iid;e.hand2=iid}
  else{const h1=e.hand1&&C.items[e.hand1];if(h1&&twoH(h1))clear("hand1");if(!e.hand1)e.hand1=iid;else if(!e.hand2)e.hand2=iid;else{clear("hand1");e.hand1=iid}}
  autoAssign(id,it.grants||[]);
  const hpAfter=maxStats(id).hp;c.hp=Math.max(1,Math.min(hpAfter,c.hp+(hpAfter-hpBefore)));
  return true;
}
function unequipSlot(id,slot){const c=charSt(id),cur=c.equip[slot];if(!cur)return;const it=C.items[cur];
  if(it&&twoH(it)){delete c.equip.hand1;delete c.equip.hand2}else delete c.equip[slot];c.hp=Math.min(c.hp,maxStats(id).hp)}
// Elements on gear: a weapon's element is the element of the abilities it gives; the armour's element is the wearer's type.
// Imbues: S.imbue[itemId] = element (permanent, from items/NPCs); one-battle imbues live on the battle unit (u.imbue[itemId]).
const gearElem=(iid,u)=>{const it=C.items[iid];if(!it)return "";const t=u&&u.imbue&&u.imbue[iid];return elemOK(t)?t:elemOK((S.imbue||{})[iid])?S.imbue[iid]:elemOK(it.element)?it.element:""};
function defType(u){if(u.side==="enemy")return u.type;const arm=S.chars[u.id]?.equip?.armour,el=arm&&gearElem(arm,u);return el||charDef(u.id).type}
function abilElem(u,abId,A){if(u.side==="party")for(const iid of equippedItems(u.id)){const it=C.items[iid];if(isWeapon(it)&&(it.grants||[]).includes(abId)){const el=gearElem(iid,u);if(el)return el}}
  return elemOr(A&&A.element)}
const partyIds=()=>(S.party||["player"]).filter(id=>id==="player"||C.things[id]);
function healParty(){for(const id of partyIds()){charSt(id).hp=maxStats(id).hp}}
const PARTY_MAX=4;
function joinParty(id){if(!id||id==="player"||!C.things[id])return;S.party=S.party||["player"];if(!S.party.includes(id)&&S.party.length<PARTY_MAX){S.party.push(id);charSt(id)}}
function leaveParty(id){if(id&&id!=="player")S.party=(S.party||["player"]).filter(x=>x!==id)}
function resetChars(){S.party=["player"];S.chars={};S.imbue={};S.battery=null;S.rackSize=null;S.lib=[];S.selfSample=null;S.temp={};S.charge={};S.synthHome={};S.safe=null}

// ---- item effects in battle: {effect:"hp+"|"hp-"|"<stat>+"|"<stat>-", target:"ally"|"allAllies"|"enemy"|"allEnemies", amount, turns} ----
const ITEM_FX=[["hp+","Gain HP"],["hp%+","Gain % of max HP"],["hp-","Lose HP"],...BUFF_STATS.flatMap(([k,l])=>[[k+"+","Gain "+l],[k+"-","Lose "+l]]),["status","Cause a status"],["cure","Cure a status"]];
const ITEM_TGT=[["ally","One ally (chosen)"],["allAllies","All allies"],["enemy","One opponent (chosen)"],["allEnemies","All opponents"]];
function itemFx(it){const b=it&&it.battle;if(!b)return [];if(Array.isArray(b.effects))return b.effects.filter(e=>ITEM_FX.some(f=>f[0]===e.effect));
  return b.effect==="heal"?[{effect:"hp+",target:"ally",amount:+b.amount||20}]:[]}            // old items: "restores HP to one party member"
function itemFxText(e){const f=(ITEM_FX.find(x=>x[0]===e.effect)||[0,"?"])[1],t={ally:"one ally",allAllies:"all allies",enemy:"one opponent",allEnemies:"all opponents"}[e.target]||"";
  if(e.effect==="status")return `${statusName(e.status)} (${e.chance??100}%) — ${t}`;
  if(e.effect==="cure")return `Cure ${e.status?statusName(e.status):"every status"} — ${t}`;
  return `${f} ${+e.amount||0}${e.effect==="hp%+"?"%":""} — ${t}${e.effect.startsWith("hp")?"":`, ${+e.turns||3} turn${(+e.turns||3)==1?"":"s"}`}`}

// ======================= Battle =======================
let battle=null;
const rnd=(a,b)=>a+Math.random()*(b-a);
function unitStats(u){const base={...(u.side==="party"?maxStats(u.id):u.st),dod:0};const add=(k,a)=>{base[k]=Math.max(statMin(k)===1?0:statMin(k),(base[k]||0)+a)};
  for(const x of u.buffs||[])add(x.stat,x.amt);const sm=statusStatMods(u.sts);for(const k in sm)add(k,sm[k]);return base}
// eff = type effectiveness; boost = synth boosts (phase 2)
function damageOf(att,def,e,el,boost=0){const A=unitStats(att),D=unitStats(def);if(att.grant&&att.grant.turns>0)el=att.grant.el;const eff=typeMult(el,defType(def));
  const res=Math.min(100,(def.res||[]).filter(r=>r.el===el).reduce((a,r)=>a+r.pct,0));
  let dmg=calcDamage(+e.power||0,A.str,boost,D.def,eff);if(res>0)dmg=Math.max(Math.round(+bmath().minDmg||0),Math.round(dmg*(1-res/100)));
  return {dmg,eff}}
// "miss" = the attacker's accuracy roll failed; "dodge" = the target's Dodge % roll succeeded (0% unless raised)
function hitRoll(att,def,ab){const A=unitStats(att),D=unitStats(def),acc=((ab.accuracy??95)+ACC_STEP*(A.acc||0))/100;
  if(Math.random()>=clamp(acc*clamp(1-(D.spd-A.spd)*.02,.6,1),.02,1))return "miss";
  if(Math.random()*100<clamp(D.dod||0,0,100))return "dodge";return "hit"}
const alive=list=>list.filter(u=>u.hp>0);
function bWait(ms=900){return new Promise(r=>{const B=battle;B.wake=r;B.waitT=setTimeout(()=>{B.wake=null;r()},ms)})}
async function bSay(text,ms){battle.msg=text;battle.menu=null;renderBattle();await bWait(ms)}
function bPick(menuDef){return new Promise(res=>{battle.menu={...menuDef,sel:menuDef.sel||0,res};battle.msg="";renderBattle()})}
async function runBattle(s,ctx){
  const ens=(s.enemies||[]).map(e=>typeof e==="string"?e:e.enemy).filter(id=>C.enemies[id]);
  if(!ens.length){notify("That battle has no enemies");return "win"}
  const counts={};
  const enemies=ens.map((eid,i)=>{const e=C.enemies[eid];counts[e.name]=(counts[e.name]||0)+1;const st={};for(const [k] of STATS)st[k]=k==="acc"?Math.round(+e.acc||0):Math.max(statMin(k),+e[k]||(k==="hp"?10:1));
    return {side:"enemy",key:"e"+i,eid,buffs:[],sts:[],imbue:{},name:e.name||"Enemy",color:e.color||"#2e6b3a",sprite:e.sprite||"",look:{front:e.bfront,back:e.bback},st,hp:st.hp,abil:(e.abilities||[]).filter(a=>C.abilities[a]),type:elemOr(e.type),exp:+e.exp||0}});
  const seen={};for(const u of enemies)if(counts[u.name]>1){seen[u.name]=(seen[u.name]||0)+1;u.name+=" "+"ABCDEFGH"[seen[u.name]-1]}
  const party=partyIds().map(id=>{const c=charSt(id);return {side:"party",key:"p"+id,id,buffs:[],sts:c.sts,imbue:{},name:charDef(id).name,color:charDef(id).color,sprite:id==="player"?settings().playerSprite||"":C.things[id]?.sprite||"",look:id==="player"?{front:settings().playerBFront,back:settings().playerBBack}:{front:C.things[id]?.bfront,back:C.things[id]?.bback},get hp(){return c.hp},set hp(v){c.hp=v}}});
  if(!alive(party).length)for(const u of party)u.hp=1;
  await fade(1);
  battle={enemies,party,turn:0,msg:"",menu:null,active:null,targets:null,pops:[],res:null,canFlee:s.flee!==false};
  setDir(null);$("battle").hidden=false;renderBattle();await fade(0);
  let result=null;
  const names=enemies.map(e=>e.name);await bSay(names.length===1?`A ${names[0]} appears!`:`${names.slice(0,-1).join(", ")} and ${names.at(-1)} appear!`,1100);
  if((s.intro||[]).length){battle.msg="";renderBattle();if(await runSteps(s.intro,ctx)===false){result="stopped"}}
  while(!result){
    battle.turn++;
    for(const tip of s.tips||[])if(+tip.turn===battle.turn&&(tip.steps||[]).length){battle.msg="";battle.menu=null;renderBattle();await runSteps(tip.steps,ctx)}
    const order=[...alive(party),...alive(enemies)].map(u=>[u,unitStats(u).spd+Math.random()*.5]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
    for(const u of order){
      if(u.hp<=0)continue;if(!alive(enemies).length||!alive(party).length)break;
      battle.active=u.key;renderBattle();
      const r=u.side==="party"?await partyTurn(u):await enemyTurn(u);
      if(r==="fled"){result="fled";break}
      if(!alive(enemies).length){result="win";break}
      if(!alive(party).length){result="lose";break}
    }
    battle.active=null;
    if(!result)await statusRound(party,enemies);
    if(!result&&!alive(enemies).length)result="win";if(!result&&!alive(party).length)result="lose";
    if(!result){for(const u of [...party,...enemies]){if(u.res){u.res.forEach(r=>{if(r.fresh)r.fresh=false;else r.turns--});u.res=u.res.filter(r=>r.turns>0)}if(u.grant){if(u.grant.fresh)u.grant.fresh=false;else if(--u.grant.turns<=0)u.grant=null}}}
    if(!result){const worn=[];for(const u of [...party,...enemies]){if(!u.buffs.length)continue;u.buffs.forEach(x=>{if(x.fresh)x.fresh=false;else x.turns--});const gone=u.buffs.filter(x=>x.turns<=0);u.buffs=u.buffs.filter(x=>x.turns>0);
        const st=[...new Set(gone.map(x=>x.stat))].filter(k=>!u.buffs.some(x=>x.stat===k));if(st.length&&u.hp>0)worn.push(`${u.name}'s ${st.map(statName).join(" and ")} went back to normal.`)}
      if(worn.length)await bSay(worn.join(" "),1200)}
  }
  if(result==="win")await battleWon(enemies,party);
  if(result==="lose")await bSay(s.lose&&s.loseMode==="continue"?"Everyone was knocked out…":"The party was defeated…",1400);
  if(result==="fled")await bSay("Got away safely!",900);
  await fade(1);clearTimeout(battle.waitT);battle=null;$("battle").hidden=true;$("battle").innerHTML="";
  for(const u of party){if(u.hp<=0)u.hp=1;const c=S.chars[u.id];if(c)c.sts=(c.sts||[]).filter(x=>statusDef(x.id)?.after==="stay").map(x=>({id:x.id,turns:x.turns}))}   // statuses that end with the battle                     // KO'd members get back up with 1 HP afterwards (stand-in)
  if(result==="lose"&&s.loseMode==="continue")healParty();
  await fade(0);renderProgress();
  return result;
}
// ---- drops: {counts:[{n,weight}], pool:[{kind:"item"|"gold", item, amount, weight}]} ----
const dropPool=en=>((en&&en.drops&&en.drops.pool)||[]).filter(d=>(+d.weight||0)>0&&(d.kind==="gold"?(+d.amount||0)>0:!!C.items[d.item]));
const dropCounts=en=>((en&&en.drops&&en.drops.counts)||[]).filter(r=>(+r.weight||0)>0&&(+r.n||0)>=0);
function wPick(list){const tot=list.reduce((a,x)=>a+(+x.weight||0),0);let r=Math.random()*tot;for(const x of list){r-=+x.weight||0;if(r<0)return x}return list[list.length-1]}
function rollDrops(en){const pool=dropPool(en);if(!pool.length)return [];const cs=dropCounts(en),n=cs.length?Math.round(+wPick(cs).n||0):1;
  const out=[];for(let i=0;i<n;i++)out.push(wPick(pool));return out}
async function battleWon(enemies,party){
  const exp=enemies.reduce((a,e)=>a+e.exp,0);await bSay("You won!",900);
  if(exp>0){await bSay(`Everyone still standing gets ${exp} EXP.`,1100);
    for(const u of alive(party))for(const line of gainExp(u.id,exp))await bSay(line,1200)}
  let gold=0;const items=new Map();
  for(const e of enemies)for(const d of rollDrops(C.enemies[e.eid]))if(d.kind==="gold")gold+=Math.round(+d.amount||0);else items.set(d.item,(items.get(d.item)||0)+1);
  if(gold>0){setGold(goldNow()+gold);await bSay(`Found ${gold} Gold!`,1100)}
  for(const [iid,n] of items){S.items.set(iid,(S.items.get(iid)||0)+n);await bSay(`Found ${itemName(iid)}${n>1?" ×"+n:""}!`,1100)}
}
async function statusSkip(u){for(const s of u.sts||[]){const sd=statusDef(s.id);if(!sd)continue;
    for(const e of sd.effects||[])if(e.kind==="skip"&&Math.random()*100<(+e.amount||0)){await bSay(`${u.name} can't move — ${sd.name}!`,1100);return true}}return false}
async function statusRound(party,enemies){const lines=[];
  for(const u of [...party,...enemies]){if(u.hp<=0||!(u.sts||[]).length)continue;const mx=u.side==="party"?maxStats(u.id).hp:u.st.hp;
    for(const s of u.sts){const sd=statusDef(s.id);if(!sd||u.hp<=0)continue;
      for(const e of sd.effects||[]){const a=+e.amount||0;if(!a)continue;
        if(e.kind==="hp"||e.kind==="hpPct"){const d=Math.min(u.hp,Math.max(1,Math.round(e.kind==="hp"?a:mx*a/100)));u.hp-=d;pop(u,"-"+d,"dmg");lines.push(`${u.name} took ${d} damage from ${sd.name}.`);if(u.hp<=0)lines.push(`${u.name} ${u.side==="enemy"?"was defeated!":"was knocked out!"}`)}
        else if(e.kind==="healPct"){const h=Math.min(mx-u.hp,Math.max(1,Math.round(mx*a/100)));if(h>0){u.hp+=h;pop(u,"+"+h,"heal");lines.push(`${u.name} recovered ${h} HP (${sd.name}).`)}}}}
    for(const s of u.sts){if(s.fresh)s.fresh=false;else s.turns--}
    const gone=u.sts.filter(s=>s.turns<=0);for(const g of gone){u.sts.splice(u.sts.indexOf(g),1);if(u.hp>0)lines.push(`${u.name}'s ${statusName(g.id)} wore off.`)}}
  if(lines.length)await bSay(lines.join(" "),Math.min(2600,900+lines.length*250))}
async function partyTurn(u){
  if(await statusSkip(u))return;
  while(true){
    const cmd=await bPick({title:`${u.name}'s turn`,cols:2,opts:[{label:"Fight",v:"fight"},{label:"Item",v:"item"},{label:"Summon",v:"summon",dis:true,sub:"no monster yet"},{label:"Flee",v:"flee",dis:!battle.canFlee}]});
    if(cmd==="fight"){
      const ab=await bPick({title:"Fight — choose an ability",cols:2,back:true,opts:activeAbilities(u.id).map(a=>{const A=ability(a),fx=abilEffects(A);return {label:A.name,v:a,sub:fx.map(e=>e.type==="heal"?"heal":e.type==="stat"?(e.mods||[]).map(m=>statName(m.stat)+(+m.amount>0?"↑":"↓")).join(" "):e.type==="status"?statusName(e.status):e.type==="cure"?"cure":elemName(abilElem(u,a,A))).join(" · ")}})});
      if(ab==null)continue;const A=ability(ab),fx=abilEffects(A),picks={};
      if(fx.some(e=>e.target==="enemy")){picks.enemy=await pickTarget("enemy",u);if(picks.enemy===undefined)continue}
      if(fx.some(e=>e.target==="ally")){picks.ally=await pickTarget("ally",u);if(picks.ally===undefined)continue}
      await useAbility(u,A,picks,ab);return;
    }
    if(cmd==="item"){
      const usable=[...S.items].filter(([iid,n])=>n>0&&C.items[iid]?.kind==="consumable"&&itemFx(C.items[iid]).length);
      const iid=await bPick({title:"Item",cols:1,back:true,opts:usable.length?usable.map(([iid,n])=>({label:C.items[iid].name,v:iid,sub:"×"+n+" · "+itemFx(C.items[iid]).map(itemFxText).join(" · ")})):[{label:"No items that work in battle",v:null,dis:true}]});
      if(iid==null)continue;const it=C.items[iid],fx=itemFx(it),picks={};
      if(fx.some(e=>e.target==="ally")){picks.ally=await pickTarget("ally",u);if(picks.ally===undefined)continue}
      if(fx.some(e=>e.target==="enemy")){picks.enemy=await pickTarget("enemy",u);if(picks.enemy===undefined)continue}
      const n=(S.items.get(iid)||0)-1;n>0?S.items.set(iid,n):S.items.delete(iid);
      await useItemFx(u,it,fx,picks);return;
    }
    if(cmd==="flee"){
      const ps=alive(battle.party).reduce((a,x)=>a+unitStats(x).spd,0)/alive(battle.party).length,es=alive(battle.enemies).reduce((a,x)=>a+x.st.spd,0)/alive(battle.enemies).length;
      if(Math.random()<clamp(.5+(ps-es)*.06,.1,.95))return "fled";
      await bSay("Couldn't get away!");return;
    }
  }
}
async function pickTarget(kind,u){
  const list=kind==="ally"?battle.party.filter(x=>x.hp>0):alive(battle.enemies);
  if(list.length===1&&kind!=="ally")return list[0];
  const k=await bPick({title:kind==="ally"?"Choose who":"Choose a target",cols:1,back:true,target:true,opts:list.map(x=>({label:x.name,v:x.key,sub:`HP ${x.hp}/${x.side==="party"?maxStats(x.id).hp:x.st.hp}`}))});
  if(k==null)return undefined;return [...battle.party,...battle.enemies].find(x=>x.key===k);
}
async function useAbility(u,A,picks,abId){
  const foes=u.side==="party"?battle.enemies:battle.party,friends=u.side==="party"?battle.party:battle.enemies;
  const out=[`${u.name} used ${A.name}!`],missed=new Set(),downed=new Set(),el=abilElem(u,abId,A);let dealt=0;
  const ko=t=>{if(t.hp<=0&&!downed.has(t)){downed.add(t);out.push(`${t.name} ${t.side==="enemy"?"was defeated!":"was knocked out!"}`)}};
  for(const e of abilEffects(A)){
    const T=e.target==="enemy"?[picks.enemy]:e.target==="allEnemies"?alive(foes):e.target==="ally"?[picks.ally]:e.target==="allAllies"?alive(friends):[u];
    for(const t of T.filter(t=>t&&t.hp>0)){
      if(e.type==="damage"){
        const r=hitRoll(u,t,A);if(r!=="hit"){pop(t,r,"miss");missed.add(t);out.push(r==="dodge"?`${t.name} dodged.`:`It missed ${t.name}.`);continue}
        const {dmg:d0,eff}=damageOf(u,t,e,el),dmg=Math.min(t.hp,d0);t.hp-=dmg;dealt+=dmg;pop(t,"-"+dmg,"dmg");
        out.push(`${t.name} took ${dmg} damage${eff>1?" — it's super effective!":eff<1?" — it's not very effective.":"."}`);ko(t);
      }else if(e.type==="heal"){
        const mx=t.side==="party"?maxStats(t.id).hp:t.st.hp,a=+e.amount||0;
        const want=e.mode==="pct"?mx*a/100:e.mode==="dmg"?dealt*a/100:a,amt=Math.min(mx-t.hp,Math.max(e.mode==="dmg"&&!dealt?0:1,Math.round(want)));
        if(amt>0){t.hp+=amt;pop(t,"+"+amt,"heal");out.push(`${t.name} recovered ${amt} HP.`)}
      }else if(e.type==="stat"){
        if(missed.has(t))continue;                                   // a dodged attack doesn't land its other effects on that target either
        const turns=Math.max(1,+e.turns||3),parts=[];
        for(const m of e.mods||[]){const amt=Math.round(+m.amount||0);if(!m.stat||!amt)continue;t.buffs.push({stat:m.stat,amt,turns,fresh:true});parts.push(`${statName(m.stat)} ${amt>0?"rose":"fell"} by ${Math.abs(amt)}`)}
        if(parts.length){pop(t,parts.length===1?(e.mods.find(m=>+m.amount).amount>0?"▲":"▼")+statName(e.mods.find(m=>+m.amount).stat):"▲▼","heal");out.push(`${t.name}'s ${parts.join(", ")} for ${turns} turn${turns>1?"s":""}.`)}
      }else if(e.type==="status"){
        if(missed.has(t)||!statusDef(e.status))continue;
        if(Math.random()*100<(+e.chance||0)){const r=addStatus(t.sts,e.status);pop(t,statusName(e.status),"dmg");out.push(r==="again"?`${t.name}'s ${statusName(e.status)} lasts longer.`:`${t.name} now has ${statusName(e.status)}.`)}
      }else if(e.type==="cure"){
        if(cureStatus(t.sts,e.status||"")){pop(t,"cured","heal");out.push(`${t.name} was cured${e.status?" of "+statusName(e.status):""}.`)}
      }else if(e.type==="resist"){
        if(missed.has(t))continue;const turns=Math.max(1,+e.turns||2),el=elemOr(e.element);t.res=t.res||[];t.res.push({el,pct:clamp(+e.amount||0,0,100),turns,fresh:true});pop(t,"▲"+elemName(el),"heal");out.push(`${t.name} resists ${elemName(el)} by ${clamp(+e.amount||0,0,100)}% for ${turns} turn${turns>1?"s":""}.`)
      }else if(e.type==="grant"){
        if(missed.has(t))continue;const turns=Math.max(1,+e.turns||2),el=elemOr(e.element);t.grant={el,turns,fresh:true};pop(t,elemName(el),"heal");out.push(`${t.name}'s attacks are ${elemName(el)} for ${turns} turn${turns>1?"s":""}.`)
      }
    }
  }
  await bSay(out.join(" "),Math.min(2600,900+out.length*250));
}
async function useItemFx(u,it,fx,picks){
  const foes=u.side==="party"?battle.enemies:battle.party,friends=u.side==="party"?battle.party:battle.enemies,out=[`${u.name} used ${it.name}!`],downed=new Set();
  for(const e of fx){const amt=Math.max(0,Math.round(+e.amount||0));if(!amt&&e.effect!=="status"&&e.effect!=="cure")continue;
    const T=(e.target==="enemy"?[picks.enemy]:e.target==="allEnemies"?alive(foes):e.target==="ally"?[picks.ally]:alive(friends)).filter(t=>t&&t.hp>0);
    for(const t of T){const mx=t.side==="party"?maxStats(t.id).hp:t.st.hp;
      if(e.effect==="hp+"||e.effect==="hp%+"){const a=Math.min(mx-t.hp,e.effect==="hp%+"?Math.max(1,Math.round(mx*amt/100)):amt);t.hp+=a;pop(t,"+"+a,"heal");out.push(`${t.name} recovered ${a} HP.`)}
      else if(e.effect==="hp-"){const a=Math.min(t.hp,amt);t.hp-=a;pop(t,"-"+a,"dmg");out.push(`${t.name} lost ${a} HP.`);if(t.hp<=0&&!downed.has(t)){downed.add(t);out.push(`${t.name} ${t.side==="enemy"?"was defeated!":"was knocked out!"}`)}}
      else if(e.effect==="status"){if(statusDef(e.status)&&Math.random()*100<(+(e.chance??100))){const r=addStatus(t.sts,e.status);pop(t,statusName(e.status),"dmg");out.push(r==="again"?`${t.name}'s ${statusName(e.status)} lasts longer.`:`${t.name} now has ${statusName(e.status)}.`)}}
      else if(e.effect==="cure"){if(cureStatus(t.sts,e.status||"")){pop(t,"cured","heal");out.push(`${t.name} was cured${e.status?" of "+statusName(e.status):""}.`)}}
      else{const stat=e.effect.slice(0,-1),up=e.effect.endsWith("+"),turns=Math.max(1,+e.turns||3);t.buffs.push({stat,amt:up?amt:-amt,turns,fresh:true});
        pop(t,(up?"▲":"▼")+statName(stat),up?"heal":"dmg");out.push(`${t.name}'s ${statName(stat)} ${up?"rose":"fell"} by ${amt} for ${turns} turn${turns>1?"s":""}.`)}}}
  if(out.length===1)out.push("Nothing happened.");
  await bSay(out.join(" "),Math.min(2600,900+out.length*250));
}
async function enemyTurn(u){
  if(await statusSkip(u))return;
  const opts=u.abil.length?u.abil:["@punch"],abId=opts[Math.floor(Math.random()*opts.length)],A=ability(abId);
  const foes=alive(battle.party),pals=alive(battle.enemies),pick=l=>l[Math.floor(Math.random()*l.length)];
  const hurt=pals.slice().sort((a,b)=>a.hp/a.st.hp-b.hp/b.st.hp)[0];
  const healer=abilEffects(A).some(e=>e.type==="heal"&&e.target==="ally");
  await useAbility(u,A,{enemy:pick(foes),ally:healer?hurt:pick(pals)},abId);
}
function pop(u,text,kind){battle.pops.push({key:u.key,text,kind,t:performance.now()});renderBattle();setTimeout(()=>{if(battle){battle.pops=battle.pops.filter(p=>performance.now()-p.t<850);renderBattle()}},900)}
const spriteUrl=sid=>sid&&C.sprites[sid]&&C.sprites[sid].assetId?blobURL(C.sprites[sid].assetId):"";
// Battle sprites: party members are seen from behind (back), enemies from the front. look = {front, back}: each {kind: sprite|anim, sprite, anim}.
// Fallbacks: the other side's picture, then the plain Sprite, then the coloured box.
const lookOK=l=>l&&(l.kind==="anim"?C.anims&&C.anims[l.anim]&&animSeq(C.anims[l.anim]).length:l.sprite&&C.sprites[l.sprite]);
function battleLook(u){const L=u.look||{},a=u.side==="party"?[L.back,L.front]:[L.front,L.back];for(const l of a)if(lookOK(l))return l;return u.sprite&&C.sprites[u.sprite]?{kind:"sprite",sprite:u.sprite}:null}
let bsprRAF=0;const bsprT0=performance.now();
function drawBattleSprites(){cancelAnimationFrame(bsprRAF);if(!battle)return;
  const cs=[...document.querySelectorAll("#battle canvas.bspr")];let moving=false;
  for(const c of cs){const u=[...battle.party,...battle.enemies].find(x=>x.key===c.dataset.key),l=u&&battleLook(u);if(!l)continue;
    const sid=l.kind==="anim"?(moving=true,animFrameAt(C.anims[l.anim],performance.now()-bsprT0)):l.sprite,im=sid&&spriteImg[sid];
    const dpr=devicePixelRatio||1,W=Math.round(c.clientWidth*dpr),H=Math.round(c.clientHeight*dpr);if(!W||!H)continue;if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    const g=c.getContext("2d");g.clearRect(0,0,W,H);if(!(im&&im.complete&&im.naturalWidth)){moving=true;continue}
    g.imageSmoothingEnabled=false;const sc=Math.min(W/im.naturalWidth,H/im.naturalHeight),w=im.naturalWidth*sc,h=im.naturalHeight*sc;g.drawImage(im,(W-w)/2,H-h,w,h)}
  if(moving)bsprRAF=requestAnimationFrame(drawBattleSprites)}
function renderBattle(){
  const B=battle,el=$("battle");if(!B)return;
  const unit=u=>{const mx=u.side==="party"?maxStats(u.id).hp:u.st.hp,pct=Math.max(0,u.hp/mx*100),ko=u.hp<=0,pp=B.pops.filter(p=>p.key===u.key).at(-1);
    const tg=B.menu&&B.menu.target&&B.menu.opts[B.menu.sel]?.v===u.key;
    const hp=`<div class="bhp"><div class="bname">${stIcons(u.sts)}${esc(u.name)}</div><div class="bbar"><i style="width:${pct}%;background:${pct>50?"#4cc46a":pct>20?"#e0b53c":"#e0473c"}"></i></div><div class="bnum">${u.hp}/${mx}</div></div>`;
    const lk=battleLook(u);
    const box=`<div class="bbox${ko?" ko":""}${B.active===u.key?" act":""}${tg?" tgt":""}" style="${lk?`background:none;border-color:transparent;box-shadow:none`:`background:${esc(u.color)}`}">${lk?`<canvas class="bspr" data-key="${esc(u.key)}" aria-hidden="true"></canvas>`:""}${pp?`<span class="bpop ${pp.kind}">${esc(pp.text)}</span>`:""}${tg?'<span class="barrow">▼</span>':""}</div>`;
    return `<div class="bunit ${u.side}">${u.side==="enemy"?hp+box:box+hp}</div>`};
  let panel;
  if(B.menu){const m=B.menu;panel=`<div class="btitle">${esc(m.title||"")}${m.back?' <span class="bhint">B back</span>':""}</div><div class="bopts" style="grid-template-columns:repeat(${m.cols||1},1fr)">${m.opts.map((o,i)=>`<div class="bopt${i===m.sel?" on":""}${o.dis?" dis":""}" data-bi="${i}">${esc(o.label)}${o.sub?`<small>${esc(o.sub)}</small>`:""}</div>`).join("")}</div>`}
  else panel=`<div class="bmsg">${esc(B.msg||"")}</div>`;
  el.innerHTML=`<div class="bfield"><div class="benemies">${B.enemies.map(unit).join("")}</div><div class="bparty">${B.party.map(unit).join("")}</div></div><div class="bpanel">${panel}</div>`;;drawBattleSprites()
}
function battleMove(d){const m=battle&&battle.menu;if(!m)return;const n=m.opts.length,c=m.cols||1;
  const step=d==="left"?-1:d==="right"?1:d==="up"?-c:c;let i=m.sel+step;if(i<0||i>=n)return;m.sel=i;renderBattle()}
function battleKey(b){const B=battle;if(!B)return;
  if(!B.menu){if(b==="A"&&B.wake){clearTimeout(B.waitT);const w=B.wake;B.wake=null;w()}return}
  const m=B.menu;
  if(b==="A"){const o=m.opts[m.sel];if(!o||o.dis)return;B.menu=null;m.res(o.v)}
  else if(b==="B"&&m.back){B.menu=null;m.res(null)}
}
$("battle").addEventListener("click",e=>{const o=e.target.closest("[data-bi]");if(o&&battle&&battle.menu){battle.menu.sel=+o.dataset.bi;renderBattle();battleKey("A");return}
  if(battle&&!battle.menu)battleKey("A")});
