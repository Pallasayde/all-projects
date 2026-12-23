
// ======================= Spawn zones (painted layer) & roaming blobs =======================
// Painted per cell like tiles: spawns/<c>_<r> = {c, r, t} (1024 chars, "1" = zone tile), rooms: spawns/room_<id> = {room, t}.
// Each 4-connected patch of zone tiles is one zone. Its settings live in zones/<id> = {map, ax, ay (anchor tile, 0-based), name, monsters, every, max, despawn, step}.
const spawnStr=base=>layerStr("spawn",base);
const spawnAt=(m,x,y)=>layerAt("spawn",m,x,y)==="1";
let zonesCache=null,zonesBase=null;
function computeZones(){
  const base=layerRegions("spawn");if(zonesCache&&zonesBase===base)return zonesCache;
  const regions=base.regions.map(g=>({...g,doc:null,moved:false}));
  const orphans=linkRegions(regions,byOrder("zones"),id=>[+C.zones[id].ax||0,+C.zones[id].ay||0],id=>C.zones[id].map||"world");
  zonesBase=base;zonesCache={regions,labels:base.labels,orphans};return zonesCache;
}
const zoneOf=g=>g.doc?C.zones[g.doc]:null;
function zoneName(g){const z=zoneOf(g);if(z&&z.name)return z.name;if(g.map!=="world")return "Zone in "+roomName(g.map);
  const c=Math.floor(g.minX/SUB)+1,r=Math.floor(g.minY/SUB)+1,c2=Math.floor(g.maxX/SUB)+1,r2=Math.floor(g.maxY/SUB)+1;return `Zone at (${c}, ${r})${c2!==c||r2!==r?` – (${c2}, ${r2})`:""}`}

