
// ======================= Room layout view (spawn points + exits) & tile picker =======================
function warpToMove(s){if(!s||s.type!=="warp")return s;const o={type:"move",who:s.who||"player",to:"tile",how:"warp",map:s.map||"world",x:s.x,y:s.y};if(o.map==="world"){o.c=s.c;o.r=s.r}return o}
function convWarps(list){if(!Array.isArray(list))return;for(let i=0;i<list.length;i++){const s=list[i];if(!s||typeof s!=="object")continue;if(s.type==="warp")list[i]=warpToMove(s);
  for(const k in list[i]){const v=list[i][k];if(Array.isArray(v)){if(v.every(o=>o&&typeof o==="object"&&"type" in o))convWarps(v);else v.forEach(o=>o&&Array.isArray(o.steps)&&convWarps(o.steps))}}}}
function normPages(d){                                   // old page formats → steps (same as opening a thing in the editor)
  for(const p of d.pages||[])if(!Array.isArray(p.steps)){p.steps=legacySteps(p);delete p.lines;delete p.ask;delete p.actions}
  for(const p of d.pages||[])for(const s of flatSteps(p.steps))if(s.type==="ask"&&!Array.isArray(s.yes)&&!Array.isArray(s.no)){
    const i=p.steps.indexOf(s);if(i>=0){s.yes=p.steps.splice(i+1);s.no=[{type:"stop"}]}else{s.yes=[];s.no=[{type:"stop"}]}}
  for(const p of d.pages||[])convWarps(p.steps);if(d.battle&&Array.isArray(d.battle.dismiss))for(const p of d.battle.dismiss)convWarps(p.steps);if(Array.isArray(d.synthPages))for(const p of d.synthPages)convWarps(p.steps);if(Array.isArray(d.use))convWarps(d.use);
  return d;
}
const tileOf=(map,x,y)=>map==="world"?tileAt(x,y):tileIn(map,x,y);
function drawTiles(g,map,X0,Y0,w,h,t){
  const rm=C.rooms[map];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const tl=tileOf(map,X0+x,Y0+y);if(!tl)continue;const [a,walk]=tl,px=x*t,py=y*t;
    if(a==="room"){g.fillStyle=rm?.floor||"#c8b08a";g.fillRect(px,py,t+.5,t+.5)}
    else if(a.length>1){const tt=ttByCode[a[2]],im=tt&&tileSpriteStill(tt)&&spriteImg[tileSpriteStill(tt)];
      if(im&&im.complete&&im.naturalWidth){g.imageSmoothingEnabled=false;g.drawImage(im,px,py,t+.5,t+.5)}else{g.fillStyle=tt?.color||"#888";g.fillRect(px,py,t+.5,t+.5)}}
    else{g.fillStyle=walk?COLORS[a]:PWALL[a];g.fillRect(px,py,t+.5,t+.5)}}
  g.strokeStyle="#00000040";g.lineWidth=Math.max(1,t/20);g.beginPath();
  for(let x=0;x<=w;x++){g.moveTo(x*t,0);g.lineTo(x*t,h*t)}for(let y=0;y<=h;y++){g.moveTo(0,y*t);g.lineTo(w*t,y*t)}g.stroke();
}
const warpsOf=th=>(th.pages||[]).flatMap(p=>pageActs(p)).filter(isPlayerWarp);
const lblAt=(g,text,X,Y,col="#fff")=>{g.font="700 13px system-ui,sans-serif";g.textBaseline="top";g.fillStyle="#000c";g.fillRect(X-2,Y-1,g.measureText(text).width+4,16);g.fillStyle=col;g.fillText(text,X,Y)};
function drawThingsOn(g,map,X0,Y0,w,h,t,labels,sim){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const ch=layerAt("trig",map,X0+x,Y0+y);if(ch==="."||!trigByCode[ch])continue;g.globalAlpha=.45;g.fillStyle=trigColor(ch);g.fillRect(x*t,y*t,t,t);g.globalAlpha=1}
  const tags=[];
  for(const id in C.things){const th=C.things[id];if(th.kind==="auto")continue;const sp=sim&&sim.pos[id];
    if(sp){if(sp.m!==map)continue}else if(mapOf(th)!==map)continue;
    const bx=sp?[sp.x,sp.y,1,1]:thingBox(th,id);if(!bx)continue;
    const x=bx[0]-X0,y=bx[1]-Y0,bw=bx[2],bh=bx[3];if(x+bw<=0||y+bh<=0||x>=w||y>=h)continue;
    if(th.kind==="step"){const door=warpsOf(th).length>0;
      if(!isPaintedTrig(th)){g.fillStyle=door?"#e0473c55":"#ff8c1a44";g.fillRect(x*t,y*t,bw*t,bh*t)}
      g.setLineDash([5,3]);g.strokeStyle=door?"#e0473c":"#ff8c1a";g.lineWidth=2;g.strokeRect(x*t+1,y*t+1,bw*t-2,bh*t-2);g.setLineDash([]);
      if(labels)tags.push([th.name||"(trigger)",x*t+3,y*t+3])}
    else{const cx=(x+bw/2)*t,cy=(y+bh/2)*t;g.fillStyle=th.color||(th.kind==="npc"?"#8a63d2":"#a8382c");
      if(th.kind==="object"&&(bw>1||bh>1))g.fillRect(x*t+2,y*t+2,bw*t-4,bh*t-4);else{g.beginPath();g.arc(cx,cy,t*.36,0,7);g.fill()}
      g.strokeStyle="#000a";g.lineWidth=1.5;g.stroke();
      if(sim&&id===sim.mover){g.strokeStyle="#ffb020";g.lineWidth=3;g.beginPath();g.arc(cx,cy,t*.48,0,7);g.stroke()}
      if(labels)tags.push([th.name||"?",x*t+2,(y+bh)*t+1,sim&&id===sim.mover?"#ffb020":sp?"#9fe0ff":"#fff"])}}
  if(sim&&sim.player&&sim.player.m===map){const x=sim.player.x-X0,y=sim.player.y-Y0;if(x>=0&&y>=0&&x<w&&y<h){const m=t*.14;
    g.fillStyle="#f4d03f";g.fillRect(x*t+m,y*t+m,t-2*m,t-2*m);g.strokeStyle=sim.mover==="player"?"#ffb020":"#1a1a1a";g.lineWidth=sim.mover==="player"?3:2;g.strokeRect(x*t+m,y*t+m,t-2*m,t-2*m);
    if(labels)tags.push(["Player",x*t+2,(y+1)*t+1,sim.mover==="player"?"#ffb020":"#9fe0ff"])}}
  if(t>=14)for(const [s,X,Y,col] of tags)lblAt(g,s,X,Y,col);
}
function drawSpawnPts(g,map,X0,Y0,t,sel){
  const rm=C.rooms[map];if(!rm)return;(rm.spawns||[]).forEach((sp,i)=>{const cx=(sp.x-1-X0+.5)*t,cy=(sp.y-1-Y0+.5)*t;
    g.beginPath();g.arc(cx,cy,t*.4,0,7);g.fillStyle=sp.id===sel?"#ffe14a":"#2ecc71";g.fill();g.lineWidth=2;g.strokeStyle="#0b3d1f";g.stroke();
    g.fillStyle="#0b3d1f";g.font=`800 ${Math.round(t*.5)}px system-ui,sans-serif`;g.textAlign="center";g.textBaseline="middle";g.fillText(i+1,cx,cy+1);g.textAlign="left"});
}

