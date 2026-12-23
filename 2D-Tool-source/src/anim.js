
// ======================= Animations (2026-12-03) =======================
// anims/<id> = {name, order, w, h (size in tiles), defMs (default time per frame), mode: loop|once|pingpong|hold, frames:[{sprite, ms?}]}
// A frame without its own ms uses defMs. Used by tile types (tt.anim, tt.desync), objects (appears "anim"), and the "Play animation" step.
const ANIM_MODES=[["loop","Loop"],["once","Play once"],["pingpong","Ping-pong (forward, then back)"],["hold","Play once, then hold the last frame"]];
function animSeq(a){const f=(a&&a.frames||[]).filter(x=>x&&x.sprite);if(!f.length)return [];const d=Math.max(16,+a.defMs||120);
  const seq=f.map(x=>({sprite:x.sprite,ms:Math.max(16,+(x.ms??d)||d)}));return a.mode==="pingpong"&&seq.length>2?seq.concat(seq.slice(1,-1).reverse()):seq}
const animCycleMs=a=>animSeq(a).reduce((t,x)=>t+x.ms,0);
// sprite showing `el` ms after it started; loops=Infinity repeats. Returns null once it has finished (unless it holds).
function animFrameAt(a,el,loops=Infinity,hold){const seq=animSeq(a);if(!seq.length)return null;const tot=seq.reduce((t,x)=>t+x.ms,0);
  if(el>=tot*loops)return hold?seq[seq.length-1].sprite:null;let t=el%tot;for(const x of seq){if(t<x.ms)return x.sprite;t-=x.ms}return seq[seq.length-1].sprite}
const animFirst=a=>{const s=animSeq(a);return s.length?s[0].sprite:""};
const clockMs=()=>performance.now();
// tiles: always repeating; "desync" starts each tile at a different point so fields ripple instead of pulsing together
function tileSpriteNow(tt,x,y){const a=tt.anim&&C.anims&&C.anims[tt.anim];if(!a)return tt.sprite;
  const off=tt.desync?((x*73856093^y*19349663)>>>0)%Math.max(1,animCycleMs(a)):0;return animFrameAt(a,clockMs()+off)||tt.sprite}
const tileSpriteStill=tt=>{const a=tt.anim&&C.anims&&C.anims[tt.anim];return a?animFirst(a)||tt.sprite:tt.sprite};
// draw a sprite into a w×h-tile box: fills the width, keeps its proportions, sits on the box's bottom edge
function drawSpriteBox(sid,sx,sy,w,h,ts,rot=0){const im=sid&&spriteImg[sid];if(!im||!im.complete||!im.naturalWidth)return false;
  const box=w*ts,m=pixScale(im.naturalWidth,box),W=im.naturalWidth*m,H=im.naturalHeight*m,x=Math.round(sx)+Math.floor((box-W)/2),y=Math.round(sy+h*ts-H);ctx.imageSmoothingEnabled=false;
  if(rot){ctx.save();ctx.translate(x+W/2,y+H/2);ctx.rotate(rot);ctx.drawImage(im,-W/2,-H/2,W,H);ctx.restore()}else ctx.drawImage(im,x,y,W,H);return true}
// ---- the Play animation step ----
const animFx=[],animOn={};let animSeqN=0;     // animOn[id] = sprite replacement on a character; animFx = things drawn over the map
function visPos(id){if(id==="player"){const e=P.moving?P.t:1;return {m:P.map,x:P.fx+(P.tx-P.fx)*e,y:P.fy+(P.ty-P.fy)*e}}
  const a=anim[id];if(a)return {m:a.m,x:a.fx+(a.tx-a.fx)*a.t,y:a.fy+(a.ty-a.fy)*a.t};return actorPos(id)}
function endPoint(e,ctx){if(!e)return null;if(e.kind==="tile"){const d=tileDest(e);return d?()=>d:null}
  const id=whoId(e.who||"self",ctx);return id?()=>visPos(id):null}
