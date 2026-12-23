{
// ======================= World: size + base terrain come from the project (settings/world) =======================
// settings/world = {w: cells across, h: cells down, sub: tiles per cell side, base: null (every unpainted tile is empty/solid) | {grid:[row strings of cell letters], routes:[row strings]}}
// The online Studio has this game's base map built in and uses it when a project has no settings/world. The plain offline 2D Tool has none.
const BUILTIN_G=/*__GRID__*/,BUILTIN_O=/*__ROUTES__*/;
let G,O,AW,AH,SUB,TW,TH,WORLD_KEY="",BASE_KIND="none";
const COLORS={_:"#141519",T:"#d9c29f",B:"#b2966f",P:"#c6eeee",G:"#72b073",K:"#2f2f36",Y:"#6a6a6a",R:"#b17473",U:"#5f64a0",D:"#5f855f"};
const MAPCOL={_:"#141519",T:"#d9c29f",B:"#b2966f",P:"#c6eeee",G:"#72b073",K:"#000000",Y:"#565656",R:"#b17473",U:"#7478a8",D:"#6a8e6a"};
const TERRAIN={_:"Empty",T:"Desert",B:"Mountain",P:"Icy peak",G:"Grassland",K:"Town",Y:"Route",R:"Volcano",U:"Water",D:"Forest"};
const TNAME={_:"Empty",T:"Tan",B:"Brown",P:"Pale Blue",G:"Green",K:"Black",Y:"Gray",R:"Red",U:"Blue",D:"Dark Green"};
const WALKABLE=new Set(["Y","K"]);
const STEP={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]},OPP={N:"S",S:"N",E:"W",W:"E"},SIDE={N:"north",S:"south",E:"east",W:"west"};
const WALKDIR={N:"south",S:"north",E:"west",W:"east"};       // passFrom side → walking direction
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ck=(c,r)=>c+","+r;
const cellAt=(c,r)=>(c<1||r<1||c>AW||r>AH)?null:G[r-1][c-1];
const cellWalk=(c,r)=>WALKABLE.has(cellAt(c,r));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const uid=p=>p+"_"+Math.random().toString(36).slice(2,9);

// Town groups: connected black cells
const groupOf={},groups=[];
function buildGroups(){for(const k in groupOf)delete groupOf[k];groups.length=0;
for(let r=1;r<=AH;r++)for(let c=1;c<=AW;c++){
  if(cellAt(c,r)!=="K"||groupOf[ck(c,r)]!=null)continue;
  const gi=groups.length,cells=[],st=[[c,r]];groupOf[ck(c,r)]=gi;
  while(st.length){const [x,y]=st.pop();cells.push([x,y]);
    for(const [dx,dy] of Object.values(STEP)){const k=ck(x+dx,y+dy);if(cellAt(x+dx,y+dy)==="K"&&groupOf[k]==null){groupOf[k]=gi;st.push([x+dx,y+dy])}}}
  cells.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);groups.push(cells);
}}