// ---------- tile picker (Go to steps, positions) ----------
// Where everyone stands just before a given step of a cutscene (for the Pick button on Move steps).
// Runs the earlier steps in order (moves and old warps only); steps inside branches that come before are skipped
// because which branch runs isn't known. Don't-wait moves count as finished.
const STEP_LISTS=new Set(["steps","yes","no","intro","win","lose","then"]);
function simBefore(doc,selfId,path){
  const parts=path.replace(/\.$/,"").split(".");const pos={};let player=null,known=new Set();
  if(doc.kind==="step"){if(isPaintedTrig(doc)&&selfId&&trigInfo[selfId]){const g=trigInfo[selfId];player={m:g.map,x:g.anchor[0],y:g.anchor[1]}}else{const [x,y]=thingXY(doc);player={m:mapOf(doc),x,y}}}
  const here=id=>id==="player"?player:pos[id]||(()=>{const t=id===selfId?doc:C.things[id];if(!t)return null;const [x,y]=thingXY(t);return {m:mapOf(t),x,y}})();
  const who=w=>w==="player"?"player":w==="self"||!w?selfId:w;
  const put=(id,d)=>{if(!d||!id)return;d=clampDest(d);if(id==="player")player=d;else pos[id]=d;known.add(id)};
  function apply(s){if(!s||typeof s!=="object")return;if(s.type==="group"){(s.steps||[]).forEach(apply);return}
    if(s.type==="warp"){put("player",tileDest(s));return}
    if(s.type!=="move")return;const id=who(s.who);if(!id)return;const to=s.to||"steps";
    if(to==="steps"){const v=DIR4[s.dir||"down"],a=here(id),n=clamp(+s.n||1,1,64);if(v&&a)put(id,{m:a.m,x:a.x+v[0]*n,y:a.y+v[1]*n});return}
    if(to==="tile"){put(id,tileDest(s));return}
    if(to==="home"){if(id==="player")return;const t=id===selfId?doc:C.things[id];if(t){const [x,y]=thingXY(t);put(id,{m:mapOf(t),x,y})}return}
    if(to==="near"){const rid=s.ref==="self"?selfId:s.ref||"player",r=rid==="player"?player:(()=>{const t=C.things[rid];if(t&&isPaintedTrig(t)&&trigInfo[rid]){const g=trigInfo[rid];return {m:g.map,x:g.anchor[0],y:g.anchor[1]}}return here(rid)})();
      if(!r)return;const dx=s.hn!=null?(s.hd==="left"?-1:1)*(+s.hn||0):+s.dx||0,dy=s.vn!=null?(s.vd==="down"?1:-1)*(+s.vn||0):+s.dy||0;put(id,{m:r.m,x:r.x+dx,y:r.y+dy})}}
  let o=doc;for(let i=0;i<parts.length;i++){const k=parts[i];
    if(Array.isArray(o)&&/^\d+$/.test(k)){const idx=+k;if(STEP_LISTS.has(parts[i-1]))for(let j=0;j<idx;j++)apply(o[j]);o=o[idx]}
    else o=o&&o[k]}
  const self=o&&o.type==="move"?who(o.who):null;
  for(const id in pos){const t=C.things[id];if(!t)delete pos[id]}
  return {pos,player,mover:self,known}}
