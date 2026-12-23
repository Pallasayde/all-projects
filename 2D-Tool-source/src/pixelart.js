// ======================= Pixel Art tab: Pixel Tiler, running inside the Studio =======================
// It runs in its own frame (its styles and keyboard shortcuts stay separate) and talks to the Studio through window.__studioPA.
let paLoaded=false;
function paFrame(){return $("paFrame")}
function paOpen(){if(paLoaded)return;paLoaded=true;
  const b=atob(PT_B64),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  paFrame().srcdoc=new TextDecoder().decode(u)}
async function paWhenReady(){for(let i=0;i<100;i++){try{const w=paFrame().contentWindow;if(w&&w.__pt)return w.__pt}catch(_){}await new Promise(r=>setTimeout(r,100))}return null}
// "Edit in Pixel Art" on a sprite's page
async function editInPixelArt(sid){setTab("pixelart");const pt=await paWhenReady();if(pt)pt.openSprite(sid)}
const PA_MAX=window.__local?12e6:900000;                                      // layered source kept beside the sprite (characters); bigger ones keep only the picture
window.__studioPA={
  ask:(t,d)=>askText(t,d??""),
  yes:(t,ok)=>askConfirm(t,ok||"OK"),
  // returns a message for Pixel Art to show (Studio messages aren't visible from inside the Pixel Art tab)
  async download(blob,name){
    // The file was made inside the Pixel Art frame, so its Blob belongs to that frame; the Android app rejects it (bad_request).
    // Copy the bytes into a Blob made here in the Studio page first.
    try{blob=new Blob([new Uint8Array(await blob.arrayBuffer())],{type:blob.type||""})}catch(_){}
    let dl=null;try{dl=window.claude&&await claude.use("downloads")}catch(_){}
    if(!dl){try{await saveFile(name,blob);return "Downloading "+name}catch(e){return "Couldn't save the file: "+(e&&e.message||e)}}
    try{await dl.save({filename:name,data:blob});return "Saved "+name}
    catch(e){const c=e&&e.code;console.warn("download failed",c,e);
      return c==="declined"?"Not saved (the save was cancelled)":c==="rate_limited"?"A save is already waiting for an answer — try again in a moment"
        :c==="host_unavailable"?"This Claude app can't save files. Open 2D Tool in a web browser or on a computer to download it."
        :c==="rejected_extension"||c==="extension_not_enabled"?"That file type can't be saved here":"Couldn't save the file ("+(c||e&&e.message||"unknown error")+")"}},
  canEdit:()=>!!(canEdit&&assets&&db),
  sprites:()=>byOrder("sprites").map(id=>({id,name:C.sprites[id].name||"Sprite",url:blobURL(C.sprites[id].assetId)})),
  spriteName:id=>C.sprites[id]?(C.sprites[id].name||"Sprite"):"",
  async saveSprite({blob,name,proj,id}){
    const f=new File([blob],(name||"sprite").replace(/[^\w\- ]+/g,"")+".png",{type:"image/png"}),r=await assets.upload(f);let sid=id,updated=false,warn="";
    if(sid&&C.sprites[sid]){const cur=C.sprites[sid],old=cur.assetId,T={...cur,assetId:r.id,name:cur.name||name};await db.collection("sprites").doc(sid).set(T);C.sprites[sid]=T;updated=true;
      if(old&&old!==r.id){try{await assets.delete(old)}catch(_){}}}
    else{sid=uid("sp");const T={name:name||"Sprite",assetId:r.id,order:Date.now()};await db.collection("sprites").doc(sid).set(T);C.sprites[sid]=T}
    const js=JSON.stringify(proj||null);
    if(proj&&js.length<=PA_MAX)await db.collection("paproj").doc(sid).set({proj:js,t:Date.now()});
    else{if(C.paproj&&C.paproj[sid])await db.collection("paproj").doc(sid).delete().catch(()=>{});if(proj)warn="Saved the picture. Its layers are too big to keep in the project — download a project file to keep them."}
    rebuild();if(activeTab==="edit"&&!draft)renderList();return {id:sid,updated,warn}},
  async loadProj(id){const d=C.paproj&&C.paproj[id];if(!d||!d.proj)return null;try{return JSON.parse(d.proj)}catch(_){return null}},
  makeTileType(sid,name){setTab("edit");cat="tiletypes";renderCats();newDraft();if(!draft)return;draft.sprite=sid;draft.name=name||draft.name;markDirty();renderForm();
    notify("New tile type with that sprite — set walls/floor and Save",2600)},
  tileSize:()=>ART_TILE,
  freeTileCodes:()=>{const used=new Set(Object.values(C.tiletypes).map(t=>t.code));return [...CODES].filter(ch=>!used.has(ch)).length},
  async makeTileTypes(list){const used=new Set(Object.values(C.tiletypes).map(t=>t.code)),codes=[...CODES].filter(ch=>!used.has(ch));let o=Date.now(),n=0;
    for(const it of list){const code=codes.shift();if(!code)break;
      const r=await assets.upload(new File([it.blob],it.name.replace(/[^\w\- ]+/g,"")+".png",{type:"image/png"})),sid=uid("sp"),SP={name:it.name,assetId:r.id,order:o};
      await db.collection("sprites").doc(sid).set(SP);C.sprites[sid]=SP;
      const T={name:it.name,color:it.color||"#888888",solid:false,oneway:"",sprite:sid,code,order:o++};await db.collection("tiletypes").doc("tt_"+code).set(T);C.tiletypes["tt_"+code]=T;n++}
    rebuild();setTab("edit");cat="tiletypes";draft=null;renderCats();renderList();
    notify(`Made ${n} tile type${n===1?"":"s"} (all floor — open one to make it a wall)`,3000)},
  async saveAnim({name,mode,frames,w,h}){const ids=[];let k=0;
    for(const fr of frames){const r=await assets.upload(new File([fr.blob],`${name}-${++k}.png`,{type:"image/png"})),sid=uid("sp"),T={name:`${name} ${k}`,assetId:r.id,order:Date.now()+k};
      await db.collection("sprites").doc(sid).set(T);C.sprites[sid]=T;ids.push({sprite:sid,ms:fr.ms})}
    const ts=ART_TILE,aid=uid("an"),A={name,w:Math.max(1,Math.round(w/ts)),h:Math.max(1,Math.round(h/ts)),defMs:frames[0]?.ms||120,mode:["loop","once","pingpong"].includes(mode)?mode:"loop",frames:ids,order:Date.now()};
    await db.collection("anims").doc(aid).set(A);C.anims[aid]=A;rebuild();setTab("edit");cat="anims";renderCats();openEditorDraft("anims",aid,C.anims[aid]);notify(`Made the animation “${name}”`,2200)}
};
