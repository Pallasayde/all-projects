
// ======================= Play: player, input, dialogue, rendering =======================
const P={x:0,y:0,fx:0,fy:0,tx:0,ty:0,t:1,moving:false,face:[0,1],map:"world"};let lastWorld=null,lastMapShown="world";
const SPEED=10;
// The game is drawn at a fixed 240×160 pixels and scaled up (crisp, letterboxed) to fit any screen. Tile size on screen: Settings (default 16 px → 15×10 tiles).
const GAME_W=240,GAME_H=160;
const screenTile=()=>clamp(Math.round(+settings().screenTile||16),4,64);
const ART_TILE=16;   // art pixels per tile: the overworld is always drawn at this size, then the whole picture is scaled so one tile = screenTile() of the 240×160 screen
let canEdit=false,activeTab="play",mapOpen=false,lastLoc;
function defaultStart(){if(BASE_KIND==="builtin")return {c:4,r:28,x:17,y:17};const m=Math.ceil(SUB/2);
  for(const k of ["K","Y"])for(let r=1;r<=AH;r++)for(let c=1;c<=AW;c++)if(cellAt(c,r)===k){const [x,y]=toWorld(c,r,m,m);if(walkable(x,y))return {c,r,x:m,y:m}}
  return {c:1,r:1,x:m,y:m}}
function startTile(){const d=defaultStart(),s=settings().start||d;
  return toWorld(clamp(+s.c||d.c,1,AW),clamp(+s.r||d.r,1,AH),clamp(+s.x||d.x,1,SUB),clamp(+s.y||d.y,1,SUB))}
worldChanged.push(()=>{if(P.map==="world"&&(P.x>=TW||P.y>=TH||!walkable(P.x,P.y))){const s0=startPos();placePlayer(s0.x,s0.y,s0.m);lastWorld=null}});
function startPos(){                                   // start may be on the overworld or inside a room
  const s=settings().start||{},rm=s.map&&s.map!=="world"&&C.rooms[s.map];
  if(rm)return {m:s.map,x:clamp(+s.x||1,1,rm.w)-1,y:clamp(+s.y||1,1,rm.h)-1};
  const [x,y]=startTile();return {m:"world",x,y};
}
function placePlayer(x,y,m="world"){if(P.map==="world"&&m!=="world")lastWorld={x:P.x,y:P.y};P.map=m;P.x=P.tx=P.fx=x;P.y=P.ty=P.fy=y;P.moving=false;P.t=1;warpFollowers("player",{m,x,y});hud(true)}
function warpTo(a){                                 // "Go to" action: move the player to a map position
  const m=a.map&&a.map!=="world"?a.map:"world";
  if(m!=="world"&&!C.rooms[m]){notify("That door leads to a missing room");return}
  const [x,y]=m==="world"?toWorld(+a.c||1,+a.r||1,+a.x||17,+a.y||17):[(+a.x||1)-1,(+a.y||1)-1];
  placePlayer(x,y,m);
}
function warpActor(id,a){                        // "Go to" for a person/object: they vanish and reappear there instantly
  const m=a.map&&a.map!=="world"?a.map:"world";if(m!=="world"&&!C.rooms[m])return;
  const [x,y]=m==="world"?toWorld(+a.c||1,+a.r||1,+a.x||17,+a.y||17):[(+a.x||1)-1,(+a.y||1)-1];
  delete anim[id];delete idleRest[id];delete idleSt[id];S.pos[id]={m,x,y};warpFollowers(id,{m,x,y});S.ver++;
}
// ---- prices & text codes ----
const itemPrice=(id,which)=>{const it=C.items[id];if(!it)return 0;return Math.max(0,Math.round(+(which==="buy"?it.buyPrice:it.sellPrice)||0))};
function goldAmount(s,ctx){const base=s.base==="sale"||s.base==="buy"?(ctx.selItem?itemPrice(ctx.selItem,s.base):0):0;return Math.max(0,Math.round(base+(+s.amount||0)))}
function currentLocation(){if(P.map!=="world"){const rm=C.rooms[P.map]||{};return rm.loc?locName(rm.loc):rm.name||"Indoors"}
  const loc=placeIdAt(P.x,P.y);if(loc)return locName(loc);const {c,r}=fromWorld(P.x,P.y);return TERRAIN[cellAt(c,r)]||"Outside"}
const TEXT_STATS={hp:"HP now",maxhp:"max HP",spd:"SPD",str:"STR",def:"DEF",acc:"ACC",lv:"level",level:"level",exp:"EXP",next:"EXP to next level"};
function textWho(w,ctx){const k=w.toLowerCase().replace(/\s+/g,"");if(k==="player")return "player";if(k==="self"||k==="this")return ctx&&ctx.self;
  for(const id in C.things){const t=C.things[id];if(t.kind==="npc"&&t.battle&&(id.toLowerCase()===k||(t.name||"").toLowerCase().replace(/\s+/g,"")===k))return id}return null}
function fillText(str,ctx={}){
  if(!str||str.indexOf("{{")<0)return str||"";
  return String(str).replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(all,code)=>{
    const [a,...rest]=code.split("."),k=a.toLowerCase().replace(/\s+/g,""),arg=rest.join(".").trim(),sel=ctx.selItem;
    if(k==="selecteditem")return sel?itemName(sel):"nothing";
    if(k==="purchaseprice"||k==="saleprice"||k==="count"||k==="price"){
      if(k==="price")return String(ctx.price??0);
      const id=!arg||arg.toLowerCase()==="selecteditem"?sel:Object.keys(C.items).find(i=>(C.items[i].name||"").toLowerCase()===arg.toLowerCase());
      if(!id)return k==="count"?"0":"0";return String(k==="count"?(S.items.get(id)||0):itemPrice(id,k==="purchaseprice"?"buy":"sale"))}
    if(k==="amount")return String(ctx.amount??0);
    if(k==="currentlocation"||k==="location")return currentLocation();
    if(k==="gold")return goldNow().toLocaleString();
    if(k==="player"||k==="playername")return settings().playerName||"Hero";
    if(k==="name"){const id=arg?textWho(arg,ctx):ctx.self;return id==="player"?settings().playerName||"Hero":id&&C.things[id]?.name||ctx.speaker||all}
    if(k==="partysize")return String(partyIds().length);
    if(k in TEXT_STATS){const id=textWho(arg||"player",ctx);if(!id||!charDef(id))return all;const c=charSt(id),mx=maxStats(id);
      return String(k==="hp"?c.hp:k==="maxhp"?mx.hp:k==="lv"||k==="level"?c.lvl:k==="exp"?c.exp:k==="next"?Math.max(0,expNeed(c.lvl)-c.exp):mx[k])}
    return all});                                                  // unknown codes stay as typed, so typos are easy to spot
}
function renderGoldHud(){const el=$("goldHud");if(!el)return;el.hidden=!S.goldShown;if(S.goldShown)el.textContent=`${goldNow().toLocaleString()} Gold`}
// "Select and affect a party member": {who:"choose"|"party"|"player"|id, effects:[{effect:"hp+"|"hp%+"|"hp-"|"exp"|"status"|"cure", amount, status}]}
const AFFECT_FX=[["hp+","Gain HP"],["hp%+","Gain % of max HP"],["hp-","Lose HP"],["exp","Gain EXP"],["status","Cause a status"],["cure","Cure a status"]];
async function affectStep(s,ctx){
  const fx=(s.effects||[]).filter(e=>AFFECT_FX.some(f=>f[0]===e.effect)&&(e.effect==="status"||e.effect==="cure"||Math.round(+e.amount||0)>0));
  let ids;const party=partyIds();
  if(s.who==="party")ids=party;
  else if((!s.who||s.who==="choose")&&ctx.target&&party.includes(ctx.target))ids=[ctx.target];   // used on someone from Party → Use item
  else if(!s.who||s.who==="choose"){                      // future: monsters assigned to party members join this list
    const i=await showChoice(fillText((s.text||"").trim(),ctx)||"Use on whom?",party.map(id=>{const c=charSt(id);return `${charDef(id).name}  HP ${c.hp}/${maxStats(id).hp}`}));
    if(i==null)return false;ids=[party[i]]}               // cancelled: stop here (an item isn't used up)
  else{const id=whoId(s.who,ctx);ids=party.includes(id)?[id]:[]}
  if(!ids.length){if(s.who&&s.who!=="choose"&&s.who!=="party")await showBox("","They aren't in the party.");return}
  const lines=[];
  for(const id of ids){const c=charSt(id),nm=charDef(id).name;
    for(const e of fx){const amt=Math.round(+e.amount);
      if(e.effect==="hp+"||e.effect==="hp%+"){const mx=maxStats(id).hp,a=Math.min(mx-c.hp,e.effect==="hp%+"?Math.max(1,Math.round(mx*amt/100)):amt);c.hp+=a;lines.push(a?`${nm} recovered ${a} HP.`:`${nm}'s HP is already full.`)}
      else if(e.effect==="status"){if(statusDef(e.status)){const r=addStatus(c.sts,e.status);c.sts.forEach(x=>x.fresh=false);lines.push(r==="again"?`${nm}'s ${statusName(e.status)} lasts longer.`:`${nm} now has ${statusName(e.status)}.`)}}
      else if(e.effect==="cure"){lines.push(cureStatus(c.sts,e.status||"")?`${nm} was cured${e.status?" of "+statusName(e.status):""}.`:`${nm} had nothing to cure.`)}
      else if(e.effect==="hp-"){const a=Math.min(c.hp-1,amt);c.hp-=a;lines.push(`${nm} lost ${a} HP.`)}   // outside battle HP never drops below 1
      else if(e.effect==="exp"){lines.push(`${nm} gained ${amt} EXP.`,...gainExp(id,amt))}}}
  S.ver++;renderProgress();
  if(lines.length&&s.quiet!==true)await showBox("",lines.join(" "));
}
function restart(){if(scriptRunning)return notify("Wait for the cutscene to finish");if(menu)closeMenu();S.gold=null;S.goldShown=false;renderGoldHud();clearMoves();S.gone.clear();S.flags.clear();S.items.clear();S.visited.clear();S.passed.clear();S.pos={};S.home={};clearIdle();S.face={};S.ties={};resetChars();clearBlobs();S.ver++;autoRan.clear();closeDlg();setMap(false);lastLoc=undefined;lastWorld=null;const s0=startPos();placePlayer(s0.x,s0.y,s0.m);lastWorld=null;renderProgress();notify("Restarted",900)}

