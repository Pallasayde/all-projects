
// ======================= Animations: editor (tab, form, sprite-sheet cutter, Play animation step) =======================
const animOpts=(none="— animation —")=>[["",none],...byOrder("anims").map(id=>[id,C.anims[id].name||"(unnamed)"])];
function usesOfAnim(aid){const u=[];for(const id in C.tiletypes)if(C.tiletypes[id].anim===aid)u.push("tile “"+(C.tiletypes[id].name||"?")+"”");
  for(const id in C.things){const t=C.things[id];if(t.anim===aid&&objLook(t)==="anim")u.push("object “"+(t.name||"?")+"”");
    if(JSON.stringify(t.pages||[]).includes(`"anim":"${aid}"`)||JSON.stringify(t.battle||{}).includes(`"anim":"${aid}"`))u.push("steps in “"+(t.name||"?")+"”")}
  for(const id in C.items)if(JSON.stringify(C.items[id].use||[]).includes(`"anim":"${aid}"`))u.push("item “"+(C.items[id].name||"?")+"”");return u}
function animThumb(a){const s=animFirst(a),sp=s&&C.sprites[s];return `<span class="ic" style="${sp?`background-image:url('${blobURL(sp.assetId)}')`:"background:#5a3d7a"}">${sp?"":"▶"}</span>`}
function renderAnimList(head,match){
  let html=head("+ New")+`<p class="help">Animations are lists of frames (sprites) with a time each. Use them as a tile type's look (water, grass), an object's look (torches, fountains), or in the “Play animation” cutscene step (on someone, at a place, or flying from A to B).</p>`;
  const ids=byOrder("anims").filter(id=>match(C.anims[id].name||""));
  html+=`<ul class="items">${ids.map(id=>{const a=C.anims[id],n=(a.frames||[]).length;return `<li tabindex="0" data-open="anims:${esc(id)}">${animThumb(a)}<div><div class="nm">${esc(a.name||"(unnamed)")}</div><div class="sub">${n} frame${n===1?"":"s"} · ${esc((ANIM_MODES.find(m=>m[0]===(a.mode||"loop"))||ANIM_MODES[0])[1])} · ${+a.w||1}×${+a.h||1} tile${(+a.w||1)*(+a.h||1)>1?"s":""} · ${usesOfAnim(id).length} use(s)</div></div></li>`}).join("")}</ul>`;
  if(!Object.keys(C.anims).length)html+=`<p class="muted">No animations yet.</p>`;return html}
function animFormHTML(d){const so=spriteOpts(),def=Math.max(16,+d.defMs||120),fr=d.frames||[],u=dId?usesOfAnim(dId):[];
  return `<h2>${esc(d.name||"New animation")}</h2>${dupBtn()}${fIn("Name","name",d.name)}
    <div class="grid2">${fIn("Width (tiles)","w",d.w??1,{k:"n"})}${fIn("Height (tiles)","h",d.h??1,{k:"n"})}</div>
    <div class="grid2">${fIn("Default time per frame (ms)","defMs",d.defMs??120,{k:"n"})}${fSel("Plays","mode",d.mode||"loop",ANIM_MODES)}</div>
    <p class="help">On tiles and objects it always repeats. In the Play animation step: <b>Loop</b> and <b>Ping-pong</b> repeat as many times as the step says; <b>Play once</b> plays once and disappears; <b>Hold</b> stays on its last frame until the cutscene ends.</p>
    <div class="aprev"><canvas id="animPrev" width="160" height="160" aria-label="Preview"></canvas><span class="muted" id="animPrevInfo"></span></div>
    <div class="sec">Frames</div><p class="help">Each frame starts with the default time; change one to make that frame longer or shorter.</p>
    ${fr.map((f,i)=>`<div class="aframe"><span class="muted" style="width:22px">${i+1}</span>${sel(`frames.${i}.sprite`,f.sprite||"",so,{rr:1,aria:`Frame ${i+1} sprite`})}
      <input class="n" data-p="frames.${i}.ms" data-k="n" type="number" min="16" step="10" value="${esc(f.ms??def)}" aria-label="Frame ${i+1} time (ms)" ${ro()} style="width:78px"><span class="muted" style="font-size:12px">${f.ms==null||+f.ms===def?"ms (default)":"ms"}</span>
      ${canEdit?`<button class="mini" type="button" data-act="up" data-p="frames.${i}" aria-label="Move up" ${i?"":"disabled"}>↑</button><button class="mini" type="button" data-act="down" data-p="frames.${i}" aria-label="Move down" ${i<fr.length-1?"":"disabled"}>↓</button>`:""}${xBtn(`frames.${i}`)}</div>`).join("")}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px">${addBtn("frames","animFrame","+ Frame")}${canEdit?`<button class="btn" type="button" data-act="sheetcut">Add frames from a sprite sheet…</button>`:""}</div>
    ${dId?`<p class="muted">Used by: ${u.length?esc(u.join(", ")):"nothing yet"}</p>`:""}`}