// Routes: 16-wide path (local tiles 9..24) plus arms toward walkable neighbours; margins coloured by bordering terrain
let LO=8,HI=23;const routeCache=new Map();
function routeLayout(c,r){
  const key=ck(c,r);let L=routeCache.get(key);if(L)return L;
  const n=cellWalk(c,r-1),s=cellWalk(c,r+1),w=cellWalk(c-1,r),e=cellWalk(c+1,r);L=new Array(SUB*SUB);
  for(let ly=0;ly<SUB;ly++)for(let lx=0;lx<SUB;lx++){
    const inX=lx>=LO&&lx<=HI,inY=ly>=LO&&ly<=HI;
    const walk=(inX&&inY)||(inX&&((ly<LO&&n)||(ly>HI&&s)))||(inY&&((lx<LO&&w)||(lx>HI&&e)));
    let k="Y";
    if(!walk){const dy=ly<LO?-1:ly>HI?1:0,dx=lx<LO?-1:lx>HI?1:0,cand=[];if(dy)cand.push([0,dy]);if(dx)cand.push([dx,0]);if(dx&&dy)cand.push([dx,dy]);
      k=null;for(const [a,b] of cand){const t=cellAt(c+a,r+b);if(t&&!WALKABLE.has(t)){k=t;break}}if(!k)k="Y"}
    L[ly*SUB+lx]=[k,walk];
  }
  routeCache.set(key,L);return L;
}
// Painted tiles: one 1024-char string per route/town cell ("." = default). Local unsaved edits win.
const paintLocal={};let cellPaint={},ttByCode={};
const paintOf=(c,r)=>paintLocal[ck(c,r)]??cellPaint[ck(c,r)]??null;
// A decoration tile that is a wall blocks the tile under it (raw = the ground only)
function decoSolid(m,x,y){const ch=layerAt("deco",m,x,y);if(ch===".")return false;const tt=ttByCode[ch];return !!(tt&&tt.solid)}
function tileAt(tx,ty,raw){const t=tileAt0(tx,ty,raw);return !raw&&t&&t[1]&&decoSolid("world",tx,ty)?[t[0],false]:t}
function tileAt0(tx,ty,raw){
  if(tx<0||ty<0||tx>=TW||ty>=TH)return null;
  const c=Math.floor(tx/SUB)+1,r=Math.floor(ty/SUB)+1,a=G[r-1][c-1];
  if(!raw){const s=paintOf(c,r);if(s){const ch=s[(ty%SUB)*SUB+tx%SUB];if(ch&&ch!=="."){const tt=ttByCode[ch];if(tt)return ["t:"+ch,!tt.solid]}}}
  if(a!=="Y")return [a,a==="K"];   // "_" = empty (no base terrain): solid
  return routeLayout(c,r)[(ty%SUB)*SUB+tx%SUB];
}
const walkable=(tx,ty)=>{const t=tileAt(tx,ty);return !!(t&&t[1])};
const tkey=(x,y)=>y*TW+x;
const toWorld=(c,r,lx,ly)=>[(c-1)*SUB+lx-1,(r-1)*SUB+ly-1];
const fromWorld=(x,y)=>({c:Math.floor(x/SUB)+1,r:Math.floor(y/SUB)+1,x:x%SUB+1,y:y%SUB+1});
let EDGE={};
const defaultWorld=()=>BUILTIN_G?{w:BUILTIN_G[0].length,h:BUILTIN_G.length,sub:32,base:"builtin"}:{w:8,h:8,sub:16,base:null};
function worldCfg(){const w=typeof C!=="undefined"&&C.settings&&C.settings.world;return w&&+w.w>0&&+w.h>0&&+w.sub>0?w:defaultWorld()}
function setWorld(cfg){
  AW=clamp(Math.round(+cfg.w)||1,1,200);AH=clamp(Math.round(+cfg.h)||1,1,200);SUB=clamp(Math.round(+cfg.sub)||1,4,128);TW=AW*SUB;TH=AH*SUB;
  const b=cfg.base==="builtin"?(BUILTIN_G?{grid:BUILTIN_G,routes:BUILTIN_O}:null):cfg.base&&Array.isArray(cfg.base.grid)?cfg.base:null;
  BASE_KIND=cfg.base==="builtin"&&BUILTIN_G?"builtin":b?"grid":"none";
  const fit=(rows,fill)=>Array.from({length:AH},(_,y)=>{const r=String((rows||[])[y]||"");return (r+fill.repeat(AW)).slice(0,AW)});
  G=fit(b&&b.grid,"_");O=fit(b&&b.routes,".");
  LO=Math.round(SUB/4);HI=SUB-1-LO;routeCache.clear();
  EDGE={N:[1,1,SUB,1],S:[1,SUB,SUB,1],W:[1,1,1,SUB],E:[SUB,1,1,SUB]};
  buildGroups();WORLD_KEY=JSON.stringify(cfg);
}
setWorld(defaultWorld());
// the world as a settings/world doc (the built-in base written out in full, so a project file carries everything)
function worldDoc(){const c=worldCfg();return {w:AW,h:AH,sub:SUB,base:BASE_KIND==="none"?null:{grid:G.slice(),routes:O.slice()}}}
function edgeTiles(c,r,side,fn){                  // a 2-thick blockage: edge row of (c,r) + touching row of the neighbour
  const [dx,dy]=STEP[side]||[0,0];
  for(const [cc,rr,sd] of [[c,r,side],[c+dx,r+dy,OPP[side]]]){
    const [x,y,w,h]=EDGE[sd]||[0,0,0,0];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const [wx,wy]=toWorld(cc,rr,x+i,y+j);fn(wx,wy)}
  }
}

