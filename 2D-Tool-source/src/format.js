// ======================= The 2D Tool project format =======================
// A project is a folder of files (usually inside a .zip). This file turns a project in memory into those files and back.
// No page or storage code here: it only needs JSON, Blob and (for zips) CompressionStream.
const FMT=(()=>{
  const FORMAT="2d-tool-project",VERSION=1;
  const FOLDERS={flags:"flags",locations:"places",items:"items",sprites:"sprites",tiletypes:"tile-types",rooms:"rooms",enemies:"enemies",abilities:"abilities",
    zones:"spawn-zones",anims:"animations",statuses:"statuses",pstamps:"stamps",ppal:"palettes",paproj:"pixel-art",gates:"gates",oneways:"one-ways"};
  const KINDS={npc:"people",object:"objects",step:"triggers",auto:"cutscenes"};
  const COLL_OF=Object.fromEntries([...Object.entries(FOLDERS).map(([c,f])=>[f,c]),...Object.values(KINDS).map(f=>[f,"things"])]);
  const LAYERS=[["ground","tiles"],["decoration","tdeco"],["above","tover"],["spawnZones","spawns"],["triggers","trigs"],["places","placemap"]];
  const LAYER_COLLS=new Set(LAYERS.map(l=>l[1]));
  const NOT_SAVED=new Set(["fileids","upgrade"]);                       // settings entries that are bookkeeping, not game data
  const folderOf=(coll,d)=>coll==="things"?KINDS[d.kind]||"people":FOLDERS[coll];
  const slugify=s=>String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60).replace(/-+$/,"")||"untitled";
  const json=o=>JSON.stringify(o,null,2)+"\n";
  const rows=(t,w)=>{const out=[];for(let i=0;i<t.length;i+=w)out.push(t.slice(i,i+w));return out};
  const blank=t=>/^\.*$/.test(t);
  const isPlain=o=>o&&typeof o==="object"&&!Array.isArray(o);
  // rewrite every reference in a record: exact ids (also after a "xx:" prefix, and as object keys), and flag names under "flag"
  function walk(o,ref,flag){
    if(typeof o==="string"){const r=ref(o);if(r!=null)return r;const m=/^([a-z]+:)(.+)$/s.exec(o);if(m){const q=ref(m[2]);if(q!=null)return m[1]+q}return o}
    if(Array.isArray(o))return o.map(v=>walk(v,ref,flag));
    if(isPlain(o)){const n={};for(const k of Object.keys(o)){const nk=ref(k);n[nk!=null?nk:k]=k==="flag"&&typeof o[k]==="string"?flag(o[k]):walk(o[k],ref,flag)}return n}
    return o}
  const ext=t=>({"image/jpeg":"jpg","image/svg+xml":"svg","image/webp":"webp","image/gif":"gif"}[t]||"png");
  const mime=p=>({jpg:"image/jpeg",svg:"image/svg+xml",webp:"image/webp",gif:"image/gif"}[p.split(".").pop()]||"image/png");

  // {collections, assets:{assetId:Blob}, saves:{slot1..}, name} → {files:{path: string|Blob}, fileids}
  // fileids remembers which file name each entry got, so renaming an entry never renames its file.
  function toFiles(P){
    const C=P.collections,files={},ids={...(P.fileids||{})},live={},used={},refs=new Map(),slugOf={};
    const key=(c,id)=>c+":"+id,take=(f,s)=>{const u=used[f]=used[f]||new Set();let n=s,i=2;while(u.has(n))n=s+"-"+i++;u.add(n);return n};
    const todo=[];
    for(const coll of [...Object.keys(FOLDERS),"things"]){if(coll==="paproj")continue;for(const id of Object.keys(C[coll]||{}))todo.push([coll,id,C[coll][id]])}
    const known=(coll,id)=>{const m=/^[a-z-]+--(.+)$/.exec(id);return m?m[1]:ids[key(coll,id)]};
    const by=(a,b)=>(+a[2].order||0)-(+b[2].order||0)||(a[1]<b[1]?-1:1);
    for(const pass of [true,false])for(const [coll,id,d] of todo.filter(t=>!!known(t[0],t[1])===pass).sort(by)){
      const f=folderOf(coll,d),s=take(f,known(coll,id)||slugify(d.name));slugOf[key(coll,id)]=s;live[key(coll,id)]=s;if(coll!=="tiletypes")refs.set(id,f+"/"+s)}
    const flagRef=new Map();for(const id of Object.keys(C.flags||{}))flagRef.set(C.flags[id].name,"flags/"+slugOf[key("flags",id)]);
    const ref=v=>refs.has(v)?refs.get(v):null;
    const flag=n=>{if(!n.trim())return n;if(!flagRef.has(n)){const s=take("flags",slugify(n));flagRef.set(n,"flags/"+s);files[`data/flags/${s}.json`]=json({name:n})}return flagRef.get(n)};
    const conv=o=>walk(o,ref,flag);
    for(const [coll,id,d] of todo){const f=folderOf(coll,d),s=slugOf[key(coll,id)],path=`data/${f}/${s}.json`;let o=d;
      if(coll==="sprites"){o={...d};delete o.importedFrom;const b=P.assets[d.assetId];delete o.assetId;if(b){o.image=`assets/sprites/${s}.${ext(b.type)}`;files[o.image]=b}}
      if(coll==="rooms"){o={...d};const w=+d.w||1,L={};delete o.t;
        for(const [name,c] of LAYERS){const t=c==="tiles"?d.t:(C[c]&&C[c]["room_"+id]||{}).t;if(typeof t==="string"&&t&&!blank(t))L[name]=rows(t,w)}if(Object.keys(L).length)o.layers=L}
      if(coll==="pstamps"){const n={tiles:"ground",deco:"decoration",over:"above"},L={};for(const k in d.data||{})L[n[k]||k]=rows(d.data[k],+d.w||1);o={...d,layers:L};delete o.data}
      files[path]=json(conv(o))}
    for(const id of Object.keys(C.paproj||{})){const s=slugOf["sprites:"+id];if(!s)continue;const d=C.paproj[id];let p=d.proj;try{p=JSON.parse(d.proj)}catch(_){}
      files[`data/pixel-art/${s}.json`]=json(conv({...d,proj:p}))}
    const W=(C.settings||{}).world||{},sub=+W.sub||32,cells={};
    for(const [name,c] of LAYERS)for(const id of Object.keys(C[c]||{})){const d=C[c][id];if(id.startsWith("room_")||d.c==null||typeof d.t!=="string"||blank(d.t))continue;
      const k=d.c+"_"+d.r;(cells[k]=cells[k]||{cell:[+d.c,+d.r],layers:{}}).layers[name]=rows(d.t,Math.round(Math.sqrt(d.t.length))||sub)}
    for(const k in cells){const L={};for(const [n] of LAYERS)if(cells[k].layers[n])L[n]=cells[k].layers[n];const [c,r]=cells[k].cell,p=n=>String(n).padStart(2,"0");files[`maps/overworld/${p(c)}_${p(r)}.json`]=json({cell:[c,r],layers:L})}
    for(const id of Object.keys(C.settings||{}))if(!NOT_SAVED.has(id)){const o={...C.settings[id]};if(id==="game")delete o.projectName;files[`settings/${id}.json`]=json(conv(o))}
    for(const s of Object.keys(P.saves||{}))if(P.saves[s]){const o=conv(P.saves[s]);if(o.state&&Array.isArray(o.state.flags))o.state.flags=P.saves[s].state.flags.map(flag);files[`saves/${s}.json`]=json(o)}
    files["game.json"]=json({format:FORMAT,version:VERSION,name:P.name||"My game"});
    files["FORMAT.md"]=DOC;
    return {files,fileids:live}}

  // {path: Uint8Array|string|Blob} → {collections, assets:{key:{blob,type}}, saves, fileids, name}. Throws an Error with a readable message if it isn't a project.
  async function fromFiles(input){
    const text=async v=>typeof v==="string"?v:v instanceof Blob?v.text():new TextDecoder().decode(v),J=async p=>{try{return JSON.parse(await text(input[p]))}catch(e){throw new Error(`${p} isn't valid JSON (${e.message})`)}};
    if(!input["game.json"])throw new Error("there's no game.json in it");
    const G=await J("game.json");if(G.format!==FORMAT)throw new Error("game.json isn't from 2D Tool");
    if(+G.version>VERSION)throw new Error("it was made by a newer version of 2D Tool");
    const collections={},assets={},saves={},fileids={},put=(c,i,d)=>{(collections[c]=collections[c]||{})[i]=d};
    for(const c of [...Object.keys(FOLDERS),"things","settings",...LAYER_COLLS])collections[c]={};
    const raw=[],refs=new Map(),flagName=new Map(),paths=Object.keys(input).sort();
    for(const p of paths){const m=/^data\/([a-z-]+)\/([^/]+)\.json$/.exec(p);if(!m||!COLL_OF[m[1]])continue;const coll=COLL_OF[m[1]],d=await J(p);
      const id=coll==="tiletypes"?"tt_"+d.code:coll==="paproj"?"sprites--"+m[2]:m[1]+"--"+m[2];raw.push([coll,id,d,m[2]]);
      if(coll==="tiletypes")fileids["tiletypes:"+id]=m[2];else if(coll!=="paproj")refs.set(m[1]+"/"+m[2],id);
      if(coll==="flags")flagName.set("flags/"+m[2],d.name||m[2])}
    const ref=v=>refs.has(v)?refs.get(v):null,flag=v=>flagName.has(v)?flagName.get(v):v,conv=o=>walk(o,ref,flag);
    const join=r=>Array.isArray(r)?r.join(""):String(r||"");
    for(const [coll,id,d0] of raw){const d=conv(d0);
      if(coll==="sprites"){const im=d.image;delete d.image;d.assetId="";
        if(im&&input[im]){const v=input[im],b=v instanceof Blob?v:new Blob([v],{type:mime(im)}),bytes=new Uint8Array(await b.arrayBuffer()),k=im+"#"+crc32(bytes).toString(16)+"-"+bytes.length;assets[k]={type:mime(im),blob:b.type?b:new Blob([bytes],{type:mime(im)})};d.assetId=k}}
      if(coll==="rooms"){const L=d.layers||{};delete d.layers;for(const [n,c] of LAYERS)if(L[n]){if(c==="tiles")d.t=join(L[n]);else put(c,"room_"+id,{room:id,t:join(L[n])})}}
      if(coll==="pstamps"){const n={ground:"tiles",decoration:"deco",above:"over"};d.data={};for(const k in d.layers||{})d.data[n[k]||k]=join(d.layers[k]);delete d.layers}
      if(coll==="paproj"&&typeof d.proj!=="string")d.proj=JSON.stringify(d.proj);
      put(coll,id,d)}
    for(const p of paths){let m;
      if(/^maps\/overworld\/[^/]+\.json$/.test(p)){const d=await J(p),[c,r]=d.cell||[];if(!(c>0&&r>0))throw new Error(p+" has no cell position");for(const [n,cl] of LAYERS)if(d.layers&&d.layers[n])put(cl,c+"_"+r,{c,r,t:join(d.layers[n])})}
      else if(m=/^settings\/([^/]+)\.json$/.exec(p))put("settings",m[1],conv(await J(p)));
      else if(m=/^saves\/(slot\d+)\.json$/.exec(p)){const o0=await J(p),o=conv(o0);if(o.state&&Array.isArray(o.state.flags))o.state.flags=o0.state.flags.map(flag);saves[m[1]]=o}}
    if(G.name)collections.settings.game={...(collections.settings.game||{}),projectName:G.name};   // the name is kept in game.json only
    return {format:FORMAT,version:VERSION,name:G.name||"",collections,assets,saves,fileids}}

  // ---- zip ----
  const T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
  function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
  const bytesOf=async v=>typeof v==="string"?new TextEncoder().encode(v):v instanceof Blob?new Uint8Array(await v.arrayBuffer()):v;
  const pipe=async(b,s)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
  let canDeflate=null;
  async function zip(files,onStep){
    if(canDeflate==null){try{new CompressionStream("deflate-raw");canDeflate=true}catch(_){canDeflate=false}}
    const parts=[],central=[];let off=0,n=0;const names=Object.keys(files).sort(),d=new Date(),time=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,date=(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate();
    for(const name of names){const raw=await bytesOf(files[name]),nb=new TextEncoder().encode(name),crc=crc32(raw);let data=raw,method=0;
      if(canDeflate&&raw.length>60&&!/\.(png|jpg|webp|gif)$/.test(name)){const c=await pipe(raw,new CompressionStream("deflate-raw"));if(c.length<raw.length){data=c;method=8}}
      const head=(central_)=>{const h=new DataView(new ArrayBuffer(central_?46:30));let p=0;const w2=v=>{h.setUint16(p,v,true);p+=2},w4=v=>{h.setUint32(p,v>>>0,true);p+=4};
        w4(central_?0x02014b50:0x04034b50);if(central_)w2(20);w2(20);w2(0x0800);w2(method);w2(time);w2(date);w4(crc);w4(data.length);w4(raw.length);w2(nb.length);w2(0);if(central_){w2(0);w2(0);w2(0);w4(0);w4(off)}return new Uint8Array(h.buffer)};
      central.push(head(true),nb);const lh=head(false);parts.push(lh,nb,data);off+=lh.length+nb.length+data.length;if(onStep&&++n%50===0)onStep(n,names.length)}
    const cs=central.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,names.length,true);e.setUint16(10,names.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
    return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:"application/zip"})}
  async function unzip(blob){
    const b=new Uint8Array(await blob.arrayBuffer()),v=new DataView(b.buffer);let e=b.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error("it isn't a complete zip file");
    const n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const out={};
    for(let i=0;i<n;i++){if(v.getUint32(p,true)!==0x02014b50)throw new Error("the zip is damaged");
      const method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),cl=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),kl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true),name=new TextDecoder().decode(b.subarray(p+46,p+46+nl)).replace(/\\/g,"/");p+=46+nl+xl+kl;
      if(name.endsWith("/"))continue;const ds=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),d=b.subarray(ds,ds+cl);let r;
      if(method===0)r=d.slice();else if(method===8)r=await pipe(d,new DecompressionStream("deflate-raw"));else throw new Error("the zip uses a compression this can't read");
      if(crc32(r)!==crc)throw new Error(name+" is damaged");out[name]=r}
    // the project may sit inside a folder of the zip
    const g=Object.keys(out).filter(k=>/(^|\/)game\.json$/.test(k)).sort((a,b)=>a.split("/").length-b.split("/").length)[0];if(!g)return out;
    const root=g.slice(0,-9);if(!root)return out;const o={};for(const k in out)if(k.startsWith(root))o[k.slice(root.length)]=out[k];return o}

  const DOC=`# 2D Tool project format, version 1

A project is a folder. 2D Tool reads and writes it as a .zip, or straight from a repo. Everything is JSON text, except the images.

| Path | What it is |
|---|---|
| \`game.json\` | Format name, version and the project's name. The folder that holds this file is the project. |
| \`settings/game.json\` | Player, start position, battle rules |
| \`settings/synth.json\` | Synth rules (only if they were changed) |
| \`settings/world.json\` | World size: \`w\` x \`h\` cells, each \`sub\` x \`sub\` tiles, and any base terrain |
| \`data/<type>/<id>.json\` | One entry per file |
| \`maps/overworld/CC_RR.json\` | One painted overworld cell (column, row), all layers |
| \`assets/sprites/<id>.png\` | Sprite images |
| \`saves/slot1.json\` ... | Play saves |

## Types

people, objects, triggers, cutscenes, rooms, places, items, enemies, abilities, statuses, flags, spawn-zones, tile-types, sprites, animations.
For the editor only: pixel-art (layers of a sprite with the same id), stamps, palettes.

## Rules

1. **The file name is the entry's id.** It is made from the first name the entry had, in lower-case-with-dashes, and never changes. The display name is \`name\` inside the file.
2. **Entries refer to each other as \`type/id\`**, for example \`"sprite": "sprites/hero-down-1"\` means \`data/sprites/hero-down-1.json\`. Flags work the same way: \`"flag": "flags/met-ana"\`. Samples add who it's from: \`"en:enemies/slime"\` or \`"th:people/ana"\`.
3. **A sprite file points to its picture** with a path from the project folder: \`"image": "assets/sprites/hero-down-1.png"\`.
4. **Painted layers are lists of text rows**, one character per tile. \`.\` means nothing painted. Layers: ground, decoration, above, spawnZones, triggers, places. An unpainted layer or cell is left out.
5. **Painted characters are codes**, up to 62 of each: ground, decoration and above use the \`code\` in \`data/tile-types\`; triggers use the \`code\` in \`data/triggers\`; places use the \`code\` in \`data/places\`; spawnZones uses \`1\`. Palettes list tile codes.
6. **Rooms** keep their painted layers in their own file, under \`layers\`.
7. Special words that aren't entries: \`player\`, \`self\`, \`world\` (the overworld) and \`__sel\` (the item the player picked).
`;
  return {FORMAT,toFiles,fromFiles,zip,unzip,crc32,bytesOf,slugify,DOC}})();
window.FMT=FMT;