// ---- blob movement rules ----
const BLOB_DEF={steps:1,speed:1,player:"",sense:6,tiles:[],pass:[]};
const blobFx=eid=>({...BLOB_DEF,...(C.enemies[eid]?.blob||{})});
function tileCode(m,x,y){const t=tileIn(m,x,y);if(!t)return null;return t[0].length>1&&t[0].startsWith("t:")?t[0][2]:null}
function blobCanStand(b,m,x,y){
  const t=tileIn(m,x,y);if(!t)return false;
  if(!t[1]){const code=t[0].startsWith("t:")?t[0][2]:null;if(!(code?b.fx.pass.includes(code):b.fx.pass.includes("~walls")))return false}
  else{const code=t[0].startsWith("t:")?t[0][2]:null;if(code&&b.fx.pass.includes(code)){} else if(owFrom(m,x,y)&&!S.passed.has(m+"@"+x+","+y))return false}
  if(!b.roam&&b.zoneKey!=null&&!sameZone(b,m,x,y))return false;   // the zone decides whether its blobs may leave it
  if(thingIdsAt(m,x,y).some(id=>{const th=C.things[id];return th&&isSolid(th)&&thingVisible(th)&&!S.ties[id]}))return false;
  return true;
}
function sameZone(b,m,x,y){const z=computeZones(),lab=z.labels[m];if(!lab)return false;const w=m==="world"?TW:C.rooms[m].w;if(x<0||y<0||x>=w)return false;const r=lab[y*w+x];return r>=0&&z.regions[r].key===b.zoneKey}
let blobs=[],blobGrace=0,blobSeq=0;const zoneTimers={};
function nearCount(b,m,x,y,code,r=2){let n=0;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(tileCode(m,x+i,y+j)===code)n++;return n}
function blobStep(b){
  const D=[[0,-1],[1,0],[0,1],[-1,0]];
  if(b.prefLeft<=0){b.pref=Math.floor(Math.random()*4);b.prefLeft=5+Math.floor(Math.random()*6)}
  for(let n=0;n<b.fx.steps;n++){
    if(Math.random()<.12&&n===0)return;                          // sometimes pause
    const opts=[];
    for(let d=0;d<4;d++){const [dx,dy]=D[d],nx=b.x+dx,ny=b.y+dy;
      const toPlayer=nx===P.x&&ny===P.y&&P.map===b.map;
      if(!toPlayer&&(!blobCanStand(b,b.map,nx,ny)||blobs.some(o=>o!==b&&o.x===nx&&o.y===ny&&o.map===b.map)))continue;
      let w=d===b.pref?6:(d+2)%4===b.pref?.6:1.6;
      const pd=Math.abs(P.x-b.x)+Math.abs(P.y-b.y),nd=Math.abs(P.x-nx)+Math.abs(P.y-ny);
      if(b.fx.player&&P.map===b.map&&pd<=(+b.fx.sense||6)){if(b.fx.player==="toward")w*=nd<pd?5:.4;else w*=nd>pd?5:.25}
      for(const tp of b.fx.tiles||[]){if(!tp.code)continue;const here=nearCount(b,b.map,b.x,b.y,tp.code),there=nearCount(b,b.map,nx,ny,tp.code),delta=there-here;
        if(tp.mode==="away")w*=delta>0?Math.max(.08,1/(1+delta)):there===0?1.6:1;else w*=delta>0?1+delta*.9:there>0?1.2:delta<0?Math.max(.15,1/(1-delta)):1}
      opts.push([d,w,toPlayer])}
    if(!opts.length){b.prefLeft=0;return}
    let r=Math.random()*opts.reduce((a,o)=>a+o[1],0),pick=opts[0];for(const o of opts){r-=o[1];if(r<=0){pick=o;break}}
    const [d,,toPlayer]=pick;if(d!==b.pref)b.prefLeft-=1;b.prefLeft--;b.face=D[d];
    if(toPlayer){if(blobGrace<=0)blobBattle(b);return}
    b.fx0=b.x;b.fy0=b.y;b.x+=D[d][0];b.y+=D[d][1];b.mt=0;
    if(b.x===P.x&&b.y===P.y&&blobGrace<=0){blobBattle(b);return}
  }
}
function pickEntry(z){const list=(z.monsters||[]).filter(e=>C.enemies[e.enemy]&&(+e.weight||0)>0);if(!list.length)return null;
  let r=Math.random()*list.reduce((a,e)=>a+(+e.weight),0);for(const e of list){r-=+e.weight;if(r<=0)return e}return list.at(-1)}