// ======================= Content (lives in the shared database) =======================
const blobURL=id=>id?(window.__offlineBlobURL?window.__offlineBlobURL(id):"/_blob/"+encodeURIComponent(id)):"";   // sprite image URL (online asset or offline copy)
const COLLS=["flags","locations","items","gates","oneways","things","sprites","settings","tiletypes","tiles","rooms","enemies","abilities","spawns","zones","trigs","placemap","anims","statuses","paproj","tdeco","tover","pstamps","ppal"];   // gates/oneways: legacy, upgraded on load
const C={};COLLS.forEach(k=>C[k]={});
const onChange=[],worldChanged=[];   // worldChanged: run after the world size/base changes
let locAt={},thingsAt=new Map();const spriteImg={};
const byOrder=coll=>Object.keys(C[coll]).sort((a,b)=>((C[coll][a].order??0)-(C[coll][b].order??0))||a.localeCompare(b));
const locName=id=>C.locations[id]?.name||"an unnamed place";
const itemName=id=>C.items[id]?.name||"a missing item";
const placeOf=(c,r)=>{const id=locAt[ck(c,r)];return id?C.locations[id].name:(TERRAIN[cellAt(c,r)]||"Outside")};
const settings=()=>C.settings.game||{};
function rebuild(){
  {const wc=worldCfg();if(JSON.stringify(wc)!==WORLD_KEY){setWorld(wc);for(const f of worldChanged)try{f()}catch(e){console.error(e)}}}
  ttByCode={};for(const id in C.tiletypes){const t=C.tiletypes[id];if(t&&t.code)ttByCode[t.code]=t}
  cellPaint={};for(const id in C.tiles){const t=C.tiles[id];if(t&&typeof t.t==="string"&&t.t.length===SUB*SUB)cellPaint[ck(t.c,t.r)]=t.t}
  locAt={};
  for(const id in C.locations){const L=C.locations[id],g=groupOf[ck(L.c,L.r)];if(g==null)continue;for(const [c,r] of groups[g])locAt[ck(c,r)]=id}
  thingsAt=new Map();for(const id in C.things){const t=C.things[id],m=mapOf(t);if(m!=="world"&&!C.rooms[m]||t.kind==="auto"||t.kind==="step"&&t.painted)continue;const [x,y]=thingXY(t);
    const w=t.kind==="step"||t.kind==="object"?clamp(+t.w||1,1,SUB):1,h=t.kind==="step"||t.kind==="object"?clamp(+t.h||1,1,SUB):1;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=thKey(m,x+i,y+j);if(!thingsAt.has(k))thingsAt.set(k,[]);thingsAt.get(k).push(id)}}
  for(const id in C.sprites){const s=C.sprites[id];if(!spriteImg[id]||spriteImg[id]._a!==s.assetId){const im=new Image();im._a=s.assetId;if(s.assetId)im.src=blobURL(s.assetId);spriteImg[id]=im}}
  onChange.forEach(f=>{try{f()}catch(e){console.error(e)}});
}
// ---- maps: "world" or a room id. Rooms are small interiors (w×h tiles) reached through warps ----
const mapOf=t=>t&&t.map&&t.map!=="world"?t.map:"world";
const thingXY=t=>mapOf(t)==="world"?toWorld(+t.c,+t.r,+(t.x??17),+(t.y??17)):[(+t.x||1)-1,(+t.y||1)-1];
const thKey=(m,x,y)=>m==="world"?tkey(x,y):m+"@"+x+","+y;
const roomName=id=>C.rooms[id]?.name||"a missing room";
const roomStr=id=>{const r=C.rooms[id];if(!r)return"";return paintLocal["room:"+id]??(typeof r.t==="string"&&r.t.length===r.w*r.h?r.t:".".repeat((r.w||1)*(r.h||1)))};
function tileIn(m,x,y,raw){
  if(m==="world")return tileAt(x,y,raw);
  const r=C.rooms[m];if(!r||x<0||y<0||x>=r.w||y>=r.h)return null;
  if(!raw){const ch=roomStr(m)[y*r.w+x];if(ch&&ch!=="."){const tt=ttByCode[ch];if(tt)return ["t:"+ch,!tt.solid&&!decoSolid(m,x,y)]}}
  return ["room",raw?true:!decoSolid(m,x,y)];
}
// One-way tiles: a tile type with oneway = "N"/"E"/"S"/"W" (the side you must come FROM, like OBN).
// Enter it walking the right way and its whole connected strip opens both ways for good.
function owFrom(m,x,y){const t=tileIn(m,x,y);if(!t||t[0].length<2)return null;const tt=ttByCode[t[0][2]];return tt&&STEP[tt.oneway]?tt.oneway:null}
function owStrip(m,x,y,cap=4096){                      // connected tiles with the same one-way code
  const t=tileIn(m,x,y);if(!t)return[];const code=t[0],out=[],seen=new Set([x+","+y]),q=[[x,y]];
  while(q.length&&out.length<cap){const [a,b]=q.pop();out.push([a,b]);for(const [dx,dy] of Object.values(STEP)){const k=(a+dx)+","+(b+dy);if(seen.has(k))continue;seen.add(k);const t2=tileIn(m,a+dx,b+dy);if(t2&&t2[0]===code)q.push([a+dx,b+dy])}}
  return out;
}
const walkIn=(m,x,y)=>{const t=tileIn(m,x,y);return !!(t&&t[1])};
const mapLabel=m=>m==="world"?"the overworld":roomName(m);
// ---- page steps (cutscene scripts). Old pages {lines, ask, actions} read as steps. ----
const isPlayerWarp=a=>isWarpStep(a)&&(!a.who||a.who==="player");
const ACT_TYPES=new Set(["flagOn","flagOff","give","take","warp","equip"]);
function legacySteps(p){const s=[],lines=(p.lines||[]).map(String).filter(x=>x.trim());if(lines.length)s.push({type:"say",speaker:"",text:lines.join("\n")});
  if((p.ask||"").trim())s.push({type:"ask",text:p.ask});for(const a of p.actions||[])s.push({...a});return s}
