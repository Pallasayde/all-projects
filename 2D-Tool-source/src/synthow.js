
// ======================= Serpent Synth: overworld functions (phase 3) =======================
// R aims the selected function (the target tiles show), R or A uses it, B cancels, L turns a Diffuser shape (or, when not aiming, switches function).
// Self functions (Rec self, Listen, Jump up/across, Cold/Heat resist) go off at once.
// Until the synth screen exists (phase 4), the list of functions comes from Play → "Synth (test)".
const AIMED=new Set(["record","play","push","pull","heat","cool","charge","discharge"]);
let synthAim=null;           // {code, ow, tiles:[[x,y]]} while aiming
const synthAiming=()=>!!synthAim;
function synthTestState(){const T=S.synthTest=S.synthTest||{};
  if(!Array.isArray(T.list))T.list=SYNTH_CODES.filter(c=>synthFn(c).on).map(code=>({code,a:0,e:0,d:0,s:0}));
  T.i=clamp(T.i|0,0,Math.max(0,T.list.length-1));T.shape=T.shape|0;return T}
// The functions the player can use right now: [{code, counts, sample}]  (phase 4: built from the rack's paths instead)
function synthLoadout(){const T=synthTestState(),cap=Math.max(1,+synthCfg().filterCap||3);
  return T.list.filter(e=>synthFn(e.code).on).map(e=>({code:e.code,counts:{amplifier:Math.min(cap,e.a|0),envelope:Math.min(cap,e.e|0),diffuser:Math.min(cap,e.d|0),sustain:Math.min(cap,e.s|0)},sample:T.sample||""}))}
function synthCurrent(){const L=synthLoadout();if(!L.length)return null;const T=synthTestState();const e=L[T.i%L.length];const {fn,ow}=applyFilters(e.code,e.counts);return {...e,fn,ow,kind:OW_KINDS[e.code]}}
// ---- target tiles: the tile `range` ahead (Envelope pushes it farther), plus the Diffuser shape around it ----
function diffShapes(n){
  if(n<=1)return [[[0,0]]];
  if(n===2)return [[[0,0],[0,-1]],[[0,0],[1,0]],[[0,0],[0,1]],[[0,0],[-1,0]]];
  if(n===3)return [[[0,-1],[0,0],[1,0]],[[1,0],[0,0],[0,1]],[[0,1],[0,0],[-1,0]],[[-1,0],[0,0],[0,-1]],[[-1,0],[0,0],[1,0]],[[0,-1],[0,0],[0,1]]];
  return [[[0,0],[1,0],[0,1],[1,1]],[[0,0],[-1,0],[0,1],[-1,1]],[[0,0],[-1,0],[0,-1],[-1,-1]],[[0,0],[1,0],[0,-1],[1,-1]],
    [[-1,0],[0,0],[1,0],[2,0]],[[-2,0],[-1,0],[0,0],[1,0]],[[0,-1],[0,0],[0,1],[0,2]],[[0,-2],[0,-1],[0,0],[0,1]]]}
function synthTiles(ow){const r=Math.max(1,Math.round(+ow.range||1)),tx=P.x+P.face[0]*r,ty=P.y+P.face[1]*r,sh=diffShapes(clamp(Math.round(+ow.area||1),1,4));
  const s=sh[(synthTestState().shape%sh.length+sh.length)%sh.length];return s.map(([dx,dy])=>[tx+dx,ty+dy])}
function shapeCount(ow){return diffShapes(clamp(Math.round(+ow.area||1),1,4)).length}
// ---- per-object state: Temp, Charge, pushed position (all reset when the player is far away) ----
const syOf=t=>(t&&t.synth)||{};
function restOf(id,k){const v=syOf(C.things[id])[k];return v&&v.on?Math.round(+v.rest||0):0}
function valOf(id,k){const m=k==="temp"?S.temp:S.charge;return m&&m[id]!=null?m[id]:restOf(id,k)}
function setVal(id,k,v){const key=k==="temp"?"temp":"charge";S[key]=S[key]||{};if(v===restOf(id,k))delete S[key][id];else S[key][id]=v;S.ver++}
// heat-transfer rule: same side (or at rest) → straight to rest ± power (never past it); opposite side → one power step back toward it
function transfer(id,k,dir,power){const rest=restOf(id,k),cur=valOf(id,k),lim=rest+dir*power;let nv;
  if(dir>0)nv=cur>=rest?Math.max(cur,lim):Math.min(cur+power,lim);else nv=cur<=rest?Math.min(cur,lim):Math.max(cur-power,lim);
  setVal(id,k,nv);return nv!==cur}