function pickTile(map,cur,sim){
  return new Promise(res=>{
    const m=$("modal"),world=map==="world",rm=C.rooms[map];if(!world&&!rm){res(null);return}
    let stage=world?"cells":"tiles",cell=world?[clamp(+cur.c||1,1,AW),clamp(+cur.r||1,1,AH)]:null;
    const done=v=>{m.hidden=true;res(v)};
    function render(){
      const zoomed=stage==="tiles",X0=world?(cell[0]-1)*SUB:0,Y0=world?(cell[1]-1)*SUB:0,w=world?SUB:rm.w,h=world?SUB:rm.h;
      const head=!zoomed?`<b>Tap a map cell</b> <span class="muted">then pick the tile</span>`
        :world?`<b>Tap the tile</b> <span class="muted">cell (${cell[0]}, ${cell[1]}) ${esc(placeOf(cell[0],cell[1]))}</span>`:`<b>Tap the tile</b> <span class="muted">${esc(roomName(map))}</span>`;
      const simNote=sim&&zoomed?`<p class="muted" style="margin:-4px 0 8px;font-size:12px">Showing everyone where they'll be just before this step${sim.player?"":" (the player's spot isn't known yet, so they're not shown)"} — <span style="color:#ffb020">orange</span> = who this step moves, <span style="color:#9fe0ff">blue</span> = moved earlier in the cutscene. Earlier branches (Yes/No, If, choices) aren't counted.</p>`:"";
      $("modalIn").innerHTML=`<p style="margin:0 0 8px">${head}</p>${simNote}<canvas id="pk"></canvas><p class="muted" id="pkInfo" style="margin:6px 0 0;min-height:1.3em"></p>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">${zoomed&&world?`<button class="btn" type="button" id="pkB">← Whole map</button><span style="flex:1"></span>`:""}<button class="btn" type="button" id="pkC">Cancel</button></div>`;
      const cvs=$("pk"),g=cvs.getContext("2d");
      if(!zoomed){const S=32;cvs.width=AW*S;cvs.height=AH*S;g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";g.drawImage(renderWorldImg(),0,0,AW*S,AH*S);
        g.strokeStyle="#000000b0";g.lineWidth=2;g.beginPath();for(let c=0;c<=AW;c++){g.moveTo(c*S,0);g.lineTo(c*S,AH*S)}for(let r=0;r<=AH;r++){g.moveTo(0,r*S);g.lineTo(AW*S,r*S)}g.stroke();
        g.font="600 10px system-ui,sans-serif";g.textBaseline="top";g.fillStyle="#fffc";for(let c=1;c<=AW;c++)if(c%5===0||c===1)g.fillText(c,(c-1)*S+3,2);for(let r=1;r<=AH;r++)if(r%5===0||r===1)g.fillText(r,2,(r-1)*S+3);
        if(cur.c&&cur.r){g.strokeStyle="#f4d03f";g.lineWidth=4;g.strokeRect((cur.c-1)*S+2,(cur.r-1)*S+2,S-4,S-4)}
        $("pkInfo").textContent=cur.c?`Current: cell (${cur.c}, ${cur.r}) ${placeOf(+cur.c,+cur.r)}, tile (${cur.x??"?"}, ${cur.y??"?"})`:"";
        cvs.onpointermove=e=>{const r=cvs.getBoundingClientRect(),c=clamp(Math.floor((e.clientX-r.left)/r.width*AW)+1,1,AW),rr=clamp(Math.floor((e.clientY-r.top)/r.height*AH)+1,1,AH);$("pkInfo").textContent=`Cell (${c}, ${rr}) ${placeOf(c,rr)}`};
        cvs.onclick=e=>{const r=cvs.getBoundingClientRect();cell=[clamp(Math.floor((e.clientX-r.left)/r.width*AW)+1,1,AW),clamp(Math.floor((e.clientY-r.top)/r.height*AH)+1,1,AH)];stage="tiles";render()};
      }else{
        const t=Math.max(16,Math.min(48,Math.floor(1024/Math.max(w,h))));cvs.width=w*t;cvs.height=h*t;
        drawTiles(g,map,X0,Y0,w,h,t);drawThingsOn(g,map,X0,Y0,w,h,t,true,sim);if(!world)drawSpawnPts(g,map,0,0,t);
        const sameCell=world?+cur.c===cell[0]&&+cur.r===cell[1]:true;
        if(sameCell&&cur.x&&cur.y){g.strokeStyle="#f4d03f";g.lineWidth=3;g.strokeRect((cur.x-1)*t+1.5,(cur.y-1)*t+1.5,t-3,t-3)}
        const at=e=>{const r=cvs.getBoundingClientRect();return [clamp(Math.floor((e.clientX-r.left)/r.width*w),0,w-1),clamp(Math.floor((e.clientY-r.top)/r.height*h),0,h-1)]};
        const info=(x,y)=>{const tl=tileOf(map,X0+x,Y0+y),sp=!world&&(rm.spawns||[]).find(s=>s.x===x+1&&s.y===y+1);return `Tile (${x+1}, ${y+1})${tl&&!tl[1]?" — wall, can't stand here":""}${sp?" — spawn point “"+sp.name+"”":""}`};
        $("pkInfo").textContent=sameCell&&cur.x?`Current: tile (${cur.x}, ${cur.y})`:"";
        cvs.onpointermove=e=>{const [x,y]=at(e);$("pkInfo").textContent=info(x,y)};
        cvs.onclick=e=>{const [x,y]=at(e);done(world?{c:cell[0],r:cell[1],x:x+1,y:y+1}:{x:x+1,y:y+1})};
      }
      $("pkC").onclick=()=>done(null);if($("pkB"))$("pkB").onclick=()=>{stage="cells";render()};
    }
    m.hidden=false;render();
  });
}