// ---- input ----
const held={up:false,down:false,left:false,right:false},DIRS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
let curDir=null;
function setDir(d){
  if(d!==curDir&&d&&dlg&&dlg.stage==="ask"){dlg.choice=1-dlg.choice;renderDlg()}
  if(d!==curDir&&d&&dlg&&dlg.stage==="choose"){const n=dlg.opts.length;dlg.choice=(dlg.choice+(d==="up"||d==="left"?-1:1)+n)%n;renderDlg()}
  if(d!==curDir&&menu&&(d==="up"||d==="down"))menuMove(d==="up"?-1:1);
  if(d!==curDir&&d&&battle&&!dlg)battleMove(d);
  curDir=d;for(const k in held)held[k]=k===d;showLit(d);
}
// ---- keyboard: defaults, plus remaps chosen in Menu → Settings → Remap keys (stored on this device) ----
const DEF_KEYS={up:["ArrowUp","KeyW"],down:["ArrowDown","KeyS"],left:["ArrowLeft","KeyA"],right:["ArrowRight","KeyD"],A:["KeyJ","Enter","Space"],B:["KeyK","Escape"],X:["KeyU","KeyM"],Y:["KeyI","KeyE"],L:["KeyQ"],R:["KeyR"]};
const CONTROLS=[["up","Up"],["down","Down"],["left","Left"],["right","Right"],["A","A"],["B","B"],["X","X (map)"],["Y","Y (menu)"],["L","L (synth: switch / turn shape)"],["R","R (synth: aim / use)"]];
let keyRemap={};try{keyRemap=JSON.parse(localStorage.getItem("rpgstudio.keys")||"{}")||{}}catch(_){keyRemap={}}
let KEYS={},BKEYS={},remapWait=null;
function buildKeys(){KEYS={};BKEYS={};const put=(code,c)=>{for(const t of [KEYS,BKEYS])delete t[code];(c.length===1?BKEYS:KEYS)[code]=c};
  for(const [c] of CONTROLS)if(!keyRemap[c])for(const k of DEF_KEYS[c])put(k,c);
  for(const [c] of CONTROLS)if(keyRemap[c])put(keyRemap[c],c)}                 // a remapped key wins over any default