function resetDistOf(id){const r=syOf(C.things[id]).reset;return r!=null&&r!==""&&+r>0?+r:Math.max(1,+synthCfg().resetDist||40)}
let resetT=0;
function synthResets(){for(const id of new Set([...Object.keys(S.temp||{}),...Object.keys(S.charge||{}),...Object.keys(S.synthHome||{})])){
    const t=C.things[id];if(!t){delete (S.temp||{})[id];delete (S.charge||{})[id];delete (S.synthHome||{})[id];continue}
    const p=actorPos(id),far=!p||p.m!==P.map||Math.hypot(p.x-P.x,p.y-P.y)>resetDistOf(id);if(!far)continue;
    if(S.temp&&S.temp[id]!=null)delete S.temp[id];if(S.charge&&S.charge[id]!=null)delete S.charge[id];
    if(S.synthHome&&id in S.synthHome){const h=S.synthHome[id];delete S.synthHome[id];delete anim[id];if(h)S.pos[id]=h;else delete S.pos[id]}
    S.ver++}}
// ---- what's on a tile ----
const hitThings=tiles=>{const seen=new Set(),out=[];for(const [x,y] of tiles)for(const [id,t] of visibleThingsAt(x,y))if(!seen.has(id)&&t.kind!=="auto"){seen.add(id);out.push(id)}return out};
function freeFor(id,x,y){if(!walkIn(P.map,x,y))return false;if(P.x===x&&P.y===y)return false;if(blobAt(x,y))return false;
  return !visibleThingsAt(x,y).some(([j,t])=>j!==id&&isSolid(t)&&!S.ties[j])}
function movable(id,maxW){const t=C.things[id];if(!t||t.kind!=="object"||(+t.w||1)>1||(+t.h||1)>1)return false;const w=syOf(t).weight;if(w==null||w==="")return false;return +w<=maxW}
function slide(id,dx,dy,n,stopAtPlayer){const p=actorPos(id);if(!p)return 0;let x=p.x,y=p.y,k=0;
  while(k<n){const nx=x+dx,ny=y+dy;if(!freeFor(id,nx,ny))break;if(stopAtPlayer&&nx===P.x&&ny===P.y)break;x=nx;y=ny;k++}
  if(!k)return 0;S.synthHome=S.synthHome||{};const t=C.things[id];if(!(id in S.synthHome)&&!syOf(t).stays)S.synthHome[id]=S.pos[id]?{...S.pos[id]}:null;
  anim[id]={m:p.m,fx:p.x,fy:p.y,tx:x,ty:y,t:0,spd:10/k};S.pos[id]={m:p.m,x,y};S.ver++;return k}
// ---- tile types for jumps ----
function jumpKind(m,x,y){const g=m==="world"?tileAt0(x,y):tileIn(m,x,y),gt=g&&g[0]&&g[0].length>1?ttByCode[g[0][2]]:null,dc=layerAt("deco",m,x,y),dt=dc!=="."?ttByCode[dc]:null;
  return (dt&&dt.jump)||(gt&&gt.jump)||""}