// ---------- room layout in Edit → Rooms ----------
let rvMode="select",rvSel="",rvDrag=null;
const roomSpawns=()=>(C.rooms[dId]?.spawns)||[];
const arrivesAt=(rid,sp)=>byOrder("things").filter(id=>warpsOf(C.things[id]).some(a=>a.map===rid&&+a.x===sp.x&&+a.y===sp.y));
const exitsOf=rid=>byOrder("things").filter(id=>{const t=C.things[id];return t.kind==="step"&&mapOf(t)===rid});
function destText(th){const w=warpsOf(th)[0];if(!w)return "doesn't lead anywhere yet";
  if(w.map&&w.map!=="world"){const r=C.rooms[w.map],sp=(r?.spawns||[]).find(s=>s.x===+w.x&&s.y===+w.y);return `→ ${roomName(w.map)}${sp?` · “${sp.name}”`:` (${w.x}, ${w.y})`}`}
  return `→ ${placeOf(+w.c,+w.r)} (${w.c}, ${w.r}) tile (${w.x}, ${w.y})`}
function roomLayoutHTML(){
  const rm=C.rooms[dId];if(!rm)return "";const sps=roomSpawns(),ex=exitsOf(dId);
  const mb=(m,l)=>`<button class="btn${rvMode===m||rvMode.startsWith(m+":")?" pri":""}" type="button" data-rv="mode" data-m="${m}">${l}</button>`;
  const help=rvMode==="spawn"?"Tap a tile to add a spawn point there.":rvMode==="exit"?"Drag across the tiles that should take the player out (a single tap makes a 1-tile exit).":rvMode.startsWith("move:")?"Tap the spawn point's new tile.":"Tap a trigger or person to open it. Green circles are spawn points.";
  return `<div class="sec">Room layout</div>
  ${canEdit?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${mb("select","Select")}${mb("spawn","+ Spawn point")}${mb("exit","Draw exit")}</div>`:""}
  <canvas id="rv" style="width:100%;max-width:${Math.min(560,rm.w*40)}px;display:block;border-radius:6px;image-rendering:pixelated;cursor:crosshair;${rvMode==="exit"?"touch-action:none":""}"></canvas>
  <p class="help" style="margin-top:6px">${help}</p>
  <div class="sec">Spawn points</div><p class="help">Where the player appears when they come into this room. Pick the floor trigger (a door outside, stairs…) that should bring them here — its “Go to” step is set for you.</p>
  ${sps.length?sps.map((sp,i)=>{const ins=arrivesAt(dId,sp);return `<div class="card" style="margin:8px 0;padding:10px${rvSel===sp.id?";outline:2px solid #ffe14a":""}">
    <div style="display:flex;gap:8px;align-items:center"><span style="flex:none;width:26px;height:26px;border-radius:50%;background:#2ecc71;color:#0b3d1f;font-weight:800;display:grid;place-items:center">${i+1}</span>
      <input data-spn="${esc(sp.id)}" value="${esc(sp.name)}" aria-label="Spawn point name" ${ro()} style="flex:1;min-width:0">
      <span class="muted" style="flex:none">(${sp.x}, ${sp.y})</span></div>
    ${canEdit?`<div style="display:flex;gap:6px;margin-top:6px"><button class="mini" type="button" data-rv="move" data-sp="${esc(sp.id)}">Move</button><button class="mini" type="button" data-rv="delsp" data-sp="${esc(sp.id)}">Remove</button></div>`:""}
    <div class="muted" style="margin-top:8px">Arrive here from</div>
    ${ins.length?`<ul class="items" style="margin:4px 0">${ins.map(tid=>{const t=C.things[tid];return `<li style="cursor:default"><span class="ic" style="background:#c0392b">D</span><div style="flex:1;min-width:0"><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${esc(whereThing(t))}</div></div><button class="mini" type="button" data-rv="open" data-t="${esc(tid)}">Open</button>${canEdit?`<button class="mini" type="button" data-rv="unlink" data-sp="${esc(sp.id)}" data-t="${esc(tid)}" aria-label="Unlink">×</button>`:""}</li>`}).join("")}</ul>`:`<p class="muted" style="margin:4px 0">Nothing brings the player here yet.</p>`}
    ${canEdit?`<input data-spq="${esc(sp.id)}" placeholder="Search floor triggers to link…" autocomplete="off" style="width:100%;margin-top:4px" aria-label="Find a floor trigger"><div data-spr="${esc(sp.id)}"></div>`:""}
  </div>`}).join(""):`<p class="muted">No spawn points yet${canEdit?" — choose “+ Spawn point” and tap a tile":""}.</p>`}
  <div class="sec">Exits & triggers in this room</div><p class="help">Draw an exit above, then open it and set its “Go to” step (use Pick to choose the tile outside).</p>
  ${ex.length?`<ul class="items">${ex.map(tid=>{const t=C.things[tid],bx=thingBox(t,tid);return `<li tabindex="0" data-open="things:${esc(tid)}"><span class="ic" style="background:${warpsOf(t).length?"#c0392b":"#ff8c1a"}">${warpsOf(t).length?"D":"T"}</span><div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${bx?`(${bx[0]+1}, ${bx[1]+1})${bx[2]>1||bx[3]>1?` · ${bx[2]}×${bx[3]}`:""} · `:""}${esc(destText(t))}</div></div></li>`}).join("")}</ul>`:`<p class="muted">No exits yet.</p>`}`;
}
function drawRoomView(){
  const cvs=$("rv"),rm=C.rooms[dId];if(!cvs||!rm)return;const t=40;cvs.width=rm.w*t;cvs.height=rm.h*t;const g=cvs.getContext("2d");
  drawTiles(g,dId,0,0,rm.w,rm.h,t);drawThingsOn(g,dId,0,0,rm.w,rm.h,t,true);drawSpawnPts(g,dId,0,0,t,rvSel);
  if(rvDrag){const [a,b]=rvDrag,x0=Math.min(a[0],b[0]),y0=Math.min(a[1],b[1]),x1=Math.max(a[0],b[0]),y1=Math.max(a[1],b[1]);
    g.fillStyle="#e0473c66";g.fillRect(x0*t,y0*t,(x1-x0+1)*t,(y1-y0+1)*t);g.strokeStyle="#fff";g.lineWidth=2;g.strokeRect(x0*t+1,y0*t+1,(x1-x0+1)*t-2,(y1-y0+1)*t-2)}
  const at=e=>{const r=cvs.getBoundingClientRect();return [clamp(Math.floor((e.clientX-r.left)/r.width*rm.w),0,rm.w-1),clamp(Math.floor((e.clientY-r.top)/r.height*rm.h),0,rm.h-1)]};
  cvs.onpointerdown=e=>{if(rvMode!=="exit"||!canEdit)return;e.preventDefault();cvs.setPointerCapture(e.pointerId);const p=at(e);rvDrag=[p,p];drawRoomView()};
  cvs.onpointermove=e=>{if(!rvDrag)return;rvDrag[1]=at(e);drawRoomView()};
  cvs.onpointerup=e=>{if(!rvDrag)return;const [a,b]=rvDrag;rvDrag=null;drawRoomView();makeExit(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0])+1,Math.abs(a[1]-b[1])+1)};
  cvs.onclick=e=>{if(rvMode==="exit")return;const [x,y]=at(e);
    if(rvMode==="spawn"&&canEdit)return addSpawn(x+1,y+1);
    if(rvMode.startsWith("move:")&&canEdit)return moveSpawn(rvMode.slice(5),x+1,y+1);
    const sp=roomSpawns().find(s=>s.x===x+1&&s.y===y+1);if(sp){rvSel=sp.id;return renderForm()}
    const ids=thingIdsAtSafe(dId,x,y);if(ids.length)openThingFromRoom(ids[0])};
}
function thingIdsAtSafe(m,x,y){return byOrder("things").filter(id=>{const t=C.things[id];if(mapOf(t)!==m||t.kind==="auto")return false;const b=thingBox(t,id);if(!b)return false;
  if(isPaintedTrig(t))return layerAt("trig",m,x,y)===t.code;return x>=b[0]&&y>=b[1]&&x<b[0]+b[2]&&y<b[1]+b[3]})}
