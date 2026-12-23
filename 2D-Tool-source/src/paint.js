
// ======================= Paint tab: one pan-and-zoom canvas over the whole overworld (or a room) =======================
// Works like Pixel Tiler, with tile types where Pixel Tiler has colours. Tile layers: Ground ("tiles"), Decoration ("deco"), Above player ("over");
// overlay layers: Spawn zones, Triggers, Places.
let pLayer="tiles",placeBrush="",trigBrush="",pmap="world",ptool="pen",prevTool="pen",brush="A",psize=1,stroke=null,rectPrev=null,panDrag=null,pinch=null;
const undoStack=[],redoStack=[];
const ZOOMS=[.5,1,1.5,2,3,4,6,8,12,16,24,32];let pz=8;            // pixels per tile (below 3, the overworld is drawn from one-pixel-per-tile pictures)
let vx=0,vy=0,VW=320,VH=360,pInit=false,pHover=null,pSel=null,pFloat=null,pClip=null,pCur=null,returnTool=null,stampId="",palId="all";
worldChanged.push(()=>{clearCellPics();pInit=false;if(pmap==="world"&&activeTab==="paint")renderPaint()});
const pcv=$("pcv"),pctx=pcv.getContext("2d"),pwrap=$("pwrap");
const DEF=".";
const TILE_LAYERS=["tiles","deco","over"];
const isTileLayer=l=>TILE_LAYERS.includes(l);
const pts=()=>ZOOMS[pz];
const pDims=()=>pmap==="world"?[TW,TH]:[C.rooms[pmap]?.w||1,C.rooms[pmap]?.h||1];
const baseKeyOf=(x,y)=>pmap==="world"?ck(Math.floor(x/SUB)+1,Math.floor(y/SUB)+1):"room:"+pmap;
const keyIn=(layer,x,y)=>(LAYERS[layer]?LAYERS[layer].pre:"")+baseKeyOf(x,y);
const keyOf=(x,y)=>keyIn(pLayer,x,y);
const strFor=key=>{const lk=layerOfKey(key);if(lk)return layerStr(lk[0],key.slice(lk[1].pre.length));return strForBase(key)};
const strForBase=key=>key.startsWith("room:")?roomStr(key.slice(5)):(()=>{const [c,r]=key.split(",").map(Number);return paintOf(c,r)||emptyCell()})();
const idxOf=(x,y)=>pmap==="world"?(y%SUB)*SUB+(x%SUB):y*pDims()[0]+x;
const chIn=(layer,x,y)=>strFor(keyIn(layer,x,y))[idxOf(x,y)];
const charAt=(x,y)=>chIn(pLayer,x,y);
const tHere=(x,y)=>pmap==="world"?tileAt0(x,y):tileIn(pmap,x,y);   // painted ground (tileAt0 = with paint, without Decoration blocking)
const inB=(x,y)=>{const [w,h]=pDims();return x>=0&&y>=0&&x<w&&y<h};
function clampView(){const [w,h]=pDims(),t=pts(),hw=VW/t/2,hh=VH/t/2;vx=clamp(vx,-hw,w-hw);vy=clamp(vy,-hh,h-hh);
  if(w*t<=VW)vx=(w-VW/t)/2;if(h*t<=VH)vy=(h-VH/t)/2}   // the whole map fits: keep it centred