buildKeys();
const keysOf=c=>keyRemap[c]?[keyRemap[c]]:DEF_KEYS[c].filter(k=>(KEYS[k]||BKEYS[k])===c);
const keyName=k=>({ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→",Space:"Space",Enter:"Enter",Escape:"Esc",ShiftLeft:"Left Shift",ShiftRight:"Right Shift",ControlLeft:"Left Ctrl",ControlRight:"Right Ctrl",AltLeft:"Left Alt",AltRight:"Right Alt",Backspace:"Backspace",Tab:"Tab"}[k]||k.replace(/^Key/,"").replace(/^Digit/,"").replace(/^Numpad/,"Num "));
function setRemap(c,code){for(const k in keyRemap)if(keyRemap[k]===code&&k!==c)delete keyRemap[k];keyRemap[c]=code;
  try{localStorage.setItem("rpgstudio.keys",JSON.stringify(keyRemap))}catch(_){}buildKeys()}
function resetRemap(){keyRemap={};try{localStorage.removeItem("rpgstudio.keys")}catch(_){}buildKeys()}
const keyStack=[];
addEventListener("keydown",e=>{
  if(activeTab!=="play"||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(remapWait){e.preventDefault();if(e.repeat)return;const c=remapWait;remapWait=null;
    if(e.code&&!(e.code==="Escape"&&c!=="B")){setRemap(c,e.code);notify(`${(CONTROLS.find(x=>x[0]===c)||[0,c])[1]} → ${keyName(e.code)}`,1400)}if(menu)renderMenu();return}
  const d=KEYS[e.code];if(d){e.preventDefault();if(!keyStack.includes(d))keyStack.push(d);setDir(keyStack.at(-1))}
  const b=BKEYS[e.code];if(b){e.preventDefault();if(!e.repeat)press(b,true)}
});
addEventListener("keyup",e=>{
  const d=KEYS[e.code];if(d){const i=keyStack.indexOf(d);if(i>=0)keyStack.splice(i,1);setDir(keyStack.at(-1)||null)}
  const b=BKEYS[e.code];if(b)press(b,false);
});
const dpad=$("dpad"),lit=$("lit");let dpadId=null;
function dpadDir(e){const r=dpad.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
  if(Math.hypot(dx,dy)<r.width*.08)return null;return Math.abs(dx)>Math.abs(dy)?(dx>0?"right":"left"):(dy>0?"down":"up")}
dpad.addEventListener("pointerdown",e=>{e.preventDefault();if(menu&&mtop().id==="keys"){const d=dpadDir(e);if(d){remapWait=d;renderMenu()}return}dpadId=e.pointerId;dpad.setPointerCapture(e.pointerId);setDir(dpadDir(e))});
dpad.addEventListener("pointermove",e=>{if(e.pointerId===dpadId)setDir(dpadDir(e))});
const dEnd=e=>{if(e.pointerId===dpadId){dpadId=null;setDir(null)}};
dpad.addEventListener("pointerup",dEnd);dpad.addEventListener("pointercancel",dEnd);
function showLit(d){if(!d){lit.style.display="none";return}
  Object.assign(lit.style,{display:"block",left:d==="right"?"66.6%":d==="left"?"0":"33.3%",top:d==="down"?"66.6%":d==="up"?"0":"33.3%"})}
document.querySelectorAll(".abxy button,.shoulder button").forEach(el=>{
  el.addEventListener("pointerdown",e=>{e.preventDefault();if(menu&&mtop().id==="keys"){remapWait=el.dataset.b;renderMenu();return}el.setPointerCapture(e.pointerId);press(el.dataset.b,true)});
  ["pointerup","pointercancel"].forEach(t=>el.addEventListener(t,()=>press(el.dataset.b,false)));
});
$("tab-play").addEventListener("contextmenu",e=>e.preventDefault());

const toast=$("toast");let toastT;
function notify(msg,ms=1400){toast.textContent=msg;toast.classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>toast.classList.remove("show"),ms)}

function press(b,down){
  const el=document.querySelector(`.abxy [data-b="${b}"],.shoulder [data-b="${b}"]`);if(el)el.classList.toggle("on",down);
  if(!down)return;
  if(!$("prog").hidden){if(b==="B"||b==="A"){$("prog").hidden=true}return}
  if(menu){b==="A"?menuA():b==="B"?back():b==="Y"?closeMenu():0;return}
  if(dlg){b==="B"?dlgB():b==="A"?dlgA():0;return}
  if(battle){battleKey(b);return}
  if(scriptRunning)return;
  if(!mapOpen&&synthKey(b))return;
  if(b==="Y"&&!mapOpen){openMenu();return}
  if(b==="X"){setMap(!mapOpen);return}
  if(b==="B"&&mapOpen){setMap(false);return}
  if(mapOpen)return;
  if(b==="A")interact();
}

// ---- dialogue & cutscene scripts ----
let dlg=null,scriptRunning=false;const autoRan=new Set(),waiters=[],anim={};const emotes={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=fn=>new Promise(r=>waiters.push([fn,r]));
function showBox(who,text,pt=null){return new Promise(res=>{dlg={who,text,stage:"text",choice:0,res,pt};renderDlg()})}
function showChoice(text,opts,canCancel=true,who="",pt=null){return new Promise(res=>{dlg={who,text,stage:"choose",opts,choice:0,res,canCancel,pt};renderDlg()})}   // resolves to the chosen index, or null (B)
// ---- Speaking portraits: person.portraits / settings.game.playerPortraits = [{name, kind: sprite|anim, sprite, anim}] (first = default) ----
const portraitsOf=id=>id==="player"?settings().playerPortraits||[]:(C.things[id]&&C.things[id].portraits)||[];
function speakerId(s,ctx,shown){const src=s.portrait||"auto";if(src==="none")return null;
  if(src==="player")return "player";if(src==="self")return ctx.self||null;if(src!=="auto")return C.things[src]?src:null;
  if(s.speaker==="-")return null;const typed=fillText((s.speaker||"").trim(),ctx).toLowerCase();
  if(!typed)return ctx.self&&C.things[ctx.self]&&C.things[ctx.self].kind==="npc"?ctx.self:null;
  if(typed===(settings().playerName||"Hero").toLowerCase())return "player";
  if(ctx.self&&(C.things[ctx.self]?.name||"").toLowerCase()===typed)return ctx.self;
  for(const id in C.things){const t=C.things[id];if(t.kind==="npc"&&(t.name||"").toLowerCase()===typed)return id}return null}
function portraitFor(s,ctx){const id=speakerId(s,ctx);if(!id)return null;const L=portraitsOf(id).filter(p=>p&&(p.kind==="anim"?p.anim:p.sprite));if(!L.length)return null;
  const want=(s.expr||"").trim().toLowerCase(),e=want&&L.find(p=>(p.name||"").trim().toLowerCase()===want)||L[0];return {...e,t0:performance.now()}}
let ptRAF=0;
// The portrait stands on top of the text box at its left edge, as if the character is behind the box:
// its bottom edge is 25% of the box's width wide and touches the box's top. Transparent parts of the sprite show the map.
function drawPortrait(){cancelAnimationFrame(ptRAF);const cv=$("dlgPt");if(!dlg||!dlg.pt)return;
  const tick=()=>{if(!dlg||!dlg.pt||!cv.isConnected)return;const p=dlg.pt,dpr=devicePixelRatio||1;
    const sid=p.kind==="anim"?animFrameAt(C.anims[p.anim],performance.now()-p.t0):p.sprite,im=sid&&spriteImg[sid];
    if(im&&im.complete&&im.naturalWidth){const cw=Math.max(1,cv.parentElement.clientWidth*0.25+3),ch=cw*im.naturalHeight/im.naturalWidth;
      cv.style.height=ch+"px";const W=Math.round(cw*dpr),H=Math.round(ch*dpr);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
      const g=cv.getContext("2d");g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false;g.drawImage(im,0,0,W,H)}
    if(p.kind==="anim")ptRAF=requestAnimationFrame(tick);else if(!(im&&im.complete&&im.naturalWidth))setTimeout(()=>{if(dlg&&dlg.pt===p)tick()},250)};tick()}
function showAsk(text){return new Promise(res=>{dlg={who:"",text,stage:"ask",choice:0,res};renderDlg()})}
function renderDlg(){
  const box=$("dlg");if(!dlg){box.hidden=true;return}
  box.hidden=false;$("dlgWho").textContent=dlg.who||"";$("dlgTxt").textContent=dlg.text;
  box.classList.toggle("hasPt",!!dlg.pt);drawPortrait();
  const ask=$("dlgAsk");ask.hidden=dlg.stage==="text";$("dlgMore").hidden=dlg.stage!=="text";ask.classList.toggle("col",dlg.stage==="choose");
  if(dlg.stage==="choose")ask.innerHTML=dlg.opts.map((o,i)=>`<span data-ci="${i}" class="${dlg.choice===i?"on":""}">${esc(o)}</span>`).join("");
  else if(dlg.stage==="ask")ask.innerHTML=`<span class="${dlg.choice===0?"on":""}">Yes</span><span class="${dlg.choice===1?"on":""}">No</span>`;
}
function dlgA(){const d=dlg;dlg=null;renderDlg();d.res(d.stage==="ask"?d.choice===0:d.stage==="choose"?d.choice:true)}
$("dlgAsk").addEventListener("click",e=>{const o=e.target.closest("[data-ci]");if(o&&dlg&&dlg.stage==="choose"){e.stopPropagation();dlg.choice=+o.dataset.ci;dlgA()}});
function dlgB(){if(dlg.stage==="choose"){if(dlg.canCancel===false)return;const d=dlg;dlg=null;renderDlg();d.res(null);return}if(dlg.stage==="ask"){const d=dlg;dlg=null;renderDlg();d.res(false)}else dlgA()}
function closeDlg(){if(dlg){const d=dlg;dlg=null;d.res(false)}renderDlg()}
// who: "player" | "self" | a thing id
const whoId=(w,ctx)=>w==="player"?"player":w==="self"||!w?ctx.self:w;
function actorPos(id){if(id==="player")return {m:P.map,x:P.x,y:P.y};const t=C.things[id];if(!t)return null;if(S.pos[id])return S.pos[id];const [x,y]=thingXY(t);return {m:mapOf(t),x,y}}
const DIR4={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
function faceTo(id,dir){
  dir=dir||"down";let v=DIR4[dir];   // matches the editor's default
  if(dir==="toward"){const a=actorPos(id);if(!a)return;const dx=P.x-a.x,dy=P.y-a.y;v=Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)||1]}
  if(!v)return;if(id==="player")P.face=v;else S.face[id]=v;
}
function pullFollowers(target,from,spd){
  for(const id in S.ties){if(S.ties[id]!==target||!C.things[id])continue;const cur=actorPos(id);if(!cur)continue;
    if(cur.m!==from.m){S.pos[id]={...from};delete anim[id];pullFollowers(id,cur,spd);continue}
    if(cur.x===from.x&&cur.y===from.y)continue;
    const dx=Math.sign(from.x-cur.x),dy=Math.sign(from.y-cur.y);S.face[id]=dx?[dx,0]:[0,dy||1];
    anim[id]={m:from.m,fx:cur.x,fy:cur.y,tx:from.x,ty:from.y,t:0,spd};S.pos[id]={...from};
    pullFollowers(id,cur,spd)}
}
function warpFollowers(target,to){for(const id in S.ties)if(S.ties[id]===target&&C.things[id]){delete anim[id];S.pos[id]={...to};warpFollowers(id,to)}}
async function fade(to){$("fade").style.opacity=to;await sleep(380)}
async function runStep(s,ctx){
  switch(s.type){
    case "say":if(s.show==="top"){const lines=fillText(String(s.text||""),ctx).split("\n").filter(x=>x.trim());(async()=>{for(const l of lines){notify(l,2200);await sleep(2300)}})();return}
    {const sp=s.speaker==="-"?"":fillText((s.speaker||"").trim(),ctx)||ctx.speaker||"",pt=portraitFor(s,ctx);for(const box of fillText(String(s.text||""),ctx).split("\n").filter(x=>x.trim()))await showBox(sp,box,pt);return}
    case "group":return await runSteps(s.steps||[],ctx);   // a folder: just its steps, in order
    case "if":return await runSteps((allOK(s.when,ctx)?s.yes:s.no)||[],ctx);
    case "ask":{const yes=await showAsk(fillText(s.text||"",ctx));
      if(!Array.isArray(s.yes)&&!Array.isArray(s.no))return yes;          // old-style question: stop on No
      return await runSteps(yes?s.yes:s.no,ctx)}                          // branch, then carry on (unless it ended)
    case "choice":{const opts=(s.options||[]).filter(o=>o);if(!opts.length)return;const cancel=s.cancel===""||s.cancel==null?-1:+s.cancel;
      const sp=s.speaker==="-"?"":fillText((s.speaker||"").trim(),ctx)||ctx.speaker||"";
      let i=await showChoice(fillText(s.text||"",ctx),opts.map((o,k)=>fillText((o.label||"").trim(),ctx)||`Choice ${k+1}`),cancel>=0&&cancel<opts.length,sp,portraitFor(s,ctx));
      if(i==null)i=cancel;return await runSteps(opts[i]?.steps||[],ctx)}             // run that choice's branch, then carry on
    case "stop":return false;
    case "showGold":S.goldShown=true;renderGoldHud();return;
    case "hideGold":S.goldShown=false;renderGoldHud();return;
    case "gainGold":{const n=goldAmount(s,ctx);if(n){setGold(goldNow()+n);notify(`Got ${n} Gold`,1600)}return}
    case "loseGold":{const n=goldAmount(s,ctx);
      if(goldNow()<n&&s.short!=="zero"){const t=fillText((s.shortText??"You don't have enough Gold.").trim(),{...ctx,price:n});if(t)await showBox("",t);return false}   // can't afford it: stop here
      setGold(goldNow()-n);return}
    case "selectItem":{const k=s.kinds||{consumable:true,equipment:true},fromList=s.source==="list",list=fromList?(s.list||[]).filter((id,i,a)=>C.items[id]&&a.indexOf(id)===i):invList().filter(id=>{const it=C.items[id],kk=itemKind(it);return k[kk]&&(kk==="equipment"?ownedFree(id)>0:(S.items.get(id)||0)>0)});
      ctx.selItem=null;
      if(!list.length){const t=fillText((s.emptyText??"You don't have anything to choose.").trim(),ctx);if(t)await showBox("",t);return s.cancel==="go"?undefined:false}
      const price=id=>s.showPrice==="buy"||s.showPrice==="sale"?`  — ${itemPrice(id,s.showPrice)} Gold`:"";
      const i=await showChoice(fillText((s.text||"").trim(),ctx)||"Choose an item.",list.map(id=>{const n=fromList?0:itemKind(C.items[id])==="equipment"?ownedFree(id):S.items.get(id);return `${C.items[id].name||"?"}${n>1?"  ×"+n:""}${price(id)}`}));
      if(i==null)return s.cancel==="go"?undefined:false;                   // B: end the cutscene (or carry on with nothing selected)
      ctx.selItem=list[i];return}
    case "give":if(s.item==="__sel"){if(ctx.selItem)runActions([{...s,item:ctx.selItem}]);return}runActions([s]);return;
    case "take":if(s.item==="__sel"){if(ctx.selItem)runActions([{...s,item:ctx.selItem}]);return}runActions([s]);return;
    case "tie":{const id=whoId(s.who,ctx),to=whoId(s.to||"player",ctx);if(!id||id==="player"||!to||to===id)return;
      let t=to;while(t&&t!=="player"){if(t===id)return;t=S.ties[t]}       // no loops
      S.ties[id]=to;const p=actorPos(id);if(p)S.pos[id]=p;return}
    case "untie":{const id=whoId(s.who,ctx);if(id)delete S.ties[id];return}
    case "move":{const t=queueMove(s,ctx);if(!s.nowait)await t;return}
    case "face":return void await runFaces(s,ctx);   // several people, all at once or one by one
    case "emote":return void await runBubbles(s,ctx);                 // "Speech bubble" step (kept its old name in the data)
    case "charAnim":return void await runCharAnim(s,ctx);
    case "anim":return await runAnimStep(s,ctx);
    case "waitFor":return void await waitForMoves(s.who==="all"||!s.who?"all":whoId(s.who,ctx));
    case "wait":return void await sleep(clamp(+s.sec||0,0,10)*1000);
    case "fadeOut":return void await fade(1);
    case "fadeIn":return void await fade(0);
    case "join":{const id=whoId(s.who,ctx);if(id&&id!=="player"){const was=partyIds().includes(id);joinParty(id);if(!was&&partyIds().includes(id))notify(`${charDef(id)?.name||"?"} joined the party`,1600)}return}
    case "leave":{const id=whoId(s.who,ctx);if(id&&id!=="player"&&partyIds().includes(id)){leaveParty(id);notify(`${charDef(id)?.name||"?"} left the party`,1600)}return}
    case "warp":{if(isPlayerWarp(s)){runActions([s]);return}const id=whoId(s.who,ctx);if(id==="player"){runActions([{...s,who:"player"}]);return}if(id&&C.things[id])warpActor(id,s);return}
    case "affect":return await affectStep(s,ctx);
    case "battery":{const before=batteryNow();changeBattery(s.mode||"add",+s.amount||0);return}
    case "setTemp":case "setCharge":synthValStep(s,ctx);return;
    case "rack":{S.rackSize=clamp(Math.round(+s.size||0),0,synthCfg().rack.sizes.length-1);S.ver++;return}
    case "sample":{if(!sampleOf(s.sample))return;if(s.give===false){libRemove(s.sample);return}
      if(libAdd(s.sample)&&s.quiet!==true)await showBox("",`Recorded ${sampleName(s.sample)} into the Library.`);return}
    case "learn":case "forget":{const id=s.who==="self"?ctx.self:s.who||"player";if(!charDef(id)||!C.abilities[s.ability])return;
      const nm=charDef(id).name,an=abilName(s.ability);
      if(s.type==="learn"){if(learnAbility(id,s.ability)&&s.quiet!==true)await showBox("",`${nm} learned ${an}!`)}
      else if(forgetAbility(id,s.ability)&&s.quiet!==true)await showBox("",`${nm} forgot ${an}.`);
      S.ver++;return}
    case "imbue":{const id=s.who==="self"?ctx.self:s.who||"player";if(!charDef(id))return;const c=charSt(id);
      const iid=s.slot==="armour"?c.equip.armour:[c.equip.hand1,c.equip.hand2].find(i=>isWeapon(C.items[i]));
      if(!iid){if(s.quiet!==true)await showBox("",`${charDef(id).name} has no ${s.slot==="armour"?"armour":"weapon"} equipped.`);return}
      S.imbue=S.imbue||{};if(elemOK(s.element))S.imbue[iid]=s.element;else delete S.imbue[iid];S.ver++;
      if(s.quiet!==true)await showBox("",elemOK(s.element)?`${itemName(iid)} is now ${elemName(s.element)}.`:`${itemName(iid)} lost its imbued element.`);return}
    case "pan":return void await runPan(s,ctx);
    case "heal":healParty();notify("The party is fully healed",1400);return;
    case "battle":{const r=await runBattle(s,ctx);
      if(r==="stopped")return false;
      if(r==="win")return await runSteps(s.win||[],ctx);
      if(r==="lose"){if(s.loseMode==="continue")return await runSteps(s.lose||[],ctx);
        await showBox("","Game over.");until(()=>!scriptRunning).then(()=>setTimeout(restart,0));return false}
      return}
    default:if(ACT_TYPES.has(s.type))runActions([s]);
  }
}
const NOWAIT=new Set(["move","emote","face","fadeOut","fadeIn","pan","charAnim","anim"]);
async function runSteps(list,ctx){for(const s of list||[]){
  if(s.nowait&&NOWAIT.has(s.type)&&s.type!=="move"){runStep(s,ctx).catch(e=>console.error(e));continue}   // "Don't wait": start it, carry straight on (moves queue per person in runStep)
  if(await runStep(s,ctx)===false)return false}return true}
async function runScript(steps,ctx){
  if(scriptRunning||!steps||!steps.length)return;
  scriptRunning=true;setDir(null);keyStack.length=0;let res;
  try{res=await runSteps(steps,ctx);if(moveQ.player)await moveQ.player}            // the player's own moves always finish before control returns
  catch(e){console.error(e)}
  finally{scriptRunning=false;camReset();clearHeldAnims();if($("fade").style.opacity==="1")await fade(0);if(S.goldShown){S.goldShown=false;renderGoldHud()}renderProgress()}
  return res;
}
function pickUp(id,t){                                // item on the ground: add it silently, remember it's gone, then run its pages
  if(scriptRunning||S.gone.has(id))return;const pk=t.pickup||{},n=Math.max(1,Math.round(+pk.n||1));
  if(pk.kind==="gold")setGold(goldNow()+n);else if(C.items[pk.item])S.items.set(pk.item,(S.items.get(pk.item)||0)+n);
  S.gone.add(id);S.ver++;renderProgress();
  const page=pageFor(t);if(page)return runScript(pageSteps(page),{self:id,speaker:"",selItem:pk.kind==="gold"?null:pk.item||null,price:pk.kind==="gold"?n:0,amount:n});
}
function openPage(t,id,page){                         // run a thing's (or gate's) current page
  if(!page)return;const speaker=t&&t.kind==="npc"?t.name:"";
  if(moveQ[id]&&!scriptRunning){talkingTo=id;return runScript(pageSteps(page),{self:id,speaker}).finally(()=>{if(talkingTo===id)talkingTo=null})}   // a background walker stops to talk
  return runScript(pageSteps(page),{self:id,speaker});
}
// ---- interaction ----
function thingIdsAt(m,x,y){const out=[];for(const id of thingsAt.get(thKey(m,x,y))||[])if(!S.pos[id])out.push(id);for(const id of trigAt.get(thKey(m,x,y))||[])out.push(id);
  for(const id in S.pos){const p=S.pos[id];if(p.m===m&&p.x===x&&p.y===y)out.push(id)}return out}
function visibleThingsAt(x,y){return thingIdsAt(P.map,x,y).map(id=>[id,C.things[id]]).filter(([id,t])=>t&&thingVisible(t))}
function interact(){
  const fx=P.x+P.face[0],fy=P.y+P.face[1];
  const hit=visibleThingsAt(fx,fy).find(([id,t])=>t.kind==="npc"||t.kind==="object");
  if(hit){const [id,t]=hit;if(t.kind==="npc")S.face[id]=[-P.face[0],-P.face[1]];if(t.kind==="object"&&t.pickup)return pickUp(id,t);return openPage(t,id,pageFor(t))}
}
function canEnter(nx,ny,dx,dy){
  if(!walkIn(P.map,nx,ny))return false;
  const blocks=([id,t])=>isSolid(t)&&!S.ties[id];      // people following someone never block
  const from=owFrom(P.map,nx,ny);
  if(from&&!S.passed.has(P.map+"@"+nx+","+ny)){const mv=STEP[OPP[from]];if(dx!==mv[0]||dy!==mv[1])return false;
    for(const [x,y] of owStrip(P.map,nx,ny))S.passed.add(P.map+"@"+x+","+y)}
  if(visibleThingsAt(nx,ny).some(blocks))return false;
  return true;
}
function onArrive(x,y){
  statusWalkTick();
  for(const [id,t] of visibleThingsAt(x,y))if(t.kind==="step"){const p=pageFor(t);if(p){openPage(t,id,p);break}}
}
function checkAuto(){                                 // auto-run cutscenes for the player's current cell / room
  const pc2=P.map==="world"?fromWorld(P.x,P.y):null;
  for(const id in C.things){const t=C.things[id];if(t.kind!=="auto"||mapOf(t)!==P.map)continue;
    if(pc2&&(+t.c!==pc2.c||+t.r!==pc2.r))continue;if(!thingVisible(t))continue;
    const p=pageFor(t);if(!p)continue;const sig=id+"|"+t.pages.indexOf(p)+"|"+S.ver;if(autoRan.has(sig))continue;   // don't loop if nothing changed
    autoRan.add(sig);openPage(t,id,p);return}
}
const paused=()=>!!dlg||!!menu||!!battle||scriptRunning||mapOpen||activeTab!=="play"||!$("prog").hidden;
function tryStart(){
  if(paused())return false;
  const d=Object.keys(held).find(k=>held[k]);if(!d)return false;
  const [dx,dy]=DIRS[d];P.face=[dx,dy];if(synthAim)return false;
  const bl=blobAt(P.x+dx,P.y+dy);if(bl&&blobGrace<=0){blobBattle(bl);return false}
  if(!canEnter(P.x+dx,P.y+dy,dx,dy))return false;
  pullFollowers("player",{m:P.map,x:P.x,y:P.y},SPEED);
  P.fx=P.x;P.fy=P.y;P.tx=P.x+dx;P.ty=P.y+dy;P.t=0;P.moving=true;return true;
}
function update(dt){
  if(!paused()){updateBlobs(dt);updateIdle(dt);synthTick(dt)}
  {const now=performance.now();for(const id in anim){const a=anim[id];a.t+=dt*(a.spd||6);walkPh[id]=(walkPh[id]||0)+dt*(a.spd||6);lastStep[id]=now;if(a.t>=1)delete anim[id]}
   if(P.moving){walkPh.player=(walkPh.player||0)+dt*(P.scripted&&P.sspd||SPEED);lastStep.player=now}}   // NPC walking: scripted 6 tiles/s, followers match who they follow
  if(P.moving){P.t+=dt*(P.scripted&&P.sspd||SPEED);if(P.t>=1){P.x=P.tx;P.y=P.ty;P.moving=false;
      if(P.scripted){P.scripted=false;hud();if(P.jump){P.jump=0;onArrive(P.x,P.y)}}else{onArrive(P.x,P.y);const over=P.t-1;if(tryStart())P.t=over}}}
  else if(!paused())tryStart();
  for(let i=waiters.length-1;i>=0;i--)if(waiters[i][0]()){const r=waiters[i][1];waiters.splice(i,1);r()}
  if(!paused()&&!P.moving)checkAuto();
}

// ---- rendering ----
const cv=$("cv"),ctx=cv.getContext("2d"),screen=$("screen");
let W=0,H=0,dpr=1;
function resize(){dpr=1;const z=ART_TILE/screenTile();W=Math.round(GAME_W*z);H=Math.round(GAME_H*z);if(cv.width!==W)cv.width=W;if(cv.height!==H)cv.height=H;
  const sc=Math.min(screen.clientWidth/W,screen.clientHeight/H)||1;cv.style.width=Math.floor(W*sc)+"px";cv.style.height=Math.floor(H*sc)+"px"}
new ResizeObserver(resize).observe(screen);resize();
const shade=(hex,f)=>{const n=parseInt(hex.slice(1),16);return`rgb(${[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*f))})`};
const FLOOR={},WALLC={},LINE={};for(const k in COLORS){FLOOR[k]=COLORS[k];WALLC[k]=shade(COLORS[k],.5);LINE[k]=shade(COLORS[k],.88)}
function drawTileImg(sid,sx,sy,ts){                 // tile sprites fill the tile exactly
  const im=sid&&spriteImg[sid];if(!im||!im.complete||!im.naturalWidth)return false;ctx.imageSmoothingEnabled=false;ctx.drawImage(im,sx,sy,ts+.5,ts+.5);return true;
}
// ---- Facing & walking sprites: facing = {down:[ids], up:[ids], left:[ids], right:[ids], mirror:bool (left = right flipped), rate:frames per tile}
// Frame 1 of a direction = standing; frames 2+ = the walk cycle (1 frame only = no walk animation). Missing directions fall back to Down, then to the plain sprite.
const DIR_NAME=v=>!v?"down":v[1]<0?"up":v[1]>0?"down":v[0]<0?"left":"right";
const walkPh={},lastStep={};
function facingFrames(f,dir){if(!f)return null;let flip=false,fr=(f[dir]||[]).filter(Boolean);
  if(dir==="left"&&(f.mirror||!fr.length)&&(f.right||[]).filter(Boolean).length&&(f.mirror||!fr.length)){fr=f.right.filter(Boolean);flip=true}
  if(!fr.length&&dir!=="down"){fr=(f.down||[]).filter(Boolean);flip=false}return fr.length?{fr,flip}:null}
function drawFacing(f,id,face,sx,sy,ts,fallback){const d=facingFrames(f,DIR_NAME(face));
  if(!d)return drawSprite(fallback,sx,sy,ts);
  const moving=performance.now()-(lastStep[id]||0)<90,walk=d.fr.length>1?d.fr.slice(1):d.fr;
  const sid=moving?walk[Math.floor((walkPh[id]||0)*(+f.rate||2))%walk.length]:d.fr[0];
  return drawSprite(sid,sx,sy,ts,d.flip)||drawSprite(fallback,sx,sy,ts)}
function hasFacing(f){return !!f&&["down","up","left","right"].some(k=>(f[k]||[]).some(Boolean))}
// Pixel-true scale for a picture in a box `box` px wide: whole-number up (×2, ×3…) or down (½, ⅓…), so art keeps square pixels
// (a 17-px-wide sprite on 16-px tiles draws at its real 17 px, centred, instead of being squeezed to 16).
function pixScale(nw,box){const s=box/nw;return s>=1?Math.max(1,Math.round(s)):1/Math.max(1,Math.round(1/s))}
function drawLayerTile(ch,tx,ty,sx,sy,ts){const tt=ttByCode[ch];if(!tt)return;if(!drawTileImg(tileSpriteNow(tt,tx,ty),sx,sy,ts)){ctx.fillStyle=tt.color||"#888";ctx.fillRect(sx,sy,ts+.5,ts+.5)}}
function drawSprite(sid,sx,sy,ts,flip){
  const im=sid&&spriteImg[sid];if(!im||!im.complete||!im.naturalWidth)return false;
  const m=pixScale(im.naturalWidth,ts),dw=im.naturalWidth*m,dh=im.naturalHeight*m;
  const x=Math.round(sx)+Math.floor((ts-dw)/2),y=Math.round(sy+ts-dh);ctx.imageSmoothingEnabled=false;
  if(flip){ctx.save();ctx.translate(x+dw,y);ctx.scale(-1,1);ctx.drawImage(im,0,0,dw,dh);ctx.restore()}else ctx.drawImage(im,x,y,dw,dh);return true;
}
const bigSeen=new Set();
// objects: layer "auto" (default) = sorted with characters if it has collision, under all characters if not; or "below" | "sorted" | "above"
const drawLayer=t=>{if(t.kind!=="object")return 1;const l=t.layer||"auto";return l==="below"?0:l==="above"?2:l==="sorted"?1:(t.solid===false?0:1)};
const bigPic=t=>t.kind==="object"&&((+t.w||1)>1||(+t.h||1)>1)&&(objLook(t)==="sprite"||objLook(t)==="anim");
function drawThing(t,sx,sy,ts,id){
  if(animOn[id]&&drawAnimOn(id,sx,sy,ts))return;
  if(t.kind==="object"&&objLook(t)==="anim"){const a=C.anims&&C.anims[t.anim];const sid=a&&animFrameAt(a,clockMs());if(sid&&drawSpriteBox(sid,sx,sy,+t.w||1,+t.h||1,ts))return}
  if(bigPic(t)&&objLook(t)==="sprite"&&drawSpriteBox(t.sprite,sx,sy,+t.w||1,+t.h||1,ts))return;
  if(t.kind==="auto"||(t.kind==="step"&&(t.painted||(+t.w||1)>1||(+t.h||1)>1)))return;   // zones are invisible
  if(t.kind==="object"&&objLook(t)==="invisible")return;
  if(t.kind!=="object"&&hasFacing(t.facing)&&drawFacing(t.facing,id,S.face[id]||[0,1],sx,sy,ts,t.sprite))return;
  if((t.kind!=="object"||objLook(t)==="sprite")&&drawSprite(t.sprite,sx,sy,ts))return;
  const cx=sx+ts/2,cy=sy+ts/2;
  if(t.kind==="step"&&isDoor(t))return;              // doors: the painted tile shows; the trigger itself is invisible
  if(t.kind==="step"){const spent=!pageFor(t);
    ctx.fillStyle="#222";ctx.beginPath();ctx.arc(cx,cy,ts*.36,0,7);ctx.fill();
    ctx.fillStyle=spent?"#4cc46a":"#e0473c";ctx.beginPath();ctx.arc(cx,cy-(spent?0:ts*.04),ts*.26,0,7);ctx.fill();return}
  if(t.kind==="object"&&((+t.w||1)>1||(+t.h||1)>1)){drawGateTile(sx,sy,ts);return}
  if(t.kind==="object"){ctx.fillStyle="#8a6a3a";ctx.fillRect(sx+ts*.12,sy+ts*.18,ts*.76,ts*.7);ctx.strokeStyle="#3d2b12";ctx.lineWidth=2;ctx.strokeRect(sx+ts*.12,sy+ts*.18,ts*.76,ts*.7);return}
  const m=ts*.14;ctx.fillStyle=t.color||"#8a63d2";ctx.fillRect(sx+m,sy+m,ts-2*m,ts-2*m);ctx.strokeStyle="#1a1a1a";ctx.lineWidth=2;ctx.strokeRect(sx+m,sy+m,ts-2*m,ts-2*m);
  const [ex,ey]=S.face[id]||[0,1];ctx.fillStyle="#fff";
  ctx.fillRect(cx-ts*.17+ex*ts*.1,cy-ts*.1+ey*ts*.08,ts*.1,ts*.12);ctx.fillRect(cx+ts*.07+ex*ts*.1,cy-ts*.1+ey*ts*.08,ts*.1,ts*.12);
}
function drawGateTile(sx,sy,ts){
  ctx.fillStyle="#8e3b34";ctx.fillRect(sx,sy,ts+.5,ts+.5);ctx.strokeStyle="#4a1a16";ctx.lineWidth=Math.max(1.5,ts*.07);
  ctx.strokeRect(sx+1,sy+1,ts-2,ts-2);ctx.beginPath();ctx.moveTo(sx+ts*.2,sy+ts*.2);ctx.lineTo(sx+ts*.8,sy+ts*.8);ctx.moveTo(sx+ts*.8,sy+ts*.2);ctx.lineTo(sx+ts*.2,sy+ts*.8);ctx.stroke();
}
function drawOneWay(mv,sx,sy,ts,col){
  ctx.fillStyle=col||"#c9a23f";ctx.fillRect(sx,sy,ts+.5,ts+.5);ctx.strokeStyle="#5a4310";ctx.lineWidth=Math.max(2,ts*.1);ctx.lineCap="round";ctx.lineJoin="round";
  const [dx,dy]=mv,cx=sx+ts/2,cy=sy+ts/2,r=ts*.22;ctx.beginPath();
  ctx.moveTo(cx-dx*r+dy*r*1.2,cy-dy*r+dx*r*1.2);ctx.lineTo(cx+dx*r,cy+dy*r);ctx.lineTo(cx-dx*r-dy*r*1.2,cy-dy*r-dx*r*1.2);ctx.stroke();
}
function draw(){
  if(cv.width!==Math.round(GAME_W*ART_TILE/screenTile()))resize();
  const ts=ART_TILE,e=P.moving?P.t:1;
  const px=P.moving?P.fx+(P.tx-P.fx)*e:P.x,py=P.moving?P.fy+(P.ty-P.fy)*e:P.y;
  const room=P.map!=="world"&&C.rooms[P.map];let dcx=px+.5,dcy=py+.5;
  if(room){if(room.w*ts<=W)dcx=room.w/2;if(room.h*ts<=H)dcy=room.h/2}   // small rooms sit centred
  const cc=camCenter(dcx,dcy);let camX=cc.x-W/ts/2,camY=cc.y-H/ts/2;   // Pan Camera can follow someone or fix on tiles
  camX=Math.round(camX*ts)/ts;camY=Math.round(camY*ts)/ts;               // whole pixels, so the map doesn't shimmer when it scrolls
  ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle="#000";ctx.fillRect(0,0,W,H);
  const x0=Math.floor(camX),y0=Math.floor(camY),x1=Math.ceil(camX+W/ts),y1=Math.ceil(camY+H/ts);
  const later=[];
  for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
    const t=room?tileIn(P.map,tx,ty):tileAt(tx,ty);if(!t)continue;const [a,walk]=t,sx=(tx-camX)*ts,sy=(ty-camY)*ts;
    if(a==="room"){ctx.fillStyle=room.floor||"#c8b08a";ctx.fillRect(sx,sy,ts+.5,ts+.5);ctx.fillStyle="#0000001a";ctx.fillRect(sx,sy,ts+.5,1);ctx.fillRect(sx,sy,1,ts+.5)}
    else
    if(a.length>1&&ttByCode[a[2]].oneway&&STEP[ttByCode[a[2]].oneway]){const tt=ttByCode[a[2]];
      if(S.passed.has(P.map+"@"+tx+","+ty)){const b=room?["room",true]:tileAt(tx,ty,true);ctx.fillStyle=b[0]==="room"?(room.floor||"#c8b08a"):(b[1]?FLOOR[b[0]]:WALLC[b[0]]);ctx.fillRect(sx,sy,ts+.5,ts+.5)}
      else if(!drawTileImg(tileSpriteNow(tt,tx,ty),sx,sy,ts))drawOneWay(STEP[OPP[tt.oneway]],sx,sy,ts,tt.color);}
    else if(a.length>1){const tt=ttByCode[a[2]];if(!drawTileImg(tileSpriteNow(tt,tx,ty),sx,sy,ts)){ctx.fillStyle=tt.color||"#888";ctx.fillRect(sx,sy,ts+.5,ts+.5);
        if(walk){ctx.fillStyle="#0000001a";ctx.fillRect(sx,sy,ts+.5,1);ctx.fillRect(sx,sy,1,ts+.5)}}
      if(!walk)continue;}
    else if(walk){ctx.fillStyle=FLOOR[a];ctx.fillRect(sx,sy,ts+.5,ts+.5);ctx.fillStyle=LINE[a];ctx.fillRect(sx,sy,ts+.5,1);ctx.fillRect(sx,sy,1,ts+.5)}
    else{ctx.fillStyle=WALLC[a];ctx.fillRect(sx,sy,ts+.5,ts+.5);continue}
    const k=tkey(tx,ty);
    const ids=room?thingsAt.get(thKey(P.map,tx,ty)):thingsAt.get(k);
    if(ids)for(const id of ids){const th=C.things[id];if(!th||S.pos[id]||anim[id]||!thingVisible(th))continue;
      if(bigPic(th)){if(bigSeen.has(id))continue;bigSeen.add(id);const [ax,ay]=thingXY(th);later.push([th,(ax-camX)*ts,(ay-camY)*ts,id]);continue}
      later.push([th,sx,sy,id])}
    if(room)continue;
  }
  bigSeen.clear();
  // tile layer 2 (decoration): on the ground, under everyone
  for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){const ch=layerAt("deco",P.map,tx,ty);if(ch!==".")drawLayerTile(ch,tx,ty,(tx-camX)*ts,(ty-camY)*ts,ts)}
  const moved=new Set([...Object.keys(S.pos),...Object.keys(anim)]);
  for(const id of moved){const th=C.things[id];if(!th||!thingVisible(th))continue;const a=anim[id],p=a||S.pos[id];if(!p||p.m!==P.map)continue;
    const x=a?a.fx+(a.tx-a.fx)*a.t:p.x,y=a?a.fy+(a.ty-a.fy)*a.t:p.y;later.push([th,(x-camX)*ts,(y-camY)*ts,id])}
  // Depth: everyone is drawn in order of where their feet are (further down the screen = in front), so a tall
  // sprite one row south covers the lower half of someone standing behind it. Layers: objects "below" (default
  // without collision) go under every character; "above" go over everything; the rest are sorted with characters.
  const ppx=(px-camX)*ts,ppy=Math.round((py-camY)*ts-(P.jump&&P.moving?Math.sin(Math.PI*P.t)*ts*P.jump*2:0)),drawList=[];
  for(const [th,sx,sy,id] of later){const L=drawLayer(th),hh=bigPic(th)?(+th.h||1):1;
    drawList.push({L,k:sy+hh*ts,tie:S.ties[id]?0:1,o:th.kind==="object"?0:1,f:()=>withCharFx(id,sx,sy,ts,()=>drawThing(th,sx,sy,ts,id))})}
  drawList.push({L:1,k:ppy+ts,tie:2,o:1,f:()=>withCharFx("player",ppx,ppy,ts,()=>{const st=settings();if(animOn.player&&drawAnimOn("player",ppx,ppy,ts))return;if(!(hasFacing(st.playerFacing)?drawFacing(st.playerFacing,"player",P.face,ppx,ppy,ts,st.playerSprite):drawSprite(st.playerSprite,ppx,ppy,ts))){
    const m=ts*.12;ctx.fillStyle="#f4d03f";ctx.fillRect(ppx+m,ppy+m,ts-2*m,ts-2*m);ctx.strokeStyle="#1a1a1a";ctx.lineWidth=2;ctx.strokeRect(ppx+m,ppy+m,ts-2*m,ts-2*m);
    const [fx,fy]=P.face,n=ts*.16;ctx.fillStyle="#1a1a1a";ctx.fillRect(ppx+ts/2-n/2+fx*ts*.22,ppy+ts/2-n/2+fy*ts*.22,n,n);
  }})});
  // same row: objects first, then followers, then other people, then the player
  drawList.sort((a,b)=>a.L-b.L||a.k-b.k||a.o-b.o||a.tie-b.tie);
  let blobsDone=false;
  for(const d of drawList){if(!blobsDone&&d.L===2){drawBlobs(camX,camY,ts,performance.now());blobsDone=true}d.f()}
  if(!blobsDone)drawBlobs(camX,camY,ts,performance.now());
  // tile layer 3 (above player): branches, roofs, tops of doorframes
  for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){const ch=layerAt("over",P.map,tx,ty);if(ch!==".")drawLayerTile(ch,tx,ty,(tx-camX)*ts,(ty-camY)*ts,ts)}
  drawAnimFx(ts,camX,camY);
  drawSynthFx(ts,camX,camY);
  drawBubbles(ts,camX,camY,ppx,ppy);
}
let lastHud="";
function hud(force){
  if(P.map!=="world"){const rm=C.rooms[P.map]||{},s=`${P.map},${P.x},${P.y}`;if(s===lastHud&&!force)return;lastHud=s;
    $("hArea").textContent=rm.name||"Room";$("hKind").textContent=rm.loc?locName(rm.loc):"Indoors";$("hTile").textContent=`(${P.x+1}, ${P.y+1})`;
    if(lastMapShown!==P.map){lastMapShown=P.map;notify(rm.name||"Room",1500)}
    if(rm.loc&&!S.visited.has(rm.loc)){S.visited.add(rm.loc);S.ver++;renderProgress()}
    return}
  const {c,r,x,y}=fromWorld(P.x,P.y),s=`${c},${r},${x},${y}`;if(s===lastHud&&!force)return;lastHud=s;
  const loc=placeIdAt(P.x,P.y);
  if(lastMapShown!=="world"){lastMapShown="world";lastLoc=loc}
  $("hArea").textContent=`(${c}, ${r})`;$("hKind").textContent=loc?locName(loc):(TERRAIN[cellAt(c,r)]||"Outside");$("hTile").textContent=`(${x}, ${y})`;
  if(loc){if(loc!==lastLoc&&lastLoc!==undefined)notify(locName(loc),1800);if(!S.visited.has(loc)){S.visited.add(loc);S.ver++;renderProgress()}}
  lastLoc=loc;
}
let prev=performance.now();
function loop(now){const dt=Math.min(.05,(now-prev)/1000);prev=now;if(activeTab==="play"){update(dt);draw();hud()}requestAnimationFrame(loop)}