// ---- Places with a Temp ----
function placeTempHere(){const id=P.map==="world"?placeIdAt(P.x,P.y):C.rooms[P.map]?.loc;const L=id&&C.locations[id];return L&&+L.temp?{id,L,t:Math.round(+L.temp)}:null}
let tempHurtT=0,auraT=0;
function safeFrom(t){const s=S.safe||{},k=t<0?"cold":"hot",v=s[k];return !!(v&&v.left>0&&Math.abs(t)<=v.power)}
// ---- using a function ----
async function synthUse(cur){
  if(!cur)return notify("No synth function set up yet",1600);
  if(batteryNow()<=0)return notify("The synth's battery is empty",1800);
  const {code,ow,kind}=cur,fname=cur.fn.name||code,dx=P.face[0],dy=P.face[1];
  const tiles=AIMED.has(kind)?synthTiles(ow):[];synthAim=null;
  const ctxFor=(id,extra)=>({self:id,speaker:C.things[id]&&C.things[id].kind==="npc"?C.things[id].name:"",synth:{code,sample:cur.sample||"",...extra}});
  const react=async(ids,extra={})=>{let any=false;for(const id of ids){const t=C.things[id],pg=(t.synthPages||[]).find(p=>allOK(p.when,ctxFor(id,extra)));
      if(pg&&pageSteps(pg).length){any=true;await runScript(pageSteps(pg),ctxFor(id,extra))}}return any};
  fxPulse(tiles,code);
  switch(kind){
    case "record":{const ids=hitThings(tiles);let msg="";
      for(const id of ids){const sid="th:"+id;if(!sampleOf(sid))continue;msg=libHas(sid)?`${sampleName(sid)} is already in the Library`:(libAdd(sid),`Recorded ${sampleName(sid)}`);break}
      const r=await react(ids,{recorded:msg?true:false});if(msg)notify(msg,1800);else if(!r)notify("Nothing to record there",1400);return}
    case "play":{if(!cur.sample||!sampleOf(cur.sample))return notify("No sample loaded",1600);const ids=hitThings(tiles);
      if(!(await react(ids)))notify(`Played ${sampleName(cur.sample)} — nothing happened`,1600);return}
    case "recordSelf":{const c=charSt("player");S.selfSample={equip:structuredClone(c.equip||{}),at:Date.now()};S.ver++;return notify("Recorded yourself (your whole loadout)",1800)}
    case "listen":{const s=cur.sample&&sampleOf(cur.sample);if(!s)return notify("No sample loaded",1600);
      if((s.steps||[]).length)await runScript(s.steps,{self:null,speaker:"",synth:{code,sample:cur.sample,pct:+ow.pct||100}});else notify(`You listen to ${sampleName(cur.sample)}. Nothing happens.`,1800);return}
    case "push":case "pull":{const ids=hitThings(tiles),maxW=+ow.weight||0,n=Math.max(1,Math.round(+ow.move||1)),push=kind==="push",mx=push?dx:-dx,my=push?dy:-dy;
      const mov=ids.filter(id=>movable(id,maxW)),heavy=ids.filter(id=>C.things[id].kind==="object"&&!movable(id,maxW)&&syOf(C.things[id]).weight!=null&&syOf(C.things[id]).weight!=="");
      mov.sort((a,b)=>{const pa=actorPos(a),pb=actorPos(b);return (pb.x*mx+pb.y*my)-(pa.x*mx+pa.y*my)});   // the one farthest along moves first
      let moved=0;for(const id of mov)if(slide(id,mx,my,n,!push))moved++;
      if(moved)await sleep(160);const r=await react(ids,{moved:moved>0});
      if(!moved&&!r)notify(heavy.length?"Too heavy to move":mov.length?"It won't budge":"Nothing to move there",1400);return}
    case "jumpWall":case "jumpGap":{const want=kind==="jumpWall"?"wall":"gap",max=Math.max(1,Math.round(+ow.cross||1));let k=0;
      while(k<=max&&jumpKind(P.map,P.x+dx*(k+1),P.y+dy*(k+1))===want)k++;
      if(!k)return notify(want==="wall"?"No wall to jump over":"No gap to jump across",1400);
      if(k>max)return notify("Too far to jump",1400);const lx=P.x+dx*(k+1),ly=P.y+dy*(k+1);
      if(!freeFor("",lx,ly))return notify("Nowhere to land",1400);
      P.fx=P.x;P.fy=P.y;P.tx=lx;P.ty=ly;P.t=0;P.moving=true;P.scripted=true;P.jump=.35+.15*k;P.sspd=1/(.28+.12*(k+1));
      await until(()=>!P.moving);warpFollowers("player",{m:P.map,x:P.x,y:P.y});return}
    case "heat":case "cool":case "charge":case "discharge":{const k=kind==="heat"||kind==="cool"?"temp":"charge",dir=kind==="heat"||kind==="charge"?1:-1,pw=Math.max(1,Math.round(+ow.power||1));
      const ids=hitThings(tiles);let changed=0;for(const id of ids)if(syOf(C.things[id])[k]?.on&&transfer(id,k,dir,pw))changed++;
      const r=await react(ids,{changed:changed>0});
      if(!changed&&!r)notify(ids.some(id=>syOf(C.things[id])[k]?.on)?"It can't go any "+(k==="temp"?(dir>0?"hotter":"colder"):(dir>0?"higher":"lower")):"Nothing there reacts",1400);
      else if(changed&&!r)notify(`${k==="temp"?(dir>0?"Heated":"Cooled"):(dir>0?"Charged":"Drained")} ${ids.filter(id=>syOf(C.things[id])[k]?.on).map(id=>C.things[id].name||"it").slice(0,2).join(", ")}`,1400);return}
    case "coldSafe":case "heatSafe":{const kk=kind==="coldSafe"?"cold":"hot";S.safe=S.safe||{};S.safe[kk]={power:Math.max(1,Math.round(+ow.power||1)),left:Math.max(1,+ow.duration||30),aura:Math.max(0,Math.round(+ow.aura||0)),hit:[]};S.ver++;
      return notify(`${kk==="cold"?"Cold":"Heat"} resist on for ${Math.round(S.safe[kk].left)} s`,1600)}
    default:return notify(`${fname}: nothing in the overworld`,1400);
  }
}
// ---- buttons ----
function synthR(){if(synthAim){synthUse(synthCurrentAimed());return}const cur=synthCurrent();if(!cur)return notify("No synth functions — set some up in Synth (test)",1800);
  if(AIMED.has(cur.kind)){synthAim={code:cur.code};renderSynthChip();return}synthUse(cur)}