async function openThingFromRoom(tid){if(dirty&&canEdit&&!(await askConfirm("Discard unsaved changes to this room?","Discard")))return;openEditorDraft("things",tid,C.things[tid])}
async function saveSpawns(list){
  const doc={...C.rooms[dId],spawns:list};C.rooms[dId]=doc;if(draft&&dColl==="rooms")draft.spawns=structuredClone(list);renderForm();
  try{await db.collection("rooms").doc(dId).set(doc)}catch(e){status("Couldn't save spawn points",true)}
}
function addSpawn(x,y){
  const tl=tileIn(dId,x-1,y-1);if(tl&&!tl[1]){status("That tile is a wall — pick a floor tile",true);return}
  const l=roomSpawns().slice();if(l.some(s=>s.x===x&&s.y===y)){status("There's already a spawn point there",true);return}
  const sp={id:uid("sp"),name:l.length?`Entrance ${l.length+1}`:"Entrance",x,y};l.push(sp);rvSel=sp.id;rvMode="select";saveSpawns(l);status("Spawn point added — now link a floor trigger to it")
}
async function setWarps(tid,fn){                         // rewrite one thing's Go to steps; fn(step) returns true to remove
  const T=normPages(structuredClone(C.things[tid]));
  const walk=arr=>{for(let i=arr.length-1;i>=0;i--){const s=arr[i];if(s&&isWarpStep(s)&&fn(s)===true){arr.splice(i,1);continue}
    for(const k in s){const v=s[k];if(!Array.isArray(v))continue;if(v.every(o=>o&&typeof o==="object"&&"type" in o))walk(v);else v.forEach(o=>o&&Array.isArray(o.steps)&&walk(o.steps))}}};
  for(const p of T.pages||[])walk(p.steps);C.things[tid]=T;await db.collection("things").doc(tid).set(T);
}
async function moveSpawn(id,x,y){
  const tl=tileIn(dId,x-1,y-1);if(tl&&!tl[1]){status("That tile is a wall — pick a floor tile",true);return}
  const l=roomSpawns().map(s=>({...s})),sp=l.find(s=>s.id===id);rvMode="select";if(!sp)return renderForm();
  const ox=sp.x,oy=sp.y,ins=arrivesAt(dId,sp);sp.x=x;sp.y=y;rvSel=id;
  try{for(const tid of ins)await setWarps(tid,s=>{if(s.map===dId&&+s.x===ox&&+s.y===oy){s.x=x;s.y=y}});}catch(e){status("Couldn't update the linked triggers",true)}
  await saveSpawns(l);status(ins.length?`Moved — ${ins.length} linked trigger(s) updated`:"Moved")
}
async function linkSpawn(spid,tid){
  const sp=roomSpawns().find(s=>s.id===spid),T=C.things[tid];if(!sp||!T)return;
  const w=warpsOf(T);if(w.length&&!(w[0].map===dId&&+w[0].x===sp.x&&+w[0].y===sp.y)&&!(await askConfirm(`“${T.name||"This trigger"}” currently goes ${destText(T).replace(/^→ /,"to ")}. Change it to bring the player to “${sp.name}”?`,"Change it")))return;
  try{
    if(w.length){let first=true;await setWarps(tid,s=>{if(first){first=false;for(const k of ["c","r"])delete s[k];s.map=dId;s.x=sp.x;s.y=sp.y}})}
    else{const T2=normPages(structuredClone(T));if(!(T2.pages||[]).length)T2.pages=[{when:[],steps:[]}];T2.pages[0].steps.push({type:"move",who:"player",to:"tile",how:"warp",map:dId,x:sp.x,y:sp.y});C.things[tid]=T2;await db.collection("things").doc(tid).set(T2)}
    status(`“${T.name||"Trigger"}” now brings the player to “${sp.name}”`);renderForm()
  }catch(e){status("Couldn't update the trigger",true)}
}
async function makeExit(x,y,w,h){
  if(!canEdit||!db||!dId)return;const rm=C.rooms[dId],n=exitsOf(dId).length;
  const name=await askText("Name of the new exit",`Exit from ${rm.name||"room"}${n?" "+(n+1):""}`);if(name==null){drawRoomView();return}
  const out=entrancesOf(dId).find(([,t])=>mapOf(t)==="world"),steps=[];
  if(out){const t=out[1],b=thingBox(t,out[0])||[...thingXY(t),1,1],wx=b[0],wy=b[1]+b[3];if(wy<TH){const f=fromWorld(wx,wy);steps.push({type:"move",who:"player",to:"tile",how:"warp",map:"world",c:f.c,r:f.r,x:f.x,y:f.y})}}
  const doc={name:name.trim()||"Exit",kind:"step",map:dId,c:1,r:1,x:x+1,y:y+1,w,h,sprite:"",appearsWhen:[],pages:[{when:[],steps}],order:Date.now()},id=uid("t");
  C.things[id]=doc;rvMode="select";renderForm();
  try{await db.collection("things").doc(id).set(doc);status(steps.length?`Exit created — it leads just below “${out[1].name}”; open it to change that`:"Exit created — open it and set its “Go to” step")}catch(e){status("Couldn't create the exit",true)}
}
function spResults(spid,q){
  const box=document.querySelector(`[data-spr="${CSS.escape(spid)}"]`);if(!box)return;const sp=roomSpawns().find(s=>s.id===spid);if(!sp){box.innerHTML="";return}
  const linked=new Set(arrivesAt(dId,sp)),ql=q.trim().toLowerCase();
  const ids=byOrder("things").filter(id=>{const t=C.things[id];return t.kind==="step"&&!linked.has(id)&&(!ql||((t.name||"")+" "+whereThing(t)).toLowerCase().includes(ql))});
  box.innerHTML=ids.length?`<ul class="items" style="margin:4px 0;max-height:260px;overflow:auto">${ids.slice(0,30).map(id=>{const t=C.things[id];return `<li data-rv="link" data-sp="${esc(spid)}" data-t="${esc(id)}" tabindex="0"><span class="ic" style="background:${warpsOf(t).length?"#c0392b":"#ff8c1a"}">${warpsOf(t).length?"D":"T"}</span><div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${esc(whereThing(t))} · ${esc(destText(t))}</div></div></li>`}).join("")}</ul>${ids.length>30?`<p class="muted">…${ids.length-30} more — type to narrow it down</p>`:""}`:`<p class="muted">No floor triggers match.</p>`;
}
$("ebody").addEventListener("input",e=>{const q=e.target.closest("[data-spq]");if(q)spResults(q.dataset.spq,q.value)});
$("ebody").addEventListener("focusin",e=>{const q=e.target.closest("[data-spq]");if(q)spResults(q.dataset.spq,q.value)});
$("ebody").addEventListener("change",e=>{
  const n=e.target.closest("[data-spn]");if(n&&dColl==="rooms"){const l=roomSpawns().map(s=>s.id===n.dataset.spn?{...s,name:n.value.trim()||s.name}:s);saveSpawns(l);return}
  const w=e.target.closest("[data-wsp]");if(w&&draft&&w.value){const p=w.dataset.wsp,m=getPath(draft,p+".map"),sp=(C.rooms[m]?.spawns||[]).find(s=>s.id===w.value);if(sp){setPath(draft,p+".x",sp.x);setPath(draft,p+".y",sp.y);markDirty();renderForm()}}
});
$("ebody").addEventListener("click",async e=>{
  const b=e.target.closest("[data-rv]");if(!b)return;const a=b.dataset.rv;
  if(a==="mode"){rvMode=b.dataset.m;return renderForm()}
  if(a==="move"){rvMode="move:"+b.dataset.sp;rvSel=b.dataset.sp;return renderForm()}
  if(a==="delsp"){const sp=roomSpawns().find(s=>s.id===b.dataset.sp);if(!sp||!(await askConfirm(`Remove spawn point “${sp.name}”? Triggers that bring the player here keep going to tile (${sp.x}, ${sp.y}).`,"Remove")))return;return saveSpawns(roomSpawns().filter(s=>s.id!==sp.id))}
  if(a==="open")return openThingFromRoom(b.dataset.t);
  if(a==="link")return linkSpawn(b.dataset.sp,b.dataset.t);
  if(a==="unlink"){const sp=roomSpawns().find(s=>s.id===b.dataset.sp),T=C.things[b.dataset.t];if(!sp||!T)return;
    if(!(await askConfirm(`Remove the “Go to” step from “${T.name||"this trigger"}”? It will stop bringing the player here.`,"Remove")))return;
    try{await setWarps(b.dataset.t,s=>s.map===dId&&+s.x===sp.x&&+s.y===sp.y);status("Unlinked");renderForm()}catch(_){status("Couldn't update the trigger",true)}}
});
document.addEventListener("keydown",e=>{const li=e.target.closest&&e.target.closest('[data-rv="link"]');if(li&&(e.key==="Enter"||e.key===" ")){e.preventDefault();li.click()}});

