
// ======================= Movement: the Move step, homes, pathfinding, idle routines =======================
// Move step: {type:"move", who, to:"steps"|"tile"|"home"|"near", how:"walk"|"warp"|"walkH"|"walkV"|"walkD", newHome,
//   steps: dir, n · tile: map, c, r, x, y · near: ref, dx, dy}. Old moves (no "to") are By steps + walk; old Go to steps still run.
const isWarpStep=a=>!!a&&(a.type==="warp"||a.type==="move"&&a.to==="tile"&&a.how==="warp");
const thingIdOf=new Map();
onChange.unshift(()=>{thingIdOf.clear();for(const id in C.things)thingIdOf.set(C.things[id],id)});
const idOfThing=t=>thingIdOf.get(t)||Object.keys(C.things).find(k=>C.things[k]===t);

function homeOf(id){
  if(S.home&&S.home[id])return {...S.home[id]};
  if(id==="player"){const s=startPos();return {m:s.m,x:s.x,y:s.y}}
  const t=C.things[id];if(!t)return null;const [x,y]=thingXY(t);return {m:mapOf(t),x,y};
}
function tileDest(s){const m=s.map&&s.map!=="world"?s.map:"world";if(m!=="world"&&!C.rooms[m])return null;
  const [x,y]=m==="world"?toWorld(+s.c||1,+s.r||1,+s.x||17,+s.y||17):[(+s.x||1)-1,(+s.y||1)-1];return {m,x,y}}
function refPos(ref,ctx){const id=ref==="self"?ctx.self:ref||"player";if(id==="player")return {m:P.map,x:P.x,y:P.y};const t=C.things[id];if(!t)return null;
  if(isPaintedTrig(t)&&trigInfo[id]){const g=trigInfo[id];return {m:g.map,x:g.anchor[0],y:g.anchor[1]}}
  return actorPos(id)}
const mapDims=m=>m==="world"?[TW,TH]:C.rooms[m]?[C.rooms[m].w,C.rooms[m].h]:[1,1];
function clampDest(d){const [W,H]=mapDims(d.m);return {m:d.m,x:clamp(d.x,0,W-1),y:clamp(d.y,0,H-1)}}
const asStepCoords=d=>d.m==="world"?(()=>{const f=fromWorld(d.x,d.y);return {map:"world",c:f.c,r:f.r,x:f.x,y:f.y}})():{map:d.m,x:d.x+1,y:d.y+1};
function placeActor(id,d){if(id==="player")warpTo(asStepCoords(d));else warpActor(id,asStepCoords(d))}

// Move step speeds (tiles per second). Slow = the old NPC speed, Fast = the old player speed (and the player's normal walking speed).
const MOVE_SPEEDS={vslow:["Very slow",3],slow:["Slow",6],medium:["Medium",8],fast:["Fast",10],vfast:["Very fast",16]};
const moveSpeed=s=>(MOVE_SPEEDS[s&&s.speed]||MOVE_SPEEDS.slow)[1];
async function stepActor(id,v,spd=6){                  // one tile in direction v; scripted (walks through anything)
  if(id==="player"){pullFollowers("player",{m:P.map,x:P.x,y:P.y},spd);P.face=v;P.fx=P.x;P.fy=P.y;P.tx=P.x+v[0];P.ty=P.y+v[1];P.t=0;P.moving=true;P.scripted=true;P.sspd=spd;await until(()=>!P.moving);return}
  const a=actorPos(id);if(!a)return;S.face[id]=v;pullFollowers(id,a,spd);
  anim[id]={m:a.m,fx:a.x,fy:a.y,tx:a.x+v[0],ty:a.y+v[1],t:0,spd};S.pos[id]={m:a.m,x:a.x+v[0],y:a.y+v[1]};await until(()=>!anim[id]);
}
async function walkPath(id,path,dest,spd=6){const gen=moveGen;let cur=actorPos(id);if(!cur)return;
  if(dest&&id!=="player")walkDest[id]={...dest};
  try{for(let i=0;i<path.length;i++){let [x,y]=path[i];
    if(id!=="player"){let waited=0;
      for(;;){if(gen!==moveGen)return;
        if(!scriptRunning&&dest&&P.map!==cur.m){placeActor(id,dest);return}                    // player left the map: they just arrive
        const busy=bgHold()||talkingTo===id||(!scriptRunning&&P.map===cur.m&&(P.x===x&&P.y===y||P.moving&&P.tx===x&&P.ty===y));
        if(!busy)break;
        await sleep(100);waited+=100;
        if(waited>=1500&&!bgHold()&&talkingTo!==id&&dest&&!scriptRunning){const np=findPath(id,cur,dest,"walkD");if(np.length&&(np[0][0]!==x||np[0][1]!==y)){path=np;i=0;[x,y]=path[0];waited=0}}}}   // blocked by the player: wait, now and then look for another way
    await stepActor(id,[x-cur.x,y-cur.y],spd);cur={m:cur.m,x,y}}}
  finally{if(walkDest[id]&&gen===moveGen)delete walkDest[id]}}

