
// ======================= Map tab (grid tool) =======================
const ROUTE_COL={y:["Yellow","#e8dc1e"],g:["Green","#5ed62b"],r:["Red","#e2461f"]};
const mg=$("mg"),mroot=$("mroot");
const isK=(x,y)=>G[y]&&G[y][x]==="K";
function ovCell(x,y){
  const o=O[y][x];if(o===".")return"";let st=`background:${ROUTE_COL[o][1]}`;
  if(isK(x,y)){const t="var(--tb)";st+=`;border-top-width:${isK(x,y-1)?0:t};border-bottom-width:${isK(x,y+1)?0:t};border-left-width:${isK(x-1,y)?0:t};border-right-width:${isK(x+1,y)?0:t}`}
  return `<b style="${st}"></b>`;
}
const lab=n=>Array.from({length:n},(_,i)=>`<span>${(i+1)%5===0||i===0?i+1:""}</span>`).join("");
let mcells=[],mcur=null;
function buildMapGrid(){
  mg.style.gridTemplateColumns=$("mcols").style.gridTemplateColumns=`repeat(${AW},minmax(0,1fr))`;$("mrows").style.gridTemplateRows=`repeat(${AH},minmax(0,1fr))`;
  mg.innerHTML=G.map((row,y)=>[...row].map((k,x)=>`<i data-x="${x+1}" data-y="${y+1}" style="background:${MAPCOL[k]||MAPCOL._}">${ovCell(x,y)}</i>`).join("")).join("");
  $("mcols").innerHTML=lab(AW);$("mrows").innerHTML=lab(AH);mcells=[...mg.children];mcur=null}
buildMapGrid();
worldChanged.push(()=>{buildMapGrid();worldDirty=true;if(typeof zonesCache!=="undefined")zonesCache=null;if(activeTab==="map")renderMapContent()});
function mpick(c,r){
  const el=mcells[(r-1)*AW+(c-1)];if(!el)return;mcur=[c,r];
  mcells.forEach((e,i)=>{e.classList.toggle("on",e===el);e.classList.toggle("hl",i%AW===c-1||Math.floor(i/AW)===r-1)});
  const k=G[r-1][c-1],o=O[r-1][c-1],ov=mroot.classList.contains("ovon")&&o!==".";
  $("msw").style.background=ov?ROUTE_COL[o][1]:MAPCOL[k];
  $("mco").textContent=`(${c}, ${r})`;
  const lid=locAt[ck(c,r)];
  $("mnm").textContent=`Column ${c}, Row ${r} · ${lid?locName(lid)+" · ":""}${TNAME[k]}${ov?` · ${ROUTE_COL[o][0]} ${k==="K"?"town":"route"}`:""}`;
  const bits=[];
  const cx0=(c-1)*SUB,cy0=(r-1)*SUB;
  for(const id of byOrder("things")){const t=C.things[id];if(mapOf(t)!=="world")continue;const bx=thingBox(t,id);if(!bx)continue;const [x,y,w,h]=bx;
    if(x+w<=cx0||y+h<=cy0||x>=cx0+SUB||y>=cy0+SUB)continue;
    bits.push(`${KIND[t.kind]||"Thing"} “${esc(t.name)}”${(t.appearsWhen||[]).length?` (there while ${esc(condsText(t.appearsWhen))})`:""}${doesText(t)?" — "+esc(doesText(t)):""} ${edBtn("things",id)}`)}
  for(const z of computeZones().regions){if(z.map!=="world")continue;if(z.maxX<cx0||z.minX>=cx0+SUB||z.maxY<cy0||z.minY>=cy0+SUB)continue;
    if(!z.tiles.some(i=>{const x=i%TW,y=(i-x)/TW;return x>=cx0&&x<cx0+SUB&&y>=cy0&&y<cy0+SUB}))continue;const zz=zoneOf(z);
    bits.push(`Spawn zone “${esc(zoneName(z))}”${zz?` — ${esc((zz.monsters||[]).filter(e=>C.enemies[e.enemy]).map(e=>C.enemies[e.enemy].name).join(", ")||"no monsters set")}`:" — not set up"} ${z.doc?edBtn("zones",z.doc):""}`)}
  const ow=owInCell(c,r);for(const [from,n] of Object.entries(ow))bits.push(`${n} one-way tile(s) — pass from the ${SIDE[from]} (walk ${WALKDIR[from]})`);
  $("mbk").innerHTML=mroot.classList.contains("blon")?bits.join("<br>"):"";
}
const edBtn=(coll,id)=>`<button type="button" data-edit="${coll}:${esc(id)}">${canEdit?"Edit":"View"}</button>`;
function owInCell(c,r){const s=paintOf(c,r),out={};if(!s)return out;for(const ch of s){const tt=ttByCode[ch];if(tt&&STEP[tt.oneway])out[tt.oneway]=(out[tt.oneway]||0)+1}return out}
function doesText(o){const a=new Set();for(const p of o.pages||[])for(const x of pageActs(p))a.add(actText(x));return [...a].join("; ")}
mg.addEventListener("click",e=>{const el=e.target.closest("i");if(el)mpick(+el.dataset.x,+el.dataset.y)});
$("mbk").addEventListener("click",e=>{const b=e.target.closest("[data-edit]");if(!b)return;const [coll,id]=b.dataset.edit.split(":");openEditorDraft(coll,id,C[coll][id])});