function centerOn(x,y){vx=x-VW/pts()/2;vy=y-VH/pts()/2;clampView()}
function viewCenter(){return [vx+VW/pts()/2,vy+VH/pts()/2]}
function openPaintAt(c,r){pmap="world";pInit=true;sizePaint();centerOn((c-1)*SUB+SUB/2,(r-1)*SUB+SUB/2);if(activeTab!=="paint")setTab("paint");else renderPaint()}
function openPaintRoom(id){pmap=id;pInit=true;sizePaint();const rm=C.rooms[id];if(rm){pz=Math.max(pz,9);centerOn(rm.w/2,rm.h/2)}if(activeTab!=="paint")setTab("paint");else renderPaint()}
const LAYER_NAMES={tiles:"Ground",deco:"Decoration",over:"Above player",spawn:"Spawn zones",trig:"Triggers",place:"Places"};
function renderPaint(){
  if(pmap!=="world"&&!C.rooms[pmap])pmap="world";
  sizePaint();
  if(!pInit){pInit=true;if(P.map===pmap||pmap==="world"&&P.map==="world")centerOn(P.x,P.y);else{const [w,h]=pDims();centerOn(w/2,h/2)}}
  $("pMap").innerHTML=`<option value="world">Overworld</option>`+byOrder("rooms").map(id=>`<option value="${esc(id)}" ${id===pmap?"selected":""}>${esc(C.rooms[id].name||"Room")}</option>`).join("");
  document.querySelectorAll("#tab-paint [data-tool]").forEach(b=>{b.classList.toggle("on",b.dataset.tool===ptool);b.hidden=(b.dataset.tool==="stamp"||b.dataset.tool==="select")&&!isTileLayer(pLayer)});
  $("pSize").textContent=psize+"×"+psize;$("pSize").hidden=ptool!=="pen";{const b=document.querySelector('#tab-paint [data-tool="erase"]'),on=erasing();b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)}
  $("pUndo").disabled=!undoStack.length;$("pRedo").disabled=!redoStack.length;$("pZo").disabled=pz===0;$("pZi").disabled=pz===ZOOMS.length-1;
  $("pPick").hidden=pmap!=="world";
  document.querySelectorAll("[data-layer]").forEach(b=>b.classList.toggle("on",b.dataset.layer===pLayer));
  $("pMsg").textContent=!canEdit?"Read-only: you can look, but only editors can paint.":pLayer==="trig"?"Pick a trigger below (or “+ New trigger”) and paint where it should fire. Each trigger is its own brush, so triggers can touch and stay separate, and one trigger can be in several pieces. Give it pages and steps in Edit → People & things (Manage).":
    pLayer==="place"?(pmap!=="world"?"Rooms belong to a place through the room's own settings (Edit → Rooms → Part of place), so places are only painted on the overworld.":"Pick a place below and paint where it is. A tile belongs to at most one place. Stepping onto a place's tile counts as visiting it.")
    :pLayer==="spawn"?"Paint where blobs can appear. Each connected patch is one zone — set its monsters in Edit → Spawn zones (Manage). Fill covers the matching tiles under it within one cell."
    :pLayer==="deco"?"Decoration: drawn on top of the ground, under characters — flowers, rocks, signs, furniture. A tile type that's a wall blocks the tile it's painted on. Erase shows the ground again."
    :pLayer==="over"?"Above player: drawn over the player and everyone else — tree tops, roofs, the tops of doorframes. It never blocks. Shown see-through while you paint other layers."
    :pmap!=="world"?"Ground: unpainted room tiles are plain floor; outside the room is solid.":"Ground: any cell can be painted — painting floor onto off-road terrain makes it walkable. Fill stays inside one cell.";
  $("pHint").textContent="Right-click picks · Shift = select · 1–0 = palette · B E F I S P R H = tools · Ctrl+Z / Y undo/redo · Ctrl+C X V · scroll pans, Ctrl+scroll or pinch zooms";
  renderPalette();renderSelBar();renderStampBar();drawPaint();
}
// ---------------- palette (tile types) ----------------
const allTypes=()=>Object.values(C.tiletypes).sort((a,b)=>(a.order??0)-(b.order??0)||String(a.code).localeCompare(b.code));
function palCodes(){if(palId!=="all"&&C.ppal&&C.ppal[palId])return (C.ppal[palId].codes||[]).filter(c=>ttByCode[c]);return allTypes().map(t=>t.code)}
const ttSwatch=t=>{const s=tileSpriteStill(t)&&C.sprites[tileSpriteStill(t)];return s?`background-image:url('${blobURL(s.assetId)}')`:`background:${esc(t.color||"#888")}`};
function renderPalette(){
  $("pPalHead").firstChild.textContent={spawn:"Spawn zones ",trig:"Floor triggers ",place:"Places "}[pLayer]||"Tile types ";
  const ERASE=(lbl)=>`<button type="button" data-brush="." class="${brush==="."?"on":""}"><span class="sw2" style="background:linear-gradient(135deg,#6a6a6a 50%,#353535 50%)"></span>${lbl}<small>erase</small></button>`;
  $("pPalBar").hidden=!isTileLayer(pLayer);
  if(pLayer==="trig"){const ids=byOrder("things").filter(id=>isPaintedTrig(C.things[id])&&C.things[id].code&&mapOf(C.things[id])===pmap);
    if(!trigBrush||!ids.some(id=>C.things[id].code===trigBrush))trigBrush=ids.length?C.things[ids.at(-1)].code:"";
    $("pPal").innerHTML=ids.map(id=>{const T=C.things[id],n=trigInfo[id]?.tiles.length||0;return `<button type="button" data-trig="${esc(T.code)}" class="${trigBrush===T.code?"on":""}"><span class="sw2" style="background:${trigColor(T.code)}"></span>${esc(T.name||"(unnamed)")}<small>${n?n+" tile"+(n>1?"s":""):"not painted"}</small></button>`}).join("")+(canEdit?`<button type="button" data-act="newtrig"><span class="sw2" style="background:#333;display:grid;place-items:center;font-weight:800">+</span>New trigger<small>add</small></button>`:"");return}
  if(pLayer==="place"){const ids=byOrder("locations").filter(id=>C.locations[id].code);if(!placeBrush||!placeByCode[placeBrush])placeBrush=ids.length?C.locations[ids[0]].code:"";
    $("pPal").innerHTML=ids.map(id=>{const L=C.locations[id];return `<button type="button" data-place="${esc(L.code)}" class="${placeBrush===L.code?"on":""}"><span class="sw2" style="background:${esc(placeColor(id))}"></span>${esc(L.name||"(unnamed)")}<small>${(placeInfo[id]?.n||0).toLocaleString()} tiles</small></button>`}).join("")+(canEdit?`<button type="button" data-act="newplace"><span class="sw2" style="background:#333;display:grid;place-items:center;font-weight:800">+</span>New place<small>add</small></button>`:"");return}
  if(pLayer==="spawn"){$("pPal").innerHTML=`<button type="button" class="on"><span class="sw2" style="background:#ff3d6e"></span>Spawn zone<small>paint · Erase removes</small></button>`;return}
  // tile layers: the quick bar (current palette, keys 1–0) + the full list
  const codes=palCodes(),ARW={N:"↓",S:"↑",E:"←",W:"→"},pals=byOrder("ppal");
  $("pPalSel").innerHTML=`<option value="all">All tile types</option>`+pals.map(id=>`<option value="${esc(id)}" ${id===palId?"selected":""}>${esc(C.ppal[id].name||"Palette")}</option>`).join("");$("pPalSel").value=palId;
  $("pPalEdit").hidden=$("pPalDel").hidden=palId==="all"||!canEdit;$("pPalNew").hidden=!canEdit;
  $("pQuick").innerHTML=codes.map((c,i)=>{const t=ttByCode[c];return `<button type="button" class="qsw${brush===c?" on":""}" data-brush="${esc(c)}" title="${esc(t.name||"?")}${i<10?" (key "+((i+1)%10)+")":""}" style="${ttSwatch(t)}">${i<10?`<i>${(i+1)%10}</i>`:""}</button>`}).join("")+
    (palId!=="all"&&canEdit?`<button type="button" class="qsw add" data-act="paladd" title="Add the selected tile to this palette">+</button>`:"");
  $("pPal").innerHTML=ERASE(pLayer==="tiles"?"Default":"Nothing")+
    allTypes().map(t=>`<button type="button" data-brush="${esc(t.code)}" class="${brush===t.code?"on":""}"><span class="sw2" style="${ttSwatch(t)};display:grid;place-items:center;font-weight:700;color:#3a2a05">${STEP[t.oneway]?ARW[t.oneway]:""}</span>${esc(t.name||"?")}<small>${STEP[t.oneway]?"one-way":t.solid?"wall":"floor"}</small></button>`).join("");
}
function sizePaint(){
  const w=Math.max(240,pwrap.clientWidth||320),h=Math.round(Math.min(innerHeight*.58,w*1.15));
  if(w===VW&&h===VH&&pcv.width)return;VW=w;VH=h;
  const d=Math.min(devicePixelRatio||1,2);pcv.style.width=VW+"px";pcv.style.height=VH+"px";pcv.width=Math.round(VW*d);pcv.height=Math.round(VH*d);pctx.setTransform(d,0,0,d,0,0);
}
const PWALL={};for(const k in COLORS)PWALL[k]=shade(COLORS[k],.5);
// Zoomed far out: overlay layers drawn from a one-pixel-per-tile picture built from the painted cells (fast), rebuilt when anything changes
let ovImg={},ovDirty=true;onChange.push(()=>{ovDirty=true});
function overlayImg(layer){if(ovDirty){ovImg={};ovDirty=false}if(ovImg[layer])return ovImg[layer];
  const cv=document.createElement("canvas");cv.width=TW;cv.height=TH;const g=cv.getContext("2d"),img=g.createImageData(TW,TH),d=img.data,cols={};
  const col=ch=>cols[ch]||(cols[ch]=layer==="spawn"?[255,61,110,112]:layer==="trig"?[...hexRGB(trigByCode[ch]?trigColor(ch):"#888888"),140]:layer==="deco"||layer==="over"?(ttByCode[ch]?[...hexRGB(ttByCode[ch].color),255]:null):placeByCode[ch]?[...hexRGB(placeColor(placeByCode[ch])),136]:null);
  for(const key of layerKeys(layer)){const [c,r]=key.split(",").map(Number),t=layerStr(layer,key),ox=(c-1)*SUB,oy=(r-1)*SUB;
    for(let i=0;i<t.length;i++){const ch=t[i];if(ch===".")continue;const k=col(ch);if(!k)continue;const x=ox+i%SUB,y=oy+Math.floor(i/SUB);if(x>=TW||y>=TH)continue;const j=(y*TW+x)*4;d[j]=k[0];d[j+1]=k[1];d[j+2]=k[2];d[j+3]=k[3]}}
  g.putImageData(img,0,0);return ovImg[layer]=cv}
function ovPoke(L,x,y,ch){const cv=ovImg[L];if(!cv||pmap!=="world"||x<0||y<0||x>=TW||y>=TH)return;const g=cv.getContext("2d");g.clearRect(x,y,1,1);if(ch===".")return;
  const col=L==="spawn"?"rgba(255,61,110,.44)":L==="trig"?(trigByCode[ch]?trigColor(ch):"#888888")+"8c":L==="deco"||L==="over"?(ttByCode[ch]?ttByCode[ch].color:null):placeByCode[ch]?placeColor(placeByCode[ch])+"88":null;
  if(col){g.fillStyle=col;g.fillRect(x,y,1,1)}}
function drawTT(g,ch,px,py,t){const tt=ttByCode[ch];if(!tt)return;const im=tileSpriteStill(tt)&&spriteImg[tileSpriteStill(tt)];
  if(im&&im.complete&&im.naturalWidth){g.imageSmoothingEnabled=false;g.drawImage(im,px,py,t+.5,t+.5)}else{g.fillStyle=tt.color||"#888";g.fillRect(px,py,t+.5,t+.5)}}
function drawGroundTile(g,x,y,px,py,t,rm){const tl=tHere(x,y);if(!tl)return;const [a,walk]=tl;
  if(a==="room"){g.fillStyle=rm&&rm.floor||"#c8b08a";g.fillRect(px,py,t+.5,t+.5)}
  else if(a.length>1){const tt=ttByCode[a[2]];drawTT(g,a[2],px,py,t);
    if(tt&&STEP[tt.oneway]&&t>=8){const [dx,dy]=STEP[OPP[tt.oneway]],cx=px+t/2,cy=py+t/2,r=t*.22;g.strokeStyle="#5a4310";g.lineWidth=Math.max(1.5,t*.1);g.beginPath();
      g.moveTo(cx-dx*r+dy*r*1.2,cy-dy*r+dx*r*1.2);g.lineTo(cx+dx*r,cy+dy*r);g.lineTo(cx-dx*r-dy*r*1.2,cy-dy*r-dx*r*1.2);g.stroke()}}
  else{g.fillStyle=walk?COLORS[a]:PWALL[a];g.fillRect(px,py,t+.5,t+.5)}}