// ---- pathfinding (A*, 4 directions). Prefers the chosen walk style among equally short routes. ----
function straightPath(a,b,style){const out=[];let x=a.x,y=a.y;
  while(x!==b.x||y!==b.y){const dx=b.x-x,dy=b.y-y;
    const horiz=style==="h"?dx!==0:style==="v"?dy===0:(Math.abs(dx)*Math.abs(b.y-a.y||1)>=Math.abs(dy)*Math.abs(b.x-a.x||1)&&dx!==0)||dy===0;
    if(horiz)x+=Math.sign(dx);else y+=Math.sign(dy);out.push([x,y])}return out}
function findPath(id,a,b,how){
  const style=how==="walkH"?"h":how==="walkV"?"v":"d",m=a.m,[W,H]=mapDims(m);
  if(a.x===b.x&&a.y===b.y)return [];
  const movers=new Set([id]);(function add(t){for(const f in S.ties)if(S.ties[f]===t&&!movers.has(f)){movers.add(f);add(f)}})(id);
  const thingBlock=(x,y)=>{if(id!=="player"&&!movers.has("player")&&P.map===m&&P.x===x&&P.y===y)return true;
    for(const tid of thingIdsAt(m,x,y)){if(movers.has(tid))continue;const t=C.things[tid];if(t&&isSolid(t)&&thingVisible(t))return true}return false};
  const pad=24,x0=Math.max(0,Math.min(a.x,b.x)-pad),y0=Math.max(0,Math.min(a.y,b.y)-pad),x1=Math.min(W-1,Math.max(a.x,b.x)+pad),y1=Math.min(H-1,Math.max(a.y,b.y)+pad),bw=x1-x0+1,bh=y1-y0+1;
  const lx=b.x-a.x,ly=b.y-a.y,len=Math.hypot(lx,ly)||1;
  const pen=(cx,cy,nx,ny)=>style==="h"?(nx===cx&&cx!==b.x?0.001:0):style==="v"?(ny===cy&&cy!==b.y?0.001:0):Math.abs((nx-a.x)*ly-(ny-a.y)*lx)/len*0.0005;
  function astar(block){
    const N=bw*bh,g=new Float64Array(N).fill(Infinity),from=new Int32Array(N).fill(-1),closed=new Uint8Array(N),I=(x,y)=>(y-y0)*bw+(x-x0);
    const heap=[];const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}};
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let s=k;if(l<heap.length&&heap[l][0]<heap[s][0])s=l;if(r<heap.length&&heap[r][0]<heap[s][0])s=r;if(s===k)break;[heap[s],heap[k]]=[heap[k],heap[s]];k=s}}return top};
    const s0=I(a.x,a.y),goal=I(b.x,b.y);g[s0]=0;push(Math.abs(lx)+Math.abs(ly),s0);
    while(heap.length){const [,i]=pop();if(closed[i])continue;closed[i]=1;
      if(i===goal){const out=[];let k=goal;while(k!==s0){out.push([k%bw+x0,Math.floor(k/bw)+y0]);k=from[k]}return out.reverse()}
      const cx=i%bw+x0,cy=Math.floor(i/bw)+y0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<x0||ny<y0||nx>x1||ny>y1)continue;const n=I(nx,ny);if(closed[n])continue;
        if(n!==goal&&block(nx,ny))continue;const ng=g[i]+1+pen(cx,cy,nx,ny);if(ng<g[n]){g[n]=ng;from[n]=i;push(ng+Math.abs(b.x-nx)+Math.abs(b.y-ny),n)}}}
    return null}
  const wall=(x,y)=>!walkIn(m,x,y);
  return astar((x,y)=>wall(x,y)||thingBlock(x,y))   // around walls and people/objects
    ||astar(wall)                                   // people in the way: walk past them
    ||straightPath(a,b,style);                      // no way through at all: walk straight, like scripted moves always have
}