function synthCurrentAimed(){return synthCurrent()}
function synthL(){const T=synthTestState(),cur=synthCurrent();if(!cur)return;
  if(synthAim){const n=shapeCount(cur.ow);if(n>1){T.shape=(T.shape+1)%n;S.ver++}return}
  const L=synthLoadout();T.i=(T.i+1)%Math.max(1,L.length);T.shape=0;S.ver++;renderSynthChip(true)}
function synthKey(b){        // returns true if the synth used the button
  if(b==="R"){synthR();return true}
  if(b==="L"){synthL();return true}
  if(synthAim){if(b==="A"){synthR();return true}if(b==="B"){synthAim=null;renderSynthChip();return true}if(b==="X"||b==="Y")synthAim=null}
  return false}
// ---- every frame (when not paused) ----
function synthTick(dt){
  if((resetT+=dt)>.5){resetT=0;synthResets()}
  const s=S.safe;if(s)for(const k of ["cold","hot"])if(s[k]){s[k].left-=dt;if(s[k].left<=0){delete s[k];notify(`${k==="cold"?"Cold":"Heat"} resist wore off`,1400)}}
  if(s&&(auraT+=dt)>.4){auraT=0;for(const k of ["cold","hot"]){const v=s[k];if(!v||!v.aura)continue;
      for(const id in C.things){const t=C.things[id];if(t.kind!=="object"||!syOf(t).temp?.on||v.hit.includes(id)||!thingVisible(t))continue;const p=actorPos(id);
        if(!p||p.m!==P.map||Math.max(Math.abs(p.x-P.x),Math.abs(p.y-P.y))>v.aura)continue;v.hit.push(id);transfer(id,"temp",k==="cold"?1:-1,v.power)}}}
  const pt=placeTempHere();
  if(pt&&!safeFrom(pt.t)){tempHurtT+=dt;const rate=Math.max(.2,+pt.L.tempRate||2);if(tempHurtT>=rate){tempHurtT=0;const amt=Math.max(0,Math.round(+pt.L.tempDmg||1));
      for(const id of partyIds()){const c=charSt(id);const a=Math.min(c.hp-1,amt);if(a>0)c.hp-=a}S.ver++;if(amt)notify(pt.t<0?`Too cold! −${amt} HP`:`Too hot! −${amt} HP`,1100)}}
  else tempHurtT=0;
  renderSynthChip();
}
// ---- HUD chip + aim drawing ----
let chipSig="",chipFlash=0;
function renderSynthChip(flash){const el=$("synthChip");if(!el)return;if(flash)chipFlash=performance.now()+1600;
  const cur=synthCurrent();if(!cur){if(chipSig!==""){chipSig="";el.hidden=true}return}
  const s=S.safe||{},bits=[];for(const k of ["cold","hot"])if(s[k])bits.push(`${k==="cold"?"❄":"🔥"} ${Math.ceil(s[k].left)}s`);
  const showName=synthAim||performance.now()<chipFlash;
  const sig=[cur.code,cur.fn.name,!!synthAim,showName,batteryNow(),bits.join(),cur.sample].join("|");if(sig===chipSig)return;chipSig=sig;el.hidden=false;
  el.innerHTML=`<b>${esc(cur.fn.name||cur.code)}</b>${synthAim?` <span>R/A use · L turn · B cancel</span>`:""}${cur.kind==="play"||cur.kind==="listen"?` <span>♪ ${esc(cur.sample?sampleName(cur.sample):"no sample")}</span>`:""}${bits.length?` <span>${bits.join(" ")}</span>`:""}${batteryNow()<=0?` <span class="warn">battery empty</span>`:""}`;
  el.classList.toggle("dim",!showName&&!bits.length)}