// ---- cell picture cache: one small canvas per overworld cell, per tile layer, per zoom; reused until the cell's painted data changes ----
const cellPics=new Map();let cellPicSig="",cellPicPartial=false,picBudgetEnd=0;
function tileLookSig(){return Object.values(C.tiletypes).map(t=>[t.code,t.color,tileSpriteStill(t),C.sprites[tileSpriteStill(t)]?.assetId,t.oneway].join(":")).join("|")}
function clearCellPics(){cellPics.clear()}
function cellPic(L,c,r,q){
  const base=ck(c+1,r+1),src=L==="tiles"?paintOf(c+1,r+1):layerStr(L,base);
  if(L!=="tiles"&&src===emptyCell())return null;
  const key=L+"|"+q+"|"+base;let e=cellPics.get(key);
  if(e&&e.src===src&&!e.partial){cellPics.delete(key);cellPics.set(key,e);return e.cv}   // most recently used goes last
  if(performance.now()>picBudgetEnd){cellPicPartial=true;     // out of time this frame: show a stand-in now, the real picture on a following frame
    for(const z of [16,12,8,6,4,3,2,1]){const f=cellPics.get(L+"|"+z+"|"+base);if(f&&f.src===src)return f.cv}
    return L==="tiles"?"world":null}
  const cv=e?e.cv:document.createElement("canvas");cv.width=cv.height=SUB*q;const g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);
  let partial=false;const ox=c*SUB,oy=r*SUB,chk=ch=>{const tt=ttByCode[ch],sid=tt&&tileSpriteStill(tt),im=sid&&spriteImg[sid];if(im&&!im.complete)partial=true};
  if(L==="tiles"){for(let j=0;j<SUB;j++)for(let i=0;i<SUB;i++){const tl=tHere(ox+i,oy+j);if(tl&&tl[0].length>1)chk(tl[0][2]);drawGroundTile(g,ox+i,oy+j,i*q,j*q,q,null)}}
  else for(let k=0;k<src.length;k++){const ch=src[k];if(ch===".")continue;chk(ch);drawTT(g,ch,(k%SUB)*q,Math.floor(k/SUB)*q,q)}
  if(partial)cellPicPartial=true;
  cellPics.delete(key);cellPics.set(key,{cv,src,partial});
  if(cellPics.size>700)for(const k of cellPics.keys()){cellPics.delete(k);if(cellPics.size<=600)break}
  return cv}