// ---- moves that run alongside other steps ("Don't wait") and keep going after the cutscene ends ----
const moveQ={},walkDest={};let moveGen=0,talkingTo=null;
function queueMove(s,ctx){const id=whoId(s.who,ctx);if(!id)return Promise.resolve();
  const t=(moveQ[id]||Promise.resolve()).then(()=>runMove(s,ctx)).catch(e=>console.error(e));   // one move at a time per person
  moveQ[id]=t;t.then(()=>{if(moveQ[id]===t)delete moveQ[id]});return t}
async function waitForMoves(who){if(who==="all")await Promise.all(Object.values(moveQ));else if(who&&moveQ[who])await moveQ[who]}
const bgHold=()=>!!menu||!!battle||mapOpen||activeTab!=="play";
function clearMoves(){moveGen++;for(const k in moveQ)delete moveQ[k];for(const k in walkDest)delete walkDest[k];talkingTo=null}
async function runMove(s,ctx){
  const id=whoId(s.who,ctx);if(!id||id!=="player"&&!C.things[id])return;
  const to=s.to||"steps",how=s.how||(to==="steps"?"walk":"walkD");
  if(to==="steps"){const v=DIR4[s.dir||"down"],n=clamp(+s.n||1,1,64);if(!v)return;   // the editor shows "down" when no direction was ever picked
    if(how==="warp"){const a=actorPos(id);if(a)placeActor(id,clampDest({m:a.m,x:a.x+v[0]*n,y:a.y+v[1]*n}))}
    else{const a=actorPos(id);if(a)await walkPath(id,Array.from({length:n},(_,i)=>[a.x+v[0]*(i+1),a.y+v[1]*(i+1)]),{m:a.m,x:a.x+v[0]*n,y:a.y+v[1]*n},moveSpeed(s))}
  }else{
    let d=to==="tile"?tileDest(s):to==="home"?homeOf(id):to==="near"?(()=>{const r=refPos(s.ref||"player",ctx);const dx=s.hn!=null?(s.hd==="left"?-1:1)*(+s.hn||0):+s.dx||0,dy=s.vn!=null?(s.vd==="down"?1:-1)*(+s.vn||0):+s.dy||0;return r&&{m:r.m,x:r.x+dx,y:r.y+dy}})():null;
    if(!d)return;d=clampDest(d);const cur=actorPos(id);
    if(how==="warp"||!cur||cur.m!==d.m)placeActor(id,d);     // walking can't change maps: warp instead
    else await walkPath(id,findPath(id,cur,d,how),d,moveSpeed(s));
  }
  if(id!=="player"){delete idleRest[id];delete idleSt[id];if(s.newHome){S.home=S.home||{};S.home[id]={...actorPos(id)}}}
}
async function moveActor(id,dir,n){const v=DIR4[dir];if(!v||!id)return;for(let i=0;i<n;i++)await stepActor(id,v)}   // kept for old callers

// ======================= Idle routines =======================
// thing.idle: [{when, type:"still"|"patrol"|"wander", look, moves:[{dir,n}], pause, every, area:{mode:"around"|"fixed", w, h, map,c,r,x,y}}]
// Idle steps are cosmetic: saves keep each person's resting spot (idleRest), never where they've wandered to.
const idleRest={},idleSt={};
const idleRoutine=(t,id)=>(t.idle||[]).find(r=>allOK(r.when,{self:id}))||null;
function restPos(id){if(id in idleRest){const r=idleRest[id];if(r)return {...r};const t=C.things[id],[x,y]=thingXY(t);return {m:mapOf(t),x,y}}return actorPos(id)}
function idleArea(r,id){const a=r.area||{},w=clamp(+a.w||5,1,64),h=clamp(+a.h||5,1,64);
  if(a.mode==="fixed"){const d=tileDest(a);return d&&{m:d.m,x0:d.x,y0:d.y,x1:d.x+w-1,y1:d.y+h-1}}
  const p=restPos(id);return {m:p.m,x0:p.x-Math.floor((w-1)/2),y0:p.y-Math.floor((h-1)/2),x1:p.x-Math.floor((w-1)/2)+w-1,y1:p.y-Math.floor((h-1)/2)+h-1}}
