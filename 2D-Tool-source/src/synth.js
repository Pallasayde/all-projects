
// ======================= Serpent Synth: data model (Synth tab, settings/synth) =======================
// Modules are items of kind "module" {family, cross, cost}. Functions = oscillator × Inverter × Reflector (16 codes).
const SYNTH_FAMILIES=[["sonic","Sonic oscillator","osc"],["kinetic","Kinetic oscillator","osc"],["thermal","Thermal oscillator","osc"],["electric","Electric oscillator","osc"],
  ["inverter","Inverter","tf"],["reflector","Reflector","tf"],["amplifier","Amplifier","flt"],["envelope","Envelope","flt"],["diffuser","Diffuser","flt"],["sustain","Sustain","flt"]];
const famName=f=>(SYNTH_FAMILIES.find(x=>x[0]===f)||[0,"?"])[1];
const famKind=f=>(SYNTH_FAMILIES.find(x=>x[0]===f)||[0,0,""])[2];
const FILTERS=[["amplifier","Amplifier","stronger"],["envelope","Envelope","farther"],["diffuser","Diffuser","bigger"],["sustain","Sustain","longer"]];
const OSC_LETTER={sonic:"S",kinetic:"K",thermal:"T",electric:"E"};
const SYNTH_CODES=["S","SI","SR","SIR","K","KI","KR","KIR","T","TI","TR","TIR","E","EI","ER","EIR"];
const codeOsc=c=>({S:"sonic",K:"kinetic",T:"thermal",E:"electric"})[c[0]];
// What each function does in the overworld is built into the engine; its numbers (and which battle Ability it uses) are editable.
const OW_KINDS={S:"record",SI:"play",SR:"recordSelf",SIR:"listen",K:"push",KI:"pull",KR:"jumpWall",KIR:"jumpGap",T:"heat",TI:"cool",TR:"coldSafe",TIR:"heatSafe",E:"charge",EI:"discharge",ER:"none",EIR:"none"};
const OW_KIND_TEXT={record:"Records a sample of the person or object on the target tile into the Library.",play:"Plays the loaded sample at the target tile (people and objects can react to it).",
  recordSelf:"Records the player's whole loadout into the self-sample slot (replaces the last one).",listen:"Plays the loaded sample's effect on the player.",
  push:"Pushes objects on the target tiles away in a straight line.",pull:"Pulls objects on the target tiles closer in a straight line.",jumpWall:"Jumps over Vertical Wall tiles.",jumpGap:"Jumps across Horizontal Gap tiles.",
  heat:"Raises the Temp of objects on the target tiles (up to their resting Temp + power).",cool:"Lowers the Temp of objects on the target tiles (down to resting − power).",
  coldSafe:"Lets the player stand in cold Places (Temp down to −power) without harm, for a while.",heatSafe:"Lets the player stand in hot Places (Temp up to +power) without harm, for a while.",
  charge:"Raises the Charge of objects on the target tiles (up to resting + power).",discharge:"Lowers the Charge of objects on the target tiles (down to resting − power).",none:"Nothing yet (an empty slot)."};
// overworld numbers: which ones a kind uses
const OW_FIELDS=[["range","Target distance (tiles away)"],["area","Area (tiles)"],["weight","Heaviest object (weight)"],["move","Object moves (tiles)"],["power","Power (Temp / Charge steps)"],["cross","Tiles crossed"],["duration","Lasts (seconds)"],["aura","Aura strength (heats/cools around you)"],["pct","Effect strength (%)"]];
const OW_USES={record:["range","area"],play:["range","area"],recordSelf:[],listen:["pct"],push:["range","area","weight","move"],pull:["range","area","weight","move"],jumpWall:["cross"],jumpGap:["cross"],
  heat:["range","area","power"],cool:["range","area","power"],coldSafe:["power","duration","aura"],heatSafe:["power","duration","aura"],charge:["range","area","power"],discharge:["range","area","power"],none:[]};
// battle modifiers a filter can add to the function's Ability
const BT_FIELDS=[["power","Damage power +"],["accuracy","Accuracy % +"],["chance","Status chance % +"],["stat","Stat changes bigger by (points)"],["targets","Extra targets (enemies)"],["turns","Extra turns (stat changes, statuses, resists)"],
  ["heal","Healing bigger by (%)"],["pct","Sample effect stronger by (%)"],["sample","Sample chance % +"],["resist","Resist bigger by (%)"],["grant","Give your attacks an element for N turns"],["cost","Battery cost +"]];