let drawQ=0;
function drawPaint(){if(!drawQ)drawQ=requestAnimationFrame(()=>{drawQ=0;drawPaintNow()})}
function drawPaintNow(){cellPicPartial=false;picBudgetEnd=performance.now()+28;{const sg=tileLookSig();if(sg!==cellPicSig){cellPicSig=sg;clearCellPics()}}
  const g=pctx,t=pts(),room=pmap!=="world",rm=C.rooms[pmap],[W2,H2]=pDims();
  g.fillStyle="#0b0d10";g.fillRect(0,0,VW,VH);
  const x0=Math.max(0,Math.floor(vx)),y0=Math.max(0,Math.floor(vy)),x1=Math.min(W2-1,Math.ceil(vx+VW/t)),y1=Math.min(H2-1,Math.ceil(vy+VH/t));
  const sx=x=>(x-vx)*t,sy=y=>(y-vy)*t,far=!room&&t<3;
  const ovDraw=(L,a=1)=>{g.globalAlpha=a;g.imageSmoothingEnabled=t<1;g.drawImage(overlayImg(L),x0,y0,x1-x0+1,y1-y0+1,sx(x0),sy(y0),(x1-x0+1)*t,(y1-y0+1)*t);g.globalAlpha=1};
  if(far){g.imageSmoothingEnabled=t<1;g.drawImage(renderWorldImg(),x0,y0,x1-x0+1,y1-y0+1,sx(x0),sy(y0),(x1-x0+1)*t,(y1-y0+1)*t)}
  const ground=pLayer==="tiles",alphaOf=L=>L==="over"&&pLayer!=="over"?.55:ground&&L==="deco"?.85:1;
  if(!far&&!room&&t<=16){                                   // overworld at middle zooms: cached pictures of whole cells (redrawn only when that cell changes)
    const q=Math.max(1,Math.ceil(t)),c0=Math.floor(x0/SUB),c1=Math.floor(x1/SUB),r0=Math.floor(y0/SUB),r1=Math.floor(y1/SUB);
    for(const L of ["tiles","deco","over"]){g.globalAlpha=alphaOf(L);g.imageSmoothingEnabled=false;
      const cx=(c0+c1)/2,cy=(r0+r1)/2,order=[];for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)order.push([c,r]);
      order.sort((a,b)=>Math.hypot(a[0]-cx,a[1]-cy)-Math.hypot(b[0]-cx,b[1]-cy));        // the middle of the view gets its real pictures first
      for(const [c,r] of order){const im=cellPic(L,c,r,q);if(!im)continue;
        const X=Math.round(sx(c*SUB)),Y=Math.round(sy(r*SUB)),w=Math.round(sx((c+1)*SUB))-X,h=Math.round(sy((r+1)*SUB))-Y;
        if(im==="world")g.drawImage(renderWorldImg(),c*SUB,r*SUB,SUB,SUB,X,Y,w,h);else g.drawImage(im,X,Y,w,h)}}
    g.globalAlpha=1;if(cellPicPartial)setTimeout(drawPaint,cellPicPartial===true&&performance.now()>picBudgetEnd?0:250)}
  else{
  if(!far)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)drawGroundTile(g,x,y,sx(x),sy(y),t,rm);
  // tile layers 2 and 3 (the one being painted is solid; Above player is see-through otherwise)
  for(const L of ["deco","over"]){const a=alphaOf(L);
    if(far){ovDraw(L,a);continue}g.globalAlpha=a;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const ch=chIn(L,x,y);if(ch!==".")drawTT(g,ch,sx(x),sy(y),t)}g.globalAlpha=1}
  }
  const lbl=(text,X,Y,col)=>{g.font="700 12px system-ui,sans-serif";g.textBaseline="top";g.fillStyle="#000c";g.fillRect(X-2,Y-1,g.measureText(text).width+4,15);g.fillStyle=col;g.fillText(text,X,Y)};
  if(pLayer==="trig"&&far){ovDraw("trig");for(const z of trigLinks().regions)if(z.map===pmap&&z.maxX>=x0&&z.minX<=x1&&z.maxY>=y0&&z.minY<=y1)lbl(C.things[z.doc]?.name||"?",Math.max(sx(z.minX),2),Math.max(sy(z.minY),2)+16,"#fff")}
  else if(pLayer==="trig"){g.globalAlpha=.55;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const ch=layerAt("trig",pmap,x,y);if(ch===".")continue;g.fillStyle=trigByCode[ch]?trigColor(ch):"#888";g.fillRect(sx(x),sy(y),t+.5,t+.5)}g.globalAlpha=1;
    if(t>=6){g.strokeStyle="#000a";g.lineWidth=1.5;g.beginPath();for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const ch=layerAt("trig",pmap,x,y);if(ch===".")continue;
        if(layerAt("trig",pmap,x+1,y)!==ch){g.moveTo(sx(x+1),sy(y));g.lineTo(sx(x+1),sy(y+1))}if(layerAt("trig",pmap,x-1,y)!==ch){g.moveTo(sx(x),sy(y));g.lineTo(sx(x),sy(y+1))}
        if(layerAt("trig",pmap,x,y+1)!==ch){g.moveTo(sx(x),sy(y+1));g.lineTo(sx(x+1),sy(y+1))}if(layerAt("trig",pmap,x,y-1)!==ch){g.moveTo(sx(x),sy(y));g.lineTo(sx(x+1),sy(y))}}g.stroke()}
    for(const z of trigLinks().regions)if(z.map===pmap&&z.maxX>=x0&&z.minX<=x1&&z.maxY>=y0&&z.minY<=y1)lbl(C.things[z.doc]?.name||"?",Math.max(sx(z.minX),2),Math.max(sy(z.minY),2)+16,"#fff")}
  if(pLayer==="place"&&far){ovDraw("place");for(const id in placeInfo){const P2=placeInfo[id];if(P2.maxX<x0||P2.minX>x1||P2.maxY<y0||P2.minY>y1)continue;lbl(C.locations[id].name||"?",Math.max(sx(P2.minX),2),Math.max(sy(P2.minY),2)+16,"#fff")}}
  else if(pLayer==="place"&&!room){const col={};for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const ch=layerAt("place","world",x,y);if(ch==="."||!placeByCode[ch])continue;g.fillStyle=(col[ch]=col[ch]||placeColor(placeByCode[ch]))+"88";g.fillRect(sx(x),sy(y),t+.5,t+.5)}
    for(const id in placeInfo){const P2=placeInfo[id];if(P2.maxX<x0||P2.minX>x1||P2.maxY<y0||P2.minY>y1)continue;lbl(C.locations[id].name||"?",Math.max(sx(P2.minX),2),Math.max(sy(P2.minY),2)+16,"#fff")}}
  if(pLayer==="spawn"){g.fillStyle="#ff3d6e70";
    if(far)ovDraw("spawn");else for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(spawnAt(pmap,x,y)){g.fillRect(sx(x),sy(y),t+.5,t+.5)}
    for(const z of computeZones().regions)if(z.map===pmap&&z.maxX>=x0&&z.minX<=x1&&z.maxY>=y0&&z.minY<=y1)lbl(zoneName(z)+(z.doc?"":" — not set up"),Math.max(sx(z.minX),2),Math.max(sy(z.minY),2)+16,z.doc?"#ffb3c6":"#ffd54a")}
  if(t>=8){g.strokeStyle="#00000026";g.lineWidth=1;g.beginPath();
    for(let x=x0;x<=x1+1;x++){g.moveTo(Math.round(sx(x))+.5,sy(y0));g.lineTo(Math.round(sx(x))+.5,sy(y1+1))}
    for(let y=y0;y<=y1+1;y++){g.moveTo(sx(x0),Math.round(sy(y))+.5);g.lineTo(sx(x1+1),Math.round(sy(y))+.5)}g.stroke()}
  if(!room){                                           // cell borders + labels
    g.strokeStyle="#000000a0";g.lineWidth=SUB*t<24?1:2;g.beginPath();
    for(let c=Math.floor(x0/SUB);c<=Math.ceil((x1+1)/SUB);c++){const X=Math.round(sx(c*SUB));g.moveTo(X,sy(y0));g.lineTo(X,sy(y1+1))}
    for(let r=Math.floor(y0/SUB);r<=Math.ceil((y1+1)/SUB);r++){const Y=Math.round(sy(r*SUB));g.moveTo(sx(x0),Y);g.lineTo(sx(x1+1),Y)}g.stroke();
    g.font="600 11px system-ui,sans-serif";g.textBaseline="top";
    for(let r=Math.floor(y0/SUB);r<=Math.floor(y1/SUB);r++)for(let c=Math.floor(x0/SUB);c<=Math.floor(x1/SUB);c++){
      if(SUB*t<60||sx((c+1)*SUB)<70||sy((r+1)*SUB)<22)continue;
      const l=`(${c+1}, ${r+1})`,X=Math.max(sx(c*SUB),0)+4,Y=Math.max(sy(r*SUB),0)+4;g.fillStyle="#000a";g.fillRect(X-2,Y-1,g.measureText(l).width+4,14);g.fillStyle="#fff";g.fillText(l,X,Y)}
  }
  // things on this map
  for(const id in C.things){const th=C.things[id];if(mapOf(th)!==pmap||th.kind==="auto")continue;const bx=thingBox(th,id);if(!bx)continue;const [tx,ty,w,h]=bx;
    if(tx+w<x0||ty+h<y0||tx>x1+1||ty>y1+1)continue;
    if(isPaintedTrig(th)&&pLayer==="trig")continue;
    if(w>1||h>1||isPaintedTrig(th)){g.setLineDash(th.kind==="step"?[5,3]:[]);g.strokeStyle=th.kind==="step"?"#e0473c":"#3d0f0a";g.lineWidth=2;
      if(th.kind==="object"){g.fillStyle="#a8382c99";g.fillRect(sx(tx),sy(ty),w*t,h*t)}g.strokeRect(sx(tx)+1,sy(ty)+1,w*t-2,h*t-2);g.setLineDash([]);continue}
    const cx=sx(tx)+t/2,cy=sy(ty)+t/2,rr=Math.max(3,t*.38);
    g.fillStyle=th.kind==="step"?"#e0473c":th.kind==="object"?"#8a6a3a":"#8a63d2";g.beginPath();g.arc(cx,cy,rr,0,7);g.fill();g.strokeStyle="#fff";g.lineWidth=Math.max(1,t*.08);g.stroke();
    if(isDoor(th)&&t>=8){g.fillStyle="#fff";g.font=`700 ${Math.max(8,t*.5)}px system-ui`;g.textAlign="center";g.textBaseline="middle";g.fillText("D",cx,cy+1);g.textAlign="start"}}
  if(P.map===pmap){const X=sx(P.x),Y=sy(P.y);g.fillStyle="#f4d03f";g.fillRect(X+t*.15,Y+t*.15,t*.7,t*.7);g.strokeStyle="#111";g.lineWidth=1.5;g.strokeRect(X+t*.15,Y+t*.15,t*.7,t*.7)}
  // floating selection / stamp preview
  if(pFloat){const F=pFloat;g.globalAlpha=.9;for(const L of TILE_LAYERS){const d=F.data[L];if(!d)continue;for(let j=0;j<F.h;j++)for(let i=0;i<F.w;i++){const ch=d[j*F.w+i];if(ch&&ch!==".")drawTT(g,ch,sx(F.x+i),sy(F.y+j),t)}}g.globalAlpha=1}
  const sr=selRect();
  if(sr){const X=sx(sr.x),Y=sy(sr.y),w=sr.w*t,h=sr.h*t;g.lineWidth=2;g.strokeStyle="#000";g.strokeRect(X,Y,w,h);g.setLineDash([5,5]);g.strokeStyle="#fff";g.strokeRect(X,Y,w,h);g.setLineDash([]);
    if(pFloat&&!pFloat.stamp){g.fillStyle="rgba(90,176,255,.12)";g.fillRect(X,Y,w,h)}}
  if(rectPrev){const [a,b]=rectPrev,xa=Math.min(a.x,b.x),ya=Math.min(a.y,b.y),xb=Math.max(a.x,b.x),yb=Math.max(a.y,b.y);
    if(erasing()){g.fillStyle="#ff6b6040";g.fillRect(sx(xa),sy(ya),(xb-xa+1)*t,(yb-ya+1)*t)}
    g.strokeStyle=erasing()?"#ff6b60":"#f4d03f";g.lineWidth=2;g.setLineDash([4,3]);g.strokeRect(sx(xa)+1,sy(ya)+1,(xb-xa+1)*t-2,(yb-ya+1)*t-2);g.setLineDash([])}
  if(pHover&&!pFloat&&ptool==="pen"&&psize>1){const o=Math.floor((psize-1)/2);g.strokeStyle=erasing()?"#ff6b60":"#ffffffaa";g.lineWidth=1;g.strokeRect(sx(pHover.x-o)+.5,sy(pHover.y-o)+.5,psize*t-1,psize*t-1)}
  if(pCur){g.lineWidth=3;g.strokeStyle="#000";g.strokeRect(sx(pCur.x)-1.5,sy(pCur.y)-1.5,t+3,t+3);g.lineWidth=1.5;g.strokeStyle="#fff";g.strokeRect(sx(pCur.x)-1.5,sy(pCur.y)-1.5,t+3,t+3)}
  const [cx,cy]=viewCenter();
  if(room){$("pTitle").textContent="";$("pSub").textContent=`${rm.w} × ${rm.h} room`}
  else{const c=clamp(Math.floor(cx/SUB)+1,1,AW),r=clamp(Math.floor(cy/SUB)+1,1,AH);$("pTitle").textContent=`(${c}, ${r})`;$("pSub").textContent=placeOf(c,r)}
}
// ---------------- editing: every change goes through setCells, inside an edit (one undo step) ----------------
let edit=null;
function beginEdit(){if(!edit)edit={before:new Map(),map:pmap,layer:pLayer}}
function endEdit(){const e=edit;edit=null;if(!e)return;const changes=[...e.before].filter(([k,b])=>strFor(k)!==b);
  if(changes.length){undoStack.push({map:e.map,layer:e.layer,changes});if(undoStack.length>100)undoStack.shift();redoStack.length=0;changes.forEach(([k])=>queuePaintSave(k))}
  afterPaint(changes);return changes.length}
function afterPaint(changes){const ks=changes.map(c=>c[0]);if(ks.some(k=>k.startsWith(LAYERS.trig.pre))){syncTrigAnchors();renderPalette()}if(ks.some(k=>k.startsWith(LAYERS.place.pre)))renderPalette();renderUndo()}
function renderUndo(){$("pUndo").disabled=!undoStack.length;$("pRedo").disabled=!redoStack.length}
function setCells(items){                                  // items: {x, y, ch, layer?}
  const work={};let changed=false;const lays=new Set();
  for(const it of items){const {x,y,ch}=it,L=it.layer||pLayer;if(!inB(x,y))continue;const k=keyIn(L,x,y);
    if(!work[k]){work[k]=strFor(k).split("");if(edit&&!edit.before.has(k))edit.before.set(k,work[k].join(""))}
    const i=idxOf(x,y);if(work[k][i]!==ch){work[k][i]=ch;changed=true}lays.add(L)}
  for(const k in work)paintLocal[k]=work[k].join("");if(changed)for(const it of items)ovPoke(it.layer||pLayer,it.x,it.y,it.ch);
  for(const L of lays)if(L!=="tiles")layerChanged(L);
  return changed}