function renderMapContent(){if(typeof renderWorldBar==="function")renderWorldBar();
  const cw=100/AW,ch=100/AH,K2=1.25,VB=`viewBox="-3 -3 16 16"`;
  const box=(cx,cy)=>`left:${(cx-K2/2)*cw}%;top:${(cy-K2/2)*ch}%;width:${K2*cw}%;height:${K2*ch}%`;
  const num=(n,fill)=>`<text x="5" y="7.1" font-size="${String(n).length>1?4.6:6}" font-weight="700" fill="${fill}" text-anchor="middle" font-family="system-ui,sans-serif">${n}</text>`;
  const ARROW={N:"M5 2.2V7.8M2.6 5.4L5 7.8L7.4 5.4",S:"M5 7.8V2.2M2.6 4.6L5 2.2L7.4 4.6",E:"M7.8 5H2.2M4.6 2.6L2.2 5L4.6 7.4",W:"M2.2 5H7.8M5.4 2.6L7.8 5L5.4 7.4"};
  const edgePos=(c,r,side)=>[side==="W"?c-1:side==="E"?c:c-.5,side==="N"?r-1:side==="S"?r:r-.5];
  const bar=side=>(side==="E"||side==="W")?'<rect x="2.9" y="-.3" width="4.2" height="10.6" rx="1"':'<rect x="-.3" y="2.9" width="10.6" height="4.2" rx="1"';
  let h="";
  const ARW={N:"M5 2.2V7.8M2.6 5.4L5 7.8L7.4 5.4",S:"M5 7.8V2.2M2.6 4.6L5 2.2L7.4 4.6",E:"M7.8 5H2.2M4.6 2.6L2.2 5L4.6 7.4",W:"M2.2 5H7.8M5.4 2.6L7.8 5L5.4 7.4"};
  // one-way tiles: one marker per cell per direction, at the middle of those tiles
  for(const key in cellPaint){const [c,r]=key.split(",").map(Number),s=paintOf(c,r);if(!s)continue;const acc={};
    for(let i=0;i<s.length;i++){const tt=ttByCode[s[i]];if(tt&&STEP[tt.oneway]){const a2=acc[tt.oneway]=acc[tt.oneway]||[0,0,0];a2[0]+=i%SUB;a2[1]+=Math.floor(i/SUB);a2[2]++}}
    for(const from in acc){const [sx2,sy2,n]=acc[from],px=c-1+(sx2/n+.5)/SUB,py=r-1+(sy2/n+.5)/SUB;
      h+=`<svg ${VB} style="${box(px,py)}"><circle cx="5" cy="5" r="3.6" fill="#fff4d6" stroke="#4a3608" stroke-width=".8"/><path d="${ARW[from]}" stroke="#3a2a05" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`}}
  // things: big objects/zones as rectangles at their real size, single things as circles
  const perCell={};
  for(const id of byOrder("things")){const t=C.things[id];if(mapOf(t)!=="world"||t.kind==="auto"&&false)continue;const bx=thingBox(t,id);if(!bx)continue;const [x,y,w,h2]=bx;
    if(w>1||h2>1||isPaintedTrig(t)){const zone=t.kind==="step",mw=Math.max(w,9),mh=Math.max(h2,9),bx=x-(mw-w)/2,by=y-(mh-h2)/2;   // drawn at least ~1/3 cell thick so it shows
      h+=`<svg viewBox="0 0 10 10" preserveAspectRatio="none" style="left:${bx/TW*100}%;top:${by/TH*100}%;width:${mw/TW*100}%;height:${mh/TH*100}%"><rect x="0" y="0" width="10" height="10" fill="${zone?"none":"#a8382c"}" stroke="${zone?"#e0473c":"#3d0f0a"}" stroke-width="1.5" ${zone?'stroke-dasharray="2 1.5"':""} vector-effect="non-scaling-stroke"/></svg>`;continue}
    (perCell[ck(t.c,t.r)]=perCell[ck(t.c,t.r)]||[]).push(t)}
  for(const k in perCell){const ts=perCell[k],[c,r]=k.split(",").map(Number);
    const main=ts.find(x=>x.kind==="step")||ts[0],cond=(main.appearsWhen||[]).length>0;
    const col=main.kind==="step"?"#e0473c":main.kind==="object"?"#8a6a3a":main.kind==="auto"?"#2d7d6f":"#8a63d2";
    const lbl=main.kind==="step"?(isDoor(main)?"D":ts.length>1?ts.length:""):ts.length>1?ts.length:main.kind==="npc"?"P":main.kind==="object"?"O":main.kind==="auto"?"A":"";
    h+=`<svg ${VB} style="${box(c-.5,r-.5)}"><circle cx="5" cy="5" r="3.7" fill="${cond?"#fff":col}" stroke="${cond?col:"#111"}" stroke-width=".8" ${cond?'stroke-dasharray="1.1 .8"':""}/>${num(lbl,cond?col:"#fff")}</svg>`}
  $("mbl").innerHTML=h;
  // names
  $("mnl").innerHTML=Object.keys(C.locations).map(id=>{const L=C.locations[id],Pi=placeInfo[id];let x0,x1,y0,y1;
    if(Pi){x0=Pi.minX/SUB;x1=(Pi.maxX+1)/SUB;y0=Pi.minY/SUB;y1=(Pi.maxY+1)/SUB}else{const gi=L.c!=null?groupOf[ck(L.c,L.r)]:null;if(gi==null)return"";const g=groups[gi],cs=g.map(x=>x[0]),rs=g.map(x=>x[1]);x0=Math.min(...cs)-1;x1=Math.max(...cs);y0=Math.min(...rs)-1;y1=Math.max(...rs)}
    const mid=(x0+x1)/2,below=y1<=AH-1;
    const tx=mid<4?"0":mid>AW-4?"-100%":"-50%",lx=mid<4?x0:mid>AW-4?x1:mid;
    return `<span style="left:${lx*cw}%;top:${(below?y1+.12:y0-.12)*ch}%;transform:translate(${tx},${below?"0":"-100%"})">${esc(L.name)}</span>`}).join("");
  $("mkey").innerHTML=mroot.classList.contains("blon")?`Red blocks = large objects (gates/barriers) at their real size · dashed red outlines = trigger zones · arrows = one-way tiles (arrow = walking direction that passes) · circles = things: red floor triggers (D = door), purple P = people, brown O = objects, teal A = auto-run cutscenes; a number means several things in that cell. A dashed white circle only appears under conditions.`:"";
  // list
  const bars=byOrder("things").filter(id=>{const t=C.things[id];return t.kind==="object"&&(t.appearsWhen||[]).length});
  $("mlist").innerHTML=mroot.classList.contains("blon")?`<div class="sec">Barriers (objects that come and go)</div><ul class="items">${bars.map(id=>{const t=C.things[id];
      const by=[...new Set((t.appearsWhen||[]).filter(c=>c.type==="flag"&&c.is===false).flatMap(c=>setters(c.flag).map(s=>`${s.o.name||"(unnamed)"} at ${whereThing(s.o)}`)))];
      return `<li tabindex="0" data-go="${mapOf(t)==="world"?t.c+","+t.r:""}"><span class="ic" style="background:#8e3b34">■</span><div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${esc(whereThing(t))} · there while ${esc(condsText(t.appearsWhen))}${by.length?` · removed by ${esc(by.join("; "))}`:""}</div></div></li>`}).join("")}</ul>`:"";
  if(mcur)mpick(...mcur);
  drawMapDetail();if(typeof drawSpawnLayer==="function")drawSpawnLayer();
}
$("mlist").addEventListener("click",e=>{const li=e.target.closest("[data-go]");if(!li||!li.dataset.go)return;const [c,r]=li.dataset.go.split(",").map(Number);mpick(c,r);$("tab-map").scrollTo({top:0,behavior:"smooth"})});
function mtog(btn,cls,key,def=false){const set=on=>{mroot.classList.toggle(cls,on);btn.setAttribute("aria-pressed",on);try{localStorage.setItem(key,on?"1":"0")}catch(_){};renderMapContent()};
  btn.addEventListener("click",()=>set(btn.getAttribute("aria-pressed")!=="true"));let s=def;try{const v=localStorage.getItem(key);if(v!==null)s=v==="1"}catch(_){};mroot.classList.toggle(cls,s);btn.setAttribute("aria-pressed",s)}