function idleFree(id,m,x,y){
  if(!walkIn(m,x,y))return false;
  if(P.map===m&&(P.x===x&&P.y===y||P.moving&&P.tx===x&&P.ty===y))return false;
  for(const tid of thingIdsAt(m,x,y)){if(tid===id)continue;const t=C.things[tid];if(!t||!thingVisible(t))continue;if(isSolid(t)||t.kind==="step")return false}   // people, objects, doors, floor triggers
  for(const o in anim)if(anim[o].m===m&&anim[o].tx===x&&anim[o].ty===y)return false;
  return true}
function idleStep(id,p,v,spd=3){if(!(id in idleRest))idleRest[id]=S.pos[id]?{...S.pos[id]}:null;
  S.face[id]=v;anim[id]={m:p.m,fx:p.x,fy:p.y,tx:p.x+v[0],ty:p.y+v[1],t:0,spd};S.pos[id]={m:p.m,x:p.x+v[0],y:p.y+v[1]}}
function updateIdle(dt){
  if(paused())return;
  for(const id in C.things){const t=C.things[id];if(t.kind!=="npc"||!(t.idle||[]).length)continue;
    if(partyIds().includes(id)||S.ties[id]||anim[id]||moveQ[id]||!thingVisible(t))continue;                    // party members, followers, hidden people never idle
    const p=actorPos(id);if(!p||p.m!==P.map||Math.abs(p.x-P.x)>22||Math.abs(p.y-P.y)>16)continue;   // only near the player
    const r=idleRoutine(t,id),ri=r?(t.idle||[]).indexOf(r):-1;let st=idleSt[id];
    if(!st||st.ri!==ri)st=idleSt[id]={ri,t:0.5+Math.random(),seg:0,done:0,start:null};
    if(!r||r.type==="still"&&!r.look)continue;
    const near=Math.abs(p.x-P.x)+Math.abs(p.y-P.y)<=1||(P.face&&p.x===P.x+P.face[0]&&p.y===P.y+P.face[1])||(P.face&&p.x===P.x+2*P.face[0]&&p.y===P.y+2*P.face[1]);
    if(near)continue;                                                                                 // don't walk off while the player is right there
    st.t-=dt;if(st.t>0)continue;
    if(r.type==="still"){S.face[id]=[[0,1],[0,-1],[1,0],[-1,0]][Math.floor(Math.random()*4)];st.t=2+Math.random()*3;continue}
    if(r.type==="patrol"){const mv=(r.moves||[]).filter(x=>DIR4[x.dir]&&(+x.n||0)>0);if(!mv.length)continue;
      const seg=mv[st.seg%mv.length],v=DIR4[seg.dir];
      if(!idleFree(id,p.m,p.x+v[0],p.y+v[1])){st.t=0.4;continue}                                       // blocked: wait patiently, never skip
      const ev=clamp(+r.every||0.35,0.15,30);idleStep(id,p,v,Math.max(3,1/ev));st.done++;if(st.done>=(+seg.n||1)){st.done=0;st.seg=(st.seg+1)%mv.length;st.t=ev+Math.max(0,+r.pause||0)}else st.t=ev;continue}
    if(r.type==="wander"){const A=idleArea(r,id);st.t=Math.max(0.3,+r.every||2)*(0.7+Math.random()*0.6);
      if(!A||A.m!==p.m||p.x<A.x0||p.x>A.x1||p.y<A.y0||p.y>A.y1)continue;                             // not in its area: stand still
      if(Math.random()*100<clamp(r.stay??20,0,100))continue;
      const opts=Object.values(DIR4).filter(v=>{const x=p.x+v[0],y=p.y+v[1];return x>=A.x0&&x<=A.x1&&y>=A.y0&&y<=A.y1&&idleFree(id,p.m,x,y)});
      if(opts.length)idleStep(id,p,opts[Math.floor(Math.random()*opts.length)])}}
}
function restingPositions(){const out={...S.pos};for(const id in idleRest){if(idleRest[id])out[id]={...idleRest[id]};else delete out[id]}
  for(const id in walkDest)out[id]={...walkDest[id]};return out}                 // someone walking in the background is saved as already there
function clearIdle(){for(const k in idleRest)delete idleRest[k];for(const k in idleSt)delete idleSt[k]}

// ======================= Camera: Pan Camera step =======================
// pan step: {mode:"follow"|"fix"|"relax", who, sel:"1"|"2h"|"2v"|"4", map,c,r,x,y (top-left tile), sec}
let camMode=null,camTween=null,camLast=null;
function visualCenter(id){if(id==="player"){const e=P.moving?P.t:1;return {m:P.map,x:(P.moving?P.fx+(P.tx-P.fx)*e:P.x)+.5,y:(P.moving?P.fy+(P.ty-P.fy)*e:P.y)+.5}}
  const a=anim[id];if(a)return {m:a.m,x:a.fx+(a.tx-a.fx)*a.t+.5,y:a.fy+(a.ty-a.fy)*a.t+.5};const p=actorPos(id);return p&&{m:p.m,x:p.x+.5,y:p.y+.5}}