const setTiles=(list,ch)=>setCells(list.map(p=>({x:p.x,y:p.y,ch})));
function lineTiles(a,b){const out=[];let x=a.x,y=a.y;const dx=Math.abs(b.x-x),dy=-Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1;let err=dx+dy;
  for(;;){out.push({x,y});if(x===b.x&&y===b.y)break;const e2=2*err;if(e2>=dy){err+=dy;x+=sx}if(e2<=dx){err+=dx;y+=sy}}return out}
const square=p=>{if(psize<2)return [p];const o=Math.floor((psize-1)/2),out=[];for(let j=0;j<psize;j++)for(let i=0;i<psize;i++)out.push({x:p.x-o+i,y:p.y-o+j});return out};
function identity(x,y){const bc=strForBase(baseKeyOf(x,y))[idxOf(x,y)],base=bc!==DEF?bc:"."+(tHere(x,y)?.[1]?1:0);return pLayer!=="tiles"?charAt(x,y)+"|"+base:base}
function flood(t,ch){                                   // fill stays inside one cell (or the room)
  const bx=pmap==="world"?Math.floor(t.x/SUB)*SUB:0,by=pmap==="world"?Math.floor(t.y/SUB)*SUB:0,[w,h]=pmap==="world"?[SUB,SUB]:pDims();
  const identity_=erasing()?(x,y)=>charAt(x,y):identity;            // erasing: clear the connected patch of the same painted thing, whatever is under it
  if(erasing()&&charAt(t.x,t.y)===DEF)return false;
  const id=identity_(t.x,t.y),seen=new Set(),out=[],q=[t];
  while(q.length){const p=q.pop(),k=p.x+","+p.y;if(seen.has(k))continue;seen.add(k);if(p.x<bx||p.y<by||p.x>=bx+w||p.y>=by+h||identity_(p.x,p.y)!==id)continue;out.push(p);
    for(const [dx,dy] of Object.values(STEP))q.push({x:p.x+dx,y:p.y+dy})}
  return setTiles(out,ch);
}
// Erase is a switch that works together with Pen, Rectangle and Fill
let perase=false;const ERASERS=["pen","rect","fill"],erasing=()=>perase&&ERASERS.includes(ptool);
function toggleErase(on){if(!ERASERS.includes(ptool)){setTool("pen");perase=true}else perase=on==null?!perase:on;renderPaint()}
const curBrush=()=>erasing()?DEF:pLayer==="spawn"?"1":pLayer==="trig"?trigBrush:pLayer==="place"?placeBrush:brush;
function canPaintHere(){
  if(pLayer==="trig"&&!erasing()&&ptool!=="pick"&&(!trigBrush||!trigByCode[trigBrush])){status("Make a trigger first: “+ New trigger”",true);return false}
  if(pLayer==="place"&&(pmap!=="world"||!placeBrush&&!erasing())){if(pmap==="world")status("Make a place first: “+ New place”",true);return false}
  return true}
function pickAt(t){if(!inB(t.x,t.y))return false;const ch=charAt(t.x,t.y);perase=false;
  if(isTileLayer(pLayer)){brush=ch===DEF?DEF:ch;status(ch===DEF?"Picked: nothing (erase)":"Picked: "+(ttByCode[ch]?.name||ch))}
  else if(pLayer==="place"&&placeByCode[ch])placeBrush=ch;else if(pLayer==="trig"&&trigByCode[ch])trigBrush=ch;
  renderPalette();return true}
// ---------------- selection (tile layers): lift → move / flip / rotate → commit; cut, copy, paste, save as stamp ----------------
const selRect=()=>pFloat&&!pFloat.stamp?{x:pFloat.x,y:pFloat.y,w:pFloat.w,h:pFloat.h}:pSel;
const normR=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x)+1,h:Math.abs(b.y-a.y)+1});
function grab(r,layers){const data={};for(const L of layers){const d=[];for(let j=0;j<r.h;j++)for(let i=0;i<r.w;i++)d.push(inB(r.x+i,r.y+j)?chIn(L,r.x+i,r.y+j):".");data[L]=d}return data}
function lift(){if(!pSel||!isTileLayer(pLayer))return false;const r=pSel;beginEdit();const data=grab(r,[pLayer]);
  const cl=[];for(let j=0;j<r.h;j++)for(let i=0;i<r.w;i++)cl.push({x:r.x+i,y:r.y+j,ch:DEF});setCells(cl);pFloat={...r,data};pSel=null;return true}
function commitFloat(){const F=pFloat;if(!F)return;pFloat=null;if(F.stamp)return;
  const items=[];for(const L in F.data){const d=F.data[L];for(let j=0;j<F.h;j++)for(let i=0;i<F.w;i++){const ch=d[j*F.w+i];if(ch!==DEF)items.push({x:F.x+i,y:F.y+j,ch,layer:L})}}
  beginEdit();setCells(items);endEdit();pSel={x:F.x,y:F.y,w:F.w,h:F.h}}
function settle(){commitFloat();pSel=null;renderSelBar();drawPaint()}
function ensureFloat(){if(pFloat)return true;if(pSel)return lift();status("Select an area first",true);return false}
function xform(kind){if(!ensureFloat())return;const F=pFloat,w=F.w,h=F.h,swap=kind==="rl"||kind==="rr";
  for(const L in F.data){const d=F.data[L],n=[];
    for(let j=0;j<(swap?w:h);j++)for(let i=0;i<(swap?h:w);i++){let si,sj;
      if(kind==="fh"){si=w-1-i;sj=j}else if(kind==="fv"){si=i;sj=h-1-j}else if(kind==="rr"){si=j;sj=h-1-i}else{si=w-1-j;sj=i}
      n.push(d[sj*w+si])}F.data[L]=n}
  if(swap){F.x+=Math.floor((w-h)/2);F.y+=Math.floor((h-w)/2);F.w=h;F.h=w}renderSelBar();drawPaint()}
function selCopyData(){if(pFloat&&!pFloat.stamp)return {w:pFloat.w,h:pFloat.h,x:pFloat.x,y:pFloat.y,data:structuredClone(pFloat.data)};if(!pSel){status("Select an area first",true);return null}
  return {...pSel,data:grab(pSel,[pLayer])}}
function doCopy(){const c=selCopyData();if(!c)return;pClip={...c,layer:pLayer};status(`Copied ${c.w}×${c.h}`);renderSelBar()}
function delSel(){if(pFloat&&!pFloat.stamp){pFloat=null;endEdit();pSel=null;drawPaint();renderSelBar();return}
  if(!pSel)return;beginEdit();const cl=[];for(let j=0;j<pSel.h;j++)for(let i=0;i<pSel.w;i++)cl.push({x:pSel.x+i,y:pSel.y+j,ch:DEF});setCells(cl);endEdit();drawPaint()}
function doCut(){const c=selCopyData();if(!c)return;pClip={...c,layer:pLayer};delSel();status(`Cut ${c.w}×${c.h}`);renderSelBar()}
function doPaste(){if(!pClip){status("Nothing copied yet",true);return}if(!isTileLayer(pLayer)){pLayer=pClip.layer||"tiles"}
  if(ptool!=="select"){returnTool=ptool;ptool="select"}commitFloat();pSel=null;
  const [cx,cy]=viewCenter(),onScreen=pClip.x>=vx&&pClip.y>=vy&&pClip.x+pClip.w<=vx+VW/pts()&&pClip.y+pClip.h<=vy+VH/pts();
  const data={};for(const L in pClip.data)data[pLayer===pClip.layer||Object.keys(pClip.data).length>1?L:pLayer]=pClip.data[L].slice();
  beginEdit();pFloat={x:onScreen?pClip.x:Math.floor(cx-pClip.w/2),y:onScreen?pClip.y:Math.floor(cy-pClip.h/2),w:pClip.w,h:pClip.h,data};
  renderPaint();status("Pasted — drag it into place, then Done")}
async function saveStamp(){const r=selRect();if(!r){status("Select an area first",true);return}
  if(!canEdit||!db){status("Saving stamps needs edit access",true);return}
  const data=pFloat&&!pFloat.stamp?(()=>{const d=grab(r,TILE_LAYERS);d[pLayer]=pFloat.data[pLayer].slice();return d})():grab(r,TILE_LAYERS);
  for(const L of TILE_LAYERS)if(data[L].every(c=>c===DEF))delete data[L];
  if(!Object.keys(data).length){status("That area is empty",true);return}
  const name=await askText("Name for this stamp (it keeps all three tile layers in the area)",`Stamp ${Object.keys(C.pstamps||{}).length+1}`);if(name==null)return;
  const id=uid("st"),doc={name:name.trim()||"Stamp",w:r.w,h:r.h,data:Object.fromEntries(Object.entries(data).map(([L,d])=>[L,d.join("")])),order:Date.now()};
  C.pstamps=C.pstamps||{};C.pstamps[id]=doc;stampId=id;try{await db.collection("pstamps").doc(id).set(doc);status(`Saved the stamp “${doc.name}” — find it under Stamp`)}catch(e){status("Couldn't save the stamp",true)}renderStampBar()}