let aprevRAF=0;
function runAnimPreview(){cancelAnimationFrame(aprevRAF);const c=$("animPrev");if(!c||dColl!=="anims")return;const t0=performance.now();
  const tick=()=>{if(!c.isConnected||!draft)return;const g=c.getContext("2d"),a=draft,seq=animSeq(a),cyc=animCycleMs(a);g.clearRect(0,0,160,160);g.imageSmoothingEnabled=false;
    const el=performance.now()-t0,sid=seq.length?animFrameAt(a,el):null,im=sid&&spriteImg[sid];
    if(im&&im.naturalWidth){const w=Math.max(1,+a.w||1),h=Math.max(1,+a.h||1),box=Math.min(160/w,160/h),W=w*box,H=W*im.naturalHeight/im.naturalWidth,sc=Math.min(1,h*box/H);g.drawImage(im,(160-W*sc)/2,160-H*sc,W*sc,H*sc)}
    const info=$("animPrevInfo");if(info)info.textContent=seq.length?`${seq.length} frames · ${(cyc/1000).toFixed(2)} s per cycle`:"Add frames to see it play.";aprevRAF=requestAnimationFrame(tick)};aprevRAF=requestAnimationFrame(tick)}
// ---- sprite-sheet cutter: choose where to cut, tap cells to leave out, then each piece becomes a sprite and a frame ----
// target: {kind:"anim"} (frames of the open animation) | {kind:"facing", p: path of the facing set, dir: one direction or "" = rows → directions}
const FDIR_NAMES={down:"Down",up:"Up",left:"Left",right:"Right"};
// Where the sheet comes from: an image file on this device, or a sprite already in the project (e.g. one saved from Pixel Art) → {url, name}
function pickSheetSource(){return new Promise(res=>{const m=$("modal"),ids=byOrder("sprites").slice().reverse();let q="";
  const grid=()=>ids.filter(id=>!q||(C.sprites[id].name||"").toLowerCase().includes(q)).map(id=>{const sp=C.sprites[id];
    return `<button type="button" class="sssp" data-sp="${esc(id)}" title="${esc(sp.name||"Sprite")}"><span style="background-image:url('${blobURL(sp.assetId)}')"></span><small>${esc(sp.name||"Sprite")}${C.paproj&&C.paproj[id]?` <i>Pixel Art</i>`:""}</small></button>`}).join("")||`<p class="muted">${ids.length?"No sprites match.":"This project has no sprites yet."}</p>`;
  $("modalIn").innerHTML=`<p style="margin:2px 0 10px"><b>Cut a sprite sheet from…</b></p>
    <button type="button" class="btn" id="ssFile" style="width:100%">Choose an image file on this device…</button>
    <p class="muted" style="margin:14px 0 6px">…or use a sprite already in this project (newest first; ones saved from Pixel Art are marked):</p>
    <input id="ssQ" placeholder="Search sprites" aria-label="Search sprites" style="width:100%;min-height:40px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:inherit;padding:0 10px;margin-bottom:8px">
    <div class="ssgrid" id="ssGrid">${grid()}</div>
    <div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="btn" id="ssX">Cancel</button></div>`;
  m.hidden=false;const done=v=>{m.hidden=true;res(v)};
  $("ssX").onclick=()=>done(null);
  $("ssQ").oninput=e=>{q=e.target.value.trim().toLowerCase();$("ssGrid").innerHTML=grid()};
  $("ssGrid").onclick=e=>{const b=e.target.closest("[data-sp]");if(!b)return;const sp=C.sprites[b.dataset.sp];done({url:blobURL(sp.assetId),name:sp.name||"Sprite",own:false})};
  $("ssFile").onclick=()=>{const i=document.createElement("input");i.type="file";i.accept="image/*";
    i.onchange=()=>{const f=i.files[0];if(f)done({url:URL.createObjectURL(f),name:f.name,own:true})};i.click()}})}