// ---------- duplicate a room with everything in it ----------
async function duplicateRoom(rid,bulk){
  const src=C.rooms[rid];if(!canEdit||!db||!src)return;
  if(!bulk&&dirty&&!(await askConfirm("Save or discard this room's unsaved changes first — duplicate the saved version?","Duplicate saved version")))return;
  const nid=uid("rm"),o=Date.now(),notes=[];
  const room={...structuredClone(src),name:(src.name||"Room")+" - Copy",t:roomStr(rid),order:o,
    spawns:(src.spawns||[]).map(s=>({...s,id:uid("sp")}))};
  const inRoom=byOrder("things").filter(id=>mapOf(C.things[id])===rid),idMap={},codeMap={};
  for(const id of inRoom)idMap[id]=uid("t");
  const fix=v=>{if(Array.isArray(v)){v.forEach(fix);return}if(!v||typeof v!=="object")return;
    if((v.type==="warp"||v.type==="move"&&v.to==="tile")&&v.map===rid)v.map=nid;                       // moves inside the room stay inside the copy
    for(const k of ["who","to"])if(typeof v[k]==="string"&&idMap[v[k]])v[k]=idMap[v[k]];   // references to things in this room → their copies
    for(const k in v)if(typeof v[k]==="object")fix(v[k])};
  const docs=inRoom.map((id,i)=>{const T=normPages(structuredClone(C.things[id]));T.map=nid;T.order=o+1+i;T.name=(T.name||"Thing")+" - Copy";
    if(isPaintedTrig(T)){const used=new Set([...Object.values(C.things).map(t=>t.code),...Object.values(codeMap)]),code=[...TRIG_CODES].find(c=>!used.has(c));
      if(code&&T.code){codeMap[T.code]=code;T.code=code}else{delete T.code;notes.push(`“${T.name}” isn't painted in the copy (no trigger codes left)`)}}
    fix(T.pages);fix(T.appearsWhen);return [idMap[id],T]});
  const zones=byOrder("zones").filter(id=>(C.zones[id].map||"world")===rid).map(id=>[uid("z"),{...structuredClone(C.zones[id]),map:nid,order:o}]);
  try{
    if(!bulk)status("Duplicating room…");C.rooms[nid]=room;await db.collection("rooms").doc(nid).set(room);
    for(const [id,T] of docs){C.things[id]=T;await db.collection("things").doc(id).set(T)}
    for(const [id,Z] of zones){C.zones[id]=Z;await db.collection("zones").doc(id).set(Z)}
    for(const name of ["spawn","trig","deco","over"]){const L=LAYERS[name];let s=layerStr(name,"room:"+rid);if(/^\.*$/.test(s))continue;
      if(name==="trig")s=[...s].map(ch=>ch==="."?ch:codeMap[ch]||".").join("");   // repaint with the copies' codes; anything else is dropped
      paintLocal[L.pre+"room:"+nid]=s;queuePaintSave(L.pre+"room:"+nid)}
    ["spawn","trig","deco","over"].forEach(n=>layerChanged(n));clearTimeout(paintTimer);await flushPaint();
    if(bulk)return nid;
    dirty=false;openEditorDraft("rooms",nid,C.rooms[nid],true);
    status(`Duplicated: ${docs.length} thing(s), ${room.spawns.length} spawn point(s)${zones.length?`, ${zones.length} spawn zone(s)`:""}. Doors outside still lead to the original.`+(notes.length?" "+notes.join("; "):""));
  }catch(e){if(bulk)throw e;status("Couldn't finish duplicating the room",true)}
}
$("ebody").addEventListener("click",e=>{if(e.target.closest('[data-rv="duproom"]'))duplicateRoom(dId)});