function renderSelBar(){
  if(returnTool&&ptool==="select"&&!pSel&&!pFloat&&!stroke){const t=returnTool;returnTool=null;ptool=t;renderPaint();return}
  const bar=$("pSelBar"),on=ptool==="select"&&isTileLayer(pLayer);bar.hidden=!on;if(!on)return;const has=!!(pFloat&&!pFloat.stamp||pSel);
  bar.querySelectorAll("[data-sel]").forEach(b=>b.disabled=b.dataset.sel!=="paste"&&!has||b.dataset.sel==="paste"&&!pClip)}
function stampThumb(S,px){const c=document.createElement("canvas"),s=Math.max(1,Math.floor(px/Math.max(S.w,S.h)));c.width=S.w*s;c.height=S.h*s;const g=c.getContext("2d");
  for(const L of TILE_LAYERS){const d=S.data[L];if(!d)continue;for(let j=0;j<S.h;j++)for(let i=0;i<S.w;i++){const ch=d[j*S.w+i];if(ch&&ch!==".")drawTT(g,ch,i*s,j*s,s)}}return c}
function renderStampBar(){const bar=$("pStampBar"),on=ptool==="stamp"&&isTileLayer(pLayer);bar.hidden=!on;if(!on)return;const ids=byOrder("pstamps");
  if(!ids.length){bar.innerHTML=`<span class="muted">No stamps yet. Use Select, then “Save stamp”.</span>`;return}
  if(!ids.includes(stampId))stampId=ids.at(-1);
  bar.innerHTML=ids.map(id=>`<button type="button" class="stt${id===stampId?" on":""}" data-stamp="${esc(id)}" title="${esc(C.pstamps[id].name)} (${C.pstamps[id].w}×${C.pstamps[id].h}) — right-click or long-press to delete"></button>`).join("")+`<span class="muted" style="font-size:12px">Tap the map to place · drag to aim</span>`;
  bar.querySelectorAll("[data-stamp]").forEach(b=>b.append(stampThumb(C.pstamps[b.dataset.stamp],40)))}
const stampData=S=>Object.fromEntries(Object.entries(S.data).map(([L,d])=>[L,[...d]]));
async function delStamp(id){const S=C.pstamps&&C.pstamps[id];if(!S||!canEdit)return;if(!(await askConfirm(`Delete the stamp “${S.name}”?`,"Delete")))return;delete C.pstamps[id];try{await db.collection("pstamps").doc(id).delete()}catch(e){}renderStampBar()}
// ---------------- palettes ----------------
async function palNew(){const name=await askText("Name for the new tile palette (e.g. Forest, Town)","New palette");if(name==null)return;const id=uid("pp"),doc={name:name.trim()||"Palette",codes:brush&&brush!==DEF?[brush]:[],order:Date.now()};
  C.ppal=C.ppal||{};C.ppal[id]=doc;palId=id;renderPalette();try{await db.collection("ppal").doc(id).set(doc)}catch(e){status("Couldn't save the palette",true)}}
async function palSave(){const d=C.ppal&&C.ppal[palId];if(!d)return;try{await db.collection("ppal").doc(palId).set(d)}catch(e){status("Couldn't save the palette",true)}}
async function palAdd(){const d=C.ppal&&C.ppal[palId];if(!d)return;if(!brush||brush===DEF||!ttByCode[brush]){status("Pick a tile type first (in the list below)",true);return}if(d.codes.includes(brush)){status("Already in this palette");return}d.codes.push(brush);renderPalette();palSave()}
async function palRemove(code){const d=C.ppal&&C.ppal[palId];if(!d)return;if(!(await askConfirm(`Remove “${ttByCode[code]?.name||code}” from ${d.name}?`,"Remove")))return;d.codes=d.codes.filter(c=>c!==code);renderPalette();palSave()}
async function palRename(){const d=C.ppal&&C.ppal[palId];if(!d)return;const n=await askText("Rename the palette",d.name);if(n==null)return;d.name=n.trim()||d.name;renderPalette();palSave()}
async function palDelete(){const d=C.ppal&&C.ppal[palId];if(!d)return;if(!(await askConfirm(`Delete the palette “${d.name}”? (The tile types stay.)`,"Delete")))return;delete C.ppal[palId];const id=palId;palId="all";renderPalette();try{await db.collection("ppal").doc(id).delete()}catch(e){}}
// ---------------- tools ----------------
function setTool(t){returnTool=null;if(t!==ptool){if(pFloat||pSel){commitFloat();pSel=null;endEdit()}}if(t!=="pick")prevTool=t;else if(ptool!=="pick")prevTool=ptool;ptool=t;pCur=pCur&&t==="hand"?null:pCur;renderPaint()}
function tileFromEvent(e){const r=pcv.getBoundingClientRect(),t=pts();return {x:Math.floor(vx+(e.clientX-r.left)/t),y:Math.floor(vy+(e.clientY-r.top)/t)}}
const ptrs=new Map();
pcv.addEventListener("contextmenu",e=>e.preventDefault());
pcv.addEventListener("pointerdown",e=>{
  e.preventDefault();try{pcv.setPointerCapture(e.pointerId)}catch(_){}
  if(pCur){pCur=null}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2){if(stroke){cancelStroke()}const [a,b]=[...ptrs.values()];pinch={d0:Math.hypot(a.x-b.x,a.y-b.y)||1,z0:pz,c:viewCenter()};panDrag=null;return}
  if(ptrs.size>2||pinch)return;
  if(ptool==="hand"||!canEdit||e.button===1){panDrag={x:e.clientX,y:e.clientY,vx,vy};return}
  const t=tileFromEvent(e);
  if(e.button===2){pickAt(t);return}
  if(!inB(t.x,t.y)&&!["select","stamp"].includes(ptool))return;
  if(ptool==="pick"){if(pickAt(t))setTool(prevTool==="pick"?"pen":prevTool);return}
  if(!canPaintHere())return;
  if(ptool==="select"){const r=selRect();
    if(r&&t.x>=r.x&&t.y>=r.y&&t.x<r.x+r.w&&t.y<r.y+r.h){if(!pFloat&&!lift())return;stroke={type:"fmove",sx:t.x,sy:t.y,ox:pFloat.x,oy:pFloat.y};return}
    commitFloat();stroke={type:"srect",a:t,moved:false};pSel=normR(t,t);renderSelBar();drawPaint();return}
  if(ptool==="stamp"){const S=C.pstamps&&C.pstamps[stampId];if(!S){status("No stamp yet — use Select, then “Save stamp”",true);return}
    pFloat={stamp:true,x:t.x-(S.w>>1),y:t.y-(S.h>>1),w:S.w,h:S.h,data:stampData(S)};stroke={type:"stamp"};drawPaint();return}
  beginEdit();stroke={type:"paint",start:t,last:t};
  if(ptool==="pen")setTiles(square(t),curBrush());
  else if(ptool==="fill")flood(t,curBrush());
  else if(ptool==="rect")rectPrev=[t,t];
  drawPaint();
});
pcv.addEventListener("pointermove",e=>{
  if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&ptrs.size>=2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),want=ZOOMS[pinch.z0]*d/pinch.d0;
    let best=0;ZOOMS.forEach((z,i)=>{if(Math.abs(Math.log(z/want))<Math.abs(Math.log(ZOOMS[best]/want)))best=i});if(best!==pz){pz=best;centerOn(...pinch.c);renderPaint()}return}
  if(panDrag){const t=pts();vx=panDrag.vx-(e.clientX-panDrag.x)/t;vy=panDrag.vy-(e.clientY-panDrag.y)/t;clampView();drawPaint();return}
  const t=tileFromEvent(e);pHover=t;
  if(inB(t.x,t.y))$("pHover").textContent=pmap==="world"?`Cell (${Math.floor(t.x/SUB)+1}, ${Math.floor(t.y/SUB)+1}) · tile (${t.x%SUB+1}, ${t.y%SUB+1})`:`Tile (${t.x+1}, ${t.y+1})`;
  if(!stroke){if(psize>1&&ptool==="pen")drawPaint();return}
  if(stroke.type==="paint"){if(ptool==="pen"){setTiles(lineTiles(stroke.last,t).flatMap(square),curBrush());stroke.last=t;drawPaint()}else if(ptool==="rect"){rectPrev=[stroke.start,t];drawPaint()}}
  else if(stroke.type==="fmove"){pFloat.x=stroke.ox+t.x-stroke.sx;pFloat.y=stroke.oy+t.y-stroke.sy;drawPaint()}
  else if(stroke.type==="srect"){if(t.x!==stroke.a.x||t.y!==stroke.a.y)stroke.moved=true;pSel=normR(stroke.a,t);renderSelBar();drawPaint()}
  else if(stroke.type==="stamp"){pFloat.x=t.x-(pFloat.w>>1);pFloat.y=t.y-(pFloat.h>>1);drawPaint()}
});
function cancelStroke(){const s=stroke;stroke=null;if(!s)return;if(s.type==="paint"){const e=edit;edit=null;if(e)for(const [k,b] of e.before)paintLocal[k]=b;rectPrev=null;TILE_LAYERS.concat(["spawn","trig","place"]).forEach(L=>L!=="tiles"&&layerChanged(L))}
  else if(s.type==="stamp")pFloat=null;else if(s.type==="srect")pSel=null;drawPaint()}