async function sheetCutter(target){target=target||{kind:"anim"};const facing=target.kind==="facing",multi=facing&&!target.dir;
  if(!assets){notifyEd("Uploading needs edit access");return}
  const file=await pickSheetSource();if(!file)return;
  const url=file.url,img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=url}).catch(()=>null);
  if(!img.naturalWidth){notifyEd("That image couldn't be opened.");return}
  const IW=img.naturalWidth,IH=img.naturalHeight,base=file.name.replace(/\.[^.]+$/,"").slice(0,40)||"Frame";
  const st={fw:Math.min(IH,IW),fh:IH,ox:0,oy:0,gx:0,gy:0,skip:new Set()};
  const m=$("modal"),ni=(id,l,v)=>`<label class="sc"><span>${l}</span><input id="${id}" type="number" min="0" value="${v}"></label>`;
  $("modalIn").innerHTML=`<p style="margin:2px 0 8px"><b>Cut “${esc(file.name)}”</b> <span class="muted">(${IW}×${IH} px)</span></p>
    <div class="scgrid">${ni("cFW","Frame width (px)",st.fw)}${ni("cFH","Frame height (px)",st.fh)}${ni("cOX","Start x (px)",0)}${ni("cOY","Start y (px)",0)}${ni("cGX","Gap across (px)",0)}${ni("cGY","Gap down (px)",0)}</div>
    <div class="scwrap"><canvas id="cCv"></canvas></div><p class="muted" id="cInfo" style="font-size:12px;margin:6px 0"></p>
    ${multi?`<div id="cRows"></div>
    <div class="scgrid"><label class="sc"><span>Standing pose = frame no. in its row</span><input id="cStand" type="number" min="1" value="1"></label>
      <label class="sc"><span>Walk cycle</span><select id="cWalk"><option value="rest">the other frames, in order</option><option value="pp">all frames there and back (1-2-3-2)</option></select></label></div>
    <label style="display:flex;gap:6px;align-items:center;font-size:13px;margin:6px 0"><input type="checkbox" id="cRepl" checked> Replace the frames already set for those directions</label>`:facing?`<p class="muted" style="font-size:12px">The frames go to <b>${FDIR_NAMES[target.dir]}</b>, in order${(getPath(draft,target.p+"."+target.dir)||[]).length?" (after its current frames)":" — the first is the standing pose"}.</p>`:""}
    <label class="sc" style="max-width:none"><span>Name the new sprites</span><input id="cName" value="${esc(base)}"></label>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">Add frames</button></div>`;
  m.hidden=false;const cv=$("cCv"),g=cv.getContext("2d"),maxW=Math.min(560,innerWidth-60),sc=Math.max(1,Math.floor(maxW/IW))||1,scale=Math.min(maxW/IW,sc>1?sc:maxW/IW);
  cv.width=Math.round(IW*scale);cv.height=Math.round(IH*scale);
  const cells=()=>{const out=[];if(st.fw<1||st.fh<1)return out;for(let y=st.oy;y+st.fh<=IH;y+=st.fh+st.gy)for(let x=st.ox;x+st.fw<=IW;x+=st.fw+st.gx)out.push([x,y]);return out};
  const draw=()=>{g.imageSmoothingEnabled=false;g.clearRect(0,0,cv.width,cv.height);g.drawImage(img,0,0,cv.width,cv.height);const cs=cells();let n=0;
    cs.forEach(([x,y],i)=>{const k=x+","+y,off=st.skip.has(k);g.lineWidth=2;g.strokeStyle=off?"#ff5a5a":"#4fd1ff";g.strokeRect(x*scale+1,y*scale+1,st.fw*scale-2,st.fh*scale-2);
      if(off){g.fillStyle="#000a";g.fillRect(x*scale,y*scale,st.fw*scale,st.fh*scale)}else{n++;g.fillStyle="#4fd1ff";g.font=`bold ${Math.max(10,Math.min(16,st.fw*scale/3))}px system-ui`;g.fillText(n,x*scale+4,y*scale+Math.max(12,Math.min(18,st.fh*scale/3)))}});
    $("cInfo").textContent=cs.length?`${n} frame${n===1?"":"s"}, taken row by row. Tap a frame to leave it out (or put it back).`:"Those numbers don't fit any frames in the image.";
    if(multi)drawRows()};
  const DEF_ORDER=["down","left","right","up"];let rowDir={};
  const rowYs=()=>[...new Set(cells().map(c=>c[1]))];
  const drawRows=()=>{const ys=rowYs(),el=$("cRows");if(!el)return;
    el.innerHTML=ys.length?`<p class="muted" style="font-size:12px;margin:6px 0 2px">Which direction is each row?</p><div class="scgrid">${ys.map((y,i)=>{const v=rowDir[y]??(DEF_ORDER[i]||"");return `<label class="sc"><span>Row ${i+1}</span><select data-ry="${y}">${[["","— leave out —"],...Object.entries(FDIR_NAMES)].map(([k,l])=>`<option value="${k}"${k===v?" selected":""}>${l}</option>`).join("")}</select></label>`}).join("")}</div>`:"";
    ys.forEach((y,i)=>{if(rowDir[y]===undefined)rowDir[y]=DEF_ORDER[i]||""});
    el.querySelectorAll("select[data-ry]").forEach(se=>se.onchange=()=>{rowDir[+se.dataset.ry]=se.value})};
  const rd=()=>{rowDir={};st.fw=Math.max(1,+$("cFW").value||1);st.fh=Math.max(1,+$("cFH").value||1);st.ox=Math.max(0,+$("cOX").value||0);st.oy=Math.max(0,+$("cOY").value||0);st.gx=Math.max(0,+$("cGX").value||0);st.gy=Math.max(0,+$("cGY").value||0);st.skip.clear();draw()};
  ["cFW","cFH","cOX","cOY","cGX","cGY"].forEach(id=>$(id).oninput=rd);
  cv.onclick=e=>{const r=cv.getBoundingClientRect(),px=(e.clientX-r.left)*(cv.width/r.width)/scale,py=(e.clientY-r.top)*(cv.height/r.height)/scale;
    for(const [x,y] of cells())if(px>=x&&px<x+st.fw&&py>=y&&py<y+st.fh){const k=x+","+y;st.skip.has(k)?st.skip.delete(k):st.skip.add(k);draw();break}};
  draw();
  const ok=await new Promise(res=>{$("mNo").onclick=()=>res(false);$("mYes").onclick=()=>res(true)});
  const name=($("cName").value||base).trim().slice(0,50)||base,stand=multi?Math.max(1,Math.round(+$("cStand").value||1)):1,walk=multi?$("cWalk").value:"rest",repl=multi?$("cRepl").checked:false;
  let pick=cells().filter(([x,y])=>!st.skip.has(x+","+y));if(multi)pick=pick.filter(([x,y])=>rowDir[y]);m.hidden=true;
  if(!ok||!pick.length){if(file.own)URL.revokeObjectURL(url);return}
  const c2=document.createElement("canvas");c2.width=st.fw;c2.height=st.fh;const g2=c2.getContext("2d");let k=0;const added=[];
  try{for(const [x,y] of pick){status(`Cutting and uploading frame ${++k}/${pick.length}…`);g2.clearRect(0,0,st.fw,st.fh);g2.drawImage(img,x,y,st.fw,st.fh,0,0,st.fw,st.fh);
      const blob=await new Promise(r=>c2.toBlob(r,"image/png"));const r=await assets.upload(new File([blob],`${name}-${k}.png`,{type:"image/png"}));
      const dn=multi?FDIR_NAMES[rowDir[y]]+" ":facing?FDIR_NAMES[target.dir]+" ":"";
      const sid=uid("sp");const doc={name:`${name} ${dn}${k}`,assetId:r.id,order:Date.now()+k};C.sprites[sid]=doc;await db.collection("sprites").doc(sid).set(doc);added.push({sid,y})}
    placeCut(added);rebuild();renderForm();status(`Added ${added.length} frames — Save to keep them`)}
  catch(e){console.error(e);status("Cutting stopped: "+(e&&e.message||e),true);if(added.length){placeCut(added);renderForm()}}
  finally{if(file.own)URL.revokeObjectURL(url)}
  function placeCut(added){
    if(!facing){if(!Array.isArray(draft.frames))draft.frames=[];for(const a of added)draft.frames.push({sprite:a.sid});markDirty();return}
    const f=getPath(draft,target.p)||{};if(!getPath(draft,target.p))setPath(draft,target.p,f);
    if(!multi){f[target.dir]=[...(f[target.dir]||[]),...added.map(a=>a.sid)];markDirty();return}
    const byDir={};for(const a of added){const d=rowDir[a.y];(byDir[d]=byDir[d]||[]).push(a.sid)}   // rows given the same direction join up, top to bottom
    for(const d in byDir){const row=byDir[d],si=Math.min(stand,row.length)-1,st0=row[si];
      const cyc=walk==="pp"?[...row,...row.slice(1,-1).reverse()]:[...row.slice(si+1),...row.slice(0,si)];
      const seq=walk==="pp"?(()=>{const i=cyc.indexOf(st0);return [...cyc.slice(i+1),...cyc.slice(0,i+1)]})():cyc;     // there-and-back cycle, starting just after the standing pose
      const frames=[st0,...(row.length>1?seq:[])];f[d]=repl?frames:[...(f[d]||[]),...frames]}
    if(byDir.left)f.mirror=false;markDirty()}}