const pageSteps=p=>Array.isArray(p.steps)?p.steps:legacySteps(p);
const flatSteps=l=>(l||[]).flatMap(s=>[s,...flatSteps(s.then),...(s.type==="group"?flatSteps(s.steps):[]),...(s.options||[]).flatMap(o=>flatSteps(o.steps)),...flatSteps(s.yes),...flatSteps(s.no),...flatSteps(s.intro),...flatSteps(s.win),...flatSteps(s.lose),...(s.tips||[]).flatMap(t=>flatSteps(t.steps))]);   // includes Yes/No and battle branches
const pageActs=p=>flatSteps(pageSteps(p)).filter(s=>ACT_TYPES.has(s.type)||isWarpStep(s));
// Text helpers shared by editor and map
const condText=c=>c.type==="item"?`${c.is===false?"doesn't have":"has"} ${(+c.n||1)>1?(+c.n)+"× ":""}${itemName(c.item)}`
  :c.type==="visited"?`${c.is===false?"hasn't visited":"has visited"} ${locName(c.loc)}`
  :c.type==="selected"?(()=>{const its=(c.items||[]).filter(Boolean);return its.length?`the selected item ${c.is===false?"isn't":"is"} ${its.map(itemName).join(" / ")}`:c.is===false?"nothing was selected":"an item was selected"})()
  :c.type==="inParty"?`${c.who==="self"||!c.who?"this person":C.things[c.who]?.name||"?"} ${c.is===false?"isn't":"is"} in the party`
  :c.type==="at"?`${c.who==="self"||!c.who?"this person":c.who==="player"?"the player":C.things[c.who]?.name||"?"} ${c.is===false?"isn't":"is"} in ${C.rooms[c.place]?roomName(c.place):locName(c.place)}`
  :c.type==="party"?(c.is===false?"the party isn't full":"the party is full")
  :c.type==="gold"?`${c.is===false?"has less than":"has at least"} ${+c.n||0} Gold`
  :`“${c.flag||"?"}” is ${c.is===false?"off":"on"}`;