const fxList=[];
function fxPulse(tiles,code){if(tiles.length)fxList.push({tiles,t0:performance.now(),col:{S:"#7fd3ff",K:"#ffe08a",T:"#ff8a5c",E:"#c58aff"}[code[0]]||"#fff"})}
function drawSynthFx(ts,camX,camY){const now=performance.now();
  if(synthAim){const cur=synthCurrent();if(!cur||!AIMED.has(cur.kind)){synthAim=null}else{const pulse=.55+.25*Math.sin(now/160);
      ctx.save();ctx.globalAlpha=pulse;ctx.strokeStyle="#fff";ctx.lineWidth=1;for(const [x,y] of synthTiles(cur.ow)){const sx=Math.round((x-camX)*ts),sy=Math.round((y-camY)*ts);ctx.fillStyle="#ffffff33";ctx.fillRect(sx,sy,ts,ts);ctx.strokeRect(sx+.5,sy+.5,ts-1,ts-1)}ctx.restore()}}
  for(let i=fxList.length-1;i>=0;i--){const f=fxList[i],a=(now-f.t0)/350;if(a>=1){fxList.splice(i,1);continue}
    ctx.save();ctx.globalAlpha=1-a;ctx.fillStyle=f.col;for(const [x,y] of f.tiles){const sx=(x-camX)*ts,sy=(y-camY)*ts,g=ts*a*.3;ctx.fillRect(sx-g,sy-g,ts+2*g,ts+2*g)}ctx.restore()}}
// ---- conditions used by synth reaction pages and If steps ----
function synthCondOK(c,ctx){const want=c.is!==false;
  if(c.type==="synthUse"){const sy=ctx&&ctx.synth;if(!sy)return !want;const fns=(c.fns||[]).filter(Boolean);
    const ok=(!fns.length||fns.includes(sy.code))&&(!c.sample||sy.sample===c.sample);return ok===want}
  if(c.type==="temp"||c.type==="charge"){const id=c.who==="self"||!c.who?ctx&&ctx.self:c.who;if(!id||!C.things[id])return !want;const v=valOf(id,c.type),n=Math.round(+c.n||0);
    const ok=c.op==="le"?v<=n:c.op==="eq"?v===n:v>=n;return ok===want}
  return null}
// ---- steps ----
function synthValStep(s,ctx){const id=s.who==="self"||!s.who?ctx.self:s.who;if(!id||!C.things[id])return;const k=s.type==="setTemp"?"temp":"charge";
  setVal(id,k,s.mode==="reset"?restOf(id,k):s.mode==="add"?valOf(id,k)+Math.round(+s.n||0):Math.round(+s.n||0))}