function trySpawn(g,z){
  const e=pickEntry(z);if(!e)return;const lo=clamp(+e.min||1,1,6),hi=clamp(Math.max(lo,+e.max||lo),1,6),n=lo+Math.floor(Math.random()*(hi-lo+1));
  const b={id:++blobSeq,map:g.map,zoneKey:g.key,roam:!!z.roam,sprite:z.sprite||"",enemies:Array(n).fill(e.enemy),fx:blobFx(e.enemy),pref:0,prefLeft:0,face:[0,1],age:0,life:Math.max(3,+z.despawn||40),
    stepEvery:Math.max(.15,(+z.step||.8)),stepT:0,alpha:0,mt:1,x:0,y:0,fx0:0,fy0:0,dying:false};
  for(let tries=0;tries<30;tries++){const i=g.tiles[Math.floor(Math.random()*g.tiles.length)],x=i%g.w,y=(i-x)/g.w;
    if(Math.abs(x-P.x)+Math.abs(y-P.y)<5)continue;if(blobs.some(o=>o.map===g.map&&o.x===x&&o.y===y))continue;if(!blobCanStand(b,g.map,x,y))continue;
    b.x=b.fx0=x;b.y=b.fy0=y;b.stepT=b.stepEvery*Math.random();blobs.push(b);return}
}
function updateBlobs(dt){
  if(blobGrace>0)blobGrace-=dt;
  blobs=blobs.filter(b=>b.map===P.map&&b.alpha>=0);
  const zs=computeZones();
  for(const g of zs.regions){const z=zoneOf(g);if(!z||g.map!==P.map)continue;
    const far=Math.max(0,g.minX-P.x,P.x-g.maxX)+Math.max(0,g.minY-P.y,P.y-g.maxY)>40;const key=g.doc;
    if(far){blobs.filter(b=>b.zoneKey===g.key).forEach(b=>b.dying=true);continue}
    const t=zoneTimers[key]=zoneTimers[key]??Math.max(.5,+z.every||6)*rnd(.2,.8);
    const count=blobs.filter(b=>b.zoneKey===g.key&&!b.dying).length;
    if(count<(+z.max||3)){zoneTimers[key]=t-dt;if(zoneTimers[key]<=0){zoneTimers[key]=Math.max(.5,+z.every||6)*rnd(.6,1.4);trySpawn(g,z)}}
  }
  for(const b of blobs){
    b.age+=dt;if(b.age>b.life)b.dying=true;
    b.alpha=b.dying?b.alpha-dt*2.5:Math.min(1,b.alpha+dt*2.5);if(b.dying&&b.alpha<=0){b.alpha=-1;continue}
    if(b.mt<1)b.mt=Math.min(1,b.mt+dt*7);
    if(b.dying||scriptRunning)continue;
    b.stepT-=dt*(+b.fx.speed||1);if(b.stepT<=0){b.stepT=b.stepEvery*rnd(.7,1.3);blobStep(b)}
  }
}
function blobAt(x,y){return blobs.find(b=>b.map===P.map&&!b.dying&&b.x===x&&b.y===y)}
function blobBattle(b){
  if(scriptRunning)return;blobs=blobs.filter(o=>o!==b);
  runScript([{type:"battle",enemies:b.enemies,flee:true,loseMode:"gameover"}],{self:null,speaker:""}).then(()=>{blobGrace=2.5;for(const o of blobs)if(Math.abs(o.x-P.x)+Math.abs(o.y-P.y)<3)o.dying=true});
}
function drawBlobs(camX,camY,ts,now){
  for(const b of blobs){if(b.map!==P.map||b.alpha<=0)continue;
    const e=b.mt<1?b.mt:1,x=b.fx0+(b.x-b.fx0)*e,y=b.fy0+(b.y-b.fy0)*e,sx=(x-camX)*ts,sy=(y-camY)*ts;if(sx<-ts||sy<-ts||sx>W+ts||sy>H+ts)continue;
    const wob=Math.sin(now/180+b.id)*.06,cx=sx+ts/2,cy=sy+ts*.6,rx=ts*(.42+wob),ry=ts*(.34-wob*.7);
    ctx.globalAlpha=Math.max(0,b.alpha)*.35;ctx.fillStyle="#000";ctx.beginPath();ctx.ellipse(cx,sy+ts*.86,ts*.34,ts*.09,0,0,7);ctx.fill();
    ctx.globalAlpha=Math.max(0,b.alpha);
    if(b.sprite&&drawSprite(b.sprite,sx,sy-Math.abs(Math.sin(now/180+b.id))*ts*.04,ts)){ctx.globalAlpha=1;continue}   // the zone's chosen sprite (with a gentle bob)ctx.fillStyle="#1d1328";ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(cx,cy-ry*.6,rx*.7,ry*.75,0,0,7);ctx.fill();
    ctx.fillStyle="#ffffff1f";ctx.beginPath();ctx.ellipse(cx-rx*.35,cy-ry*.9,rx*.22,ry*.18,-.5,0,7);ctx.fill();
    const [fx,fy]=b.face;ctx.fillStyle="#e8e2f0";const ex=fx*ts*.08,ey=fy*ts*.05;
    ctx.fillRect(cx-ts*.12+ex,cy-ry*.55+ey,ts*.07,ts*.09);ctx.fillRect(cx+ts*.05+ex,cy-ry*.55+ey,ts*.07,ts*.09);
    ctx.globalAlpha=1}
}
function clearBlobs(){blobs=[];for(const k in zoneTimers)delete zoneTimers[k]}
