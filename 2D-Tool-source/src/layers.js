
// ======================= Painted layers: spawn zones, floor triggers, places =======================
// Each layer is stored per overworld cell (<coll>/<c>_<r> = {c, r, t}, 1024 chars, "." = nothing) and per room (<coll>/room_<id> = {room, t}).
const LAYERS={
  spawn:{coll:"spawns",pre:"sp|",rooms:true,cell:{},room:{},cache:null},
  trig:{coll:"trigs",pre:"tg|",rooms:true,cell:{},room:{},cache:null},
  place:{coll:"placemap",pre:"pl|",rooms:false,cell:{},room:{},cache:null},
  deco:{coll:"tdeco",pre:"td|",rooms:true,cell:{},room:{},cache:null},    // tile layer 2: decoration, drawn on the ground under characters (a wall tile here blocks)
  over:{coll:"tover",pre:"to|",rooms:true,cell:{},room:{},cache:null},    // tile layer 3: drawn above the player (branches, tops of doorframes); never blocks
};
const layerOfKey=key=>Object.entries(LAYERS).find(([,L])=>key.startsWith(L.pre));
let _emptyCell="";const emptyCell=()=>_emptyCell.length===SUB*SUB?_emptyCell:(_emptyCell=".".repeat(SUB*SUB));const emptyRooms={};   // shared empty strings (no new 1024-character string on every lookup)
function layerStr(name,base){
  const L=LAYERS[name],loc=paintLocal[L.pre+base];if(loc!=null)return loc;
  if(base.startsWith("room:")){const id=base.slice(5),rm=C.rooms[id],n=rm?(rm.w||1)*(rm.h||1):1,s=L.room[id];return s&&s.length===n?s:(emptyRooms[n]||(emptyRooms[n]=".".repeat(n)))}
  return L.cell[base]||emptyCell();
}
function layerAt(name,m,x,y){
  if(m==="world"){if(x<0||y<0||x>=TW||y>=TH)return ".";return layerStr(name,ck(Math.floor(x/SUB)+1,Math.floor(y/SUB)+1))[(y%SUB)*SUB+x%SUB]}
  const rm=C.rooms[m];if(!rm||x<0||y<0||x>=rm.w||y>=rm.h)return ".";return layerStr(name,"room:"+m)[y*rm.w+x];
}
function layerKeys(name){const L=LAYERS[name];return new Set([...Object.keys(L.cell),...Object.keys(paintLocal).filter(k=>k.startsWith(L.pre)&&!k.startsWith(L.pre+"room:")).map(k=>k.slice(L.pre.length))])}
function loadLayers(){
  for(const name in LAYERS){const L=LAYERS[name];L.cell={};L.room={};L.cache=null;
    for(const id in C[L.coll]||{}){const d=C[L.coll][id];if(!d||typeof d.t!=="string")continue;if(d.room)L.room[d.room]=d.t;else if(d.t.length===SUB*SUB)L.cell[ck(d.c,d.r)]=d.t}}
}
function layerChanged(name){LAYERS[name].cache=null;if(name==="place")buildPlaces();if(name==="trig")buildTrigTiles()}
// Connected patches of a layer (all non-"." tiles, 4-connected, same character).
function layerRegions(name){
  const L=LAYERS[name];if(L.cache)return L.cache;
  const regions=[],labels={};
  const flood=(m,w,h,ch,starts)=>{const lab=labels[m]||(labels[m]=new Int32Array(w*h).fill(-1));
    for(const st of starts){if(lab[st]>=0)continue;const c0=ch(st%w,Math.floor(st/w)),ri=regions.length,tiles=[st];lab[st]=ri;let minX=w,minY=h,maxX=0,maxY=0;
      for(let q=0;q<tiles.length;q++){const i=tiles[q],x=i%w,y=(i-x)/w;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const j=ny*w+nx;if(lab[j]>=0||ch(nx,ny)!==c0)continue;lab[j]=ri;tiles.push(j)}}
      regions.push({map:m,key:m+"@"+st,ch:c0,w,tiles,minX,minY,maxX,maxY,anchor:[tiles[0]%w,Math.floor(tiles[0]/w)],doc:null,moved:false})}};
  {const starts=[];for(const k of layerKeys(name)){const s=layerStr(name,k);if(/^\.+$/.test(s))continue;const [c,r]=k.split(",").map(Number);for(let i=0;i<s.length;i++)if(s[i]!==".")starts.push(((r-1)*SUB+Math.floor(i/SUB))*TW+(c-1)*SUB+i%SUB)}
    if(starts.length)flood("world",TW,TH,(x,y)=>layerAt(name,"world",x,y),starts)}
  if(L.rooms)for(const id in C.rooms){const rm=C.rooms[id],s=layerStr(name,"room:"+id);if(/^\.+$/.test(s))continue;const starts=[];for(let i=0;i<s.length;i++)if(s[i]!==".")starts.push(i);flood(id,rm.w,rm.h,(x,y)=>s[y*rm.w+x],starts)}
  L.cache={regions,labels};return L.cache;
}
function regionAt(name,m,x,y){const R=layerRegions(name),lab=R.labels[m];if(!lab)return null;const w=m==="world"?TW:C.rooms[m]?.w;if(!w||x<0||y<0||x>=w)return null;const r=lab[y*w+x];return r>=0?R.regions[r]:null}
// Link settings docs to regions by an anchor tile; anchors that were painted over re-attach to the nearest unclaimed region on the same map.
function linkRegions(regions,ids,anchorOf,mapOfDoc){
  const orphans=[];
  for(const id of ids){const [ax,ay]=anchorOf(id),m=mapOfDoc(id);const g=regions.find(g=>g.map===m&&!g.doc&&g.tiles.includes(ay*g.w+ax));if(g){g.doc=id;continue}orphans.push(id)}
  for(const id of [...orphans]){const [ax,ay]=anchorOf(id),m=mapOfDoc(id);let best=null,bd=48;
    for(const g of regions){if(g.doc||g.map!==m)continue;const d=Math.max(0,g.minX-ax,ax-g.maxX)+Math.max(0,g.minY-ay,ay-g.maxY);if(d<bd){bd=d;best=g}}
    if(best){best.doc=id;best.moved=true;orphans.splice(orphans.indexOf(id),1)}}
  return orphans;
}