async function runAnimStep(s,ctx){const a=C.anims&&C.anims[s.anim];if(!a||!animSeq(a).length)return;
  const w=Math.max(1,+a.w||1),h=Math.max(1,+a.h||1),loops=Math.max(1,Math.round(+s.times||1)),cyc=animCycleMs(a),start=clockMs(),hold=a.mode==="hold",key=++animSeqN;
  const reps=a.mode==="loop"||a.mode==="pingpong"?loops:1,dur=cyc*reps;
  if(s.mode==="fly"){const A=endPoint(s.from,ctx),B=endPoint(s.to,ctx);if(!A||!B)return;const a0=A();if(!a0)return;const ms=Math.max(50,(+s.sec||1)*1000);
    const fx={key,a,w,h,start,fly:{from:a0,B,ms,arc:s.path==="arc"?Math.max(0,+s.arc||2):0,rot:!!s.rotate}};animFx.push(fx);
    await sleep(ms);const i=animFx.indexOf(fx);if(i>=0)animFx.splice(i,1)}
  else if(s.mode==="at"){const d=tileDest(s);if(!d)return;const fx={key,a,w,h,start,loops:reps,hold,pos:()=>d,box:true};animFx.push(fx);
    await sleep(dur);if(!hold){const i=animFx.indexOf(fx);if(i>=0)animFx.splice(i,1)}}
  else{const id=whoId(s.who||"self",ctx);if(!id)return;
    if(s.as==="over"){const fx={key,a,w,h,start,loops:reps,hold,pos:()=>visPos(id),center:true};animFx.push(fx);await sleep(dur);if(!hold){const i=animFx.indexOf(fx);if(i>=0)animFx.splice(i,1)}}
    else{const o={key,a,w,h,start,loops:reps,hold};animOn[id]=o;await sleep(dur);if(!hold&&animOn[id]===o)delete animOn[id]}}
  if(s.then&&s.then.length)return await runSteps(s.then,ctx)}
function clearHeldAnims(){for(let i=animFx.length-1;i>=0;i--)if(animFx[i].hold)animFx.splice(i,1);for(const id in animOn)if(animOn[id].hold)delete animOn[id]}
// a character showing an animation in place of its sprite (centred on its tile, feet on the tile's bottom edge)
function drawAnimOn(id,sx,sy,ts){const o=animOn[id];if(!o)return false;const sid=animFrameAt(o.a,clockMs()-o.start,o.loops,o.hold);if(!sid)return false;
  return drawSpriteBox(sid,sx-(o.w-1)*ts/2,sy-(o.h-1)*ts,o.w,o.h,ts)}
function drawAnimFx(ts,camX,camY){const now=clockMs();
  for(const f of animFx){let p,rot=0;
    if(f.fly){const t=Math.min(1,(now-f.start)/f.fly.ms),b=f.fly.B()||f.fly.from,A=f.fly.from;if(b.m!==A.m||A.m!==P.map)continue;
      const x=A.x+(b.x-A.x)*t,y=A.y+(b.y-A.y)*t-4*f.fly.arc*t*(1-t);
      if(f.fly.rot){const t2=Math.min(1,t+.02),x2=A.x+(b.x-A.x)*t2,y2=A.y+(b.y-A.y)*t2-4*f.fly.arc*t2*(1-t2);rot=Math.atan2(y2-y,x2-x)}
      p={x:x-(f.w-1)/2,y:y-(f.h-1)/2};const sid=animFrameAt(f.a,now-f.start);if(sid)drawSpriteBox(sid,(p.x-camX)*ts,(p.y-camY)*ts,f.w,f.h,ts,rot);continue}
    const q=f.pos();if(!q||q.m!==P.map)continue;const sid=animFrameAt(f.a,now-f.start,f.loops,f.hold);if(!sid)continue;
    const X=f.center?q.x-(f.w-1)/2:q.x,Y=f.center?q.y-(f.h-1)/2:q.y;drawSpriteBox(sid,(X-camX)*ts,(Y-camY)*ts,f.w,f.h,ts)}}