function camTarget(dx,dy){
  if(camMode&&camMode.kind==="follow"){const v=visualCenter(camMode.id);if(v&&v.m===P.map)return {x:v.x,y:v.y}}
  if(camMode&&camMode.kind==="fix"&&camMode.m===P.map)return {x:camMode.x,y:camMode.y};
  return {x:dx,y:dy}}
function camCenter(dx,dy){                                         // dx,dy = normal centre (on the player)
  const tg=camTarget(dx,dy);let out=tg;
  if(camTween){const t=Math.min(1,(performance.now()-camTween.start)/camTween.dur),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    out={x:camTween.from.x+(tg.x-camTween.from.x)*e,y:camTween.from.y+(tg.y-camTween.from.y)*e};if(t>=1)camTween=null}
  camLast={...out,m:P.map};return out}
function camSet(mode,sec){camTween=camLast&&camLast.m===P.map&&sec>0?{from:{x:camLast.x,y:camLast.y},start:performance.now(),dur:sec*1000}:null;camMode=mode}
async function runPan(s,ctx){
  const mode=s.mode||"fix";
  if(mode==="relax"){const sec=Math.max(0,+s.sec||0);camSet(null,sec);await sleep(sec*1000);return}
  if(mode==="follow"){const id=whoId(s.who,ctx);if(!id)return;const sec=Math.max(0,s.sec==null?.5:+s.sec||0);camSet({kind:"follow",id},sec);await sleep(sec*1000);return}
  const d=tileDest(s);if(!d)return;const sel=s.sel||"1",sec=Math.max(0,s.sec==null?1:+s.sec||0);
  camSet({kind:"fix",m:d.m,x:d.x+(sel==="2h"||sel==="4"?1:.5),y:d.y+(sel==="2v"||sel==="4"?1:.5)},sec);await sleep(sec*1000)}
function camReset(sec=.4){if(camMode)camSet(null,sec)}

// ======================= Speech bubbles, character animations, staggered timing =======================
const stepEntries=s=>[{who:s.who,dir:s.dir,glyph:s.glyph,bkind:s.bkind,text:s.text,sprite:s.sprite,anim:s.anim,times:s.times},...(s.more||[])];
async function staggered(s,list,fn){                    // "all at once" or "one by one over N seconds"
  const seq=s.timing==="seq"&&list.length>1,gap=seq?Math.max(0,+s.over||0)*1000/list.length:0;
  for(let i=0;i<list.length;i++){if(i&&gap)await sleep(gap);fn(list[i],i)}}
const bubbles={};let bubbleSeq=0;
function bubbleLife(e){return e.bkind==="text"?Math.min(4000,1400+String(e.text||"").length*45):900}
async function runBubbles(s,ctx){const list=stepEntries(s);let longest=0;const t0=performance.now();
  await staggered(s,list,e=>{const id=whoId(e.who,ctx);if(!id)return;const life=bubbleLife(e),b={kind:e.bkind||"preset",glyph:e.glyph||"!",text:fillText(String(e.text||""),ctx),sprite:e.sprite,order:++bubbleSeq,until:performance.now()+life};
    bubbles[id]=b;setTimeout(()=>{if(bubbles[id]===b)delete bubbles[id]},life);longest=Math.max(longest,performance.now()-t0+life)});
  const rest=longest-(performance.now()-t0);if(rest>0)await sleep(rest)}
const ANIMS={jump:["Single jump",550],multi:["Multi jump",5*230],cheer:["Cheer",900],shake:["Shake",450],stretch:["Stretch",600],squish:["Squish",600]};
const charFx={};
async function runCharAnim(s,ctx){const list=stepEntries(s);let longest=0;const t0=performance.now();
  await staggered(s,list,e=>{const id=whoId(e.who,ctx);if(!id)return;const k=ANIMS[e.anim]?e.anim:"jump",one=ANIMS[k][1],n=clamp(Math.round(+e.times||1),1,99),dur=one*n;charFx[id]={kind:k,start:performance.now(),one,dur};
    longest=Math.max(longest,performance.now()-t0+dur)});
  const rest=longest-(performance.now()-t0);if(rest>0)await sleep(rest)}