const DEF_OW={S:{range:1,area:1},SI:{range:1,area:1},SR:{},SIR:{pct:100},K:{range:1,area:1,weight:1,move:1},KI:{range:2,area:1,weight:1,move:1},KR:{cross:1},KIR:{cross:1},
  T:{range:1,area:1,power:1},TI:{range:1,area:1,power:1},TR:{power:1,duration:30,aura:0},TIR:{power:1,duration:30,aura:0},E:{range:1,area:1,power:1},EI:{range:1,area:1,power:1},ER:{},EIR:{}};
const FM=(f,a)=>({field:f,amount:a});
const DEF_FILTERS={   // [overworld, battle] per filter family — from the user's 2026-12-09 tables (removed functions left empty)
  S:{amplifier:[[],[FM("sample",5)]],envelope:[[FM("range",1)],[]],diffuser:[[FM("area",1)],[FM("targets",1)]],sustain:[[],[]]},
  SI:{amplifier:[[],[FM("pct",10)]],envelope:[[FM("range",1)],[FM("accuracy",10)]],diffuser:[[FM("area",1)],[FM("targets",1)]],sustain:[[],[FM("turns",1)]]},
  SR:{},SIR:{amplifier:[[FM("pct",10)],[FM("pct",10)]]},
  K:{amplifier:[[FM("weight",1)],[FM("power",3)]],envelope:[[FM("range",1)],[FM("accuracy",10)]],diffuser:[[FM("area",1)],[FM("targets",1)]],sustain:[[FM("move",1)],[]]},
  KI:{amplifier:[[FM("weight",1)],[FM("power",2)]],envelope:[[FM("range",1)],[FM("stat",2)]],diffuser:[[FM("area",1)],[FM("targets",1)]],sustain:[[FM("move",1)],[FM("turns",1)]]},
  KR:{amplifier:[[FM("cross",1)],[FM("stat",10)]],diffuser:[[],[FM("turns",1)]]},
  KIR:{diffuser:[[],[FM("stat",10)]],sustain:[[FM("cross",1)],[FM("turns",1)]]},
  T:{amplifier:[[FM("power",1)],[FM("power",2)]],envelope:[[FM("range",1)],[FM("chance",10)]],diffuser:[[FM("area",1)],[FM("targets",1)]]},
  TI:{amplifier:[[FM("power",1)],[FM("power",2)]],envelope:[[FM("range",1)],[FM("chance",10)]],diffuser:[[FM("area",1)],[FM("targets",1)]]},
  TR:{amplifier:[[FM("power",1)],[FM("resist",10)]],diffuser:[[FM("aura",1)],[{field:"grant",amount:2,element:"fire"}]],sustain:[[FM("duration",30)],[FM("turns",1)]]},
  TIR:{amplifier:[[FM("power",1)],[FM("resist",10)]],diffuser:[[FM("aura",1)],[{field:"grant",amount:2,element:"ice"}]],sustain:[[FM("duration",30)],[FM("turns",1)]]},
  E:{amplifier:[[FM("power",1)],[FM("power",2)]],envelope:[[FM("range",1)],[FM("chance",10)]],diffuser:[[FM("area",1)],[FM("targets",1)]]},
  EI:{amplifier:[[FM("power",1)],[FM("power",2)]],envelope:[[FM("range",1)],[FM("stat",2)]],diffuser:[[FM("area",1)],[FM("targets",1)]]},
  ER:{},EIR:{}};
const DEF_FN_NAMES={S:"Rec sample",SI:"Play sample",SR:"Rec self",SIR:"Listen to sample",K:"Push object",KI:"Pull object",KR:"Jump up",KIR:"Jump across",T:"Heat object",TI:"Cool object",TR:"Cold resist",TIR:"Heat resist",E:"Power up object",EI:"Power down object",ER:"",EIR:""};
const DEF_SYNTH={battery:{max:100,start:100},filterCap:3,rack:{sizes:[[2,2],[3,2],[3,3],[4,3]],start:0}   /* [columns, rows]: 2×2 → 2 rows×3 cols → 3×3 → 3 rows×4 cols */,bolts:{move:1,remove:1,cord:2},
  sampling:{hpWeight:50,statusBonus:15,min:1,max:95},resetDist:40};