// ---- the Play animation step ----
function animEndFields(p,e,label){e=e||{};const isTile=e.kind==="tile",m=e.map&&e.map!=="world"?e.map:"world";
  const ni=(f,l)=>`<input class="n" data-p="${p}.${f}" data-k="n" type="number" min="1" aria-label="${l}" placeholder="${l}" value="${esc(e[f]??"")}" ${ro()}>`;
  return `<div class="anpos" style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="muted" style="width:38px">${label}</span>${sel(`${p}.kind`,isTile?"tile":"who",[["who","Someone"],["tile","A tile"]],{rr:1,aria:label+" — what"})}
    ${isTile?sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Map"})+(m==="world"?ni("c","Col")+ni("r","Row"):"")+ni("x","Tile x")+ni("y","Tile y")+(canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:""):sel(`${p}.who`,e.who||"self",whoOpts(),{aria:label+" — who"})}</div>`}
function animStepFields(p,s){const mode=s.mode||"on",a=C.anims&&C.anims[s.anim],reps=!a||a.mode==="loop"||a.mode==="pingpong";
  let h=sel(`${p}.anim`,s.anim||"",animOpts(),{rr:1,aria:"Animation"})+sel(`${p}.mode`,mode,[["on","On someone"],["at","At a place"],["fly","From A to B"]],{rr:1,aria:"Where"});
  const times=reps?`<label class="muted" style="display:flex;gap:6px;align-items:center">×<input class="n" data-p="${p}.times" data-k="n" type="number" min="1" max="99" value="${esc(s.times??1)}" aria-label="Times to play" ${ro()} style="width:56px"></label>`:"";
  if(mode==="on")h+=sel(`${p}.who`,s.who||"self",whoOpts(),{aria:"Who"})+sel(`${p}.as`,s.as||"replace",[["replace","in place of their sprite"],["over","over them"]],{aria:"How"})+times;
  else if(mode==="at"){const m=s.map&&s.map!=="world"?s.map:"world",ni=(f,l)=>`<input class="n" data-p="${p}.${f}" data-k="n" type="number" min="1" aria-label="${l}" placeholder="${l}" value="${esc(s[f]??"")}" ${ro()}>`;
    h+=`<div class="anpos" style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Map"})}${m==="world"?ni("c","Col")+ni("r","Row"):""}${ni("x","Tile x")}${ni("y","Tile y")}${canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:""}${times}</div>
      <span class="muted" style="flex:1 1 100%;font-size:12px">The tile is the animation's top-left corner${a&&((+a.w||1)>1||(+a.h||1)>1)?` (it covers ${+a.w||1}×${+a.h||1} tiles)`:""}.</span>`}
  else{h+=animEndFields(`${p}.from`,s.from,"From")+animEndFields(`${p}.to`,s.to,"To")
    +`<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${sel(`${p}.path`,s.path||"line",[["line","Straight line"],["arc","Arc"]],{rr:1,aria:"Path"})}${s.path==="arc"?`<label class="muted" style="display:flex;gap:4px;align-items:center">height<input class="n" data-p="${p}.arc" data-k="n" type="number" min="0" step="0.5" value="${esc(s.arc??2)}" aria-label="Arc height (tiles)" ${ro()} style="width:60px">tiles</label>`:""}
      <label class="muted" style="display:flex;gap:4px;align-items:center">takes<input class="n" data-p="${p}.sec" data-k="n" type="number" min="0.05" step="0.1" value="${esc(s.sec??1)}" aria-label="Seconds" ${ro()} style="width:64px">s</label>
      <label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-p="${p}.rotate" data-k="c" ${s.rotate?"checked":""} ${ro()}> turn to face where it's going</label></div>
      <span class="muted" style="flex:1 1 100%;font-size:12px">It keeps cycling its frames while it flies. If “To” is someone who's moving, it follows them.</span>`}
  if(!C.anims||!Object.keys(C.anims).length)h+=`<span class="warn" style="flex:1 1 100%;font-size:12px">Make an animation in Edit → Animations first.</span>`;
  return h}