// ---- world map (X) ----
const wcv=$("wcv");
function setMap(open){
  mapOpen=open;$("wmap").hidden=!open;if(!open)return;
  const box=$("wbox"),aw=screen.clientWidth-24,ah=screen.clientHeight-90,w=Math.floor(Math.min(aw,ah*AW/AH));
  box.style.width=w+"px";box.style.height=Math.floor(w*AH/AW)+"px";
  {const dp=Math.min(devicePixelRatio||1,2);wcv.width=Math.round(w*dp);wcv.height=Math.round(w*AH/AW*dp);const g2=wcv.getContext("2d");g2.imageSmoothingEnabled=true;g2.imageSmoothingQuality="high";g2.drawImage(renderWorldImg(),0,0,wcv.width,wcv.height)}   // painted overview
  const wp=P.map==="world"?P:lastWorld;$("wmark").hidden=!wp;
  if(!wp){$("winfo").textContent=`Inside ${roomName(P.map)}`;return}
  $("wmark").style.left=(wp.x+.5)/TW*100+"%";$("wmark").style.top=(wp.y+.5)/TH*100+"%";
  const {c,r}=fromWorld(wp.x,wp.y);$("winfo").textContent=P.map==="world"?`You are here: ${placeIdAt(wp.x,wp.y)?locName(placeIdAt(wp.x,wp.y)):placeOf(c,r)} · area (${c}, ${r})`:`Inside ${roomName(P.map)} · ${placeOf(c,r)} (${c}, ${r})`;
  $("whint").textContent=canEdit?"Tap the map to jump there (editor) · X or B to close":"X or B to close";
}
$("wbox").addEventListener("click",e=>{
  if(!canEdit||scriptRunning)return;const r=$("wbox").getBoundingClientRect();
  const c=clamp(Math.floor((e.clientX-r.left)/r.width*AW)+1,1,AW),rr=clamp(Math.floor((e.clientY-r.top)/r.height*AH)+1,1,AH);
  if(!cellWalk(c,rr)){notify("That cell isn't walkable");return}
  const [x,y]=toWorld(c,rr,17,17);placePlayer(x,y,"world");setMap(false);
});