function synthCfg(){const d=(C.settings||{}).synth||{};return {...DEF_SYNTH,...d,battery:{...DEF_SYNTH.battery,...(d.battery||{})},rack:{...DEF_SYNTH.rack,...(d.rack||{})},bolts:{...DEF_SYNTH.bolts,...(d.bolts||{})},sampling:{...DEF_SYNTH.sampling,...(d.sampling||{})}}}
// A function's saved data, filled in with defaults: {name, on, ow:{…numbers}, ability, filters:{family:{ow:[mods], bt:[mods]}}}
function synthFn(code,src){const all=(src||synthCfg()).functions||{},d=all[code]||{},on=d.on??!["ER","EIR"].includes(code);
  const filters={};for(const [f] of FILTERS){const sv=(d.filters||{})[f],dv=(DEF_FILTERS[code]||{})[f]||[[],[]];filters[f]={ow:sv?sv.ow||[]:dv[0],bt:sv?sv.bt||[]:dv[1]}}
  return {name:d.name??DEF_FN_NAMES[code]??code,on,ow:{...DEF_OW[code],...(d.ow||{})},ability:d.ability||"",filters}}
// Count filters on a path (capped), then add each filter's modifiers once per copy
function filterCounts(fams){const cap=Math.max(1,+synthCfg().filterCap||3),n={};for(const f of fams)if(famKind(f)==="flt")n[f]=Math.min(cap,(n[f]||0)+1);return n}
function applyFilters(code,counts){const fn=synthFn(code),ow={...fn.ow},bt={};
  for(const [f] of FILTERS){const k=counts[f]||0;if(!k)continue;
    for(const m of fn.filters[f].ow)if(m.field)ow[m.field]=(+ow[m.field]||0)+k*(+m.amount||0);
    for(const m of fn.filters[f].bt){if(!m.field)continue;if(m.field==="grant"){bt.grant={element:m.element||"",turns:(bt.grant?.turns||0)+k*(+m.amount||0)};continue}bt[m.field]=(bt[m.field]||0)+k*(+m.amount||0)}}
  return {fn,ow,bt}}
// Path code from its modules: oscillator letter + I (odd number of Inverters) + R (odd number of Reflectors)
function pathCode(fams){const osc=fams.find(f=>famKind(f)==="osc");if(!osc)return null;const inv=fams.filter(f=>f==="inverter").length%2,ref=fams.filter(f=>f==="reflector").length%2;return OSC_LETTER[osc]+(inv?"I":"")+(ref?"R":"")}
const pathCost=iids=>iids.reduce((a,i)=>a+Math.max(0,+(C.items[i]?.cost)||0),0);

// ---- runtime state: battery, rack size, Library ----
function batteryMax(){return Math.max(1,Math.round(+synthCfg().battery.max||100))}
function batteryNow(){if(S.battery==null)S.battery=clamp(Math.round(+synthCfg().battery.start??batteryMax()),0,batteryMax());return S.battery}
function changeBattery(mode,amt){const mx=batteryMax();batteryNow();S.battery=clamp(mode==="set"?Math.round(amt):mode==="full"?mx:S.battery+Math.round(amt),0,mx);S.ver++;return S.battery}
function rackSize(){const sz=synthCfg().rack.sizes,i=clamp(S.rackSize??synthCfg().rack.start??0,0,sz.length-1);return sz[i]||[2,2]}
// Samples: "en:<enemy id>" | "th:<person/object id>" ; the self-sample is S.selfSample = {equip:{…}, at}
const sampleSrc=sid=>{const [k,id]=String(sid).split(":");return k==="en"?C.enemies[id]:k==="th"?C.things[id]:null};
const sampleOf=sid=>{const o=sampleSrc(sid);return o&&o.sample&&o.sample.on!==false?o.sample:null};
const sampleName=sid=>{const o=sampleSrc(sid),s=o&&o.sample;return (s&&s.name)||(o&&o.name)||"(missing sample)"};
function libHas(sid){return (S.lib||[]).includes(sid)}
function libAdd(sid){S.lib=S.lib||[];if(!sampleOf(sid)||S.lib.includes(sid))return false;S.lib.push(sid);S.ver++;return true}
function libRemove(sid){S.lib=(S.lib||[]).filter(x=>x!==sid);S.ver++}
// Sampling chance in battle: base rate + HP lost × weight + a bonus per status, + Amplifier bonus; clamped
function sampleChance(enemyDoc,hpFrac,nStatus,bonus){const sp=synthCfg().sampling,s=enemyDoc&&enemyDoc.sample||{};
  return clamp((+s.rate||20)+(1-hpFrac)*(+sp.hpWeight||0)+nStatus*(+sp.statusBonus||0)+(+bonus||0),+sp.min||0,+sp.max||100)}