// ---- Play → Synth (test) panel ----
function renderSynthTest(){const el=$("synthTest");if(!el||el.hidden)return;const T=synthTestState(),lib=S.lib||[];
  const fnOpts=c=>SYNTH_CODES.map(k=>`<option value="${k}" ${k===c?"selected":""} ${synthFn(k).on?"":"disabled"}>${k} — ${esc(synthFn(k).name||"(empty)")}</option>`).join("");
  const n=(i,k,v)=>`<input type="number" min="0" max="4" value="${v|0}" data-st="${i}.${k}" aria-label="${k}" style="width:40px">`;
  el.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>Synth (test)</b><button type="button" data-sta="close">Close</button></div>
  <p class="help" style="margin:4px 0 8px">Stand-in until the synth screen exists: the functions L switches between, with how many of each filter (Amp, Env = farther, Diff = bigger, Sus = longer; 3 is the cap). R aims, R or A uses, L turns the shape, B cancels. Keys Q = L, R = R.</p>
  <table class="sttab"><tr><th></th><th>Function</th><th>Amp</th><th>Env</th><th>Diff</th><th>Sus</th><th></th></tr>
  ${T.list.map((e,i)=>`<tr class="${i===T.i?"on":""}"><td><input type="radio" name="stcur" data-stcur="${i}" ${i===T.i?"checked":""} aria-label="Use this one"></td><td><select data-st="${i}.code">${fnOpts(e.code)}</select></td><td>${n(i,"a",e.a)}</td><td>${n(i,"e",e.e)}</td><td>${n(i,"d",e.d)}</td><td>${n(i,"s",e.s)}</td><td><button type="button" data-stdel="${i}" aria-label="Remove">×</button></td></tr>`).join("")}</table>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><button type="button" data-sta="add">+ Function</button><button type="button" data-sta="all">Reset to all functions</button></div>
  <label style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">Loaded sample <select data-sts="1"><option value="">— none —</option>${lib.map(sid=>`<option value="${esc(sid)}" ${sid===T.sample?"selected":""}>${esc(sampleName(sid))}</option>`).join("")}</select>
  <button type="button" data-sta="lib">Put every sample in the Library</button></label>
  <div class="muted" style="margin-top:6px;font-size:12px">Battery ${batteryNow()}/${batteryMax()} (overworld use is free above 0) · Library: ${lib.length} sample(s)</div>`}
function initSynthTest(){const el=$("synthTest"),btn=$("tSynth");if(!el||!btn)return;
  btn.addEventListener("click",()=>{el.hidden=!el.hidden;renderSynthTest()});
  el.addEventListener("change",e=>{const T=synthTestState(),t=e.target;
    if(t.dataset.st){const [i,k]=t.dataset.st.split(".");const row=T.list[+i];if(!row)return;row[k]=k==="code"?t.value:clamp(Math.round(+t.value||0),0,4)}
    else if(t.dataset.stcur!=null){T.i=+t.dataset.stcur;T.shape=0}
    else if(t.dataset.sts){T.sample=t.value}
    S.ver++;chipSig="";renderSynthTest()});
  el.addEventListener("click",e=>{const T=synthTestState(),b=e.target.closest("button");if(!b)return;
    if(b.dataset.stdel!=null){T.list.splice(+b.dataset.stdel,1)}
    else if(b.dataset.sta==="add")T.list.push({code:"K",a:0,e:0,d:0,s:0});
    else if(b.dataset.sta==="all"){delete T.list;synthTestState()}
    else if(b.dataset.sta==="lib"){let n=0;for(const id in C.enemies)if(libAdd("en:"+id))n++;for(const id in C.things)if(libAdd("th:"+id))n++;notify(`Added ${n} sample(s) to the Library`,1400);if(!T.sample&&S.lib.length)T.sample=S.lib[0]}
    else if(b.dataset.sta==="close"){el.hidden=true;return}
    S.ver++;chipSig="";renderSynthTest()})}
initSynthTest();