const endStroke=e=>{
  if(e&&ptrs.has(e.pointerId))ptrs.delete(e.pointerId);
  if(pinch){if(ptrs.size<2)pinch=null;return}
  if(panDrag){panDrag=null;return}
  const s=stroke;stroke=null;if(!s)return;
  if(s.type==="paint"){if(ptool==="rect"&&rectPrev){const [a,b]=rectPrev,list=[];for(let y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++)list.push({x,y});setTiles(list,curBrush());rectPrev=null}endEdit()}
  else if(s.type==="srect"){if(!s.moved)pSel=null;else{const [w,h]=pDims(),r=pSel,x0=Math.max(0,r.x),y0=Math.max(0,r.y),x1=Math.min(w,r.x+r.w),y1=Math.min(h,r.y+r.h);pSel=x1>x0&&y1>y0?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null}renderSelBar()}
  else if(s.type==="stamp"){const F=pFloat;pFloat=null;const items=[];for(const L in F.data){const d=F.data[L];for(let j=0;j<F.h;j++)for(let i=0;i<F.w;i++){const ch=d[j*F.w+i];if(ch&&ch!==DEF)items.push({x:F.x+i,y:F.y+j,ch,layer:L})}}
    beginEdit();setCells(items);endEdit()}
  else if(s.type==="fmove")renderSelBar();
  drawPaint();
};
pcv.addEventListener("pointerup",endStroke);pcv.addEventListener("pointercancel",endStroke);
pcv.addEventListener("pointerleave",()=>{$("pHover").textContent="";pHover=null;if(psize>1)drawPaint()});
pcv.addEventListener("wheel",e=>{e.preventDefault();
  if(e.ctrlKey||e.metaKey){const [cx,cy]=viewCenter();pz=clamp(pz+(e.deltaY<0?1:-1),0,ZOOMS.length-1);centerOn(cx,cy);renderPaint();return}
  const t=pts();vx+=(e.shiftKey?e.deltaY:e.deltaX)/t;vy+=(e.shiftKey?0:e.deltaY)/t;clampView();drawPaint()},{passive:false});
function zoomBy(d){const [cx,cy]=viewCenter();pz=clamp(pz+d,0,ZOOMS.length-1);centerOn(cx,cy);renderPaint()}
$("pZi").addEventListener("click",()=>zoomBy(1));$("pZo").addEventListener("click",()=>zoomBy(-1));
function undoRedo(from,to){if(stroke)return;if(pFloat&&!pFloat.stamp){commitFloat();pSel=null}else endEdit();const u=from.pop();if(!u){status(from===undoStack?"Nothing to undo":"Nothing to redo");return}
  const back={map:u.map,layer:u.layer,changes:u.changes.map(([k])=>[k,strFor(k)])};to.push(back);
  for(const [k,b] of u.changes){paintLocal[k]=b;queuePaintSave(k)}pmap=u.map;TILE_LAYERS.concat(["spawn","trig","place"]).forEach(L=>L!=="tiles"&&layerChanged(L));afterPaint(u.changes);renderPaint()}
$("pUndo").addEventListener("click",()=>undoRedo(undoStack,redoStack));$("pRedo").addEventListener("click",()=>undoRedo(redoStack,undoStack));
document.querySelectorAll("#tab-paint [data-tool]").forEach(b=>b.addEventListener("click",()=>b.dataset.tool==="erase"?toggleErase():setTool(b.dataset.tool)));
$("pSize").addEventListener("click",()=>{psize=psize%4+1;renderPaint()});
document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>{const [dx,dy]=STEP[b.dataset.nav],n=pmap==="world"?SUB:8;vx+=dx*n;vy+=dy*n;clampView();drawPaint()}));
$("pPick").addEventListener("click",async()=>{const [cx,cy]=viewCenter();const res=await pickCell(clamp(Math.floor(cx/SUB)+1,1,AW),clamp(Math.floor(cy/SUB)+1,1,AH));if(res){centerOn((res[0]-1)*SUB+SUB/2,(res[1]-1)*SUB+SUB/2);renderPaint()}});
$("pHere").addEventListener("click",()=>{pmap=P.map;centerOn(P.x,P.y);renderPaint()});
$("pMap").addEventListener("change",()=>{settle();pmap=$("pMap").value;const [w,h]=pDims();if(pmap==="world"&&P.map==="world")centerOn(P.x,P.y);else centerOn(w/2,h/2);renderPaint()});
const palClick=e=>{
  if(e.target.closest('[data-act="paladd"]')){palAdd();return}
  const pl=e.target.closest("[data-place]");if(pl){placeBrush=pl.dataset.place;perase=false;if(ptool==="pick")setTool("pen");renderPaint();return}
  if(e.target.closest('[data-act="newplace"]')){newPlace();return}
  const tg=e.target.closest("[data-trig]");if(tg){trigBrush=tg.dataset.trig;perase=false;if(ptool==="pick")setTool("pen");renderPaint();return}
  if(e.target.closest('[data-act="newtrig"]')){newTrigger();return}
  const b=e.target.closest("[data-brush]");if(!b)return;
  brush=b.dataset.brush;perase=false;if(ptool==="pick"||ptool==="select"||ptool==="stamp"||ptool==="hand")setTool("pen");renderPaint()};
$("pPal").addEventListener("click",palClick);$("pQuick").addEventListener("click",palClick);
// long-press / right-click a quick swatch: remove it from the palette
{let lp=null;$("pQuick").addEventListener("pointerdown",e=>{const b=e.target.closest("[data-brush]");if(!b||palId==="all")return;lp=setTimeout(()=>{lp="fired";palRemove(b.dataset.brush)},550)});
  ["pointerup","pointerleave","pointercancel"].forEach(ev=>$("pQuick").addEventListener(ev,()=>{if(lp&&lp!=="fired")clearTimeout(lp);setTimeout(()=>lp=null,0)}));
  $("pQuick").addEventListener("contextmenu",e=>{e.preventDefault();const b=e.target.closest("[data-brush]");if(b&&palId!=="all")palRemove(b.dataset.brush)});
  $("pQuick").addEventListener("click",e=>{if(lp==="fired"){e.stopImmediatePropagation()}},true)}
$("pPalSel").addEventListener("change",()=>{palId=$("pPalSel").value;renderPalette()});
$("pPalNew").addEventListener("click",palNew);$("pPalEdit").addEventListener("click",palRename);$("pPalDel").addEventListener("click",palDelete);
$("pSelBar").addEventListener("click",e=>{const b=e.target.closest("[data-sel]");if(!b)return;const a=b.dataset.sel;
  if(a==="cut")doCut();else if(a==="copy")doCopy();else if(a==="paste")doPaste();else if(a==="stamp")saveStamp();else if(a==="del"){delSel();renderSelBar()}else if(a==="done")settle();else xform(a)});