// ---- progress sheet (state for testing) ----
function renderProgress(){
  const el=$("prog");if(el.hidden)return;
  const flags=[...S.flags].sort(),items=[...S.items],vis=[...S.visited].map(locName).sort();
  el.innerHTML=`<h3>Progress (this play session)</h3>
  <div class="muted">Flags that are on</div><div class="chips">${flags.map(f=>`<span class="chip">${esc(f)}<button data-off="${esc(f)}" aria-label="Turn off">✕</button></span>`).join("")||'<span class="muted">None yet</span>'}</div>
  <div class="muted">Items</div><div class="chips">${items.map(([id,n])=>`<span class="chip">${esc(itemName(id))} ×${n}</span>`).join("")||'<span class="muted">None</span>'}</div>
  <div class="muted">Places visited</div><div class="chips">${vis.map(v=>`<span class="chip">${esc(v)}</span>`).join("")||'<span class="muted">None</span>'}</div>
  <div class="muted">Turn a flag on for testing</div>
  <div class="lrow"><input id="pfIn" list="flagList" placeholder="Flag name" style="flex:1;min-height:40px;border-radius:8px;border:1px solid var(--line);background:var(--panel);padding:0 10px;font-size:16px"><button class="btn" id="pfOn" type="button">Turn on</button></div>
  <button class="btn" id="pClose" type="button">Close</button>`;
}
$("prog").addEventListener("click",e=>{
  const off=e.target.closest("[data-off]");if(off){S.flags.delete(off.dataset.off);renderProgress();return}
  if(e.target.id==="pfOn"){const v=$("pfIn").value.trim();if(v){S.flags.add(v);renderProgress()}return}
  if(e.target.id==="pClose")$("prog").hidden=true;
});
$("tProg").addEventListener("click",()=>{const el=$("prog");el.hidden=!el.hidden;renderProgress()});
$("tReset").addEventListener("click",restart);
$("tAdd").addEventListener("click",()=>{
  const fx=P.x+P.face[0],fy=P.y+P.face[1];if(!walkIn(P.map,fx,fy)){notify("Face an open tile first");return}
  const p=P.map==="world"?fromWorld(fx,fy):{c:1,r:1,x:fx+1,y:fy+1};
  openEditorDraft("things",null,{name:"New person",kind:"npc",map:P.map,c:p.c,r:p.r,x:p.x,y:p.y,sprite:"",appearsWhen:[],pages:[{when:[],steps:[{type:"say",speaker:"",text:"Hello!"}]}],order:Date.now()});
});
function goTo(c,r,x,y){            // jump the player next to a spot and switch to Play
  if(scriptRunning)return;
  let [wx,wy]=toWorld(c,r,x??17,y??17);
  const cand=[[0,1],[0,-1],[1,0],[-1,0],[0,0]];
  for(const [dx,dy] of cand)if(walkable(wx+dx,wy+dy)&&!visibleThingsAt(wx+dx,wy+dy).some(([,t])=>isSolid(t))){wx+=dx;wy+=dy;P.face=[-dx||0,-dy||1];break}
  placePlayer(wx,wy,"world");setTab("play");
}
function goToRoom(id,x,y){if(scriptRunning)return;                              // jump into a room next to a spot
  const rm=C.rooms[id];if(!rm)return;let px=(x??Math.ceil(rm.w/2))-1,py=(y??Math.ceil(rm.h/2))-1;
  for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0],[0,0]])if(walkIn(id,px+dx,py+dy)&&!(thingsAt.get(thKey(id,px+dx,py+dy))||[]).some(t=>C.things[t]&&isSolid(C.things[t])&&thingVisible(C.things[t]))){px+=dx;py+=dy;P.face=[-dx||0,-dy||1];break}
  placePlayer(px,py,id);setTab("play");
}

// ---- tabs ----
function setTab(t){
  activeTab=t;document.querySelectorAll(".tabs [data-tab]").forEach(b=>b.classList.toggle("on",b.dataset.tab===t));
  document.querySelectorAll(".tab").forEach(s=>s.classList.toggle("on",s.id==="tab-"+t));
  if(t!=="play"){setDir(null);keyStack.length=0}
  if(t==="edit")renderEditor();if(t==="map")renderMapContent();if(t==="paint")renderPaint();if(t==="pixelart")paOpen();
  if(t==="play")resize();
}
document.querySelectorAll(".tabs [data-tab]").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