const actText=a=>a.type==="flagOn"?`turns on “${a.flag||"?"}”`:a.type==="flagOff"?`turns off “${a.flag||"?"}”`
  :isWarpStep(a)?`${isPlayerWarp(a)?"takes the player":"sends "+(a.who==="self"?"itself":C.things[a.who]?.name||"someone")} to ${a.map&&a.map!=="world"?roomName(a.map)+` (${a.x}, ${a.y})`:`(${a.c}, ${a.r}) ${placeOf(+a.c,+a.r)}, tile (${a.x}, ${a.y})`}`
  :a.type==="equip"?`gives and equips ${itemName(a.item)}`:a.type==="give"&&a.item==="__sel"?`gives ${(+a.n||1)>1?(+a.n)+"× ":""}the item the player selected`:a.type==="give"?`gives ${(+a.n||1)>1?(+a.n)+"× ":""}${itemName(a.item)}`:a.type==="take"?`takes ${(+a.n||1)>1?(+a.n)+"× ":""}${a.item==="__sel"?"the item the player selected":itemName(a.item)}`:"?";
const condsText=l=>(l&&l.length)?l.map(condText).join(" and "):"always";
function setters(flag){                            // everything whose dialogue turns this flag on
  const out=[];
  for(const coll of ["things"])for(const id in C[coll]){const o=C[coll][id];
    if((o.pages||[]).some(p=>pageActs(p).some(a=>a.type==="flagOn"&&a.flag===flag)))out.push({coll,id,o})}
  for(const id in C.items){const it=C.items[id];if(flatSteps(it.use||[]).some(a=>a.type==="flagOn"&&a.flag===flag))out.push({coll:"items",id,o:it})}
  return out;
}
const whereThing=t=>!t.map&&t.c==null?"an item":mapOf(t)==="world"?`(${t.c}, ${t.r}) ${placeOf(+t.c,+t.r)}`:`${roomName(mapOf(t))} (${t.x}, ${t.y})`;
const KIND={npc:"Person",object:"Object",step:"Floor trigger",auto:"Auto-run cutscene"};

// ======================= Game state & conditions =======================
const S={gone:new Set(),home:{},gold:null,goldShown:false,flags:new Set(),items:new Map(),visited:new Set(),passed:new Set(),pos:{},face:{},ties:{},party:["player"],chars:{},ver:0};   // party: fighter ids in order; chars: per-fighter level/EXP/HP/equipment/abilities
   // ties: follower id → who they follow   // passed: one-way tiles opened ("map@x,y")   // pos/face: where cutscenes left characters