$("pStampBar").addEventListener("click",e=>{const b=e.target.closest("[data-stamp]");if(b){stampId=b.dataset.stamp;renderStampBar()}});
$("pStampBar").addEventListener("contextmenu",e=>{e.preventDefault();const b=e.target.closest("[data-stamp]");if(b)delStamp(b.dataset.stamp)});
{let lp=null;$("pStampBar").addEventListener("pointerdown",e=>{const b=e.target.closest("[data-stamp]");if(!b)return;lp=setTimeout(()=>delStamp(b.dataset.stamp),600)});["pointerup","pointerleave","pointercancel"].forEach(ev=>$("pStampBar").addEventListener(ev,()=>clearTimeout(lp)))}
$("pManage").addEventListener("click",()=>{cat={spawn:"zones",trig:"t_trig",place:"locations"}[pLayer]||"tiletypes";draft=null;setTab("edit")});
async function newPlace(){
  if(!canEdit||!db)return;const code=nextPlaceCode();if(!code){status("No more place codes left (62 max)",true);return}
  const name=await askText("Name of the new place","New place");if(name==null)return;
  const id=uid("loc"),n=Object.keys(C.locations).length;const doc={name:name.trim()||"New place",code,color:PLACE_COLS[n%PLACE_COLS.length],seeded:true,order:Date.now()};
  C.locations[id]=doc;buildPlaces();placeBrush=code;perase=false;if(ptool==="pick")ptool="pen";renderPaint();
  try{await db.collection("locations").doc(id).set(doc);status("Place created — paint it in")}catch(e){status("Couldn't create the place",true)}
}
document.querySelectorAll("[data-layer]").forEach(b=>b.addEventListener("click",()=>{settle();pLayer=b.dataset.layer;if(!isTileLayer(pLayer)&&["select","stamp"].includes(ptool))ptool="pen";if(pLayer==="spawn"&&ptool==="pick")ptool="pen";renderPaint()}));
async function newTrigger(){
  if(!canEdit||!db)return;const code=nextTrigCode();if(!code){status("No more trigger codes left",true);return}
  const n=Object.values(C.things).filter(isPaintedTrig).length+1,name=await askText("Name of the new floor trigger",`Trigger ${n}`);if(name==null)return;
  const [cx,cy]=viewCenter(),x=clamp(Math.floor(cx),0,pDims()[0]-1),y=clamp(Math.floor(cy),0,pDims()[1]-1),pos=pmap==="world"?(()=>{const f=fromWorld(x,y);return {c:f.c,r:f.r,x:f.x,y:f.y}})():{c:1,r:1,x:x+1,y:y+1};
  const id=uid("t"),doc={name:name.trim()||`Trigger ${n}`,kind:"step",painted:true,code,map:pmap,...pos,sprite:"",appearsWhen:[],pages:[{when:[],steps:[]}],order:Date.now()};
  C.things[id]=doc;buildTrigTiles();trigBrush=code;perase=false;if(ptool==="pick")ptool="pen";renderPaint();
  try{await db.collection("things").doc(id).set(doc);status("Trigger created — paint it in, then give it steps in People & things")}catch(e){status("Couldn't create the trigger",true)}
}
// ---------------- keyboard (Paint tab only; like Pixel Tiler) ----------------
let shiftPrev=null,kAnchor=null;
const typing=t=>t&&(t.tagName==="INPUT"&&t.type!=="range"||t.tagName==="SELECT"||t.tagName==="TEXTAREA");
addEventListener("keydown",e=>{
  if(activeTab!=="paint"||typing(e.target)||!$("modal").hidden)return;
  const k=e.key,kl=k.toLowerCase(),m=e.ctrlKey||e.metaKey;
  if(k==="Shift"){if(!m&&!e.repeat&&ptool!=="select"&&!stroke&&isTileLayer(pLayer)){shiftPrev=ptool;setTool("select")}return}
  if(m&&kl==="z"){e.preventDefault();e.shiftKey?undoRedo(redoStack,undoStack):undoRedo(undoStack,redoStack);return}
  if(m&&kl==="y"){e.preventDefault();undoRedo(redoStack,undoStack);return}
  if(m&&kl==="c"){e.preventDefault();doCopy();return}
  if(m&&kl==="x"){e.preventDefault();doCut();return}
  if(m&&kl==="v"){e.preventDefault();doPaste();return}
  if(m||e.altKey)return;
  if(e.code==="NumpadSubtract"){e.preventDefault();undoRedo(undoStack,redoStack);return}
  if(e.code==="NumpadAdd"){e.preventDefault();undoRedo(redoStack,undoStack);return}
  const dm=/^(Digit|Numpad)(\d)$/.exec(e.code);
  if(dm&&isTileLayer(pLayer)){e.preventDefault();const n=+dm[2],c=palCodes()[n===0?9:n-1];if(!c){status("No tile "+n+" in this palette");return}brush=c;perase=false;
    if(pCur&&canEdit){beginEdit();setTiles([pCur],c);endEdit()}else if(["pick","select","stamp","hand"].includes(ptool))setTool("pen");renderPaint();return}
  const arr={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[k];
  if(arr){e.preventDefault();if(!pCur){const h=pHover&&inB(pHover.x,pHover.y)?pHover:(()=>{const [cx,cy]=viewCenter();return {x:Math.floor(cx),y:Math.floor(cy)}})();pCur={x:h.x,y:h.y}}
    else{const [w,h]=pDims();pCur={x:clamp(pCur.x+arr[0],0,w-1),y:clamp(pCur.y+arr[1],0,h-1)}}
    if(e.shiftKey&&isTileLayer(pLayer)){if(ptool!=="select"){shiftPrev=shiftPrev||ptool;setTool("select")}if(!kAnchor){commitFloat();kAnchor={...pCur}}pSel=normR(kAnchor,pCur);renderSelBar()}else kAnchor=null;
    const t=pts(),px=(pCur.x+.5-vx)*t,py=(pCur.y+.5-vy)*t,mg=Math.max(24,t);if(px<mg)vx-=(mg-px)/t;else if(px>VW-mg)vx+=(px-VW+mg)/t;if(py<mg)vy-=(mg-py)/t;else if(py>VH-mg)vy+=(py-VH+mg)/t;
    drawPaint();return}
  if(k==="Enter"){settle();return}
  if(k==="Escape"){pCur=null;settle();return}
  if(k==="Backspace"){e.preventDefault();if(pCur&&canEdit){beginEdit();setTiles([pCur],DEF);endEdit();drawPaint()}else toggleErase(true);return}
  if(k==="Delete"){if(ptool==="select"){delSel();renderSelBar()}return}
  if(kl==="e"){if(!e.repeat)toggleErase();return}
  const t={b:"pen",f:"fill",g:"fill",i:"pick",s:"select",p:"stamp",r:"rect",h:"hand"}[kl];if(t){if((t==="select"||t==="stamp")&&!isTileLayer(pLayer))return;setTool(t)}
});
addEventListener("keyup",e=>{if(e.key==="Shift"){kAnchor=null;if(shiftPrev){const t=shiftPrev;shiftPrev=null;if(ptool==="select"){if(stroke||pSel||pFloat)returnTool=t;else setTool(t)}}}});
$("tPaint").addEventListener("click",()=>{if(P.map!=="world")return openPaintRoom(P.map);pmap="world";pInit=true;sizePaint();centerOn(P.x,P.y);setTab("paint")});
new ResizeObserver(()=>{if(activeTab==="paint"){const [cx,cy]=viewCenter();sizePaint();centerOn(cx,cy);drawPaint()}}).observe(pwrap);
onChange.push(()=>{if(activeTab==="paint"){renderPalette();renderStampBar();drawPaint()}});
// ---- saving: coalesce bursts, one write per cell/room at a time ----
const pendingPaint=new Set();let paintTimer=null,paintSaving=false;
function queuePaintSave(key){worldDirty=true;ovDirty=true;if(!db||!canEdit)return;pendingPaint.add(key);clearTimeout(paintTimer);status("Painting…");paintTimer=setTimeout(flushPaint,700)}
async function flushPaint(){
  if(paintSaving)return;paintSaving=true;
  while(pendingPaint.size){
    const key=pendingPaint.values().next().value;pendingPaint.delete(key);
    const s=paintLocal[key];
    try{
      const lk=layerOfKey(key);
      if(lk){const [,L]=lk,base=key.slice(L.pre.length),has=s&&!/^\.+$/.test(s);
        if(base.startsWith("room:")){const id=base.slice(5),ref=db.collection(L.coll).doc("room_"+id);if(!has)await ref.delete();else await ref.set({room:id,t:s})}
        else{const [c,r]=base.split(",").map(Number),ref=db.collection(L.coll).doc(c+"_"+r);if(!has)await ref.delete();else await ref.set({c,r,t:s})}}
      else if(key.startsWith("room:")){const id=key.slice(5),rm=C.rooms[id];if(rm)await db.collection("rooms").doc(id).set({...rm,t:s})}
      else{const [c,r]=key.split(",").map(Number),ref=db.collection("tiles").doc(c+"_"+r);if(!s||/^\.+$/.test(s))await ref.delete();else await ref.set({c,r,t:s})}}
    catch(e){pendingPaint.add(key);status(e&&e.code==="quota_exceeded"?"Storage is full":"Couldn't save painting — retrying",true);paintSaving=false;paintTimer=setTimeout(flushPaint,3000);return}
  }
  paintSaving=false;status("Painting saved");
}
addEventListener("beforeunload",e=>{if(pendingPaint.size||paintSaving){e.preventDefault();e.returnValue=""}});