// ---- painted detail: the whole overworld, one pixel per tile (shared with the in-game X map) ----
let worldImg=null,worldDirty=true;
const hexRGB=h=>{const n=parseInt(String(h||"#888888").slice(1),16);return [n>>16&255,n>>8&255,n&255]};
function renderWorldImg(){
  if(worldImg&&!worldDirty)return worldImg;
  worldImg=worldImg||document.createElement("canvas");worldImg.width=TW;worldImg.height=TH;
  const g=worldImg.getContext("2d"),img=g.createImageData(TW,TH),d=img.data,floor={},wall={},tcol={};
  for(const k in COLORS){const c=hexRGB(COLORS[k]);floor[k]=c;wall[k]=c.map(v=>Math.round(v*.5))}
  for(const ch in ttByCode)tcol[ch]=hexRGB(ttByCode[ch].color);
  for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){const t=tileAt(x,y),a=t[0];
    const c=a.length>1?(tcol[a[2]]||[136,136,136]):t[1]?floor[a]:wall[a];const i=(y*TW+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}
  g.putImageData(img,0,0);worldDirty=false;return worldImg;
}
function drawMapDetail(){
  if(!mroot.classList.contains("pdon"))return;
  const cv=$("mcv"),w=cv.clientWidth,h=cv.clientHeight,dp=Math.min(devicePixelRatio||1,2);if(!w)return;
  cv.width=Math.round(w*dp);cv.height=Math.round(h*dp);const g=cv.getContext("2d");g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";g.drawImage(renderWorldImg(),0,0,cv.width,cv.height);
}
new ResizeObserver(()=>{if(activeTab==="map")drawMapDetail()}).observe($("mapw"));
onChange.push(()=>{worldDirty=true});
mtog($("togPd"),"pdon","st_pd",true);
function drawSpawnLayer(){
  const cv=$("msz");if(!mroot.classList.contains("szon")&&!mroot.classList.contains("plon"))return;cv.width=TW;cv.height=TH;const g=cv.getContext("2d"),img=g.createImageData(TW,TH),d=img.data;
  if(mroot.classList.contains("plon")){const hx=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255]},cols={};
    for(const k of layerKeys("place")){const s=layerStr("place",k);const [c,r]=k.split(",").map(Number);for(let i=0;i<s.length;i++){const id=placeByCode[s[i]];if(!id)continue;const col=cols[id]||(cols[id]=hx(placeColor(id)));
      const p=(((r-1)*SUB+Math.floor(i/SUB))*TW+(c-1)*SUB+i%SUB)*4;d[p]=col[0];d[p+1]=col[1];d[p+2]=col[2];d[p+3]=170}}}
  if(mroot.classList.contains("szon"))
  for(const z of computeZones().regions){if(z.map!=="world")continue;const col=z.doc?[255,61,110]:[255,213,74];for(const i of z.tiles){d[i*4]=col[0];d[i*4+1]=col[1];d[i*4+2]=col[2];d[i*4+3]=200}}
  g.putImageData(img,0,0);
}
mtog($("togSz"),"szon","st_sz");$("togSz").addEventListener("click",drawSpawnLayer);mtog($("togPl"),"plon","st_pl");$("togPl").addEventListener("click",drawSpawnLayer);onChange.push(()=>{if(activeTab==="map")drawSpawnLayer()});
mtog($("togOv"),"ovon","st_ov");mtog($("togBl"),"blon","st_bl");mtog($("togNl"),"nlon","st_nl");
onChange.push(()=>{if(activeTab==="map")renderMapContent()});