// ---------- duplicate one person / object / trigger ----------
async function duplicateThing(id,bulk){
  const src=C.things[id];if(!canEdit||!db||!src)return;
  if(!bulk&&dirty&&!(await askConfirm("This has unsaved changes. Duplicate the saved version?","Duplicate saved version")))return;
  const nid=uid("t"),T=normPages(structuredClone(src));T.name=(T.name||"Thing")+" - Copy";T.order=Date.now();
  const fix=v=>{if(Array.isArray(v)){v.forEach(fix);return}if(!v||typeof v!=="object")return;for(const k of ["who","to"])if(v[k]===id)v[k]=nid;for(const k in v)if(typeof v[k]==="object")fix(v[k])};
  fix(T.pages);let note="";
  if(isPaintedTrig(T)){const c=nextTrigCode();if(c)T.code=c;else delete T.code;note=" It isn't painted anywhere yet — pick it in Paint → Triggers."}
  else if(T.kind!=="auto"){                                       // put the copy beside the original if there's room
    const m=mapOf(T),b=thingBox(T,id);if(b){const [x0,y0,w,h]=b,[MW,MH]=m==="world"?[TW,TH]:[C.rooms[m].w,C.rooms[m].h];
      const free=(x,y)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=MW||Y>=MH)return false;if(isSolid(T)&&!walkIn(m,X,Y))return false;if(thingIdsAtSafe(m,X,Y).length)return false}return true};
      const spot=[[w,0],[0,h],[-w,0],[0,-h]].map(([dx,dy])=>[x0+dx,y0+dy]).find(([x,y])=>free(x,y));
      if(spot){if(m==="world"){const f=fromWorld(spot[0],spot[1]);Object.assign(T,{c:f.c,r:f.r,x:f.x,y:f.y})}else Object.assign(T,{x:spot[0]+1,y:spot[1]+1});note=" Placed next to the original."}
      else note=" It's on the same tile as the original — move it."}}
  try{C.things[nid]=T;buildTrigTiles();await db.collection("things").doc(nid).set(T);if(bulk)return nid;dirty=false;openEditorDraft("things",nid,C.things[nid],true);status("Duplicated."+note)}
  catch(e){if(bulk)throw e;status("Couldn't duplicate it",true)}
}