const startGold=()=>{const g=Number(settings().startGold);return Number.isFinite(g)?Math.max(0,Math.round(g)):10};
const goldNow=()=>S.gold??(S.gold=startGold());
function setGold(n){S.gold=Math.max(0,Math.round(n));S.ver++;if(typeof renderGoldHud==="function")renderGoldHud()}
function condOK(c,ctx){
  const want=c.is!==false;
  if(c.type=="synthUse"||c.type==="temp"||c.type==="charge")return synthCondOK(c,ctx);
  if(c.type==="selected"){const sel=ctx&&ctx.selItem,its=(c.items||[]).filter(Boolean);return (its.length?!!sel&&its.includes(sel):!!sel)===want}
  if(c.type==="inParty"){const id=c.who==="self"||!c.who?ctx&&ctx.self:c.who;return (!!id&&partyIds().includes(id))===want}
  if(c.type==="at"){const id=c.who==="self"||!c.who?ctx&&ctx.self:c.who,p=id&&actorPos(id);if(!p)return !want;
    const inIt=C.rooms[c.place]?p.m===c.place:p.m==="world"?placeIdAt(p.x,p.y)===c.place:(C.rooms[p.m]?.loc===c.place);return inIt===want}
  if(c.type==="party")return (partyIds().length>=PARTY_MAX)===want;
  if(c.type==="gold")return (goldNow()>=(+c.n||0))===want;
  if(c.type==="item")return ((S.items.get(c.item)||0)>=(+c.n||1))===want;
  if(c.type==="visited")return S.visited.has(c.loc)===want;
  if(c.type==="battery")return (batteryNow()>=(+c.n||0))===want;
  if(c.type==="hasSample")return libHas(c.sample)===want;
  if(c.type==="knows"){const id=c.who==="self"?ctx&&ctx.self:c.who||"player";return (!!id&&!!charDef(id)&&abilityPool(id).includes(c.ability))===want}
  if(c.type==="hasStatus"){const id=c.who==="self"?ctx&&ctx.self:c.who||"player",c2=id&&S.chars[id];return (!!c2&&(c2.sts||[]).some(x=>c.status?x.id===c.status:statusDef(x.id)))===want}
  return S.flags.has(c.flag)===want;
}
const allOK=(l,ctx)=>(l||[]).every(c=>condOK(c,ctx));
const thingVisible=t=>!(t.pickup&&S.gone.has(idOfThing(t)))&&(!(t.appearsWhen||[]).length||allOK(t.appearsWhen,{self:idOfThing(t)}));
const pageFor=o=>(o.pages||[]).find(p=>allOK(p.when,{self:idOfThing(o)}))||null;
const isSolid=t=>t.kind==="npc"||t.kind==="object"&&t.solid!==false;
const objLook=t=>t.appears||(t.sprite?"sprite":"default");   // objects: "default" | "sprite" | "anim" | "invisible"
const isDoor=t=>(t.pages||[]).some(p=>pageActs(p).some(isPlayerWarp));
function runActions(list){
  const barrier=id=>{const t=C.things[id];return t.kind==="object"&&t.solid!==false&&(t.appearsWhen||[]).length&&thingVisible(t)};
  const msgs=[];
  S.ver++;
  for(const a of list||[]){
    if(a.type==="flagOn"&&a.flag)S.flags.add(a.flag);
    else if(a.type==="flagOff"&&a.flag)S.flags.delete(a.flag);
    else if(a.type==="give"&&a.item&&a.item!=="__sel"){S.items.set(a.item,(S.items.get(a.item)||0)+(+a.n||1));msgs.push(`Got ${itemName(a.item)}${(+a.n||1)>1?" ×"+a.n:""}`)}
    else if(a.type==="warp"&&isPlayerWarp(a)){warpTo(a)}
    else if(a.type==="equip"&&a.item){const who=a.who||"player";if(ownedFree(a.item)<1){S.items.set(a.item,(S.items.get(a.item)||0)+1);msgs.push(`Got ${itemName(a.item)}`)}
      if(equipItem(who,a.item))msgs.push(`${charDef(who)?.name||"?"} equipped ${itemName(a.item)}`)}
    else if(a.type==="take"&&a.item&&a.item!=="__sel"){const n=Math.max(0,(S.items.get(a.item)||0)-(+a.n||1));n?S.items.set(a.item,n):S.items.delete(a.item)}
  }
  if(msgs.length)notify(msgs.join(" · "),2000);
  renderProgress();
}