async function runFaces(s,ctx){await staggered(s,stepEntries(s),e=>faceTo(whoId(e.who,ctx),e.dir))}
function withCharFx(id,sx,sy,ts,draw){const f=charFx[id];if(!f){draw();return}
  const el=performance.now()-f.start;if(el>=f.dur){delete charFx[id];draw();return}
  const one=f.one||f.dur,t=(el%one)/one;                       // progress through the current play (it may repeat)
  const cx=sx+ts/2,cy=sy+ts/2,by=sy+ts;ctx.save();
  if(f.kind==="jump")ctx.translate(0,-ts*.6*Math.sin(Math.PI*t));
  else if(f.kind==="multi"){const u=(t*5)%1;ctx.translate(0,-ts*.22*Math.sin(Math.PI*u))}
  else if(f.kind==="cheer"){ctx.translate(cx,cy);ctx.rotate(.22*Math.sin(Math.PI*2*3*t)*(1-t*.3));ctx.translate(-cx,-cy)}
  else if(f.kind==="shake")ctx.translate(ts*.1*Math.sin(Math.PI*2*6*t),0);
  else{const k=Math.sin(Math.PI*t)*.18,sxk=f.kind==="stretch"?1-k:1+k,syk=f.kind==="stretch"?1+k:1-k;ctx.translate(cx,by);ctx.scale(sxk,syk);ctx.translate(-cx,-by)}
  try{draw()}finally{ctx.restore()}}
function drawBubbles(ts,camX,camY,ppx,ppy){
  const ids=Object.keys(bubbles).sort((a,b)=>bubbles[a].order-bubbles[b].order);   // newer bubbles on top
  for(const id of ids){const b=bubbles[id];let ex,ey;
    if(id==="player"){ex=ppx;ey=ppy}else{const a=anim[id],p=a?{m:a.m,x:a.fx+(a.tx-a.fx)*a.t,y:a.fy+(a.ty-a.fy)*a.t}:actorPos(id);if(!p||p.m!==P.map)continue;ex=(p.x-camX)*ts;ey=(p.y-camY)*ts}
    ctx.fillStyle="#fff";ctx.strokeStyle="#111";ctx.lineWidth=2;
    if(b.kind==="text"){const fs=Math.max(10,ts*.3);ctx.font=`600 ${fs}px system-ui,sans-serif`;const lines=wrapText(b.text,ts*3.2);const w=Math.min(ts*3.4,Math.max(...lines.map(l=>ctx.measureText(l).width))+fs*.9),h=lines.length*fs*1.2+fs*.6;
      const bx=ex+ts/2-w/2,by=ey-h-ts*.1;ctx.beginPath();ctx.roundRect(bx,by,w,h,fs*.5);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(ex+ts*.42,by+h-1);ctx.lineTo(ex+ts*.5,by+h+ts*.12);ctx.lineTo(ex+ts*.58,by+h-1);ctx.fill();ctx.beginPath();ctx.moveTo(ex+ts*.42,by+h);ctx.lineTo(ex+ts*.5,by+h+ts*.12);ctx.lineTo(ex+ts*.58,by+h);ctx.stroke();
      ctx.fillStyle="#111";ctx.textAlign="center";ctx.textBaseline="top";lines.forEach((l,i)=>ctx.fillText(l,ex+ts/2,by+fs*.3+i*fs*1.2));continue}
    const bw=ts*.9,bh=ts*.8,bx=ex+ts/2-bw/2,by=ey-bh-ts*.15;
    ctx.beginPath();ctx.roundRect(bx,by,bw,bh,ts*.18);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(ex+ts*.4,by+bh);ctx.lineTo(ex+ts*.5,by+bh+ts*.14);ctx.lineTo(ex+ts*.6,by+bh);ctx.fill();
    if(b.kind==="sprite"&&b.sprite&&drawSprite(b.sprite,bx+bw*.15,by+bh*.1,bh*.8))continue;
    ctx.fillStyle="#111";ctx.font=`700 ${ts*.6}px system-ui,sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(b.glyph||"!",ex+ts/2,by+bh/2+1)}}
function wrapText(t,maxW){const words=String(t).split(/\s+/).filter(Boolean),out=[];let cur="";for(const w of words){const nx=cur?cur+" "+w:w;if(ctx.measureText(nx).width>maxW&&cur){out.push(cur);cur=w}else cur=nx}if(cur)out.push(cur);return out.length?out:[""]}