// ---- painted floor triggers: things {kind:"step", painted:true, code}; each trigger paints with its own code, like places, so touching triggers stay separate.
// A trigger's area is every tile with its code on its own map (it can be in several pieces). c/r/x/y = an anchor tile inside it.
let trigAt=new Map(),trigByCode={},trigInfo={};
const isPaintedTrig=t=>t&&t.kind==="step"&&!!t.painted;
const TRIG_CODES=CODES_ALL();
function CODES_ALL(){let s="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";for(let i=0xC0;i<0x2000;i++)s+=String.fromCharCode(i);return s}
function nextTrigCode(){const used=new Set(Object.values(C.things).filter(isPaintedTrig).map(t=>t.code).filter(Boolean));for(const ch of TRIG_CODES)if(!used.has(ch))return ch;return ""}
const trigColor=code=>{const i=Math.max(0,TRIG_CODES.indexOf(code));return `hsl(${(i*137.5+25)%360} ${i%2?70:88}% ${i%3===1?62:52}%)`};   // golden-angle hues: neighbours in order look clearly different
function buildTrigTiles(){
  trigAt=new Map();trigByCode={};trigInfo={};
  for(const id in C.things){const t=C.things[id];if(isPaintedTrig(t)&&t.code)trigByCode[t.code]=id}
  const add=(m,w,x,y,ch)=>{const id=trigByCode[ch];if(!id||mapOf(C.things[id])!==m)return;const k=thKey(m,x,y);if(!trigAt.has(k))trigAt.set(k,[]);trigAt.get(k).push(id);
    const g=trigInfo[id]||(trigInfo[id]={map:m,w,tiles:[],minX:1e9,minY:1e9,maxX:-1,maxY:-1,anchor:null,doc:id});g.tiles.push(y*w+x);if(!g.anchor)g.anchor=[x,y];
    if(x<g.minX)g.minX=x;if(x>g.maxX)g.maxX=x;if(y<g.minY)g.minY=y;if(y>g.maxY)g.maxY=y};
  for(const k of layerKeys("trig")){const s=layerStr("trig",k);if(/^\.+$/.test(s))continue;const [c,r]=k.split(",").map(Number);for(let i=0;i<s.length;i++)if(s[i]!==".")add("world",TW,(c-1)*SUB+i%SUB,(r-1)*SUB+Math.floor(i/SUB),s[i])}
  for(const rid in C.rooms){const rm=C.rooms[rid],s=layerStr("trig","room:"+rid);if(/^\.+$/.test(s))continue;for(let i=0;i<s.length;i++)if(s[i]!==".")add(rid,rm.w,i%rm.w,Math.floor(i/rm.w),s[i])}
  for(const id in trigInfo){const g=trigInfo[id],[ax,ay]=thingXY(C.things[id]);if(g.tiles.includes(ay*g.w+ax))g.anchor=[ax,ay]}   // keep the saved anchor while it's still inside
}
const trigRegionOf=id=>trigInfo[id]||null;
function trigLinks(){return {regions:Object.values(trigInfo)}}
// The tiles a thing covers (for the checker, map and paint overlays)
function thingTiles(t,id){
  if(isPaintedTrig(t)){const g=trigRegionOf(id);return g?g.tiles.map(i=>[i%g.w,Math.floor(i/g.w)]):[]}
  const [x,y]=thingXY(t),big=t.kind==="step"||t.kind==="object",w=big?clamp(+t.w||1,1,SUB):1,h=big?clamp(+t.h||1,1,SUB):1,out=[];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)out.push([x+i,y+j]);return out;
}
function thingBox(t,id){if(isPaintedTrig(t)){const g=trigRegionOf(id);if(g)return [g.minX,g.minY,g.maxX-g.minX+1,g.maxY-g.minY+1];return null}
  const [x,y]=thingXY(t),big=t.kind==="step"||t.kind==="object";return [x,y,big?+t.w||1:1,big?+t.h||1:1]}
// Keep each painted trigger's saved anchor (c/r/x/y, used in lists and "Go there") on one of its tiles after painting.
async function syncTrigAnchors(){
  if(!canEdit||!db)return;
  for(const id in trigInfo){const t=C.things[id],g=trigInfo[id],[ax,ay]=thingXY(t);if(g.tiles.includes(ay*g.w+ax))continue;const [x,y]=g.anchor;
    const pos=g.map==="world"?(()=>{const f=fromWorld(x,y);return {c:f.c,r:f.r,x:f.x,y:f.y}})():{c:1,r:1,x:x+1,y:y+1};Object.assign(t,pos);
    try{await db.collection("things").doc(id).set(t)}catch(e){}}
}
// ---- places: painted with each place's code; rooms belong to a place via room.loc ----
let placeByCode={},placeInfo={};
function buildPlaces(){
  placeByCode={};for(const id in C.locations){const L=C.locations[id];if(L&&L.code)placeByCode[L.code]=id}
  locAt={};placeInfo={};
  const cnt={};
  for(const k of layerKeys("place")){const s=layerStr("place",k);if(/^\.+$/.test(s))continue;const [c,r]=k.split(",").map(Number),per={};
    for(let i=0;i<s.length;i++){const id=placeByCode[s[i]];if(!id)continue;per[id]=(per[id]||0)+1;const x=(c-1)*SUB+i%SUB,y=(r-1)*SUB+Math.floor(i/SUB);
      const P2=placeInfo[id]||(placeInfo[id]={n:0,sx:0,sy:0,minX:TW,minY:TH,maxX:0,maxY:0,cells:new Set()});P2.n++;P2.sx+=x;P2.sy+=y;if(x<P2.minX)P2.minX=x;if(x>P2.maxX)P2.maxX=x;if(y<P2.minY)P2.minY=y;if(y>P2.maxY)P2.maxY=y;P2.cells.add(k)}
    let best=null,bn=0;for(const id in per)if(per[id]>bn){bn=per[id];best=id}if(best)locAt[k]=best}
  for(const id in C.locations){const L=C.locations[id];if(L.code||L.c==null)continue;const g=groupOf[ck(L.c,L.r)];if(g==null)continue;for(const [c,r] of groups[g])if(!locAt[ck(c,r)])locAt[ck(c,r)]=id}   // not yet painted: whole town cells
}
function placeIdAt(x,y){const ch=layerAt("place","world",x,y);if(ch!==".")return placeByCode[ch]||null;const k=ck(Math.floor(x/SUB)+1,Math.floor(y/SUB)+1),id=locAt[k];return id&&!C.locations[id].code?id:null}
function nextPlaceCode(){const used=new Set(Object.values(C.locations).map(l=>l.code).filter(Boolean));return [...CODES].find(ch=>!used.has(ch))||""}
const PLACE_COLS=["#e6194b","#3cb44b","#ffe119","#4363d8","#f58231","#911eb4","#46f0f0","#f032e6","#bcf60c","#fabebe","#008080","#e6beff","#9a6324","#fffac8","#800000","#aaffc3","#808000","#ffd8b1","#000075","#808080"];
const placeColor=id=>C.locations[id]?.color||PLACE_COLS[Math.abs([...String(id)].reduce((a,ch)=>a*31+ch.charCodeAt(0),7))%PLACE_COLS.length];
onChange.unshift(()=>{loadLayers();buildPlaces();buildTrigTiles()});
