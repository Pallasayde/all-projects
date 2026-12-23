
// ======================= Edit =======================
const TCATS={t_trig:"Floor triggers",t_door:"Doors",t_npc:"People",t_obj:"Objects",t_auto:"Cutscenes"};
const thingCat=t=>t.kind==="npc"?"t_npc":t.kind==="object"?"t_obj":t.kind==="auto"?"t_auto":isDoor(t)?"t_door":"t_trig";
const isThingCat=c=>c in TCATS;
const TSING={t_trig:"Floor trigger",t_door:"Door",t_npc:"Person",t_obj:"Object",t_auto:"Cutscene"};
const CATS=[["all","All"],...Object.entries(TCATS),["flags","Flags"],["rooms","Rooms"],["locations","Places"],["items","Items"],["enemies","Enemies"],["abilities","Abilities"],["statuses","Statuses"],["synth","Synth"],["zones","Spawn zones"],["sprites","Sprites"],["anims","Animations"],["tiletypes","Tile types"],["settings","Settings"],["check","Check"]];
let cat="all",draft=null,dColl=null,dId=null,dirty=false,filter="",lastCheck=null,doorForm=null;
const flagDL=document.createElement("datalist");flagDL.id="flagList";document.body.appendChild(flagDL);
function allFlags(){
  const f=new Set();
  const scan=o=>{for(const c of o.appearsWhen||[])c.type==="flag"&&c.flag&&f.add(c.flag);for(const c of o.openWhen||[])c.type==="flag"&&c.flag&&f.add(c.flag);
    for(const p of o.pages||[]){for(const c of p.when||[])c.type==="flag"&&c.flag&&f.add(c.flag);for(const a of pageActs(p))a.flag&&f.add(a.flag)}};
  for(const coll of ["things","gates"])for(const id in C[coll])scan(C[coll][id]);
  for(const n of flagIndex().keys())f.add(n);
  return [...f].sort((a,b)=>a.localeCompare(b));
}
onChange.push(()=>{flagDL.innerHTML=allFlags().map(f=>`<option value="${esc(f)}"></option>`).join("");if(activeTab==="edit"&&!draft&&cat!=="check"&&!bulkBusy)renderEditor()});
const ro=()=>canEdit?"":"disabled";
const opt=(opts,v)=>opts.map(([val,lab])=>`<option value="${esc(val)}" ${String(val)===String(v??"")?"selected":""}>${esc(lab)}</option>`).join("");
const sel=(p,v,opts,o={})=>`<select data-p="${p}" ${o.k?`data-k="${o.k}"`:""} ${o.rr?'data-rr="1"':""} ${o.reset?`data-reset="${o.reset}"`:""} ${o.aria?`aria-label="${esc(o.aria)}"`:""} ${ro()}>${opt(opts,v)}</select>`;
const fIn=(label,p,v,o={})=>`<label class="f"><span>${label}</span><input data-p="${p}" ${o.rr?'data-rr="1"':""} ${o.k?`data-k="${o.k}"`:""} ${o.k==="n"?'type="number" inputmode="numeric"':""} ${o.list?`list="${o.list}"`:""} ${o.ph?`placeholder="${esc(o.ph)}"`:""} value="${esc(v??"")}" ${ro()}></label>`;
const fSel=(label,p,v,opts,o={})=>`<label class="f"><span>${label}</span>${sel(p,v,opts,o)}</label>`;
const itemOpts=()=>[["","— item —"],...byOrder("items").map(id=>[id,C.items[id].name||"(unnamed)"])];
const locIds=()=>byOrder("locations");
const locOpts=()=>[["","— place —"],...locIds().map(id=>[id,C.locations[id].name])];
const spriteOpts=()=>[["","None (default look)"],...byOrder("sprites").map(id=>[id,C.sprites[id].name||"(unnamed)"])];
const mapOpts=()=>[["world","Overworld"],...byOrder("rooms").map(id=>[id,"Room: "+(C.rooms[id].name||"(unnamed)")])];
const ttOpts=()=>[["","— tile type —"],...byOrder("tiletypes").map(id=>[C.tiletypes[id].code,(C.tiletypes[id].name||"?")+(C.tiletypes[id].solid?" (wall)":"")])];
const abilOpts=()=>[["","— ability —"],...byOrder("abilities").map(id=>[id,C.abilities[id].name||"(unnamed)"])];
const enemyOpts=()=>[["","— enemy —"],...byOrder("enemies").map(id=>[id,C.enemies[id].name||"(unnamed)"])];
const peopleOpts=()=>byOrder("things").filter(id=>C.things[id].kind==="npc").map(id=>[id,(C.things[id].name||"(unnamed)")+" — "+whereThing(C.things[id])]);
function idList(p,list,opts,addLabel,tpl){return `<div class="rows">${(list||[]).map((v,i)=>`<div class="row">${sel(`${p}.${i}`,v,opts(),{aria:addLabel})}${xBtn(`${p}.${i}`)}</div>`).join("")}</div>${addBtn(p,tpl,addLabel)}`}
function statGrid(p,v,defs){v=v||{};return `<div class="grid4" style="grid-template-columns:repeat(3,1fr)">${STATS.map(([k,l])=>fIn(l,`${p?p+".":""}${k}`,v[k]??defs[k]??0,{k:"n"})).join("")}</div>`}
const colorIn=(label,p,v,def)=>`<label class="f"><span>${label}</span><input type="color" data-p="${p}" value="${esc(/^#[0-9a-f]{6}$/i.test(v||"")?v:def)}" ${ro()} style="height:44px;padding:2px"></label>`;
const SIDES=[["N","North side"],["E","East side"],["S","South side"],["W","West side"]];
const xBtn=p=>canEdit?`<button class="x" data-act="del" data-p="${p}" type="button" aria-label="Remove">✕</button>`:"";
const addBtn=(p,tpl,label)=>canEdit?`<button class="addb" data-act="add" data-p="${p}" data-tpl="${tpl}" type="button">${label}</button>`:"";
function condsHTML(p,list,empty="No conditions — always.",o={}){
  list=list||[];
  return `<div class="rows">${list.map((c,i)=>condRow(`${p}.${i}`,c,o)).join("")}</div>${list.length?"":`<div class="muted" style="margin-bottom:6px">${empty}</div>`}${addBtn(p,"cond","+ Condition")}`;
}
function condRow(p,c,o={}){
  const type=sel(`${p}.type`,c.type||"flag",[["flag","Flag"],["item","Item"],["visited","Place"],["gold","Gold"],["party","Party"],["inParty","Person in party"],["at","Person is in"],["knows","Knows ability"],["hasStatus","Has status"],["battery","Synth battery"],["hasSample","Has sample"],["synthUse","Synth function used"],["temp","Object Temp"],["charge","Object Charge"],...(o.sel||c.type==="selected"?[["selected","Selected item"]]:[])],{reset:"cond",rr:1,aria:"Condition type"});
  let val,is;const sx=synthCondHTML(p,c);
  if(sx){[val,is]=sx}
  else if(c.type==="selected"){const its=c.items||[];
    val=`<div style="display:flex;flex-direction:column;gap:4px;width:100%">${its.map((v,j)=>`<div style="display:flex;gap:4px">${sel(`${p}.items.${j}`,v,itemOpts(),{aria:"Item"})}${xBtn(`${p}.items.${j}`)}</div>`).join("")}${addBtn(`${p}.items`,"itemRef","+ Item")}</div>`;
    is=sel(`${p}.is`,c.is===false?"0":"1",its.filter(Boolean).length?[["1","is one of these"],["0","is none of these"]]:[["1","was selected (anything)"],["0","nothing was selected"]],{k:"b"})}
  else if(c.type==="item"){val=sel(`${p}.item`,c.item,itemOpts(),{aria:"Item"})+`<input class="n" data-p="${p}.n" data-k="n" type="number" min="1" value="${esc(c.n||1)}" aria-label="How many" ${ro()}>`;
    is=sel(`${p}.is`,c.is===false?"0":"1",[["1","has"],["0","doesn't have"]],{k:"b"})}
  else if(c.type==="inParty"||c.type==="at"){const whoS=sel(`${p}.who`,c.who||"self",[["self","This person"],...(c.type==="at"?[["player","Player"]]:[]),...peopleOpts()],{aria:"Who"});
    val=whoS+(c.type==="at"?sel(`${p}.place`,c.place||"",[["","Pick a place or room"],...locIds().map(l=>[l,locName(l)]),...byOrder("rooms").map(r=>[r,"Room: "+(C.rooms[r].name||"?")])],{aria:"Place or room"}):"");
    is=sel(`${p}.is`,c.is===false?"0":"1",c.type==="at"?[["1","is in it"],["0","isn't in it"]]:[["1","is in the party"],["0","isn't in the party"]],{k:"b"})}
  else if(c.type==="battery"){val=`<input class="n" data-p="${p}.n" data-k="n" type="number" min="0" value="${esc(c.n??1)}" aria-label="Amount" ${ro()}>`;is=sel(`${p}.is`,c.is===false?"0":"1",[["1","is at least"],["0","is less than"]],{k:"b"})}
  else if(c.type==="hasSample"){val=sel(`${p}.sample`,c.sample||"",[["","— sample —"],...sampleOpts()],{aria:"Sample"});is=sel(`${p}.is`,c.is===false?"0":"1",[["1","in the Library"],["0","not in the Library"]],{k:"b"})}
  else if(c.type==="knows"||c.type==="hasStatus"){const whoS=sel(`${p}.who`,c.who||"player",[["player","Player"],["self","This person"],...peopleOpts()],{aria:"Who"});
    val=whoS+(c.type==="knows"?sel(`${p}.ability`,c.ability||"",abilOpts(),{aria:"Ability"}):sel(`${p}.status`,c.status||"",statusOpts("any status"),{aria:"Status"}));
    is=sel(`${p}.is`,c.is===false?"0":"1",c.type==="knows"?[["1","knows it"],["0","doesn't know it"]]:[["1","has it"],["0","doesn't have it"]],{k:"b"})}
  else if(c.type==="party"){val=`<span class="muted" style="align-self:center">(holds ${PARTY_MAX} including the player)</span>`;is=sel(`${p}.is`,c.is===false?"0":"1",[["1","is full"],["0","is not full"]],{k:"b"})}
  else if(c.type==="gold"){val=`<input class="n" data-p="${p}.n" data-k="n" type="number" min="0" value="${esc(c.n??10)}" aria-label="Gold" ${ro()}>`;is=sel(`${p}.is`,c.is===false?"0":"1",[["1","at least"],["0","less than"]],{k:"b"})}
  else if(c.type==="visited"){val=sel(`${p}.loc`,c.loc,locOpts(),{aria:"Place"});is=sel(`${p}.is`,c.is===false?"0":"1",[["1","visited"],["0","not visited"]],{k:"b"})}
  else{val=`<input data-p="${p}.flag" list="flagList" placeholder="Flag name" aria-label="Flag" value="${esc(c.flag||"")}" ${ro()}>`;is=sel(`${p}.is`,c.is===false?"0":"1",[["1","is on"],["0","is off"]],{k:"b"})}
  return `<div class="row cr"><span class="ty">${type}</span><span class="va">${val}</span><span class="is">${is}</span>${xBtn(p)}</div>`;
}
function actRow(p,a){
  const type=sel(`${p}.type`,a.type||"flagOn",[["flagOn","Turn flag on"],["flagOff","Turn flag off"],["give","Give item"],["take","Take item"],["warp","Go to (door / warp)"]],{reset:"act",rr:1,aria:"Action"});
  if(a.type==="warp"){const m=a.map&&a.map!=="world"?a.map:"world",ni=(f,l)=>`<input class="n" data-p="${p}.${f}" data-k="n" type="number" min="1" aria-label="${l}" placeholder="${l}" value="${esc(a[f]??"")}" ${ro()}>`;
    const where=m==="world"?ni("c","Col")+ni("r","Row")+ni("x","Tile x")+ni("y","Tile y")+(canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:""):ni("x","Tile x")+ni("y","Tile y");
    return `<div class="row ar"><span class="ty">${type}</span><span class="va" style="flex-wrap:wrap">${sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Destination map"})}${where}</span>${xBtn(p)}</div>`;}
  const val=(a.type==="give"||a.type==="take")?sel(`${p}.item`,a.item,itemOpts(),{aria:"Item"})+`<input class="n" data-p="${p}.n" data-k="n" type="number" min="1" value="${esc(a.n||1)}" aria-label="How many" ${ro()}>`
    :`<input data-p="${p}.flag" list="flagList" placeholder="Flag name" aria-label="Flag" value="${esc(a.flag||"")}" ${ro()}>`;
  return `<div class="row ar"><span class="ty">${type}</span><span class="va">${val}</span>${xBtn(p)}</div>`;
}
// Face / Speech bubble / Character animation: one row per person, plus "all at once" or "one by one over N seconds".
// ---- Speaking portraits (people + the player) ----
function portraitsHTML(p,list){list=list||[];const so=spriteOpts(),ao=animOpts();
  return `<div class="sec">Portraits (shown when they speak)</div><p class="help">A larger picture beside the text box when this character talks. Name each expression (Normal, Happy, Angry…); Say and Multiple choice steps pick one by name. The first is their default. An animation loops while the box is open (a talking mouth, blinking).</p>
    ${list.map((e,i)=>{const k=e.kind==="anim"?"anim":"sprite",th=k==="sprite"&&e.sprite&&C.sprites[e.sprite]?`<span class="ptthumb" style="background-image:url('${blobURL(C.sprites[e.sprite].assetId)}')"></span>`:k==="anim"&&C.anims[e.anim]?`<span class="ptthumb" style="background-image:url('${blobURL((C.sprites[animFirst(C.anims[e.anim])]||{}).assetId)}')"></span>`:`<span class="ptthumb"></span>`;
      return `<div class="aframe">${th}<input data-p="${p}.${i}.name" placeholder="${i?"Expression name":"Normal"}" aria-label="Expression ${i+1} name" value="${esc(e.name||"")}" ${ro()} style="flex:1 1 110px;min-width:0">${sel(`${p}.${i}.kind`,k,[["sprite","Sprite"],["anim","Animation"]],{rr:1,aria:"Kind"})}${k==="anim"?sel(`${p}.${i}.anim`,e.anim||"",ao,{rr:1,aria:"Animation"}):sel(`${p}.${i}.sprite`,e.sprite||"",so,{rr:1,aria:"Sprite"})}${i===0?`<span class="muted" style="font-size:12px">default</span>`:""}
        ${canEdit?`<button class="mini" type="button" data-act="up" data-p="${p}.${i}" aria-label="Move up" ${i?"":"disabled"}>↑</button><button class="mini" type="button" data-act="down" data-p="${p}.${i}" aria-label="Move down" ${i<list.length-1?"":"disabled"}>↓</button>`:""}${xBtn(`${p}.${i}`)}</div>`}).join("")}
    <div style="margin:6px 0 12px">${addBtn(p,"portrait","+ Portrait")}</div>`}
// whose portrait a Say/Choice step will show (as best the editor can tell), and that person's expression names
function stepSpeakerId(s){const src=s.portrait||"auto";if(src==="none")return null;if(src==="player")return "player";
  const self=dColl==="things"&&draft&&draft.kind==="npc"?(dId||"__draft"):null;if(src==="self")return self;if(src!=="auto")return src;
  if(s.speaker==="-")return null;const typed=(s.speaker||"").trim().toLowerCase();if(!typed)return self;
  if(typed===(settings().playerName||"Hero").toLowerCase()||typed==="{{player}}")return "player";if(self&&(draft.name||"").toLowerCase()===typed)return self;
  for(const id in C.things){const t=C.things[id];if(t.kind==="npc"&&(t.name||"").toLowerCase()===typed)return id}return null}
function portraitRow(p,s){const who=stepSpeakerId(s),L=who==="__draft"?draft.portraits||[]:who==="player"?(dColl==="settings"&&draft?draft.playerPortraits:settings().playerPortraits)||[]:who?(dColl==="things"&&who===dId?draft.portraits:C.things[who]?.portraits)||[]:[];
  const people=Object.keys(C.things).filter(id=>C.things[id].kind==="npc").sort((a,b)=>(C.things[a].name||"").localeCompare(C.things[b].name||"")).map(id=>[id,C.things[id].name||"(unnamed)"]);
  const names=[...new Set(L.map(e=>(e.name||"").trim()).filter(Boolean))];let cur=(s.expr||"").trim();const hit=names.find(n=>n.toLowerCase()===cur.toLowerCase());if(hit)cur=hit;else if(cur)names.push(cur);
  const note=s.portrait==="none"?"":!who?"no portrait (the speaker isn't a person with portraits)":!L.length?"this person has no portraits yet":"";
  return `<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="muted">Portrait</span>${sel(`${p}.portrait`,s.portrait||"auto",[["auto","Automatic (the speaker)"],["none","None"],["self","This person"],["player","The player"],...people],{rr:1,aria:"Portrait of"})}
    ${s.portrait==="none"?"":sel(`${p}.expr`,cur,[["",L.length?`Default (${(L[0].name||"Normal")})`:"Default"],...names.map(n=>[n,n])],{aria:"Expression"})}${note?`<span class="muted" style="font-size:12px">${esc(note)}</span>`:""}</div>`}
// ---- Battle sprites: front (facing the player — how enemies are seen) and back (seen from behind — your party) ----
function battleLookHTML(fp,bp,f,b,who){const so=spriteOpts(),ao=animOpts();
  const row=(p,l,lab,used)=>{l=l||{};const k=l.kind==="anim"?"anim":"sprite",sid=k==="anim"?animFirst(C.anims[l.anim]||{}):l.sprite,sp=sid&&C.sprites[sid];
    return `<div class="aframe"><span class="ptthumb" style="${sp?`background-image:url('${blobURL(sp.assetId)}')`:""}"></span><span style="flex:0 0 auto;min-width:96px"><b>${lab}</b><br><span class="muted" style="font-size:12px">${used}</span></span>${sel(`${p}.kind`,k,[["sprite","Sprite"],["anim","Animation"]],{rr:1,aria:lab+" kind"})}${k==="anim"?sel(`${p}.anim`,l.anim||"",animOpts("— none —"),{rr:1,aria:lab+" animation"}):sel(`${p}.sprite`,l.sprite||"",so,{rr:1,aria:lab+" sprite"})}</div>`};
  const uses=who==="enemy"?["used in battle","when on your side (later: summons)"]:["when facing you in battle","in your party in battle"];
  return `<div class="sec">Battle sprites (optional)</div><p class="help">Your party is seen from behind and enemies from the front. If the one needed is missing, the other is used, then the single Sprite, then a coloured box. An animation loops (breathing, flickering flames).</p>
    ${row(fp,f,"Front",uses[0])}${row(bp,b,"Back",uses[1])}`}
// ---- Facing & walking sprites editor (people + the player) ----
const FDIRS=[["down","Down (facing you)"],["up","Up (back)"],["left","Left"],["right","Right"]];
function facingHTML(p,f){f=f||{};const so=spriteOpts();
  const row=([k,l])=>{const fr=f[k]||[],mir=k==="left"&&f.mirror;
    return `<div class="frow"><div class="fh"><b>${l}</b><canvas class="fprev" data-dir="${k}" width="48" height="48" aria-hidden="true"></canvas></div>
      ${mir?`<p class="muted" style="margin:2px 0">Uses Right, flipped.</p>`:`<div class="fframes">${fr.map((sid,i)=>`<span class="fchip"><span class="muted">${i?i===1?"walk 1":"walk "+i:"stand"}</span>${sel(`${p}.${k}.${i}`,sid,so,{rr:1,aria:`${l} frame ${i+1}`})}${xBtn(`${p}.${k}.${i}`)}</span>`).join("")}${addBtn(`${p}.${k}`,"frame",fr.length?"+ walk frame":"+ standing frame")}${canEdit?`<button class="mini" type="button" data-act="sheetcut" data-fp="${p}" data-dir="${k}" style="padding:0 8px">✂ From a sprite sheet…</button>`:""}</div>`}
      ${k==="left"&&canEdit?`<label style="display:flex;gap:6px;align-items:center;font-size:13px;margin-top:4px"><input type="checkbox" data-p="${p}.mirror" data-k="c" data-rr="1" ${f.mirror?"checked":""}> Use Right, flipped (no separate Left sprites)</label>`:""}</div>`};
  return `<div class="sec">Facing &amp; walking sprites (optional)</div>
    <p class="help">Frame 1 of each direction is the standing pose; any more frames play in order as the walk cycle. A direction with no frames uses Down; with none at all, the single Sprite above is used. Battles keep using the single Sprite.</p>
    ${canEdit?`<p><button class="btn" type="button" data-act="sheetcut" data-fp="${p}" data-dir="">✂ Cut a walk sheet into these directions…</button> <span class="muted" style="font-size:12px">One row per direction; you say which row is which.</span></p>`:""}
    ${FDIRS.map(row).join("")}
    <label class="f"><span>Walk speed (walk frames per tile moved)</span><input data-p="${p}.rate" data-k="n" type="number" min="0.5" max="8" step="0.5" value="${esc(f.rate??2)}" ${ro()}></label>`}
let fprevRAF=0;
function runFacingPreview(){cancelAnimationFrame(fprevRAF);const cs=[...document.querySelectorAll("canvas.fprev")];if(!cs.length||!draft)return;
  const path=cs[0].closest("[data-fpath]")?.dataset.fpath;const tick=t=>{if(!cs[0].isConnected)return;const f=getPath(draft,path)||{};
    for(const c of cs){const g=c.getContext("2d");g.clearRect(0,0,48,48);g.imageSmoothingEnabled=false;const d=facingFrames(f,c.dataset.dir);if(!d)continue;
      const walk=d.fr.length>1?d.fr.slice(1):d.fr,sid=walk[Math.floor(t/1000*4*(+f.rate||2)/2)%walk.length],im=spriteImg[sid];if(!im||!im.naturalWidth)continue;
      const h=48*im.naturalHeight/im.naturalWidth,sc=Math.min(1,48/h),w=48*sc,hh=h*sc;g.save();if(d.flip){g.translate(48,0);g.scale(-1,1)}g.drawImage(im,(48-w)/2,48-hh,w,hh);g.restore()}
    fprevRAF=requestAnimationFrame(tick)};fprevRAF=requestAnimationFrame(tick)}
function multiRows(p,s,tpl,fields,verb){const more=s.more||[];
  const row=(q,e,x)=>`<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">${sel(`${q}.who`,e.who||"self",whoOpts(),{aria:"Who"})}${fields(q,e)}${x}</div>`;
  return `<div style="flex:1 1 100%;display:flex;flex-direction:column;gap:6px">${row(p,s,"")}${more.map((m,j)=>row(`${p}.more.${j}`,m,xBtn(`${p}.more.${j}`))).join("")}${addBtn(`${p}.more`,tpl,"+ Someone else")}</div>`
    +(more.length?`<div style="flex:1 1 100%;display:flex;gap:6px;align-items:center;flex-wrap:wrap">${sel(`${p}.timing`,s.timing||"all",[["all","All at once"],["seq","One by one"]],{rr:1,aria:"Timing"})}${s.timing==="seq"?`<span class="muted">over</span><input class="n" data-p="${p}.over" data-k="n" type="number" min="0" max="30" step="0.1" aria-label="Seconds" value="${esc(s.over??1)}" ${ro()}><span class="muted">seconds — a new ${esc(verb.split(" ")[0])} every ${esc(String(Math.round(((+(s.over??1))/(more.length+1))*100)/100))}s, in list order</span>`:""}</div>`:"")}
function bubbleFields(q,e){const k=e.bkind||"preset";
  return sel(`${q}.bkind`,k,[["preset","Emote"],["text","Typed text"],["sprite","Sprite"]],{rr:1,aria:"Bubble kind"})
    +(k==="text"?`<input data-p="${q}.text" placeholder="What they say (text codes work)" aria-label="Bubble text" value="${esc(e.text||"")}" ${ro()} style="flex:1 1 160px">`
     :k==="sprite"?sel(`${q}.sprite`,e.sprite||"",[["","Choose a sprite…"],...spriteOpts().slice(1)],{rr:1,aria:"Sprite"})
     :sel(`${q}.glyph`,e.glyph||"!",[["!","!"],["?","?"],["…","…"],["♪","♪"],["♥","♥"]],{aria:"Emote"}))}
const STEP_TYPES=[["say","Say text"],["ask","Ask Yes/No (branches)"],["choice","Multiple choice (branches)"],["if","If (branches on conditions)"],["move","Move"],["face","Face"],["emote","Speech bubble"],["charAnim","Character animation"],["anim","Play animation"],["wait","Wait"],["waitFor","Wait for moves to finish"],["pan","Pan camera"],["fadeOut","Fade out"],["fadeIn","Fade in"],
  ["tie","Tie — follow someone"],["untie","Untie"],["stop","End cutscene"],
  ["battle","Battle"],["join","Join the party"],["leave","Leave the party"],["heal","Heal the party"],["affect","Select and affect party member"],["equip","Give & equip item"],["learn","Learn ability"],["forget","Forget ability"],["battery","Change synth battery"],["rack","Set synth rack size"],["sample","Give / remove a sample"],["ifSynth","If the synth… (branches)"],["setTemp","Set an object’s Temp"],["setCharge","Set an object’s Charge"],["imbue","Imbue weapon / armour with an element"],
  ["flagOn","Turn flag on"],["flagOff","Turn flag off"],["give","Give item"],["take","Take item"],["selectItem","Select an item (inventory or a list)"],
  ["showGold","Show current Gold"],["hideGold","Hide current Gold"],["gainGold","Gain Gold"],["loseGold","Lose Gold"],["warp","Door / warp (a Move preset)"]];
const whoOpts=()=>[["self","This thing"],["player","Player"],...byOrder("things").filter(id=>["npc","object"].includes(C.things[id].kind)).map(id=>[id,(C.things[id].name||"(unnamed)")+" — "+whereThing(C.things[id])])];
const DIRS_O=[["up","Up"],["down","Down"],["left","Left"],["right","Right"]];
function stepFields(p,s){
  const ni=(f,l,min=1)=>`<input class="n" data-p="${p}.${f}" data-k="n" type="number" min="${min}" aria-label="${l}" placeholder="${l}" value="${esc(s[f]??"")}" ${ro()}>`;
  switch(s.type){
    case "say":return sel(`${p}.show`,s.show||"box",[["box","In a textbox"],["top","Top center of screen"]],{rr:1,aria:"Show"})+(s.show==="top"?`<span class="muted" style="flex:1 1 100%;font-size:12px">Shows briefly at the top of the screen (like “Got Potion”) and the cutscene carries on without waiting. Each line shows in turn.</span>`:"")+(s.show==="top"?"":`<input data-p="${p}.speaker" placeholder="Speaker (blank = default, - = none)" aria-label="Speaker" value="${esc(s.speaker||"")}" ${ro()} style="flex:1 1 100%">`)+`${portraitRow(p,s)}<textarea data-p="${p}.text" aria-label="Text" placeholder="Each line is one text box" ${ro()} style="flex:1 1 100%;min-height:70px;border-radius:8px;border:1px solid var(--line);background:var(--panel);padding:6px 10px;font-size:16px">${esc(s.text||"")}</textarea>`;
    case "ask":return `<input data-p="${p}.text" placeholder="Question" aria-label="Question" value="${esc(s.text||"")}" ${ro()} style="flex:1 1 100%">`;
    case "choice":return `<input data-p="${p}.speaker" placeholder="Speaker (blank = default, - = none)" aria-label="Speaker" value="${esc(s.speaker||"")}" ${ro()} style="flex:1 1 100%">${portraitRow(p,s)}<input data-p="${p}.text" placeholder="Question or prompt" aria-label="Prompt" value="${esc(s.text||"")}" ${ro()} style="flex:1 1 100%">`
      +`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">B button ${sel(`${p}.cancel`,s.cancel??"",[["","does nothing (must pick)"],...(s.options||[]).map((o,k)=>[String(k),"picks “"+((o.label||"").trim()||"Choice "+(k+1))+"”"])],{aria:"B button"})}</label>`;
    case "tie":return sel(`${p}.who`,s.who||"self",whoOpts().filter(o=>o[0]!=="player"),{aria:"Who follows"})+`<span class="muted" style="flex:0 0 auto;align-self:center">follows</span>`+sel(`${p}.to`,s.to||"player",whoOpts(),{aria:"Follows whom"});
    case "untie":return sel(`${p}.who`,s.who||"self",whoOpts().filter(o=>o[0]!=="player"),{aria:"Who stops following"})+`<span class="muted" style="flex:0 0 auto;align-self:center">stops following and stays put</span>`;
    case "stop":return `<span class="muted">The cutscene ends here — nothing after this runs.</span>`;
    case "move":return moveFields(p,s,ni);
    case "face":{const FD=[...DIRS_O,["toward","Toward the player"]];
      return multiRows(p,s,"faceMore",(q,e)=>sel(`${q}.dir`,e.dir||"down",FD,{aria:"Direction"}),"turns")}
    case "emote":return multiRows(p,s,"bubbleMore",bubbleFields,"bubble appears");
    case "anim":return animStepFields(p,s);
    case "charAnim":return multiRows(p,s,"animMore",(q,e)=>sel(`${q}.anim`,e.anim||"jump",Object.entries(ANIMS).map(([k,v])=>[k,v[0]]),{aria:"Animation"})
      +`<label class="muted" style="display:flex;gap:4px;align-items:center">×<input class="n" data-p="${q}.times" data-k="n" type="number" min="1" max="99" step="1" value="${esc(e.times??1)}" aria-label="Times to play" title="How many times it plays in a row" ${ro()} style="width:56px"></label>`,"animation starts");
    case "wait":return `<input class="n" data-p="${p}.sec" data-k="n" type="number" min="0" max="10" step="0.1" aria-label="Seconds" value="${esc(s.sec??0.5)}" ${ro()}><span class="muted" style="flex:0 0 auto;align-self:center">seconds</span>`;
    case "fadeOut":case "fadeIn":return `<span class="muted">${s.type==="fadeOut"?"Screen goes black (fades back in automatically at the end if you forget).":"Screen fades back in."}</span>`;
    case "give":return sel(`${p}.item`,s.item,[["__sel","Item selected by player"],...itemOpts()],{rr:1,aria:"Item"})+ni("n","How many")+(s.item==="__sel"?`<span class="muted" style="flex:1 1 100%;font-size:12px">Gives the item chosen in an earlier “Select an item” step of this cutscene (e.g. one bought from a shop list). Does nothing if none was chosen.</span>`:"");
    case "take":return sel(`${p}.item`,s.item,[["__sel","Item selected by player"],...itemOpts()],{rr:1,aria:"Item"})+ni("n","How many")+(s.item==="__sel"?`<span class="muted" style="flex:1 1 100%;font-size:12px">Takes the item chosen in an earlier “Select an item” step of this cutscene. Does nothing if none was chosen.</span>`:"");
    case "showGold":case "hideGold":return `<span class="muted">${s.type==="showGold"?"Shows a Gold counter in the top corner (it hides by itself when the cutscene ends).":"Hides the Gold counter."}</span>`;
    case "if":return `<div style="flex:1 1 100%"><div class="muted" style="margin-bottom:4px">If all of these are true:</div>${condsHTML(`${p}.when`,s.when,"No conditions — always true.",{sel:true})}</div>`;
    case "gainGold":case "loseGold":return goldAmtHTML(p,s)
;
    case "selectItem":{const k=s.kinds||{},src=s.source==="list"?"list":"inv";
      const head=`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">Choose from ${sel(`${p}.source`,src,[["inv","the player's inventory"],["list","a list I make (e.g. a shop's stock)"]],{rr:1,aria:"Choose from"})}</label>`;
      const showP=`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">Show next to each ${sel(`${p}.showPrice`,s.showPrice||"",[["","nothing"],["buy","purchase price"],["sale","sale price"]],{aria:"Show price"})}</label>`;
      if(src==="list")return head+`<input data-p="${p}.text" placeholder="Prompt (default: Choose an item.)" aria-label="Prompt" value="${esc(s.text||"")}" ${ro()} style="flex:1 1 100%">`
        +`<div style="flex:1 1 100%"><div class="muted" style="margin:4px 0">Items to offer</div>${idList(`${p}.list`,s.list,itemOpts,"+ Item","itemRef")}</div>`+showP
        +`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">B button ${sel(`${p}.cancel`,s.cancel||"stop",[["stop","ends the cutscene"],["go","carries on with nothing selected"]],{aria:"B button"})}</label>`
        +`<span class="muted" style="flex:1 1 100%;font-size:12px">The player picks one; anything that checks “item selected by player” (Give/Take item, Gain/Lose Gold prices, If, {{selecteditem}}) uses it. The player doesn't need to own it.</span>`;
      const cb=(kk,l)=>`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-p="${p}.kinds.${kk}" data-k="c" ${k[kk]?"checked":""} ${ro()}> ${l}</label>`;
      return head+`<input data-p="${p}.text" placeholder="Prompt (default: Choose an item.)" aria-label="Prompt" value="${esc(s.text||"")}" ${ro()} style="flex:1 1 100%">`
        +`<div style="flex:1 1 100%;display:flex;gap:14px;flex-wrap:wrap"><span class="muted">Can pick:</span>${cb("consumable","Consumables")}${cb("equipment","Equipment (not what's being worn)")}${cb("key","Key items")}</div>`
        +`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">B button ${sel(`${p}.cancel`,s.cancel||"stop",[["stop","ends the cutscene"],["go","carries on with nothing selected"]],{aria:"B button"})}</label>`
        +`<input data-p="${p}.emptyText" placeholder="If they have nothing to pick (blank = no message)" aria-label="Nothing to pick message" value="${esc(s.emptyText??"")}" ${ro()} style="flex:1 1 100%">`
        +showP+`<span class="muted" style="flex:1 1 100%;font-size:12px">Then use “Take item → Item selected by player” (e.g. to sell it). The choice lasts until the cutscene ends.</span>`}
    case "equip":return sel(`${p}.item`,s.item,[["","— equipment —"],...byOrder("items").filter(id=>C.items[id].kind==="equipment").map(id=>[id,C.items[id].name||"(unnamed)"])],{aria:"Item"})+`<span class="muted" style="flex:0 0 auto;align-self:center">on</span>`+sel(`${p}.who`,s.who||"player",[["player","Player"],...peopleOpts()],{aria:"Who"})+`<span class="muted" style="flex:1 1 100%;font-size:12px">Gives one (unless a spare is already owned) and equips it; any abilities it grants go into empty ability slots.</span>`;
    case "join":case "leave":return sel(`${p}.who`,s.who||"self",[["self","This person"],...peopleOpts()],{aria:"Who"})+`<span class="muted" style="flex:1 1 100%;font-size:12px">${s.type==="join"?"Joins the battle party (max 4, the player always included). They need Battle stats (open them, “Battle” section).":"Leaves the battle party."}</span>`;
    case "heal":return `<span class="muted">Every party member's HP is restored to full.</span>`;
    case "battery":return sel(`${p}.mode`,s.mode||"add",[["add","Add (negative drains)"],["set","Set to"],["full","Fill it up"]],{rr:1,aria:"How"})+(s.mode==="full"?"":`<input class="n" data-p="${p}.amount" data-k="n" type="number" value="${esc(s.amount??25)}" aria-label="Amount" ${ro()}>`)+`<span class="muted" style="flex:1 1 100%;font-size:12px">Battery size: ${batteryMaxOf()} (Synth → General settings). It never goes below 0 or above the size.</span>`;
    case "setTemp":case "setCharge":return synthValStepHTML(p,s);
    case "rack":return sel(`${p}.size`,String(s.size??1),synthCfg().rack.sizes.map((z,i)=>[String(i),`Size ${i+1} (${z[1]}×${z[0]})`]),{k:"n",aria:"Size"});
    case "sample":return sel(`${p}.give`,s.give===false?"0":"1",[["1","Give"],["0","Remove"]],{k:"b",aria:"Give or remove"})+sel(`${p}.sample`,s.sample||"",[["","— sample —"],...sampleOpts()],{aria:"Sample"})+`<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-p="${p}.quiet" data-k="c" ${s.quiet?"checked":""} ${ro()}> No message</label>`;
    case "learn":case "forget":return sel(`${p}.who`,s.who||"player",[["player","Player"],["self","This person"],...peopleOpts()],{aria:"Who"})+sel(`${p}.ability`,s.ability||"",abilOpts(),{aria:"Ability"})
      +`<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-p="${p}.quiet" data-k="c" ${s.quiet?"checked":""} ${ro()}> No message</label>`
      +`<span class="muted" style="flex:1 1 100%;font-size:12px">${s.type==="learn"?"Adds it to their ability pool for good (and to an empty slot, if there is one). Shows “X learned Y!” unless they already had it.":"Removes it from their pool — even if it came from their own list or a level — until a Learn ability step gives it back. Abilities from equipment stay while it's worn."}</span>`;
    case "imbue":return sel(`${p}.who`,s.who||"player",[["player","Player"],["self","This person"],...peopleOpts()],{aria:"Who"})+sel(`${p}.slot`,s.slot||"weapon",[["weapon","their weapon"],["armour","their armour"]],{aria:"Which"})
      +`<span class="muted" style="flex:0 0 auto;align-self:center">becomes</span>`+sel(`${p}.element`,s.element||"",[["","— no element (remove) —"],...elemOpts()],{aria:"Element"})
      +`<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-p="${p}.quiet" data-k="c" ${s.quiet?"checked":""} ${ro()}> No message</label>`
      +`<span class="muted" style="flex:1 1 100%;font-size:12px">Permanent, and it stays with that item (every copy of it). A weapon's element becomes the element of the abilities it gives; the armour's element becomes the wearer's type.</span>`;
    case "pan":{const mode=s.mode||"fix";let h=sel(`${p}.mode`,mode,[["follow","Follow someone"],["fix","Fix on tiles"],["relax","Relax (back to the player)"]],{rr:1,aria:"Camera"});
      if(mode==="follow")h+=sel(`${p}.who`,s.who||"self",whoOpts(),{aria:"Who to follow"})+`<label class="muted" style="display:flex;gap:6px;align-items:center">Takes<input class="n" data-p="${p}.sec" data-k="n" type="number" min="0" step="0.1" value="${esc(s.sec??0.5)}" aria-label="Seconds" ${ro()} style="width:70px">seconds to reach them</label><span class="muted" style="flex:1 1 100%;font-size:12px">Slides over (if they're moving, it catches up with them in that time), then stays centred on them as they move, until Relax, another Pan or the end of the cutscene.</span>`;
      else if(mode==="relax")h+=`<label class="muted" style="display:flex;gap:6px;align-items:center">Takes<input class="n" data-p="${p}.sec" data-k="n" type="number" min="0" step="0.1" value="${esc(s.sec??1)}" aria-label="Seconds" ${ro()} style="width:70px">seconds</label>`;
      else{const m=s.map&&s.map!=="world"?s.map:"world";
        h+=sel(`${p}.sel`,s.sel||"1",[["1","One tile"],["2h","Two tiles side by side"],["2v","Two tiles, one above the other"],["4","Four tiles (2×2)"]],{aria:"Centre on"})
          +`<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap">`+sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Map"})+(m==="world"?ni("c","Col")+ni("r","Row"):"")+ni("x","Tile x")+ni("y","Tile y")
          +(canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:"")+`</div>`
          +`<label class="muted" style="display:flex;gap:6px;align-items:center">Takes<input class="n" data-p="${p}.sec" data-k="n" type="number" min="0" step="0.1" value="${esc(s.sec??1)}" aria-label="Seconds" ${ro()} style="width:70px">seconds to get there</label>`
          +`<span class="muted" style="flex:1 1 100%;font-size:12px">${(s.sel||"1")==="1"?"Centres on the tile.":"The tile you pick is the top-left one; the camera centres "+((s.sel==="4")?"on the corner where the four meet.":"on the edge between them.")} Stays until Relax, another Pan or the end of the cutscene.</span>`}
      return h}
    case "waitFor":return sel(`${p}.who`,s.who||"all",[["all","Everyone to stop moving"],...whoOpts()],{aria:"Wait for"})+`<span class="muted" style="flex:1 1 100%;font-size:12px">Pauses the cutscene until moves started with “Don't wait” have finished.</span>`;
    case "affect":{const who=s.who||"choose";
      return sel(`${p}.who`,who,[["choose","The player chooses a party member"],["party","Every party member"],["player","Player"],["self","This person"],...peopleOpts()],{rr:1,aria:"Who"})
        +(who==="choose"?`<input data-p="${p}.text" placeholder="Prompt (default: Use on whom?)" aria-label="Prompt" value="${esc(s.text||"")}" ${ro()} style="flex:1 1 100%">`:"")
        +`<div style="flex:1 1 100%">${(s.effects||[]).map((e,j)=>`<div class="row" style="flex-wrap:wrap;gap:6px;margin:4px 0">${sel(`${p}.effects.${j}.effect`,e.effect||"hp+",AFFECT_FX,{rr:1,aria:"Effect"})}${e.effect==="status"||e.effect==="cure"?sel(`${p}.effects.${j}.status`,e.status||"",statusOpts(e.effect==="cure"?"every status":"— status —"),{aria:"Status"}):`<input class="n" data-p="${p}.effects.${j}.amount" data-k="n" type="number" min="1" aria-label="Amount" placeholder="${e.effect==="hp%+"?"%":"Amount"}" value="${esc(e.amount??"")}" ${ro()}>`}${xBtn(`${p}.effects.${j}`)}</div>`).join("")}${addBtn(`${p}.effects`,"afx","+ Effect")}</div>
        <span class="muted" style="flex:1 1 100%;font-size:12px">${who==="choose"?"Shows a list of party members; B cancels and ends the cutscene (an item used from the menu isn't used up). ":""}Losing HP outside battle never knocks anyone out (stops at 1). A short message says what happened.</span>`}
    case "battle":return `<div style="flex:1 1 100%">${idList(`${p}.enemies`,s.enemies,enemyOpts,"+ Enemy","enemyRef")}</div>
      <label style="display:flex;gap:6px;align-items:center;flex:1 1 100%"><input type="checkbox" data-p="${p}.flee" data-k="c" ${s.flee!==false?"checked":""} ${ro()}> Player can flee</label>
      ${sel(`${p}.loseMode`,s.loseMode||"gameover",[["gameover","If the party loses: game over"],["continue","If the party loses: carry on (runs “If lost”, then heals the party)"]],{rr:1,aria:"If lost"})}`;
    case "warp":{const m=s.map&&s.map!=="world"?s.map:"world",sps=m!=="world"&&C.rooms[m]?.spawns||[],cur=sps.find(sp=>sp.x===+s.x&&sp.y===+s.y);
      const pk=canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:"";
      const spSel=sps.length?`<select data-wsp="${p}" aria-label="Spawn point" ${ro()}><option value="">${cur?"":"Spawn point…"}</option>${sps.map(sp=>`<option value="${esc(sp.id)}" ${cur===sp?"selected":""}>${esc(sp.name)}</option>`).join("")}</select>`:"";
      const where=m==="world"?(s.c&&s.r?`${placeOf(+s.c,+s.r)} (${s.c}, ${s.r}), tile (${s.x??"?"}, ${s.y??"?"})`:"Pick where it leads"):cur?`${roomName(m)} — spawn point “${cur.name}”`:`${roomName(m)}, tile (${s.x??"?"}, ${s.y??"?"})`;
      const who=s.who||"player",wo=whoOpts(),wOpts=[wo.find(o=>o[0]==="player"),...wo.filter(o=>o[0]!=="player")];
      return sel(`${p}.who`,who,wOpts,{rr:1,aria:"Who"})+sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Destination map"})+(m==="world"?ni("c","Col")+ni("r","Row")+ni("x","Tile x")+ni("y","Tile y"):spSel+ni("x","Tile x")+ni("y","Tile y"))+pk+`<span class="muted" style="flex:1 1 100%;font-size:12px">${who==="player"?"":esc((who==="self"?"This thing":C.things[who]?.name||"?")+" vanishes and reappears instantly at ")}${esc(where)}${who!=="player"?". (It stays there for the rest of the game, unless moved again.)":""}</span>`}
    default:return `<input data-p="${p}.flag" list="flagList" placeholder="Flag name" aria-label="Flag" value="${esc(s.flag||"")}" ${ro()}>`;
  }
}
function dropsHTML(d){const dr=d.drops||{},cs=dr.counts||[],pl=dr.pool||[];
  const pct=(list,i)=>{const t=list.reduce((a,x)=>a+Math.max(0,+x.weight||0),0);return t?Math.round(Math.max(0,+list[i].weight||0)/t*100)+"%":"—"};
  return `<div class="muted" style="margin:4px 0">How many drops might this enemy leave?</div>
  <div class="rows">${cs.map((r,i)=>`<div class="row" style="gap:6px;align-items:center"><label class="muted" style="flex:none">Drops</label><input class="n" data-p="drops.counts.${i}.n" data-k="n" type="number" min="0" max="20" value="${esc(r.n??1)}" aria-label="Number of drops" ${ro()}><label class="muted" style="flex:none">Weight</label><input class="n" data-p="drops.counts.${i}.weight" data-k="n" type="number" min="0" value="${esc(r.weight??1)}" aria-label="Weight" ${ro()}><span class="muted" style="flex:1;text-align:right">${pct(cs,i)}</span>${xBtn(`drops.counts.${i}`)}</div>`).join("")}</div>
  ${cs.length?"":`<div class="muted" style="margin-bottom:6px">No rows — it leaves 1 drop if it has anything to drop. Add a row with 0 drops to make “nothing” possible.</div>`}${addBtn("drops.counts","dropN","+ Number of drops")}
  <div class="muted" style="margin:12px 0 4px">What might this enemy drop?</div>
  <div class="rows">${pl.map((x,i)=>`<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap">${sel(`drops.pool.${i}.kind`,x.kind||"item",[["item","Item"],["gold","Gold"]],{rr:1,aria:"Drop kind"})}${x.kind==="gold"?`<input class="n" data-p="drops.pool.${i}.amount" data-k="n" type="number" min="1" value="${esc(x.amount??10)}" aria-label="Gold amount" ${ro()}><span class="muted" style="flex:none">Gold</span>`:sel(`drops.pool.${i}.item`,x.item,itemOpts(),{aria:"Item"})}<label class="muted" style="flex:none">Weight</label><input class="n" data-p="drops.pool.${i}.weight" data-k="n" type="number" min="0" value="${esc(x.weight??1)}" aria-label="Weight" ${ro()}><span class="muted" style="flex:1;text-align:right">${pct(pl,i)}</span>${xBtn(`drops.pool.${i}`)}</div>`).join("")}</div>
  ${pl.length?"":`<div class="muted" style="margin-bottom:6px">Nothing — it drops nothing.</div>`}${addBtn("drops.pool","dropX","+ Possible drop")}
  <p class="help">Each drop is picked separately from this list by weight (so the same thing can drop twice). Add Gold as many times as you like with different amounts. Drops are shown after a won battle and go straight to the player.</p>`}
function goldAmtHTML(p,s){const lose=s.type==="loseGold";
  let h=sel(`${p}.base`,s.base||"0",[["0","0"],["sale","Sale price of selected item"],["buy","Purchase price of selected item"]],{aria:"Base amount"})
    +`<span class="muted" style="flex:0 0 auto;align-self:center;font-weight:700">+</span><input class="n" data-p="${p}.amount" data-k="n" type="number" value="${esc(s.amount??0)}" aria-label="Amount to add (can be negative)" ${ro()}><span class="muted" style="flex:0 0 auto;align-self:center">Gold</span>`
    +`<span class="muted" style="flex:1 1 100%;font-size:12px">${s.base==="sale"||s.base==="buy"?"Uses the item picked in an earlier “Select an item” step (0 if none). Type a negative number to lower it. ":""}The total never goes below 0.</span>`;
  if(lose)h+=`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">If they don't have enough: ${sel(`${p}.short`,s.short||"stop",[["stop","say this and end the cutscene"],["zero","take what they have (down to 0)"]],{rr:1,aria:"If not enough"})}</label>`
    +((s.short||"stop")==="stop"?`<input data-p="${p}.shortText" placeholder="Message (blank = no message)" aria-label="Not enough message" value="${esc(s.shortText??"")}" ${ro()} style="flex:1 1 100%">`:"");
  return h}
const dupBtn=()=>canEdit&&dId?`<div style="margin:-4px 0 10px"><button class="btn" type="button" data-act="dupdoc">Duplicate</button></div>`:"";
async function useExistingTrigger(tid){
  const T=normPages(structuredClone(C.things[tid])),mine=normPages(structuredClone(draft)).pages||[],name=T.name||"that trigger";
  const filled=(T.pages||[]).filter(p=>(p.steps||[]).length||(p.when||[]).length),add=mine.filter(p=>(p.steps||[]).length||(p.when||[]).length);
  if(!(await askConfirm(`Move ${add.length} page${add.length===1?"":"s"} onto “${name}”${filled.length?` (after its own ${filled.length} page${filled.length===1?"":"s"})`:""}${dId?" and delete this entry":""}?`,"Move them")))return;
  T.pages=[...filled,...add];if(!T.pages.length)T.pages=[{when:[],steps:[]}];
  if((draft.appearsWhen||[]).length&&!(T.appearsWhen||[]).length)T.appearsWhen=structuredClone(draft.appearsWhen);
  try{await db.collection("things").doc(tid).set(T);C.things[tid]=T;if(dId){await db.collection("things").doc(dId).delete();delete C.things[dId]}
    dirty=false;openEditorDraft("things",tid,C.things[tid],true);status(`Pages moved onto “${name}”`)}catch(e){status("Couldn't move the pages",true)}
}
async function duplicateDoc(coll,id,bulk){                       // items, enemies, abilities: a full copy named "<name> - Copy"
  const src=C[coll]?.[id];if(!canEdit||!db||!src)return;
  if(!bulk&&dirty&&!(await askConfirm("This has unsaved changes. Duplicate the saved version?","Duplicate saved version")))return;
  let nid,doc={...structuredClone(src),name:(src.name||"Untitled")+" - Copy",order:Date.now()};
  if(coll==="tiletypes"){const code=nextCode();if(!code){if(bulk)throw new Error("no free tile codes");return status("No free tile codes left (62 tile types at most)",true)}doc.code=code;nid="tt_"+code}
  else nid=uid({items:"it",enemies:"en",abilities:"ab",anims:"an",statuses:"st"}[coll]);
  try{C[coll][nid]=doc;await db.collection(coll).doc(nid).set(doc);if(bulk)return nid;if(coll==="tiletypes")rebuild();dirty=false;openEditorDraft(coll,nid,C[coll][nid],true);status("Duplicated.")}catch(e){if(bulk)throw e;status("Couldn't duplicate it",true)}
}
function moverMap(who){if(who==="player")return dColl==="things"&&draft?mapOf(draft):null;if(!who||who==="self")return dColl==="things"&&draft?mapOf(draft):null;return C.things[who]?mapOf(C.things[who]):null}
function moveDestMap(s){const to=s.to||"steps";if(to==="tile")return s.map&&s.map!=="world"?s.map:"world";
  if(to==="near"){const r=s.ref||"player";if(r==="player")return null;if(r==="self")return dColl==="things"&&draft?mapOf(draft):null;return C.things[r]?mapOf(C.things[r]):null}return null}
const moveWalkOK=s=>{const a=moverMap(s.who||"self"),b=moveDestMap(s);return !(a&&b&&a!==b)};
function moveFields(p,s,ni){
  const to=s.to||"steps",who=s.who||"self",walkOK=moveWalkOK(s);
  let h=sel(`${p}.who`,who,whoOpts(),{rr:1,aria:"Who"})+sel(`${p}.to`,to,[["steps","By steps"],["tile","To a tile"],["home","Back home"],["near","Near something"]],{rr:1,aria:"Where to"});
  if(to==="steps")h+=sel(`${p}.dir`,s.dir||"down",DIRS_O,{aria:"Direction"})+ni("n","Tiles");
  else if(to==="tile"){const m=s.map&&s.map!=="world"?s.map:"world",sps=m!=="world"&&C.rooms[m]?.spawns||[],cur=sps.find(sp=>sp.x===+s.x&&sp.y===+s.y);
    const spSel=sps.length?`<select data-wsp="${p}" aria-label="Spawn point" ${ro()}><option value="">${cur?"":"Spawn point…"}</option>${sps.map(sp=>`<option value="${esc(sp.id)}" ${cur===sp?"selected":""}>${esc(sp.name)}</option>`).join("")}</select>`:"";
    h+=`<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap">`+sel(`${p}.map`,m,mapOpts(),{rr:1,aria:"Destination map"})+(m==="world"?ni("c","Col")+ni("r","Row")+ni("x","Tile x")+ni("y","Tile y"):spSel+ni("x","Tile x")+ni("y","Tile y"))
      +(canEdit?`<button class="mini" type="button" data-act="pick" data-p="${p}." style="flex:0 0 auto;padding:0 8px">Pick</button>`:"")+`</div>`}
  else if(to==="near"){const refs=[["player","the Player"],["self","This thing"],...byOrder("things").map(id=>[id,`${TSING[thingCat(C.things[id])]} › ${C.things[id].name||"(unnamed)"}`])];
    const nn=(f,l)=>`<input class="n" data-p="${p}.${f}" data-k="n" type="number" min="0" aria-label="${l}" value="${esc(s[f]??0)}" ${ro()} style="width:64px">`;
    h+=`<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center">${nn("vn","Tiles up or down")}${sel(`${p}.vd`,s.vd||"up",[["up","above"],["down","below"]],{aria:"Above or below"})}<span class="muted">and</span>${nn("hn","Tiles left or right")}${sel(`${p}.hd`,s.hd||"right",[["left","left of"],["right","right of"]],{aria:"Left or right"})}${sel(`${p}.ref`,s.ref||"player",refs,{rr:1,aria:"Reference"})}</div>`}
  const hows=to==="steps"?[["walk","Walk"],["warp","Warp"]]:[["walkD","Walk – direct"],["walkH","Walk – horizontal first"],["walkV","Walk – vertical first"],["warp","Warp"]];
  const how=!walkOK?"warp":s.how&&hows.some(x=>x[0]===s.how)?s.how:hows[0][0];
  h+=`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">How <select data-p="${p}.how" data-rr="1" aria-label="How" ${ro()}>${hows.map(([v,l])=>`<option value="${v}" ${v===how?"selected":""} ${v!=="warp"&&!walkOK?"disabled":""}>${esc(l)}</option>`).join("")}</select></label>`;
  if(how!=="warp")h+=`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center">Speed ${sel(`${p}.speed`,MOVE_SPEEDS[s.speed]?s.speed:"slow",Object.entries(MOVE_SPEEDS).map(([k,v])=>[k,v[0]]),{aria:"Speed"})}</label>`;
  if(who!=="player")h+=`<label style="flex:1 1 100%;display:flex;gap:8px;align-items:center"><input type="checkbox" data-p="${p}.newHome" data-k="c" ${s.newHome?"checked":""} ${ro()}> This becomes their new home</label>`;
  const W=who==="player"?"The player":who==="self"?"This thing":C.things[who]?.name||"?";
  const dest=to==="steps"?`${s.n||1} tile${(+s.n||1)===1?"":"s"} ${s.dir||"down"}`:to==="home"?"back to their home spot (where the editor puts them, unless a Move made a new home)":to==="near"?`${+s.vn||0} ${s.vd==="down"?"below":"above"} and ${+s.hn||0} ${s.hd==="left"?"left of":"right of"} ${s.ref==="self"?"this thing":!s.ref||s.ref==="player"?"the player":C.things[s.ref]?.name||"?"}`
    :(()=>{const m=s.map&&s.map!=="world"?s.map:"world";return m==="world"?(s.c&&s.r?`to ${placeOf(+s.c,+s.r)} (${s.c}, ${s.r}), tile (${s.x??"?"}, ${s.y??"?"})`:"— pick a tile"):`to ${roomName(m)}, tile (${s.x??"?"}, ${s.y??"?"})`})();
  h+=`<span class="muted" style="flex:1 1 100%;font-size:12px">${esc(W)} ${how==="warp"?"warps":"walks"} ${esc(dest)}.${!walkOK?" Walking isn't possible here — the destination is on a different map, so it warps.":how!=="warp"&&to!=="steps"?" Walks around walls and people when it can.":to==="steps"&&how==="walk"?" Walks straight, through anything.":""}${who==="player"&&how==="warp"&&to==="tile"?" (This is a door/warp.)":""}</span>`;
  return h}
function idleHTML(d){const list=d.idle||[];
  return `<div class="sec">Idle behaviour</div><div class="help">What they do while nothing else is happening. The first routine whose conditions are met runs; with none, they stand still. They never idle while in the party, following someone or hidden, and freeze during cutscenes, menus and battles. They pause when the player is next to them or facing them, and never step onto doors or floor triggers. Wandering isn't saved: a loaded game puts them back at their spot.</div>
  ${list.map((r,i)=>{const q=`idle.${i}`,ty=r.type||"wander";let f="";
    if(ty==="still")f=`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-p="${q}.look" data-k="c" ${r.look?"checked":""} ${ro()}> Looks around now and then</label>`;
    else if(ty==="patrol"){const mv=r.moves||[];let dx=0,dy=0;for(const x of mv){const v=DIR4[x.dir]||[0,0];dx+=v[0]*(+x.n||0);dy+=v[1]*(+x.n||0)}
      f=`<div class="muted" style="margin:4px 0">Route (loops)</div><div class="rows">${mv.map((x,j)=>`<div class="row" style="gap:6px">${sel(`${q}.moves.${j}.dir`,x.dir||"right",DIRS_O,{rr:1,aria:"Direction"})}<input class="n" data-p="${q}.moves.${j}.n" data-k="n" type="number" min="1" value="${esc(x.n??1)}" aria-label="Tiles" ${ro()}><span class="muted" style="align-self:center">tiles</span>${xBtn(`${q}.moves.${j}`)}</div>`).join("")}</div>${addBtn(`${q}.moves`,"pmove","+ Move")}
        ${mv.length?(dx||dy?`<p class="warn" style="margin:6px 0">This route ends ${[dy?Math.abs(dy)+(dy<0?" up":" down"):"",dx?Math.abs(dx)+(dx<0?" left":" right"):""].filter(Boolean).join(" and ")} from where it started, so they'd drift away each loop.</p>`:`<p class="muted" style="margin:6px 0">✓ Ends where it started.</p>`):""}
        <div class="grid2">${fIn("Take a step about every (seconds)",`${q}.every`,r.every??0.35,{k:"n"})}${fIn("Pause at each corner (seconds)",`${q}.pause`,r.pause??0.5,{k:"n"})}</div><p class="help">If someone's in the way, they wait.</p>`}
    else{const a=r.area||{},mode=a.mode||"around";
      f=`<div class="grid2">${fIn("Take a step about every (seconds)",`${q}.every`,r.every??2,{k:"n"})}${fIn("Chance of staying put each time (%)",`${q}.stay`,r.stay??20,{k:"n"})}</div>${fSel("Area",`${q}.area.mode`,mode,[["around","Around wherever they're standing"],["fixed","A fixed area on the map"]],{rr:1})}
        <div class="grid2">${fIn("Width (tiles)",`${q}.area.w`,a.w??5,{k:"n"})}${fIn("Height (tiles)",`${q}.area.h`,a.h??5,{k:"n"})}</div>`
        +(mode==="fixed"?(()=>{const m=a.map&&a.map!=="world"?a.map:"world";return `${fSel("Map",`${q}.area.map`,m,mapOpts(),{rr:1})}<div class="grid4">${m==="world"?fIn("Cell column",`${q}.area.c`,a.c??d.c??4,{k:"n"})+fIn("Cell row",`${q}.area.r`,a.r??d.r??28,{k:"n"}):""}${fIn("Top-left tile x",`${q}.area.x`,a.x??1,{k:"n"})}${fIn("Top-left tile y",`${q}.area.y`,a.y??1,{k:"n"})}</div>${canEdit?`<button class="btn" type="button" data-act="pick" data-p="${q}.area.">Pick top-left tile</button>`:""}<p class="help">Only wanders while standing inside this area; elsewhere they stand still.</p>`})():`<p class="help">Centred on their spot — if a cutscene moves them somewhere else, they wander there instead.</p>`)}
    return `<div class="card"><div class="hd">Routine ${i+1}<span class="sp"></span>${canEdit?`<button class="mini" type="button" data-act="up" data-p="${q}" aria-label="Move routine up" ${i?"":"disabled"}>↑</button><button class="mini" type="button" data-act="down" data-p="${q}" aria-label="Move routine down" ${i<list.length-1?"":"disabled"}>↓</button>${xBtn(q)}`:""}</div>
      <div class="muted">When</div>${condsHTML(`${q}.when`,r.when,"No conditions — always.")}
      ${fSel("Does",`${q}.type`,ty,[["still","Stand still"],["patrol","Patrol a route"],["wander","Wander"]],{rr:1})}${f}</div>`}).join("")}
  ${addBtn("idle","idleR","+ Routine")}`}
// ---- Folders: {type:"group", name, gid, steps} — just a named, collapsible run of steps; they run in order like any others.
const leafCount=s=>s&&s.type==="group"?(s.steps||[]).reduce((a,x)=>a+leafCount(x),0):1;
let closedFolds=new Set();try{closedFolds=new Set(JSON.parse(localStorage.getItem("rpgstudio.folds")||"[]"))}catch(_){}
const saveFolds=()=>{try{localStorage.setItem("rpgstudio.folds",JSON.stringify([...closedFolds]))}catch(_){}};
const newGid=()=>"g"+Math.random().toString(36).slice(2,9);
function folderRange(s,first){const n=leafCount(s);return n?(n===1?`step ${first}`:`steps ${first}–${first+n-1}`):"empty"}
function folderRow(p,s,num){const shut=closedFolds.has(s.gid),n=leafCount(s);
  return `<div class="step grp" data-step="${p}"><div class="sh"><button class="mini" type="button" data-act="fold" data-p="${p}" aria-expanded="${!shut}" aria-label="${shut?"Expand":"Collapse"} folder" style="flex:none;width:26px">${shut?"▸":"▾"}</button>
    <span class="sn${canEdit?" drag":""}" ${canEdit?`data-drag="${p}" data-num="${num}" title="Drag to move this folder (and everything in it); right-click or long-press for folder options" aria-label="Folder — drag to move"`:""}>${canEdit?`<span class="grip">⠿</span>`:""}📁</span>
    <span class="gname">${esc(s.name||"Folder")} <span class="muted">(${esc(folderRange(s,num))})</span></span></div>
    ${shut?"":`<div class="gbody">${stepList(`${p}.steps`,s.steps||[],num-1)}</div>`}</div>`}
function stepList(p,list,base=0){const dz=j=>canEdit?`<div class="dz" data-dz="${p}|${j}"></div>`:"";let k=base;
  return `<div class="steps">${(list||[]).map((s,j)=>{const num=k+1;k+=leafCount(s);return dz(j)+(s&&s.type==="group"?folderRow(`${p}.${j}`,s,num):stepRow(`${p}.${j}`,s,num-1,list.length))}).join("")+((list||[]).length?dz((list||[]).length):"")||`<div class="muted">No steps.</div>`}</div>${canEdit?`<button class="addb" data-act="add" data-p="${p}" data-tpl="step" data-drop="${p}" type="button">+ Step</button>`:""}`}
const collapsed=new Set();
function brBlock(path,cls,head,list,extra=""){const shut=collapsed.has(path),n=(list||[]).length;
  return `<div class="br ${cls}"><div class="bh" style="display:flex;gap:6px;align-items:center"><button class="mini" type="button" data-act="coll" data-p="${path}" aria-expanded="${!shut}" aria-label="${shut?"Expand":"Collapse"}" style="flex:none;width:26px">${shut?"▸":"▾"}</button><span style="flex:1;min-width:0;display:flex;gap:6px;align-items:center">${head}</span>${shut?`<span class="muted" style="flex:none;font-size:12px">${n} step${n===1?"":"s"}</span>`:""}${extra}</div>${shut?"":stepList(path,list)}</div>`}
function stepRow(p,s,i,n){
  const branches=s.type==="battle"?`<div class="br yes"><div class="bh">In battle — before the first turn (text shows over the battle)</div>${stepList(`${p}.intro`,s.intro)}</div>
    ${(s.tips||[]).map((t,k)=>`<div class="br yes"><div class="bh" style="display:flex;gap:6px;align-items:center">In battle — at the start of turn <input class="n" data-p="${p}.tips.${k}.turn" data-k="n" type="number" min="1" value="${esc(t.turn??2)}" aria-label="Turn" ${ro()} style="width:60px">${xBtn(`${p}.tips.${k}`)}</div>${stepList(`${p}.tips.${k}.steps`,t.steps)}</div>`).join("")}${addBtn(`${p}.tips`,"tip","+ Text at a turn")}
    <div class="br yes"><div class="bh">If won (back on the map)</div>${stepList(`${p}.win`,s.win)}</div>${s.loseMode==="continue"?`<div class="br no"><div class="bh">If lost</div>${stepList(`${p}.lose`,s.lose)}</div>`:""}<div class="muted" style="font-size:12px;margin:4px 0 0 4px">If they flee, nothing extra runs. Then carries on with the next step.</div>`
    :s.type==="choice"?(s.options||[]).map((o,k)=>brBlock(`${p}.options.${k}.steps`,k%2?"no":"yes",`<input data-p="${p}.options.${k}.label" placeholder="Choice ${k+1}" aria-label="Choice ${k+1} text" value="${esc(o.label||"")}" ${ro()} style="flex:1;min-width:0">`,o.steps,canEdit?`<button class="mini" type="button" data-act="up" data-p="${p}.options.${k}" aria-label="Move choice up" ${k?"":"disabled"}>↑</button><button class="mini" type="button" data-act="down" data-p="${p}.options.${k}" aria-label="Move choice down" ${k<(s.options||[]).length-1?"":"disabled"}>↓</button>${xBtn(`${p}.options.${k}`)}`:"")).join("")+addBtn(`${p}.options`,"opt","+ Choice")+`<div class="muted" style="font-size:12px;margin:4px 0 0 4px">Runs the picked choice's steps, then carries on with the next step (put “End cutscene” in a branch to stop there).</div>`
    :s.type==="if"?`${brBlock(`${p}.yes`,"yes","If true",s.yes)}${brBlock(`${p}.no`,"no","Otherwise",s.no)}<div class="muted" style="font-size:12px;margin:4px 0 0 4px">Runs one branch, then carries on with the next step.</div>`
    :s.type==="anim"?`${brBlock(`${p}.then`,"yes","When it ends",s.then)}<div class="muted" style="font-size:12px;margin:4px 0 0 4px">These steps start as soon as the animation finishes (more animations, or anything else). With Don't wait, they still follow on after it, while the cutscene carries on.</div>`
    :s.type==="ask"?`${brBlock(`${p}.yes`,"yes","If Yes",s.yes)}${brBlock(`${p}.no`,"no","If No",s.no)}<div class="muted" style="font-size:12px;margin:4px 0 0 4px">Then carries on with the next step (put “End cutscene” in a branch to stop there).</div>`:"";
  return `<div class="step" data-step="${p}"><div class="sh"><span class="sn${canEdit?" drag":""}" ${canEdit?`data-drag="${p}" title="Drag to move this step (and everything inside it)" data-num="${i+1}" aria-label="Step ${i+1} — drag to move"`:""}>${canEdit?`<span class="grip">⠿</span>`:""}${i+1}</span>${sel(`${p}.type`,s.type||"say",STEP_TYPES,{reset:"step",rr:1,aria:"Step type"})}${canEdit?`<button class="mini" type="button" data-act="del" data-p="${p}" aria-label="Remove step">✕</button>`:""}</div><div class="sb">${stepFields(p,s)}${["move","emote","charAnim","anim","fadeOut","fadeIn","pan"].includes(s.type)||(s.type==="face"&&s.timing==="seq"&&(s.more||[]).length)?`<label class="muted" style="flex:1 1 100%;display:flex;gap:8px;align-items:center"><input type="checkbox" data-p="${p}.nowait" data-k="c" ${s.nowait?"checked":""} ${ro()}> Don't wait — carry on with the next step straight away${s.type==="move"?" (keeps walking after the cutscene ends)":""}</label>`:""}</div>${branches}</div>`;
}
function textCodesHelp(){return `<div class="help" style="margin:0 0 10px"><div style="line-height:1.6">
  Typed inside {{ }} in Say text, speakers, questions, choices, prompts and messages; replaced when shown. Not case-sensitive.<br>
  <b>{{selecteditem}}</b> — the item picked by “Select an item” · <b>{{purchaseprice.selecteditem}}</b> · <b>{{saleprice.selecteditem}}</b> · <b>{{count.selecteditem}}</b> — how many the player has<br>
  <b>{{purchaseprice.Potion}}</b>, <b>{{saleprice.Potion}}</b>, <b>{{count.Potion}}</b> — the same for a named item<br>
  <b>{{currentlocation}}</b> — the place the player is in (or the room's name) · <b>{{gold}}</b> — the player's Gold · <b>{{player}}</b> — the player's name · <b>{{partysize}}</b><br>
  <b>{{STR.player}}</b> — any stat: HP (current), MAXHP, SPD, STR, DEF, ACC, LV, EXP, NEXT (EXP to next level); after the dot: player, self (this person) or a joinable person's name, e.g. {{LV.Para}}<br>
  <b>{{amount}}</b> — on a pick-up item, how many were picked up · <b>{{name.self}}</b> — this person's name · <b>{{price}}</b> — in a Lose Gold “not enough” message, the amount that was asked<br>
  A code that isn't recognised stays as typed, so typos are easy to spot.</div></div>`}
function pagesHTML(p,pages,how){
  pages=pages||[];
  return `<div class="help">${how} The first page whose conditions are all met is the one that runs. A page is a list of steps — just text for a simple chat, or a whole cutscene. The player can't move while it runs. Moves “By steps” walk straight through anything; the other Move options walk around walls and people when they can.</div>`+
  pages.map((pg,i)=>{const q=`${p}.${i}`,st=pg.steps||[];return `<div class="card"><div class="hd">Page ${i+1}<span class="sp"></span>${canEdit?`<button class="mini" type="button" data-act="up" data-p="${q}" aria-label="Move page up">↑</button><button class="mini" type="button" data-act="down" data-p="${q}" aria-label="Move page down">↓</button><button class="mini" type="button" data-act="del" data-p="${q}" aria-label="Delete page">✕</button>`:""}</div>
  <div class="muted">When</div>${condsHTML(`${q}.when`,pg.when)}
  <div class="muted" style="margin-top:10px">Steps</div>${stepList(`${q}.steps`,st)}</div>`}).join("")+addBtn(p,"page","+ Page");
}
const TPL={fnRef:()=>"SI",portrait:()=>({name:"",kind:"sprite",sprite:""}),frame:()=>"",animFrame:()=>({sprite:""}),faceMore:()=>({who:"player",dir:"down"}),bubbleMore:()=>({who:"player",bkind:"preset",glyph:"!"}),animMore:()=>({who:"player",anim:"jump"}),idleR:()=>({when:[],type:"wander",every:2,area:{mode:"around",w:5,h:5}}),pmove:()=>({dir:"right",n:2}),itemRef:()=>"",dropN:()=>({n:1,weight:1}),dropX:()=>({kind:"gold",amount:10,weight:1}),opt:()=>({label:"",steps:[]}),afx:()=>({effect:"hp+",amount:20}),ifx:()=>({effect:"hp+",target:"ally",amount:20,turns:3}),effect:()=>({type:"damage",target:"enemy",power:5}),stFx:()=>({kind:"hpPct",amount:5}),rackSize:()=>[3,3],owMod:()=>({field:"range",amount:1}),btMod:()=>({field:"power",amount:2}),element:()=>({id:uid("el"),name:"New type",color:"#888888"}),learnRow:()=>({lvl:2,ability:""}),statMod:()=>({stat:"str",amount:2}),spawnMon:()=>({enemy:byOrder("enemies")[0]||"",weight:1,min:1,max:1}),tilePref:()=>({code:"",mode:"toward"}),passRef:()=>"",enemyRef:()=>"",abilRef:()=>"",tip:()=>({turn:2,steps:[{type:"say",speaker:"",text:""}]}),cond:()=>({type:"flag",flag:"",is:true}),act:()=>({type:"flagOn",flag:""}),step:()=>({type:"say",speaker:"",text:""}),page:()=>({when:[],steps:[{type:"say",speaker:"",text:""}]}),edge:()=>({c:1,r:1,side:"N"})};
const STEP_RESET={ifSynth:()=>({type:"if",when:[{type:"synthUse",fns:["SI"],sample:"",is:true}],yes:[],no:[]}),setTemp:()=>({type:"setTemp",who:"self",mode:"set",n:1}),setCharge:()=>({type:"setCharge",who:"self",mode:"set",n:1}),say:()=>({type:"say",speaker:"",text:""}),ask:()=>({type:"ask",text:"",yes:[],no:[]}),if:()=>({type:"if",when:[{type:"flag",flag:"",is:true}],yes:[],no:[]}),showGold:()=>({type:"showGold"}),hideGold:()=>({type:"hideGold"}),gainGold:()=>({type:"gainGold",base:"0",amount:10}),loseGold:()=>({type:"loseGold",base:"0",amount:10,short:"stop",shortText:"You don't have enough Gold."}),
  selectItem:()=>({type:"selectItem",source:"inv",list:[],showPrice:"",text:"",kinds:{consumable:true,equipment:true,key:false},cancel:"stop",emptyText:"You don't have anything to choose."}),choice:()=>({type:"choice",speaker:"",text:"",cancel:"",options:[{label:"Choice 1",steps:[]},{label:"Choice 2",steps:[]},{label:"Choice 3",steps:[]}]}),tie:()=>({type:"tie",who:"self",to:"player"}),untie:()=>({type:"untie",who:"self"}),stop:()=>({type:"stop"}),move:()=>({type:"move",who:"self",to:"steps",how:"walk",speed:"slow",dir:"down",n:1}),face:()=>({type:"face",who:"self",dir:"toward"}),
  emote:()=>({type:"emote",who:"self",bkind:"preset",glyph:"!"}),anim:()=>({type:"anim",anim:"",mode:"on",who:"self",as:"replace",times:1}),charAnim:()=>({type:"charAnim",who:"self",anim:"jump"}),wait:()=>({type:"wait",sec:0.5}),waitFor:()=>({type:"waitFor",who:"all"}),pan:()=>({type:"pan",mode:"fix",sel:"1",map:"world",c:4,r:28,x:17,y:17,sec:1}),fadeOut:()=>({type:"fadeOut"}),fadeIn:()=>({type:"fadeIn"}),
  flagOn:()=>({type:"flagOn",flag:""}),flagOff:()=>({type:"flagOff",flag:""}),give:()=>({type:"give",item:"",n:1}),take:()=>({type:"take",item:"",n:1}),warp:()=>({type:"move",who:"player",to:"tile",how:"warp",speed:"slow",map:"world",c:4,r:28,x:17,y:17}),
  battle:()=>({type:"battle",enemies:[byOrder("enemies")[0]||""],flee:true,loseMode:"gameover",intro:[],tips:[],win:[],lose:[]}),join:()=>({type:"join",who:"self"}),leave:()=>({type:"leave",who:"self"}),heal:()=>({type:"heal"}),affect:()=>({type:"affect",who:"choose",text:"",effects:[{effect:"hp+",amount:20}]}),equip:()=>({type:"equip",item:"",who:"player"}),
  learn:()=>({type:"learn",who:"player",ability:""}),battery:()=>({type:"battery",mode:"add",amount:25}),rack:()=>({type:"rack",size:1}),sample:()=>({type:"sample",give:true,sample:""}),forget:()=>({type:"forget",who:"player",ability:""}),imbue:()=>({type:"imbue",who:"player",slot:"weapon",element:""})};
const RESET={effect:{damage:()=>({type:"damage",target:"enemy",power:5}),heal:()=>({type:"heal",target:"ally",mode:"fixed",amount:8}),stat:()=>({type:"stat",target:"self",mods:[{stat:"str",amount:2}],turns:3}),status:()=>({type:"status",target:"enemy",status:byOrder("statuses")[0]||"",chance:30}),cure:()=>({type:"cure",target:"ally",status:""}),resist:()=>({type:"resist",target:"self",element:"ice",amount:20,turns:2}),grant:()=>({type:"grant",target:"self",element:"fire",turns:2})},step:STEP_RESET,cond:{flag:()=>({type:"flag",flag:"",is:true}),item:()=>({type:"item",item:"",n:1,is:true}),visited:()=>({type:"visited",loc:"",is:true}),party:()=>({type:"party",is:true}),inParty:()=>({type:"inParty",who:"self",is:true}),at:()=>({type:"at",who:"self",place:"",is:true}),selected:()=>({type:"selected",items:[""],is:true}),gold:()=>({type:"gold",n:10,is:true}),knows:()=>({type:"knows",who:"player",ability:"",is:true}),battery:()=>({type:"battery",n:1,is:true}),hasSample:()=>({type:"hasSample",sample:"",is:true}),hasStatus:()=>({type:"hasStatus",who:"player",status:"",is:true}),synthUse:()=>({type:"synthUse",fns:["SI"],sample:"",is:true}),temp:()=>({type:"temp",who:"self",op:"ge",n:1,is:true}),charge:()=>({type:"charge",who:"self",op:"ge",n:1,is:true})},
  act:{flagOn:()=>({type:"flagOn",flag:""}),flagOff:()=>({type:"flagOff",flag:""}),give:()=>({type:"give",item:"",n:1}),take:()=>({type:"take",item:"",n:1}),warp:()=>({type:"warp",map:"world",c:4,r:28,x:17,y:17})}};
function getPath(o,p){return p.split(".").reduce((a,k)=>a==null?a:a[/^\d+$/.test(k)?+k:k],o)}
function setPath(o,p,v){const ks=p.split(".");const last=ks.pop();const t=ks.reduce((a,k)=>{const kk=/^\d+$/.test(k)?+k:k;if(a[kk]==null)a[kk]={};return a[kk]},o);t[/^\d+$/.test(last)?+last:last]=v}
function parentOf(p){const ks=p.split(".");const i=+ks.pop();return [ks.join("."),i]}

function renderCats(){$("cats").innerHTML=CATS.map(([k,l])=>`<button type="button" data-cat="${k}" class="${k===cat?"on":""}">${l}</button>`).join("")}
function renderEditor(){renderCats();if(draft)return renderForm();if(cat==="check")return renderCheck();if(cat==="settings")return openEditorDraft("settings","game",C.settings.game||{start:BASE_KIND==="builtin"?{c:4,r:28,x:17,y:17}:{c:1,r:1,x:Math.ceil(SUB/2),y:Math.ceil(SUB/2)},playerSprite:""},true);renderList()}

function thumb(sid,fallback,color){
  const s=sid&&C.sprites[sid];
  if(s&&s.assetId)return `<span class="ic" style="background-image:url('${blobURL(s.assetId)}')"></span>`;
  return `<span class="ic" style="background:${color}">${esc(fallback)}</span>`;
}
function thingRow(id,showPlace){const t=C.things[id];
  return `<li tabindex="0" data-open="things:${esc(id)}">${thumb(t.appears==="sprite"||!t.appears?t.sprite:"",t.kind==="step"?(isDoor(t)?"D":"●"):t.kind==="object"?"■":t.kind==="auto"?"▶":"P",t.kind==="step"?(isDoor(t)?"#9c4f1f":"#c0392b"):t.kind==="object"?"#8a6a3a":t.kind==="auto"?"#2d7d6f":(t.color||"#8a63d2"))}<div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${cat==="all"?esc(TSING[thingCat(t)])+" · ":""}${showPlace?esc(thingPlace(t)):""}${t.painted?(()=>{const g=trigRegionOf(id);return g?` · painted, ${g.tiles.length} tile(s)`:` · <span class="warn">not painted</span>`})():t.kind==="auto"?"":` · tile (${t.x}, ${t.y})`}${!t.painted&&(t.kind==="step"||t.kind==="object")&&((+t.w||1)>1||(+t.h||1)>1)?` · ${t.w||1}×${t.h||1}`:""}${t.kind==="object"&&t.pickup?" · pick-up: "+esc(t.pickup.kind==="gold"?(t.pickup.n||0)+" Gold":itemName(t.pickup.item)+((+t.pickup.n||1)>1?" ×"+t.pickup.n:"")):""}${t.kind==="object"&&t.appears==="invisible"?" · invisible":""}${t.kind==="object"&&t.solid===false?" · no collision":""}${(t.appearsWhen||[]).length?" · appears when "+esc(condsText(t.appearsWhen)):""}${isDoor(t)?" · "+esc(destText(t)):""}</div></div></li>`}
function gIds(coll,pred){const ids=byOrder(coll).filter(id=>pred(C[coll][id],id)),nm=id=>C[coll][id].name||"";
  return tf.sort==="name"?ids.sort((a,b)=>nm(a).localeCompare(nm(b))):tf.sort==="new"?ids.reverse():ids}
function genFilterHTML(filters,sorts=[["old","Oldest first"],["new","Newest first"],["name","Name A–Z"]]){
  const o=(v,l,cur)=>`<option value="${esc(v)}" ${String(v)===String(cur??"")?"selected":""}>${esc(l)}</option>`;
  const S2=(k,label,opts)=>`<label class="f" style="margin:0"><span>${label}</span><select data-tf="${k}">${opts.map(([v,l])=>o(v,l,tf[k])).join("")}</select></label>`;
  const active=filters.filter(([k])=>tf[k]).length;
  return `<div class="lrow" style="gap:6px;flex-wrap:wrap"><button class="btn" type="button" data-act="tfopen" aria-expanded="${!!tf.open}">${tf.open?"Hide filters":"Sort & filter"}${active?` (${active})`:""}</button>${active?`<button class="btn" type="button" data-act="tfclear">Clear filters</button>`:""}</div>
  ${tf.open?`<div class="card" style="margin-bottom:10px"><div class="grid2">${S2("sort","Sort by",sorts)}${filters.map(([k,l,opts])=>S2(k,l,opts)).join("")}</div></div>`:""}`}
const ALL_TYPES=[...Object.entries(TCATS),["flags","Flags"],["rooms","Rooms"],["locations","Places"],["items","Items"],["enemies","Enemies"],["abilities","Abilities"],["statuses","Statuses"],["zones","Spawn zones"],["tiletypes","Tile types"],["sprites","Sprites"],["anims","Animations"]];
function allEntries(){const out=[],add=(type,coll,id,name,sub,icon,color)=>out.push({type,coll,id,name:name||"(unnamed)",sub:sub||"",icon,color,order:+((C[coll]||{})[id]?.order)||0,typeLabel:(ALL_TYPES.find(t=>t[0]===type)||[0,""])[1].replace(/s$/,"").replace(/Place$/,"Place").replace(/Abilitie$/,"Ability").replace(/Enemie$/,"Enemy").replace(/Statuse$/,"Status")});
  for(const id in C.things){const t=C.things[id];add(thingCat(t),"things",id,t.name,thingPlace(t))}
  for(const [n,r] of flagIndex()){const fid=flagDocId(n);out.push({type:"flags",coll:"flags",id:fid||"",fname:n,name:n,sub:`on by ${r.on.length} · condition in ${r.cond.length}`,icon:"⚑",color:"#b8860b",order:+(C.flags?.[fid]?.order)||0,typeLabel:"Flag"})}
  for(const id in C.rooms)add("rooms","rooms",id,C.rooms[id].name,`${C.rooms[id].w} × ${C.rooms[id].h}${C.rooms[id].loc?" · in "+locName(C.rooms[id].loc):""}`,"⌂",C.rooms[id].floor||"#c8b08a");
  for(const id in C.locations)add("locations","locations",id,C.locations[id].name,placeInfo[id]?placeInfo[id].n+" tiles":"not painted","",placeColor(id));
  for(const id in C.items){const it=C.items[id],k=itemKind(it);add("items","items",id,it.name,k==="consumable"?"Consumable":k==="equipment"?"Equipment":"Key item",k==="consumable"?"●":k==="equipment"?"⚔":"★",k==="consumable"?"#3a6ea5":k==="equipment"?"#5b6770":"#7a5a14")}
  for(const id in C.enemies)add("enemies","enemies",id,C.enemies[id].name,`HP ${C.enemies[id].hp}`,"",C.enemies[id].color||"#2e6b3a");
  for(const id in C.abilities)add("abilities","abilities",id,C.abilities[id].name,abilSummary(C.abilities[id]),"✦","#7a3a8a");
  for(const id in C.statuses||{})add("statuses","statuses",id,C.statuses[id].name,statusSummary(C.statuses[id]),"☍","#8a3a3a");
  for(const id in C.zones)add("zones","zones",id,C.zones[id].name||"Unnamed zone",C.zones[id].map&&C.zones[id].map!=="world"?"Room: "+roomName(C.zones[id].map):"Overworld","✦","#c2335a");
  for(const id in C.tiletypes)add("tiletypes","tiletypes",id,C.tiletypes[id].name,C.tiletypes[id].solid?"Wall":"Floor","",C.tiletypes[id].color||"#888");
  for(const id in C.anims)add("anims","anims",id,C.anims[id].name,(C.anims[id].frames||[]).length+" frame(s)","▶","#5a3d7a");
  for(const id in C.sprites)add("sprites","sprites",id,C.sprites[id].name,usesOfSprite(id).length+" use(s)","▣","#444");
  return out}
function renderList(){
  const el=$("ebody");let html="",rows=[];
  const q=filter.trim().toLowerCase(),match=s=>!q||s.toLowerCase().includes(q);
  const head=(newLabel)=>`<div class="lrow"><input id="eFilter" placeholder="Search" value="${esc(filter)}" aria-label="Search">${canEdit&&newLabel?`<button class="btn pri" type="button" data-act="new">${newLabel}</button>`:""}</div>`;
  tf=tfFor(cat);
  if(cat==="all"){html=head(null)+genFilterHTML([["type","Type",[["","Everything"],...ALL_TYPES]]],[["type","Type (grouped)"],["name","Name A–Z"],["new","Newest first"],["old","Oldest first"]]);
    const all=allEntries(),list=all.filter(e=>match(e.name+" "+e.sub)&&(!tf.type||e.type===tf.type));
    html+=`<p class="muted" style="margin:4px 0 8px">${list.length===all.length?`${all.length} entries`:`Showing ${list.length} of ${all.length}`}</p>`;
    const rowE=e=>e.coll==="things"?thingRow(e.id,true):`<li tabindex="0" ${e.coll==="flags"&&!e.id?`data-flagname="${esc(e.fname)}"`:`data-open="${esc(e.coll)}:${esc(e.id)}"`}><span class="ic" style="background:${e.color}">${e.icon}</span><div><div class="nm">${esc(e.name)}</div><div class="sub">${esc(e.typeLabel)}${e.sub?" · "+esc(e.sub):""}</div></div></li>`;
    if(tf.sort==="type"){html+=ALL_TYPES.map(([k,l])=>{const g=list.filter(e=>e.type===k).sort((a,b)=>a.name.localeCompare(b.name));return g.length?`<div class="grp">${esc(l)}</div><ul class="items">${g.map(rowE).join("")}</ul>`:""}).join("")}
    else{const l2=tf.sort==="name"?list.slice().sort((a,b)=>a.name.localeCompare(b.name)):list.slice().sort((a,b)=>tf.sort==="new"?b.order-a.order:a.order-b.order);html+=`<ul class="items">${l2.map(rowE).join("")}</ul>`}
    if(!list.length)html+=`<p class="muted">Nothing matches.</p>`;
  }else if(isThingCat(cat)){
    html=head("+ New")+thingFilterHTML();
    const all=byOrder("things").filter(id=>thingCat(C.things[id])===cat),ids=all.filter(id=>{const t=C.things[id];return match((t.name||"")+" "+thingPlace(t))&&thingPasses(id,t)});
    const row=id=>thingRow(id,tf.sort!=="loc");
    html+=`<p class="muted" style="margin:4px 0 8px">${ids.length===all.length?`${all.length} ${TCATS[cat].toLowerCase()}`:`Showing ${ids.length} of ${all.length}`}</p>`;
    if(tf.sort==="loc"){const by={};for(const id of ids){const k=thingPlace(C.things[id]);(by[k]=by[k]||[]).push(id)}
      html+=Object.keys(by).sort().map(k=>`<div class="grp">${esc(k)}</div><ul class="items">${by[k].map(row).join("")}</ul>`).join("")}
    else{const list=tf.sort==="name"?ids.slice().sort((a,b)=>(C.things[a].name||"").localeCompare(C.things[b].name||"")):tf.sort==="new"?ids.slice().reverse():ids;html+=`<ul class="items">${list.map(row).join("")}</ul>`}
    if(!all.length)html+=`<p class="muted">${cat==="t_trig"?"No floor triggers yet. Tap “+ New”, or paint one in Paint → Layer: Triggers.":cat==="t_door"?"No doors yet. A door is a floor trigger whose steps include “Go to” for the player — tap “+ New”, or link one from a room's spawn point.":cat==="t_auto"?"No auto-run cutscenes yet.":"Nothing here yet. In Play, face an open tile and use “Add thing ahead”, or tap “+ New”."}</p>`;
    else if(!ids.length)html+=`<p class="muted">Nothing matches these filters.</p>`;
  }else if(cat==="flags"){html=flagsListHTML(head,match);
  }else if(cat==="rooms"){
    html=head("+ New")+genFilterHTML([["loc","Part of place",[["","Any"],["none","No place"],...locIds().map(l=>[l,locName(l)])]]])+`<p class="help">Rooms are building interiors (or caves, basements…) — small maps of their own, reached by a door: a floor trigger with a “Go to” action. Open a room to add spawn points (where doors bring the player in) and draw its exits.</p>`;
    html+=`<ul class="items">${gIds("rooms",r=>!tf.loc||(tf.loc==="none"?!r.loc:r.loc===tf.loc)).map(id=>{const rm=C.rooms[id];if(!match(rm.name||""))return"";const ins=entrancesOf(id).length,things=Object.values(C.things).filter(t=>mapOf(t)===id).length;
      return `<li tabindex="0" data-open="rooms:${esc(id)}"><span class="ic" style="background:${esc(rm.floor||"#c8b08a")};color:#222">⌂</span><div><div class="nm">${esc(rm.name||"(unnamed)")}</div><div class="sub">${rm.w} × ${rm.h}${rm.loc?" · in "+esc(locName(rm.loc)):""} · ${ins} way(s) in · ${things} thing(s) inside</div></div></li>`}).join("")}</ul>`;
    if(!Object.keys(C.rooms).length)html+=`<p class="muted">No rooms yet.</p>`;
  }else if(cat==="gates"){
    html=head("+ New");
    html+=`<ul class="items">${byOrder("gates").map((id,i)=>{const g=C.gates[id];if(!match(g.name||""))return"";
      return `<li tabindex="0" data-open="gates:${esc(id)}"><span class="ic" style="background:#8e3b34">${i+1}</span><div><div class="nm">${esc(g.name||"(unnamed)")}</div><div class="sub">${(g.edges||[]).map(e=>`(${e.c},${e.r},${e.side})`).join(" + ")} · opens when ${esc(condsText(g.openWhen))}</div></div></li>`}).join("")}</ul>`;
  }else if(cat==="oneways"){
    html=head("+ New");
    html+=`<ul class="items">${byOrder("oneways").map(id=>{const o=C.oneways[id];
      return `<li tabindex="0" data-open="oneways:${esc(id)}"><span class="ic" style="background:#b8860b">OB${esc(o.from)}</span><div><div class="nm">OB${esc(o.from)} (${o.c},${o.r},${esc(o.side)})</div><div class="sub">${esc(SIDE[o.side])} side of (${o.c}, ${o.r}) ${esc(placeOf(+o.c,+o.r))} · walk ${WALKDIR[o.from]||"?"} to pass</div></div></li>`}).join("")}</ul>`;
  }else if(cat==="locations"){
    html=head("+ New")+genFilterHTML([["painted","Painted",[["","Any"],["yes","Painted somewhere"],["no","Not painted"]]]])+`<p class="help">Places are painted on the overworld in Paint → Layer: Places. Stepping onto a place's tile counts as visiting it, and the HUD shows its name. Rooms belong to a place through the room's “Part of place”. ${canEdit?`<button class="btn" type="button" data-act="paintplaces">Paint places</button>`:""}</p>`;
    html+=`<ul class="items">${gIds("locations",(L,id)=>!tf.painted||(tf.painted==="yes")===!!placeInfo[id]).map(id=>{const L=C.locations[id];if(!match(L.name||""))return"";const Pi=placeInfo[id],rooms=Object.keys(C.rooms).filter(r=>C.rooms[r].loc===id).length;
      return `<li tabindex="0" data-open="locations:${esc(id)}"><span class="ic" style="background:${esc(placeColor(id))}"></span><div><div class="nm">${esc(L.name||"(unnamed)")}</div><div class="sub">${Pi?`${Pi.n.toLocaleString()} tiles in ${[...Pi.cells].sort().map(k=>"("+k.replace(",",", ")+")").join(" ")}`:L.code?`<span class="warn">not painted anywhere</span>`:"whole town cells (not painted yet)"}${rooms?` · ${rooms} room(s)`:""}</div></div></li>`}).join("")}</ul>`;
    if(!Object.keys(C.locations).length)html+=`<p class="muted">No places yet.</p>`;
  }else if(cat==="items"){
    html=head("+ New")+genFilterHTML([["kind","Kind",[["","Any kind"],["consumable","Consumable"],["equipment","Equipment"],["key","Key item"],["module","Synth module"]]],["use","Use",[["","Anything"],["menu","Usable from the Items menu"],["battle","Usable in battle"],["none","Not usable"]]]]);
    html+=`<ul class="items">${gIds("items",it=>(!tf.kind||itemKind(it)===tf.kind)&&(!tf.use||(tf.use==="menu"?(it.use||[]).length>0:tf.use==="battle"?itemFx(it).length>0:!(it.use||[]).length&&!itemFx(it).length))).map(id=>{const it=C.items[id];if(!match(it.name||""))return"";
      return `<li tabindex="0" data-open="items:${esc(id)}"><span class="ic" style="background:${it.kind==="consumable"?"#3a6ea5":it.kind==="equipment"?"#5b6770":"#7a5a14"}">${it.kind==="consumable"?"●":it.kind==="equipment"?"⚔":"★"}</span><div><div class="nm">${esc(it.name||"(unnamed)")}</div><div class="sub">${it.kind==="consumable"?"Consumable":it.kind==="equipment"?"Equipment · "+esc(it.slot||"?")+((it.grants||[]).length?" · gives "+esc(it.grants.map(abilName).join(", ")):""):"Key item"}${(it.use||[]).length?" · usable":""}${it.description?" · "+esc(it.description):""}</div></div></li>`}).join("")}</ul>`||"";
    if(!Object.keys(C.items).length)html+=`<p class="muted">No items yet.</p>`;
  }else if(cat==="enemies"){
    html=head("+ New")+genFilterHTML([["abil","Has ability",[["","Any"],...abilOpts().filter(o=>o[0])]],["etype","Type",[["","Any"],...elemOpts()]],["drops","Drops",[["","Anything"],["yes","Drops something"],["no","Drops nothing"]]]])+`<p class="help">Enemies used by Battle steps. In battle they show as their sprite, or a coloured box if they have none. (On the overworld, blobs use their spawn zone's look.) A stand-in for proper monsters, which come with capture later.</p>`;
    html+=`<ul class="items">${gIds("enemies",en=>(!tf.abil||(en.abilities||[]).includes(tf.abil))&&(!tf.etype||elemOr(en.type)===tf.etype)&&(!tf.drops||(tf.drops==="yes")===dropPool(en).length>0)).map(id=>{const en=C.enemies[id];if(!match(en.name||""))return"";
      return `<li tabindex="0" data-open="enemies:${esc(id)}"><span class="ic" style="background:${esc(en.color||"#2e6b3a")}"></span><div><div class="nm">${esc(en.name||"(unnamed)")}</div><div class="sub">HP ${en.hp} · SPD ${en.spd} · STR ${en.str} · DEF ${en.def} · ${(en.abilities||[]).map(abilName).join(", ")||"no abilities"} · ${en.exp||0} EXP</div></div></li>`}).join("")}</ul>`;
    if(!Object.keys(C.enemies).length)html+=`<p class="muted">No enemies yet.</p>`;
  }else if(cat==="zones"){
    html=head(null)+genFilterHTML([["map","Where",[["","Anywhere"],["world","Overworld"],...byOrder("rooms").map(r=>[r,"Room: "+(C.rooms[r].name||"?")])]],["setup","Set up",[["","Any"],["yes","Set up"],["no","Not set up"]]]],[["old","Default order"],["name","Name A–Z"]])+`<p class="help">Spawn zones are painted in Paint → Layer: Spawn zones. Each connected patch shows up here; open it to choose which monsters its blobs hold and how they behave. ${canEdit?`<button class="btn" type="button" data-act="paintzones">Paint zones</button>`:""}</p>`;
    const zs=computeZones(),zr=zs.regions.filter(g=>(!tf.map||g.map===tf.map)&&(!tf.setup||(tf.setup==="yes")===!!zoneOf(g)));if(tf.sort==="name")zr.sort((a,b)=>zoneName(a).localeCompare(zoneName(b)));
    html+=`<ul class="items">${zr.map((g,i)=>{const z=zoneOf(g),nm=zoneName(g);if(!match(nm))return"";const mons=z?(z.monsters||[]).filter(x=>C.enemies[x.enemy]):[],tot=mons.reduce((a,x)=>a+(+x.weight||0),0);
      return `<li tabindex="0" data-open="zones:${esc(g.doc||"new:"+g.key)}"><span class="ic" style="background:${z?"#c2335a":"#7a6420"}">${z?"✦":"?"}</span><div><div class="nm">${esc(nm)}</div><div class="sub">${g.map==="world"?"Overworld":esc("Room: "+roomName(g.map))} · ${g.tiles.length.toLocaleString()} tiles · ${z?(mons.length?mons.map(x=>esc(C.enemies[x.enemy].name)+" "+Math.round((+x.weight||0)/tot*100)+"%").join(", ")+` · up to ${z.max} at once`:"no monsters set — nothing spawns"):`<span class="warn">not set up yet — nothing spawns</span>`}${g.moved?" · (re-attached after repainting)":""}</div></div></li>`}).join("")}</ul>`;
    if(!zs.regions.length)html+=`<p class="muted">No spawn zones painted yet.</p>`;
    if(zs.orphans.length)html+=`<div class="grp">Settings whose zone was erased</div><ul class="items">${zs.orphans.map(id=>`<li tabindex="0" data-open="zones:${esc(id)}"><span class="ic" style="background:#555">✕</span><div><div class="nm">${esc(C.zones[id].name||"Unnamed zone")}</div><div class="sub">No painted zone here any more — paint one back over that spot or delete these settings.</div></div></li>`).join("")}</ul>`;
  }else if(cat==="abilities"){
    html=head("+ New")+genFilterHTML([["fx","Does",[["","Anything"],...EFFECT_TYPES]],["dmg","Type",[["","Any"],...elemOpts()]]])+`<p class="help">Battle abilities. Characters get them from their equipment and from their own list (People & things → Battle, or Settings for the player); each fighter has 4 slots, set in the pause menu → Party.</p>`;
    html+=`<ul class="items">${gIds("abilities",a=>(!tf.fx||abilEffects(a).some(x=>x.type===tf.fx))&&(!tf.dmg||elemOr(a.element)===tf.dmg)).map(id=>{const a=C.abilities[id];if(!match(a.name||""))return"";
      const fx=abilEffects(a),ic=fx.some(x=>x.type==="damage")?["#7a3a8a","⚔"]:fx.some(x=>x.type==="heal")?["#2d7d6f","+"]:["#3a6ea5","▲"];
      return `<li tabindex="0" data-open="abilities:${esc(id)}"><span class="ic" style="background:${ic[0]}">${ic[1]}</span><div><div class="nm">${esc(a.name||"(unnamed)")}</div><div class="sub">${esc(abilSummary(a)||"no effects")}</div></div></li>`}).join("")}</ul>`;
    if(!Object.keys(C.abilities).length)html+=`<p class="muted">No abilities yet.</p>`;
  }else if(cat==="tiletypes"){
    html=head("+ New")+genFilterHTML([["solid","Kind",[["","Any"],["floor","Floor"],["wall","Wall"],["oneway","One-way"]]]])+`<p class="help">Tile types are what you paint with in the Paint tab. Walls block movement; floors don't. A sprite, if set, replaces the colour.</p>`;
    html+=`<ul class="items">${gIds("tiletypes",t=>!tf.solid||(tf.solid==="oneway"?!!STEP[t.oneway]:STEP[t.oneway]?false:(tf.solid==="wall")===!!t.solid)).map(id=>{const t=C.tiletypes[id];if(!match(t.name||""))return"";const s=t.sprite&&C.sprites[t.sprite];
      return `<li tabindex="0" data-open="tiletypes:${esc(id)}"><span class="ic" style="${s?`background-image:url('${blobURL(s.assetId)}')`:`background:${esc(t.color||"#888")}`}"></span><div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${STEP[t.oneway]?`One-way (pass from the ${SIDE[t.oneway]})`:t.solid?"Wall — blocks movement":"Floor — walkable"} · used in ${tileUse(t.code)} cell(s)</div></div></li>`}).join("")}</ul>`;
  }else if(cat==="anims"){html=renderAnimList(head,match);
  }else if(cat==="statuses"){html=renderStatusList(head,match);
  }else if(cat==="synth"){html=renderSynthList(head,match);
  }else if(cat==="sprites"){
    html=`<div class="lrow"><input id="eFilter" placeholder="Search" value="${esc(filter)}" aria-label="Search"></div>`+genFilterHTML([["used","Used",[["","Any"],["yes","In use"],["no","Not used anywhere"]]]])+`<div class="lrow">${canEdit?`<label class="btn pri" style="display:inline-flex;align-items:center;cursor:pointer">Upload image<input type="file" accept="image/*" id="upl" hidden multiple></label>`:""}<span class="muted">PNG works best. For now each sprite is one image, drawn one tile wide.</span></div>`;
    html+=`<ul class="items">${gIds("sprites",(s,id)=>!tf.used||(tf.used==="yes")===usesOfSprite(id).length>0).map(id=>{const s=C.sprites[id];if(!match(s.name||""))return"";return `<li tabindex="0" data-open="sprites:${esc(id)}">${thumb(id,"?","#444")}<div><div class="nm">${esc(s.name||"(unnamed)")}</div><div class="sub">${usesOfSprite(id).length} use(s)</div></div></li>`}).join("")}</ul>`;
    if(!Object.keys(C.sprites).length)html+=`<p class="muted">No sprites uploaded yet.</p>`;
  }
  el.innerHTML=html;
  const fi=$("eFilter");if(fi){fi.addEventListener("input",()=>{filter=fi.value;const pos=fi.selectionStart;renderList();const f2=$("eFilter");f2.focus();f2.setSelectionRange(pos,pos)})}
  const up=$("upl");if(up)up.addEventListener("change",()=>uploadSprites([...up.files]));
  drawSelect();
}
// ---- People & things: sort and filter ----
const TFS={};let tf={kind:"",where:"",cond:"",condVal:"",step:"",stepVal:"",sort:"loc",open:false};
const tfFor=c=>TFS[c]||(TFS[c]=isThingCat(c)?{kind:"",where:"",cond:"",condVal:"",step:"",stepVal:"",sort:"loc",open:false}:{sort:c==="all"?"type":"old",open:false});
const thingPlace=t=>{if(mapOf(t)!=="world")return "Room: "+roomName(mapOf(t));const pid=placeIdAt(...thingXY(t));return (pid?locName(pid):placeOf(+t.c,+t.r))+` (${t.c}, ${t.r})`};
const thingConds=t=>[...(t.appearsWhen||[]),...(t.pages||[]).flatMap(p=>p.when||[])];
const thingSteps=t=>(t.pages||[]).flatMap(p=>flatSteps(pageSteps(p)));
const STEP_VAL={flagOn:"flag",flagOff:"flag",give:"item",take:"item",equip:"item",warp:"map",battle:"enemy",join:"who",leave:"who",tie:"who",untie:"who"};
const stepIs=(st,type)=>type==="warp"?isWarpStep(st):st.type===type;
function stepValues(type){const s=new Set();for(const id in C.things)for(const st of thingSteps(C.things[id]))if(stepIs(st,type)){const k=STEP_VAL[type];
    if(k==="flag"&&st.flag)s.add(st.flag);else if(k==="item"&&st.item)s.add(st.item);else if(k==="map")s.add(st.map&&st.map!=="world"?st.map:"world");else if(k==="enemy")(st.enemies||[]).forEach(x=>x&&s.add(x));else if(k==="who"&&st.who)s.add(st.who)}
  return [...s]}
function valLabel(kind,v){return kind==="flag"?`“${v}”`:kind==="item"?itemName(v):kind==="loc"?locName(v):kind==="map"?(v==="world"?"the overworld":roomName(v)):kind==="enemy"?(C.enemies[v]?.name||"?"):kind==="who"?(v==="self"?"itself":v==="player"?"the player":C.things[v]?.name||"?"):v}
function thingPasses(id,t){
  if(tf.kind&&t.kind!==tf.kind)return false;
  if(tf.where){const m=mapOf(t);
    if(tf.where==="world"&&m!=="world")return false;
    if(tf.where.startsWith("room:")&&m!==tf.where.slice(5))return false;
    if(tf.where.startsWith("loc:")){const L=tf.where.slice(4);if(m==="world"?!thingTiles(t,id).some(([x,y])=>placeIdAt(x,y)===L)&&placeIdAt(...thingXY(t))!==L:C.rooms[m]?.loc!==L)return false}}
  if(tf.cond){const cs=thingConds(t).filter(c=>(c.type||"flag")===tf.cond);if(!cs.length)return false;
    if(tf.condVal&&!cs.some(c=>(tf.cond==="flag"?c.flag:tf.cond==="item"?c.item:c.loc)===tf.condVal))return false}
  if(tf.step){const ss=thingSteps(t).filter(s=>stepIs(s,tf.step));if(!ss.length)return false;
    if(tf.stepVal){const k=STEP_VAL[tf.step];if(!ss.some(s=>k==="flag"?s.flag===tf.stepVal:k==="item"?s.item===tf.stepVal:k==="map"?(s.map&&s.map!=="world"?s.map:"world")===tf.stepVal:k==="enemy"?(s.enemies||[]).includes(tf.stepVal):s.who===tf.stepVal))return false}}
  return true;
}
function thingFilterHTML(){
  const o=(v,l,cur)=>`<option value="${esc(v)}" ${String(v)===String(cur)?"selected":""}>${esc(l)}</option>`;
  const S2=(k,label,opts)=>`<label class="f" style="margin:0"><span>${label}</span><select data-tf="${k}">${opts.map(([v,l])=>o(v,l,tf[k])).join("")}</select></label>`;
  const active=["kind","where","cond","step"].filter(k=>tf[k]).length;
  const condVals=tf.cond==="flag"?allFlags().map(f=>[f,"“"+f+"”"]):tf.cond==="item"?byOrder("items").map(i=>[i,C.items[i].name||"?"]):tf.cond==="visited"?locIds().map(l=>[l,locName(l)]):[];
  const sv=tf.step&&STEP_VAL[tf.step]?stepValues(tf.step).map(v=>[v,valLabel(STEP_VAL[tf.step],v)]):[];
  return `<div class="lrow" style="gap:6px;flex-wrap:wrap"><button class="btn" type="button" data-act="tfopen" aria-expanded="${tf.open}">${tf.open?"Hide filters":"Sort & filter"}${active?` (${active})`:""}</button>${active?`<button class="btn" type="button" data-act="tfclear">Clear filters</button>`:""}</div>
  ${tf.open?`<div class="card" style="margin-bottom:10px"><div class="grid2">
    ${S2("sort","Sort by",[["loc","Location (grouped)"],["name","Name A–Z"],["new","Newest first"],["old","Oldest first"]])}
    ${S2("where","Where",[["","Anywhere"],["world","Overworld"],...locIds().map(l=>["loc:"+l,"Place: "+locName(l)]),...byOrder("rooms").map(r=>["room:"+r,"Room: "+(C.rooms[r].name||"?")])])}
    ${S2("cond","Uses as a condition",[["","Anything (no filter)"],["flag","A flag"],["item","An item"],["visited","A place visited"]])}
    ${tf.cond?S2("condVal","Which one",[["","Any"],...condVals]):""}
    ${S2("step","Has a step",[["","Anything (no filter)"],...STEP_TYPES])}
    ${sv.length?S2("stepVal",tf.step==="warp"?"Going to":tf.step==="battle"?"Against":["join","leave","tie","untie"].includes(tf.step)?"Who":"Which one",[["","Any"],...sv]):""}
  </div><p class="help" style="margin:6px 0 0">Conditions include “Appears when” and every page's “When”. Steps include every page and every branch (Yes/No, battle text, win/lose).</p></div>`:""}`;
}
function entrancesOf(rid){return byOrder("things").map(id=>[id,C.things[id]]).filter(([id,t])=>mapOf(t)!==rid&&(t.pages||[]).some(p=>pageActs(p).some(a=>isPlayerWarp(a)&&a.map===rid)))}
function doorPairHTML(){
  const rm=draft;if(!doorForm||doorForm.room!==dId){const f=P.map==="world"?fromWorld(P.x+P.face[0],P.y+P.face[1]):{c:4,r:28,x:17,y:17};doorForm={room:dId,c:f.c,r:f.r,x:f.x,y:f.y,rx:Math.ceil((+rm.w||8)/2),ry:+rm.h||8}}
  const f=doorForm,ni=(k,l)=>`<label class="f"><span>${l}</span><input data-dp="${k}" type="number" inputmode="numeric" value="${esc(f[k])}"></label>`;
  return `<div class="card" style="margin-top:14px"><div class="hd">Create a door pair</div>
  <p class="help">Makes two floor triggers that link each other: a door on the overworld that takes the player inside (arriving one tile above the exit), and an exit in this room that takes them back out (arriving one tile below the outside door). Both tiles are painted as Door if that tile type exists.</p>
  <div class="muted">Outside door (overworld)</div><div class="grid4">${ni("c","Cell column")}${ni("r","Cell row")}${ni("x","Tile x")}${ni("y","Tile y")}</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px"><button class="btn" type="button" data-act="dpick">Pick cell on map</button><button class="btn" type="button" data-act="dahead">Use the tile I'm facing in Play</button></div>
  <div class="muted">Exit (inside this room)</div><div class="grid4">${ni("rx","Tile x")}${ni("ry","Tile y")}</div>
  <div style="margin-top:10px"><button class="btn pri" type="button" data-act="mkdoors">Create door pair</button></div></div>`;
}
async function makeDoorPair(){
  if(!canEdit||!db||!dId)return;const rm=C.rooms[dId];if(!rm){notifyEd("Save the room first");return}
  const f=doorForm,c=clamp(+f.c,1,AW),r=clamp(+f.r,1,AH),x=clamp(+f.x,1,SUB),y=clamp(+f.y,1,SUB),rx=clamp(+f.rx,1,rm.w),ry=clamp(+f.ry,1,rm.h);
  if(!cellWalk(c,r)){notifyEd("The outside door must be on a route or town cell");return}
  let oc=c,orow=r,oy=y+1;if(oy>SUB){orow=r+1;oy=1}
  const o=Date.now(),out={name:`Door to ${rm.name||"room"}`,kind:"step",map:"world",c,r,x,y,sprite:"",appearsWhen:[],pages:[{when:[],steps:[{type:"warp",map:dId,x:rx,y:Math.max(1,ry-1)}]}],order:o};
  const exit={name:`Exit from ${rm.name||"room"}`,kind:"step",map:dId,c:1,r:1,x:rx,y:ry,sprite:"",appearsWhen:[],pages:[{when:[],steps:[{type:"warp",map:"world",c:oc,r:orow,x,y:oy}]}],order:o+1};
  try{status("Creating doors…");await db.collection("things").doc(uid("t")).set(out);await db.collection("things").doc(uid("t")).set(exit);
    if(ttByCode.N){const wk=ck(c,r),ws=(paintOf(c,r)||".".repeat(SUB*SUB)).split("");ws[(y-1)*SUB+(x-1)]="N";paintLocal[wk]=ws.join("");queuePaintSave(wk);
      const rk="room:"+dId,rs=roomStr(dId).split("");rs[(ry-1)*rm.w+(rx-1)]="N";paintLocal[rk]=rs.join("");queuePaintSave(rk)}
    status("Door pair created");renderForm()}
  catch(err){status("Couldn't create doors",true)}
}
function resizeStr(s,ow,oh,nw,nh){let out="";for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)out+=(x<ow&&y<oh&&s[y*ow+x])||".";return out}
function newRoomStr(w,h){const wall=ttByCode.L?"L":".";let s="";for(let y=0;y<h;y++)for(let x=0;x<w;x++)s+=(x===0||y===0||x===w-1||y===h-1)?wall:".";return s}
// Everything that mentions a sprite, wherever it's mentioned (picture, walk frames, portraits, battle sprites, bubbles, steps, animations, tiles, blobs, status icons, the player…)
let spriteUseIx=null;
function usesOfSprite(sid){
  if(!spriteUseIx){spriteUseIx=new Map();setTimeout(()=>{spriteUseIx=null},0);          // worked out once per redraw
    const LAB={enemies:"enemy",anims:"animation",tiletypes:"tile",items:"item",abilities:"ability",statuses:"status",rooms:"room",locations:"place",zones:"blobs of zone"};
    const scan=(v,add)=>{if(typeof v==="string"){if(C.sprites[v])add(v)}else if(v&&typeof v==="object")for(const k in v)scan(v[k],add)};
    for(const c of ["things",...Object.keys(LAB)])for(const id in C[c]||{}){const d=C[c][id],l=LAB[c]?LAB[c]+" “"+(d.name||"?")+"”":d.name||"(unnamed)",seen=new Set();scan(d,x=>seen.add(x));for(const x of seen)(spriteUseIx.get(x)||spriteUseIx.set(x,[]).get(x)).push(l)}
    const seen=new Set();for(const id of ["game","synth"])scan((C.settings||{})[id],x=>seen.add(x));for(const x of seen)(spriteUseIx.get(x)||spriteUseIx.set(x,[]).get(x)).push("the player")}
  return (spriteUseIx.get(sid)||[]).slice()}

function openEditorDraft(coll,id,data,inPlace){
  if(cat!=="all"&&cat!=="flags"||coll==="settings")cat=coll==="things"?thingCat(data||{}):coll;dColl=coll;dId=id;draft=structuredClone(data||{});dirty=!id;
  if(coll==="abilities"&&!Array.isArray(draft.effects)){draft.effects=structuredClone(abilEffects(draft));for(const k of ["effect","target","dmgType","power"])delete draft[k]}
  normPages(draft);   // old pages → steps; old questions stopped on No
  if(coll!=="rooms"){rvMode="select";rvSel=""}
  if(!inPlace&&activeTab!=="edit")setTab("edit");else renderForm();
}
function closeDraft(){
  if(flagReturn&&dColl!=="flags"){const f=flagReturn;flagReturn=null;const id=flagDocId(f);dirty=false;return openEditorDraft("flags",id||null,id?C.flags[id]:{name:f,notes:"",order:Date.now()},true)}
  flagReturn=null;draft=null;dColl=null;dId=null;dirty=false;if(cat==="settings")cat="all";renderEditor()}

function renderForm(){
  renderCats();
  const d=draft,el=$("ebody");let h="";
  const posGrid=(pre="")=>`<div class="grid4">${fIn("Cell column",pre+"c",d.c??getPath(d,pre+"c"),{k:"n"})}${fIn("Cell row",pre+"r",getPath(d,pre+"r"),{k:"n"})}${fIn(`Tile x (1–${SUB})`,pre+"x",getPath(d,pre+"x"),{k:"n"})}${fIn(`Tile y (1–${SUB})`,pre+"y",getPath(d,pre+"y"),{k:"n"})}</div>`;
  if(dColl==="things"){
    const dm=mapOf(d),inRoom=dm!=="world";
    const tw=inRoom?[+d.x-1,+d.y-1]:toWorld(+d.c,+d.r,+d.x,+d.y),inWall=d.kind!=="auto"&&!((+d.w||1)>1||(+d.h||1)>1)&&!walkIn(dm,tw[0],tw[1]);
    h+=`<h2>${esc(d.name||"Untitled")}</h2>${canEdit&&dId?`<div style="margin:-4px 0 10px"><button class="btn" type="button" data-act="dupthing">Duplicate</button></div>`:""}${fIn("Name (shown as the speaker for people)","name",d.name)}
    ${d.painted?"":fSel("Kind","kind",d.kind||"npc",[["npc","Person — talk by pressing A"],["object","Object — inspect by pressing A"],["step","Floor trigger — runs when stepped on"],["auto","Auto-run cutscene — starts by itself"]],{rr:1})}
    ${!d.painted&&d.kind==="step"&&canEdit?(()=>{const ts=byOrder("things").filter(id=>id!==dId&&C.things[id].kind==="step");return ts.length?`<div class="card" style="padding:10px;margin:-4px 0 12px"><div class="muted" style="margin-bottom:6px">…or put these pages on a floor trigger you've already made (e.g. one painted in Paint):</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><select id="useTrig" aria-label="Existing floor trigger" style="flex:1 1 200px"><option value="">Pick a floor trigger…</option>${ts.map(id=>{const t=C.things[id],n=(t.pages||[]).reduce((a,p)=>a+(pageSteps(p)||[]).length,0);return `<option value="${esc(id)}">${esc((t.name||"(unnamed)")+" — "+thingPlace(t)+(t.painted?" · painted":"")+(n?` · ${n} step${n>1?"s":""} already`:" · empty"))}</option>`}).join("")}</select><button class="btn" type="button" data-act="usetrig">Use it</button></div>
      <p class="help" style="margin:6px 0 0">Moves this entry's pages onto that trigger and opens it${dId?"; this entry is then deleted":""}. If the trigger already has steps, these pages are added after its own.</p></div>`:""})():""}
    ${d.kind==="object"?`${fSel("Appears","appears",objLook(d),[["default","None (default look)"],["sprite","A sprite"],["anim","An animation"],["invisible","Invisible"]],{rr:1})}${objLook(d)==="anim"?fSel("Animation","anim",d.anim||"",animOpts(),{rr:1}):""}${(objLook(d)==="sprite"||objLook(d)==="anim")&&((+d.w||1)>1||(+d.h||1)>1)?`<p class="help" style="margin-top:-6px">Fills all ${+d.w||1}×${+d.h||1} tiles (full width, sitting on the bottom edge).</p>`:""}
      <label style="display:flex;gap:8px;align-items:center;margin:0 0 12px"><input type="checkbox" data-p="solid" data-k="c" data-rr="1" ${d.solid!==false?"checked":""} ${ro()}> Collision — the player and others can't walk through it</label>
      ${fSel("Drawn","layer",d.layer||"auto",[["auto",d.solid!==false?"Automatic — in front of or behind people, by position":"Automatic — under people"],["below","Under people (rugs, floor markings)"],["sorted","In front of or behind people, by position"],["above","Over everything (tree tops, archways)"]])}`:""}
    ${d.kind==="object"?`<label style="display:flex;gap:8px;align-items:center;margin:0 0 12px"><input type="checkbox" data-p="pickup" data-k="pickup" ${d.pickup?"checked":""} ${ro()}> Item on the ground — the player picks it up</label>
      ${d.pickup?`<div class="card" style="padding:10px;margin:-4px 0 12px"><div class="grid2">${fSel("Gives","pickup.kind",d.pickup.kind||"item",[["item","An item"],["gold","Gold"]],{rr:1})}${d.pickup.kind==="gold"?fIn("Amount of Gold","pickup.n",d.pickup.n??10,{k:"n"}):fIn("How many","pickup.n",d.pickup.n??1,{k:"n"})}</div>
        ${d.pickup.kind==="gold"?"":fSel("Item","pickup.item",d.pickup.item||"",itemOpts())}
        <p class="help" style="margin:6px 0 0">Pressing A on it adds this to the player's inventory without showing anything, and it's gone for good (remembered in saves — no flag needed). Then its pages run, so add a Say step if you want a message. In those steps {{selecteditem}} is the item and {{amount}} is how many.</p></div>`:""}`:""}
    ${d.kind!=="object"||objLook(d)==="sprite"?`<label class="f"><span>Sprite</span><div style="display:flex;gap:10px;align-items:center">${sel("sprite",d.sprite,spriteOpts(),{rr:1,aria:"Sprite"})}${d.sprite&&C.sprites[d.sprite]?`<span class="prev" style="background-image:url('${blobURL(C.sprites[d.sprite].assetId)}');width:44px;height:44px;flex:none"></span>`:""}</div></label>`:""}
    ${d.kind==="npc"?`<div data-fpath="facing">${facingHTML("facing",d.facing)}</div>${portraitsHTML("portraits",d.portraits)}${battleLookHTML("bfront","bback",d.bfront,d.bback,"npc")}`:""}
    ${d.painted?(()=>{const g=dId&&trigRegionOf(dId);return `<div class="sec">Painted area</div><p class="muted">${g?`${g.tiles.length.toLocaleString()} tile(s) in ${esc(g.map==="world"?placeOf(Math.floor(g.minX/SUB)+1,Math.floor(g.minY/SUB)+1)+` (${Math.floor(g.minX/SUB)+1}, ${Math.floor(g.minY/SUB)+1})`:roomName(g.map))}`:`<span class="warn">Not painted anywhere${d.map&&d.map!=="world"?" in "+esc(roomName(d.map)):""}.</span> Pick it in Paint → Triggers and paint where it should fire.`}</p>
      <button class="btn" type="button" data-act="painttrig">Show in Paint</button> ${g?`<button class="btn" type="button" data-act="go">Go there in Play</button>`:""}<p class="help">Runs when the player steps onto any of its painted tiles (they can be in several pieces). Reshape it in Paint → Layer: Triggers with this trigger picked as the brush.</p>`})():`
    <div class="sec">Position</div>${fSel("Map","map",dm,mapOpts(),{rr:1})}
    ${d.kind==="auto"?(inRoom?`<p class="help">Runs whenever the player is in this room and a page's conditions are met. Give the page a step that changes those conditions (e.g. turn a flag on) so it only plays once.</p>`:`<div class="grid4">${fIn("Cell column","c",d.c,{k:"n"})}${fIn("Cell row","r",d.r,{k:"n"})}</div><p class="help">Runs whenever the player is in this cell and a page's conditions are met. Give the page a step that changes those conditions (e.g. turn a flag on) so it only plays once.</p>`)
      :inRoom?`<div class="grid4">${fIn(`Tile x (1–${C.rooms[dm]?.w||"?"})`,"x",d.x,{k:"n"})}${fIn(`Tile y (1–${C.rooms[dm]?.h||"?"})`,"y",d.y,{k:"n"})}</div>`:posGrid()}
    ${d.kind==="step"?`<div class="grid4" style="margin-top:8px">${fIn("Width (tiles)","w",d.w||1,{k:"n"})}${fIn("Height (tiles)","h",d.h||1,{k:"n"})}</div><p class="help">A trigger bigger than 1×1 is an invisible zone starting at the tile above (top-left corner) — e.g. 16 wide to cover a whole route.</p>`:""}
    ${d.kind==="object"?`<div class="grid4" style="margin-top:8px">${fIn("Width (tiles)","w",d.w||1,{k:"n"})}${fIn("Height (tiles)","h",d.h||1,{k:"n"})}</div><p class="help">Objects bigger than 1×1 cover every tile from the top-left tile above (blocking them all if Collision is on) and, with the default look, look like a gate. The player can inspect it by facing any of its tiles. To make a gate: give it “Appears when ‘<i>some flag</i>’ is off”, then turn that flag on from whatever should open it.</p>`:""}
    <div class="muted" style="margin:8px 0">${esc(inRoom?roomName(dm):placeOf(+d.c,+d.r))}${inWall?` · <span class="warn">this tile is inside a wall</span>`:""}</div>
    ${canEdit?`<button class="btn" type="button" data-act="pick" data-p="">${inRoom?"Pick in room":"Pick on map"}</button> `:""}<button class="btn" type="button" data-act="go">Go there in Play</button>`}
    ${d.kind==="npc"?`<div class="sec">Battle</div>${colorIn("Colour (overworld and battle, until there's a sprite)","color",d.color,"#8a63d2")}
      <label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" data-p="battle" data-k="fighter" ${d.battle?"checked":""} ${ro()}> Can fight in the party</label>
      ${d.battle?`<div class="help">Base stats at level 1 (they grow with levels — except ACC, which stays put; 0 = abilities hit at their normal accuracy, each point ±5%). Join them to the party with a “Join the party” step.</div>${fSel("Type","battle.type",elemOr(d.battle.type),elemOpts())}${statGrid("battle.stats",d.battle.stats,DEF_STATS.npc)}<div class="muted" style="margin-top:8px">Their own abilities</div>${idList("battle.abilities",d.battle.abilities,abilOpts,"+ Ability","abilRef")}
      <div class="muted" style="margin-top:8px">Abilities they learn at a level</div>${learnListHTML("battle.learn",d.battle.learn)}
      <div class="sec">When dismissed</div>${pagesHTML("battle.dismiss",d.battle.dismiss,"Runs only when the player picks “Dismiss from party” for them in the pause menu (not when a “Leave the party” step removes them). Nothing happens on its own: put a “Leave the party” step here to actually remove them — e.g. ask “Are you sure?” first, say goodbye, untie them and send them home with Go to. With no pages, the game just asks “Dismiss X from the party?” and removes them on Yes.")}`:""}`:""}
    ${d.kind==="npc"?idleHTML(d):""}
    <div class="sec">Appears when</div><div class="help">Leave empty to always be there. Hidden things can't be seen, touched or bumped into.</div>${condsHTML("appearsWhen",d.appearsWhen,"No conditions — always there.")}
    ${d.kind==="npc"||d.kind==="object"?sampleHTML(d,false):""}
    ${d.kind!=="auto"?synthThingHTML(d):""}
    <div class="sec">Pages</div>${pagesHTML("pages",d.pages,d.kind==="step"?"Runs when the player steps on it.":d.kind==="auto"?"Runs by itself.":d.kind==="object"&&d.pickup?"Runs right after the player picks it up (the item is already in their inventory; {{selecteditem}} is the item).":"Runs when the player faces it and presses A.")}`;
  }else if(dColl==="rooms"){
    const ins=dId?entrancesOf(dId):[];
    h+=`<h2>${esc(d.name||"New room")}</h2>${fIn("Name","name",d.name)}
    <div class="grid4">${fIn("Width (3–32)","w",d.w,{k:"n"})}${fIn("Height (3–32)","h",d.h,{k:"n"})}</div>
    <label class="f" style="margin-top:12px"><span>Floor colour (unpainted tiles)</span><input type="color" data-p="floor" value="${esc(/^#[0-9a-f]{6}$/i.test(d.floor||"")?d.floor:"#c8b08a")}" ${ro()} style="height:44px;padding:2px"></label>
    ${fSel("Part of place (shown in the HUD; entering counts as visiting it)","loc",d.loc,[["","— none —"],...locIds().map(id=>[id,C.locations[id].name])])}
    ${dId?`<button class="btn" type="button" data-act="paintroom">Paint this room</button> <button class="btn" type="button" data-act="go">Go inside in Play</button>${canEdit?` <button class="btn" type="button" data-rv="duproom">Duplicate room</button>`:""}`:`<p class="muted">Save the room first, then paint it and add its door.</p>`}
    ${dId?`<div class="sec">All ways in</div>${ins.length?`<ul class="items">${ins.map(([tid,t])=>`<li tabindex="0" data-open="things:${esc(tid)}"><span class="ic" style="background:#c0392b">D</span><div><div class="nm">${esc(t.name||"(unnamed)")}</div><div class="sub">${esc(whereThing(t))}</div></div></li>`).join("")}</ul>`:`<p class="muted">Nothing leads here yet.</p>`}
    ${roomLayoutHTML()}`:""}`;
  }else if(dColl==="gates"){
    h+=`<h2>${esc(d.name||"Untitled gate")}</h2>${fIn("Name","name",d.name)}
    <div class="sec">Edges it blocks</div><div class="help">Each edge is one side of a cell, like your IB notation. It's 2 tiles thick and spans the whole side.</div>
    <div class="rows">${(d.edges||[]).map((e,i)=>`<div class="row er"><input data-p="edges.${i}.c" data-k="n" type="number" aria-label="Column" value="${esc(e.c)}" ${ro()}><input data-p="edges.${i}.r" data-k="n" type="number" aria-label="Row" value="${esc(e.r)}" ${ro()}>${sel(`edges.${i}.side`,e.side,SIDES,{aria:"Side"})}${canEdit?`<button class="mini" type="button" data-act="pick" data-p="edges.${i}.">Pick</button>`:""}${xBtn(`edges.${i}`)}</div>`).join("")}</div>${addBtn("edges","edge","+ Edge")}
    <button class="btn" type="button" data-act="go" style="margin-top:6px">Go there in Play</button>
    <div class="sec">Opens when</div><div class="help">The gate is open whenever all of these are true. With no conditions it never opens.</div>${condsHTML("openWhen",d.openWhen,"No conditions — never opens.")}
    <div class="sec">Pages (optional)</div>${pagesHTML("pages",d.pages,"Shown when the player faces the closed gate and presses A — e.g. “A huge rock. Use a Bomb?”.")}`;
  }else if(dColl==="oneways"){
    h+=`<h2>One-way blockage</h2><div class="grid4">${fIn("Cell column","c",d.c,{k:"n"})}${fIn("Cell row","r",d.r,{k:"n"})}</div>
    ${fSel("Side of the cell","side",d.side,SIDES,{rr:1})}${fSel("Passable when approaching from","from",d.from,[["N","North (walking south) — OBN"],["E","East (walking west) — OBE"],["S","South (walking north) — OBS"],["W","West (walking east) — OBW"]],{rr:1})}
    <p class="muted">In your notation: <b>OB${esc(d.from)} (${esc(d.c)},${esc(d.r)},${esc(d.side)})</b>. It opens both ways once passed.</p>
    ${canEdit?`<button class="btn" type="button" data-act="pick" data-p="">Pick cell on map</button> `:""}<button class="btn" type="button" data-act="go">Go there in Play</button>`;
  }else if(dColl==="locations"){
    const Pi=dId&&placeInfo[dId];
    h+=`<h2>${esc(d.name||"Unnamed place")}</h2>${fIn("Name","name",d.name)}${colorIn("Colour (in Paint and on the Map tab)","color",d.color||(dId?placeColor(dId):"#e6194b"),"#e6194b")}
    <p class="muted">${Pi?`${Pi.n.toLocaleString()} tiles, in cells ${[...Pi.cells].sort().map(k=>"("+k.replace(",",", ")+")").join(" ")}.`:dId?"Not painted anywhere yet.":"Save it, then paint it in."} Stepping onto any of its tiles counts as visiting it.</p>
    ${placeTempHTML(d)}
    ${dId?`<button class="btn" type="button" data-act="paintplace">Paint this place</button> ${Pi?`<button class="btn" type="button" data-act="go">Go there in Play</button>`:""}`:""}
    ${Object.keys(C.rooms).filter(r=>C.rooms[r].loc===dId).length?`<p class="muted">Rooms in this place: ${esc(Object.keys(C.rooms).filter(r=>C.rooms[r].loc===dId).map(roomName).join(", "))}</p>`:""}`;
  }else if(dColl==="items"){
    const kind=d.kind==="consumable"||d.kind==="equipment"||d.kind==="module"?d.kind:"key";
    h+=`<h2>${esc(d.name||"New item")}</h2>${dupBtn()}${fIn("Name","name",d.name)}<label class="f"><span>Description</span><textarea data-p="description" ${ro()}>${esc(d.description||"")}</textarea></label>
    ${fSel("Kind","kind",kind,[["consumable","Consumable — used up when used"],["equipment","Equipment — worn by a party member"],["key","Key item — kept forever (quest items, tools)"],["module","Synth module — goes in the Serpent Synth's rack"]],{rr:1})}
    <div class="sec">Prices</div><div class="help">Standard prices for shops — never shown in the inventory. Gain/Lose Gold steps can start from these and add or subtract, so one shop can charge more and another less. Text can show them with {{purchaseprice.selecteditem}} and {{saleprice.selecteditem}} (all text codes are listed at the bottom of Settings).</div>
    <div class="grid2">${fIn("Purchase price (what the player pays)","buyPrice",d.buyPrice??0,{k:"n"})}${fIn("Sale price (what shops pay the player)","sellPrice",d.sellPrice??0,{k:"n"})}</div>`;
    if(kind==="module")h+=moduleItemHTML(d);
    else if(kind==="equipment"){const et=eqType(d);h+=`${fSel("Type","slot",et,EQ_TYPES,{rr:1})}${et==="Projectile"?fSel("Hands","hands",String(d.hands??2),[["2","Both hands (bow, crossbow…)"],["1","One hand (sling, throwing knives…)"]],{rr:1}):""}
    ${et==="Accessory"?"":fSel(et==="Armour"?"Element (becomes the wearer's type)":"Element (becomes the element of the abilities it gives)","element",elemOK(d.element)?d.element:"",[["","— none —"],...elemOpts()])}
    ${WEAPON_TYPES.has(et)?`<p class="help">A shield is just a weapon with no ability to attack and a high DEF bonus.</p>`:""}
    <div class="sec">Stat bonuses while equipped</div>${statGrid("bonus",d.bonus,{hp:0,spd:0,str:0,def:0,acc:0})}
    <div class="sec">Abilities it gives</div><div class="help">While equipped, these join the wearer's ability pool. Equipping it with a “Give & equip” step puts them straight into empty ability slots.</div>${idList("grants",d.grants,abilOpts,"+ Ability","abilRef")}`}
    else{if(kind==="consumable"){const fx=d.battle&&Array.isArray(d.battle.effects)?d.battle.effects:[];
      h+=`<div class="sec">In battle</div><div class="help">What happens when it's used with Item in battle. Leave empty if it can't be used in battle. Stat changes last the chosen number of turns.</div>
      ${fx.map((e,i)=>{const ef=String(e.effect||"hp+"),sx=ef==="status"||ef==="cure",st=!ef.startsWith("hp")&&!sx;return `<div class="card" style="padding:10px;margin:8px 0"><div class="grid2">${fSel("Effect",`battle.effects.${i}.effect`,ef,ITEM_FX,{rr:1})}${fSel("Target",`battle.effects.${i}.target`,e.target||"ally",ITEM_TGT)}</div>
        <div class="grid2">${sx?fSel("Status",`battle.effects.${i}.status`,e.status||"",statusOpts(ef==="cure"?"every status":"— status —"))+(ef==="status"?fIn("Chance %",`battle.effects.${i}.chance`,e.chance??100,{k:"n"}):""):fIn(ef==="hp%+"?"% of max HP":"Amount",`battle.effects.${i}.amount`,e.amount??20,{k:"n"})}${st?fIn("For how many turns",`battle.effects.${i}.turns`,e.turns??3,{k:"n"}):""}</div>${canEdit?`<div style="text-align:right">${xBtn(`battle.effects.${i}`)}</div>`:""}</div>`}).join("")}
      ${addBtn("battle.effects","ifx","+ Battle effect")}`}
    h+=`
    <div class="sec">When used from the Items menu</div>
    <div class="help">Steps that run when the player picks Use. Leave empty if it can't be used from the menu. ${kind==="consumable"?"One is used up when the steps finish — put “End cutscene” in a branch to cancel without using it up.":"Key items are never used up."}</div>
    ${stepList("use",d.use||[])}`}
  }else if(dColl==="enemies"){
    h+=`<h2>${esc(d.name||"New enemy")}</h2>${dupBtn()}${fIn("Name","name",d.name)}<label class="f"><span>Sprite (in battle)</span><div style="display:flex;gap:10px;align-items:center">${sel("sprite",d.sprite||"",spriteOpts(),{rr:1,aria:"Sprite"})}${d.sprite&&C.sprites[d.sprite]?`<span class="prev" style="background-image:url('${blobURL(C.sprites[d.sprite].assetId)}');width:44px;height:44px;flex:none"></span>`:""}</div></label>${battleLookHTML("bfront","bback",d.bfront,d.bback,"enemy")}${colorIn("Colour (used when there's no sprite)","color",d.color,"#2e6b3a")}
    ${fSel("Type","type",elemOr(d.type),elemOpts())}
    <div class="sec">Stats</div>${statGrid("",d,{hp:20,spd:4,str:4,def:2,acc:0})}
    <div class="sec">Abilities</div><div class="help">It picks one of these at random each turn (up to 4). With none it uses a weak Punch.</div>${idList("abilities",d.abilities,abilOpts,"+ Ability","abilRef")}
    <div class="help">What hurts it more or less comes from its type and the type chart (Settings → Battle rules).</div>
    ${sampleHTML(d,true)}
    ${fIn("EXP it gives","exp",d.exp??10,{k:"n"})}
    <div class="sec">Drops</div>${dropsHTML(d)}
    <div class="sec">Blob effects</div><div class="help">On the map a zone's blobs all look alike, but a blob's movement can give away what's inside. Blobs that contain this monster should…</div>
    ${fSel("…move","blob.steps",d.blob?.steps??1,[[1,"one tile at a time"],[2,"two tiles at a time"],[3,"three tiles at a time"]],{k:"n"})}
    ${fSel("…step","blob.speed",d.blob?.speed??1,[[1,"as often as the zone says"],[1.5,"more often (×1.5)"],[2,"twice as often"],[.6,"less often"],[.35,"rarely"]],{k:"n"})}
    ${fSel("…around the player","blob.player",d.blob?.player||"",[["","ignore the player"],["toward","head toward the player"],["away","keep away from the player"]],{rr:1})}
    ${d.blob?.player?fIn("…when the player is within (tiles)","blob.sense",d.blob?.sense??6,{k:"n"}):""}
    <div class="muted" style="margin-top:8px">…prefer to be near / away from these tiles</div>
    <div class="rows">${(d.blob?.tiles||[]).map((x,i)=>`<div class="row">${sel(`blob.tiles.${i}.mode`,x.mode||"toward",[["toward","stay near"],["away","keep away from"]],{aria:"Near or away"})}${sel(`blob.tiles.${i}.code`,x.code,ttOpts(),{aria:"Tile type"})}${xBtn(`blob.tiles.${i}`)}</div>`).join("")}</div>${addBtn("blob.tiles","tilePref","+ Tile preference")}
    <div class="muted" style="margin-top:8px">…move through these as if they weren't there (flying, swimming, ghostly…)</div>
    ${idList("blob.pass",d.blob?.pass,()=>[["","— choose —"],["~walls","Unpainted walls (base map: mountains, water, etc.)"],...ttOpts().slice(1)],"+ Pass through","passRef")}

    <p class="help">With a group (e.g. 2–3 of a monster), the blob follows that monster's effects.</p>`;
  }else if(dColl==="zones"){
    const g=computeZones().regions.find(r=>dId?r.doc===dId:r.map===(d.map||"world")&&r.anchor[0]===d.ax&&r.anchor[1]===d.ay);
    const tot=(d.monsters||[]).reduce((a,x)=>a+(+x.weight||0),0);
    h+=`<h2>${esc(d.name||(g?zoneName(g):"Spawn zone"))}</h2>${fIn("Name (optional — for you; players never see it)","name",d.name,{ph:g?zoneName(g):""})}
    <p class="muted">${g?`${g.map==="world"?"Overworld":"Room: "+esc(roomName(g.map))} · ${g.tiles.length.toLocaleString()} tiles`:`<span class="warn">This zone has been erased.</span>`}</p>
    ${g?`<button class="btn" type="button" data-act="zpaint">Show in Paint</button> <button class="btn" type="button" data-act="zgo">Go there in Play</button>`:""}
    <div class="sec">Monsters</div><div class="help">Each blob holds one of these, picked by weight when it appears. Every blob from this zone looks the same (default blob, or the sprite chosen under Blobs) — the player only finds out what's inside when the battle starts. A blob's movement follows the monster's “Blob effects” (Edit → Enemies).</div>
    <div class="rows">${(d.monsters||[]).map((x,i)=>`<div class="row" style="flex-wrap:wrap">${sel(`monsters.${i}.enemy`,x.enemy,enemyOpts(),{aria:"Monster"})}<label class="muted" style="display:flex;align-items:center;gap:4px">weight<input class="n" data-p="monsters.${i}.weight" data-k="n" type="number" min="0" value="${esc(x.weight??1)}" ${ro()}></label><label class="muted" style="display:flex;align-items:center;gap:4px">how many<input class="n" data-p="monsters.${i}.min" data-k="n" type="number" min="1" max="6" value="${esc(x.min??1)}" aria-label="At least" ${ro()}>–<input class="n" data-p="monsters.${i}.max" data-k="n" type="number" min="1" max="6" value="${esc(x.max??1)}" aria-label="At most" ${ro()}></label><span class="muted">${tot?Math.round((+x.weight||0)/tot*100)+"%":""}</span>${xBtn(`monsters.${i}`)}</div>`).join("")}</div>${addBtn("monsters","spawnMon","+ Monster")}
    <div class="sec">Blobs</div>
    <label style="display:flex;gap:8px;align-items:center;margin:6px 0 10px;flex-wrap:wrap">Blobs look like ${sel("sprite",d.sprite||"",[["","the default blob"],...spriteOpts().slice(1)],{aria:"Blob sprite"})}</label>
    <label style="display:flex;gap:8px;align-items:center;margin:6px 0 10px"><input type="checkbox" data-p="roam" data-k="c" ${d.roam?"checked":""} ${ro()}> Blobs spawned in this zone can wander outside of it</label>
    <div class="grid4">${fIn("A new blob about every … seconds","every",d.every,{k:"n"})}${fIn("Most blobs at once","max",d.max,{k:"n"})}${fIn("Disappears after … seconds (if not touched)","despawn",d.despawn,{k:"n"})}${fIn("Takes a step every … seconds","step",d.step,{k:"n"})}</div>
    <p class="help">Blobs only appear while the player is within ~40 tiles of the zone, never right next to them, and only on tiles their monster could stand on. They wander, keeping a preferred direction for 5–10 steps before choosing another. Touching one (either way) starts a battle; for a couple of seconds after a battle, blobs can't start another.</p>`;
  }else if(dColl==="abilities"){
    h+=`<h2>${esc(d.name||"New ability")}</h2>${dupBtn()}${fIn("Name","name",d.name)}<label class="f"><span>Description</span><textarea data-p="description" ${ro()}>${esc(d.description||"")}</textarea></label>
    <div class="grid2">${fSel("Type (element)","element",elemOr(d.element),elemOpts())}${fIn("Accuracy % (for its damage effects)","accuracy",d.accuracy??95,{k:"n"})}</div>
    <p class="help" style="margin-top:-4px">If a weapon with an element gives this ability, the weapon's element is used instead.</p>
    <div class="sec">Effects</div><div class="help">Effects happen in this order. Each has its own target. If any effect targets “One enemy”, the player picks an enemy when using it (and “All enemies” effects still hit everyone); the same goes for “One party member”. A target that dodges a damage effect also avoids that ability's stat changes.</div>
    ${(d.effects||[]).map((x,i)=>{const p=`effects.${i}`;return `<div class="card"><div class="hd">Effect ${i+1}<span class="sp"></span>${canEdit?`<button class="mini" type="button" data-act="up" data-p="${p}" aria-label="Move up" ${i?"":"disabled"}>↑</button><button class="mini" type="button" data-act="down" data-p="${p}" aria-label="Move down" ${i<d.effects.length-1?"":"disabled"}>↓</button><button class="mini" type="button" data-act="del" data-p="${p}" aria-label="Remove effect">✕</button>`:""}</div>
      <div class="grid2">${fSel("Does","effects."+i+".type",x.type,EFFECT_TYPES,{rr:1,reset:"effect"})}${fSel("Target","effects."+i+".target",x.target,TARGETS)}</div>
      ${x.type==="damage"?`<div class="grid4">${fIn("Power",p+".power",x.power??5,{k:"n"})}</div>`
       :x.type==="heal"?`<div class="grid2">${fSel("Heals",p+".mode",x.mode||"fixed",HEAL_MODES,{rr:1})}${fIn(x.mode==="pct"||x.mode==="dmg"?"Percent":"HP",p+".amount",x.amount??x.power??8,{k:"n"})}</div>${x.mode==="dmg"?`<p class="help">Counts the damage dealt by this ability's earlier effects (put the Damage effect first). Use target “The user” for HP stealing.</p>`:""}`
       :x.type==="status"?`<div class="grid2">${fSel("Status",p+".status",x.status||"",statusOpts("— status —"))}${fIn("Chance %",p+".chance",x.chance??30,{k:"n"})}</div>${byOrder("statuses").length?"":`<p class="help">Make statuses in the Statuses list first.</p>`}`
       :x.type==="cure"?`<div class="grid2">${fSel("Cures",p+".status",x.status||"",statusOpts("every status"))}</div>`
       :x.type==="resist"?`<div class="grid4">${fSel("Element",p+".element",elemOr(x.element),elemOpts())}${fIn("Less damage (%)",p+".amount",x.amount??20,{k:"n"})}${fIn("Turns",p+".turns",x.turns??2,{k:"n"})}</div>`
       :x.type==="grant"?`<div class="grid4">${fSel("Element",p+".element",elemOr(x.element),elemOpts())}${fIn("Turns",p+".turns",x.turns??2,{k:"n"})}</div><p class="help">Every attack the target makes uses this element while it lasts (instead of the ability's or weapon's).</p>`
       :`<div class="rows">${(x.mods||[]).map((m,j)=>`<div class="row">${sel(`${p}.mods.${j}.stat`,m.stat,BUFF_STATS,{aria:"Stat"})}<label class="muted" style="display:flex;align-items:center;gap:4px">by<input class="n" data-p="${p}.mods.${j}.amount" data-k="n" type="number" value="${esc(m.amount??2)}" aria-label="Amount (negative lowers it)" ${ro()}></label>${xBtn(`${p}.mods.${j}`)}</div>`).join("")}</div>${addBtn(p+".mods","statMod","+ Stat")}
         <div class="grid4">${fIn("For … turns",p+".turns",x.turns??3,{k:"n"})}</div><p class="help">Positive numbers raise the stat, negative lower it, until the turns run out. It stacks with other changes.</p>`}</div>`}).join("")}${addBtn("effects","effect","+ Effect")}
    <p class="help">Damage = (power + the user's STR) × the target's DEF share × the type chart, with a small random spread — all set in Settings → Battle rules. Stats count raises/lowers and statuses.</p>`;
  }else if(dColl==="anims"){h+=animFormHTML(d);
  }else if(dColl==="statuses"){h+=statusFormHTML(d);
  }else if(dColl==="tiletypes"){
    h+=`<h2>${esc(d.name||"New tile")}</h2>${dupBtn()}${fIn("Name","name",d.name)}
    <label class="f"><span>Colour (used when there's no sprite)</span><input type="color" data-p="color" value="${esc(/^#[0-9a-f]{6}$/i.test(d.color||"")?d.color:"#888888")}" ${ro()} style="height:44px;padding:2px"></label>
    ${fSel("Kind","ttkind",STEP[d.oneway]?"ow"+d.oneway:d.solid?"wall":"floor",[["floor","Floor — walkable"],["wall","Wall — blocks movement"],["owN","One-way: pass from the north (walking south) — like OBN"],["owE","One-way: pass from the east (walking west) — like OBE"],["owS","One-way: pass from the south (walking north) — like OBS"],["owW","One-way: pass from the west (walking east) — like OBW"]],{rr:1})}
    ${fSel("For synth jumps","jump",d.jump||"",[["","—"],["wall","Vertical Wall — Jump up (KR) goes over it"],["gap","Horizontal Gap — Jump across (KIR) goes over it"]])}
    ${STEP[d.oneway]?`<p class="help">Blocks the player unless they walk onto it the right way. Once they do, the whole connected strip of this tile opens both ways for good. Paint a strip across a road to make a one-way blockage.</p>`:""}
    ${fSel("Sprite (optional — fills the whole tile)","sprite",d.sprite,spriteOpts(),{rr:1})}${fSel("Animation (optional — plays instead of the sprite)","anim",d.anim||"",animOpts("— none —"),{rr:1})}${d.anim?`<label style="display:flex;gap:8px;align-items:center;margin:-4px 0 12px"><input type="checkbox" data-p="desync" data-k="c" ${d.desync?"checked":""} ${ro()}> Start each tile at a different point (a field ripples instead of all tiles moving together)</label>`:""}
    <p class="muted">Used in ${tileUse(d.code)} painted cell(s).</p>`;
  }else if(dColl==="sprites"){
    h+=`<h2>${esc(d.name||"Sprite")}</h2>${fIn("Name","name",d.name)}<span class="prev" style="display:block;width:128px;height:128px;background-image:url('${blobURL(d.assetId||"")}')"></span>${canEdit&&dId?`<div style="margin:10px 0"><label class="btn" style="display:inline-flex;align-items:center;cursor:pointer">Replace image…<input type="file" accept="image/*" id="replSp" hidden></label> <span class="muted" style="font-size:12px">Swaps the picture; everything using this sprite keeps using it.</span></div><div style="margin:0 0 10px"><button class="btn" type="button" data-act="paedit">Edit in Pixel Art</button></div>`:""}<p class="muted">Used by: ${esc(usesOfSprite(dId).join(", ")||"nothing yet")}</p>`;
  }else if(dColl==="flags"){h+=flagFormHTML(d);
  }else if(dColl==="settings"&&dId==="synth"){h+=synthFormHTML(d);
  }else if(dColl==="settings"){
    d.start=d.start||{c:4,r:28,x:17,y:17};
    h+=`<h2>Game settings</h2>${fIn("Project name (used for the Zip's file name)","projectName",d.projectName||"",{ph:"My game"})}${fIn("Player name","playerName",d.playerName||"Hero")}${fIn("Gold at the start of a new game","startGold",d.startGold??10,{k:"n"})}${fIn("Tile size on the game screen (pixels of the 240×160 screen per tile — 16 shows 15×10 tiles, 12 shows 20×13, 8 shows 30×20). Everything in the overworld — tiles, people, objects, the player — scales together; battles, menus and text boxes don't change","screenTile",d.screenTile??16,{k:"n"})}${fSel("Player sprite","playerSprite",d.playerSprite,spriteOpts(),{rr:1})}<div data-fpath="playerFacing">${facingHTML("playerFacing",d.playerFacing)}</div>${portraitsHTML("playerPortraits",d.playerPortraits)}${battleLookHTML("playerBFront","playerBBack",d.playerBFront,d.playerBBack,"player")}`;
    const sm=d.start.map&&d.start.map!=="world"?d.start.map:"world",srm=C.rooms[sm];
    h+=`<div class="sec">Start position</div>${fSel("Map","start.map",sm,mapOpts(),{rr:1})}
    ${sm==="world"?`<div class="grid4">${fIn("Cell column","start.c",d.start.c,{k:"n"})}${fIn("Cell row","start.r",d.start.r,{k:"n"})}${fIn("Tile x","start.x",d.start.x,{k:"n"})}${fIn("Tile y","start.y",d.start.y,{k:"n"})}</div>
    <p class="muted">${esc(placeOf(+d.start.c,+d.start.r))}</p>${canEdit?`<button class="btn" type="button" data-act="pick" data-p="start.">Pick on map</button>`:""}`
    :`<div class="grid4">${fIn(`Tile x (1–${srm?srm.w:"?"})`,"start.x",d.start.x,{k:"n"})}${fIn(`Tile y (1–${srm?srm.h:"?"})`,"start.y",d.start.y,{k:"n"})}</div>
    <p class="muted">${esc(roomName(sm))}${srm&&!walkIn(sm,(+d.start.x||1)-1,(+d.start.y||1)-1)?` · <span class="warn">this tile is a wall</span>`:""}</p>${canEdit&&srm?`<button class="btn" type="button" data-act="pick" data-p="start.">Pick in room</button>`:""}`}
    <p class="help">Restart in Play to try it.</p>
    <div class="sec">Player in battle</div>${colorIn("Colour (until there's a sprite)","playerColor",d.playerColor,"#f4d03f")}
    <div class="help">Base stats at level 1 (they grow with levels — except ACC, which stays put; 0 = abilities hit at their normal accuracy, each point ±5%).</div>${statGrid("playerStats",d.playerStats,DEF_STATS.player)}
    ${fSel("Player's type (armour with an element replaces it)","playerType",elemOr(d.playerType),elemOpts())}
    <div class="muted" style="margin-top:8px">The player's own abilities (besides what equipment gives)</div>${idList("playerAbilities",d.playerAbilities,abilOpts,"+ Ability","abilRef")}
    <div class="muted" style="margin-top:8px">Abilities the player learns at a level</div>${learnListHTML("playerLearn",d.playerLearn)}
    ${battleRulesHTML(d)}
    <div class="sec">Project files</div><div class="help">⤓ at the top right saves the whole project as a <b>.zip</b>: readable JSON files, sprite images and your save slots, laid out as described in its FORMAT.md. ⤒ opens a Zip (or an older .json project file) and replaces everything here.</div>
    ${window.__LOCAL&&window.__LOCAL.git?`<p class="help">This page keeps the project in your private GitHub repo. This browser holds a working copy; the button at the top saves it to GitHub.</p>`:window.__offlineBlobURL?`<p class="help">This project is kept in <b>this browser on this device</b>, and nowhere else. Clearing the browser's site data deletes it, so save a Zip often. To move to another device, open the Zip there.</p>`:""}
    <button class="btn" type="button" id="bOffline">Download the offline 2D Tool (.html)</button><p class="help">A copy that runs from a file with no internet, in Chrome, Edge or Firefox on a computer or Android. It starts empty: open your Zip in it. Download it again after updates to get the newest version.</p>
    <div class="sec">Reference: text codes</div>${textCodesHelp()}`;
  }
  const deletable=dId&&canEdit&&["flags","things","gates","oneways","items","sprites","tiletypes","rooms","enemies","abilities","zones","locations","statuses"].includes(dColl);
  h+=`<div class="fbar">${dColl!=="settings"?`<button class="btn" type="button" data-act="back">← Back</button>`:""}<span class="sp"></span>${deletable?`<button class="btn dang" type="button" data-act="delete">Delete</button>`:""}${canEdit?`<button class="btn pri" type="button" data-act="save" ${dirty?"":"disabled"}>${dirty?"Save":"Saved"}</button>`:`<span class="muted">Read-only</span>`}</div>`;
  const y=$("tab-edit").scrollTop;el.innerHTML=`<div class="form">${h}</div>`;runFacingPreview();runAnimPreview();if(dColl==="rooms")drawRoomView();$("tab-edit").scrollTop=y;
}
function markDirty(){dirty=true;const b=document.querySelector('[data-act="save"]');if(b){b.disabled=false;b.textContent="Save"}}

$("ebody").addEventListener("input",e=>{
  const dp=e.target.closest("[data-dp]");if(dp&&doorForm){doorForm[dp.dataset.dp]=Number(dp.value);return}
  const el=e.target.closest("[data-p]");if(!el||!draft||el.tagName==="BUTTON")return;
  let v=el.value;const k=el.dataset.k;
  if(k==="pickup"){if(el.checked)draft.pickup=draft.pickup||{kind:"item",item:byOrder("items")[0]||"",n:1};else delete draft.pickup;markDirty();return renderForm()}
  if(k==="fighter"){draft.battle=el.checked?(draft.battle||{stats:{...DEF_STATS.npc},abilities:[]}):null;if(!el.checked)delete draft.battle;markDirty();return renderForm()}
  if(k==="c")v=el.checked;else if(k==="n")v=v===""?"":Number(v);else if(k==="b")v=v==="1";else if(k==="l")v=v.split("\n");
  if(el.dataset.p==="ttkind"){draft.solid=v==="wall";draft.oneway=v.startsWith("ow")?v.slice(2):"";markDirty();return}
  if(el.dataset.reset){const [pp]=[el.dataset.p.replace(/\.type$/,"")];setPath(draft,pp,RESET[el.dataset.reset][v]())}
  else setPath(draft,el.dataset.p,v);
  markDirty();
});
$("ebody").addEventListener("change",e=>{const f=e.target.closest("[data-tf]");if(f&&!draft){const k=f.dataset.tf;tf[k]=f.value;if(k==="cond")tf.condVal="";if(k==="step")tf.stepVal="";renderList();return}
  const el=e.target.closest("[data-rr]");if(el&&draft){if(el.tagName==="INPUT"&&el.type!=="checkbox")setTimeout(renderForm,0);else renderForm()}});

$("cats").addEventListener("click",e=>{const b=e.target.closest("[data-cat]");if(!b)return;
  if(draft&&dirty&&canEdit){askConfirm("Discard unsaved changes?","Discard").then(ok=>{if(ok){draft=null;cat=b.dataset.cat;filter="";renderEditor()}});return}
  draft=null;cat=b.dataset.cat;filter="";renderEditor()});
$("ebody").addEventListener("keydown",e=>{const li=e.target.closest("[data-open]");if(li&&(e.key==="Enter"||e.key===" ")){e.preventDefault();li.click()}});
$("ebody").addEventListener("click",async e=>{
  const open=e.target.closest("[data-open]");
  if(open){const [coll,...rest]=open.dataset.open.split(":");const id=rest.join(":");
    if(coll==="zones"&&id.startsWith("new:")){const g=computeZones().regions.find(r=>r.key===id.slice(4));if(!g)return;
      return openEditorDraft("zones",null,{name:"",map:g.map,ax:g.anchor[0],ay:g.anchor[1],monsters:byOrder("enemies").length?[{enemy:byOrder("enemies")[0],weight:1,min:1,max:1}]:[],every:6,max:3,despawn:40,step:0.8,order:Date.now()})}
    return openEditorDraft(coll,id,C[coll][id])}
  const b=e.target.closest("[data-act]");if(!b)return;const act=b.dataset.act,p=b.dataset.p;
  if(act==="new")return newDraft();
  if(act==="tfopen"){tf.open=!tf.open;return renderList()}
  if(act==="tfclear"){for(const k in tf)if(k!=="sort"&&k!=="open")tf[k]="";return renderList()}
  if(act==="back"){if(dirty&&canEdit&&!(await askConfirm("Discard unsaved changes?","Discard")))return;return closeDraft()}
  if(act==="save")return saveDraft();
  if(act==="synthopen"){e.preventDefault&&e.preventDefault();return openSynth(b.dataset.code||"")}
  if(act==="synthlist"){e.preventDefault();(async()=>{if(dirty&&!(await askConfirm("Leave without saving?","Leave")))return;dColl=null;draft=null;dirty=false;cat="synth";renderList()})();return}
  if(act==="synthmods")return makeStdModules();
  if(act==="paedit"&&dId){(async()=>{if(dirty&&!(await askConfirm("Leave this sprite without saving?","Leave")))return;editInPixelArt(dId)})();return}
  if(act==="delete")return deleteDraft();
  if(act==="paintroom")return openPaintRoom(dId);
  if(act==="paintzones"){pLayer="spawn";return P.map!=="world"?openPaintRoom(P.map):openPaintAt(fromWorld(P.x,P.y).c,fromWorld(P.x,P.y).r)}
  if(act==="zpaint"||act==="zgo"){const g=computeZones().regions.find(r=>dId?r.doc===dId:r.anchor[0]===draft.ax&&r.anchor[1]===draft.ay&&r.map===(draft.map||"world"));if(!g)return;
    const cx=Math.round((g.minX+g.maxX)/2),cy=Math.round((g.minY+g.maxY)/2);
    if(act==="zpaint"){pLayer="spawn";if(g.map!=="world")return openPaintRoom(g.map);pmap="world";pInit=true;sizePaint();centerOn(cx,cy);return setTab("paint")}
    const [ax,ay]=g.anchor;if(g.map!=="world")return goToRoom(g.map,ax+1,ay+1);const f=fromWorld(ax,ay);return goTo(f.c,f.r,f.x,f.y)}
  if(act==="mkdoors")return makeDoorPair();
  if(act==="dpick"){const res=await pickCell(+doorForm.c,+doorForm.r);if(res){doorForm.c=res[0];doorForm.r=res[1];renderForm()}return}
  if(act==="dahead"){if(P.map!=="world"){notifyEd("Stand on the overworld in Play first");return}const f=fromWorld(P.x+P.face[0],P.y+P.face[1]);Object.assign(doorForm,{c:f.c,r:f.r,x:f.x,y:f.y});renderForm();return}
  if(act==="go"&&dColl==="rooms"){return goToRoom(dId)}
  if(act==="coll"){collapsed.has(p)?collapsed.delete(p):collapsed.add(p);return renderForm()}
  if(act==="fold"){const g=getPath(draft,p);if(!g)return;if(!g.gid)g.gid=newGid();closedFolds.has(g.gid)?closedFolds.delete(g.gid):closedFolds.add(g.gid);saveFolds();return renderForm()}
  if(act==="dupdoc"&&dId&&["items","enemies","abilities","anims","statuses","tiletypes"].includes(dColl))return duplicateDoc(dColl,dId);
  if(act==="sheetcut")return sheetCutter(b.dataset.fp!=null?{kind:"facing",p:b.dataset.fp,dir:b.dataset.dir||""}:{kind:"anim"});
  if(act==="usetrig"&&dColl==="things"){const tid=$("useTrig")?.value;if(!tid||!C.things[tid]){status("Pick a floor trigger first",true);return}return useExistingTrigger(tid)}
  if(act==="dupthing"&&dColl==="things"&&dId)return duplicateThing(dId);
  if(act==="go"&&dColl==="things"&&mapOf(draft)!=="world"){return goToRoom(mapOf(draft),+draft.x,+draft.y)}
  if(act==="go"&&dColl==="gates"){const e=(draft.edges||[])[0];if(e)goTo(+e.c,+e.r,17,17);return}
  if(act==="go"&&dColl==="locations"){const Pi=placeInfo[dId];if(!Pi)return;let best=null,bd=1e9;const cx=Pi.sx/Pi.n,cy=Pi.sy/Pi.n;
    for(let y=Pi.minY;y<=Pi.maxY;y++)for(let x=Pi.minX;x<=Pi.maxX;x++)if(placeIdAt(x,y)===dId&&walkable(x,y)){const dd=(x-cx)**2+(y-cy)**2;if(dd<bd){bd=dd;best=[x,y]}}
    if(!best){notifyEd("None of this place's tiles are walkable");return}const f=fromWorld(best[0],best[1]);return goTo(f.c,f.r,f.x,f.y)}
  if(act==="go"&&isPaintedTrig(draft)){const g=dId&&trigRegionOf(dId);if(!g)return;const [ax,ay]=g.anchor;if(g.map!=="world")return goToRoom(g.map,ax+1,ay+1);const f=fromWorld(ax,ay);return goTo(f.c,f.r,f.x,f.y)}
  if(act==="paintplaces"){pLayer="place";pmap="world";pInit=true;sizePaint();if(P.map==="world")centerOn(P.x,P.y);return setTab("paint")}
  if(act==="paintplace"){pLayer="place";pmap="world";placeBrush=draft.code||"";perase=false;if(["pick","select","stamp","hand"].includes(ptool))ptool="pen";const Pi=placeInfo[dId];pInit=true;sizePaint();if(Pi)centerOn(Pi.sx/Pi.n,Pi.sy/Pi.n);return setTab("paint")}
  if(act==="painttrig"){const g=dId&&trigRegionOf(dId);pLayer="trig";if(g&&g.map!=="world")return openPaintRoom(g.map);pmap="world";pInit=true;sizePaint();if(g)centerOn((g.minX+g.maxX)/2,(g.minY+g.maxY)/2);else{const [x,y]=thingXY(draft);centerOn(x,y)}return setTab("paint")}
  if(act==="go"){const d=draft;return goTo(+d.c,+d.r,dColl==="things"?+d.x:17,dColl==="things"?+d.y:17)}
  if(act==="pick"&&dColl!=="gates"&&dColl!=="oneways"){const m=getPath(draft,p+"map")||"world",cur={c:getPath(draft,p+"c"),r:getPath(draft,p+"r"),x:getPath(draft,p+"x"),y:getPath(draft,p+"y")};
    const tgt=getPath(draft,p.replace(/\.$/,""))||{},isMove=tgt.type==="move"||tgt.type==="anim"||tgt.kind==="tile",sim=isMove&&/(^|\.)steps\./.test(p)?simBefore(draft,dId,p.replace(/\.(from|to)\.$/,".")):null;
    const res=await pickTile(m==="world"||C.rooms[m]?m:"world",cur,sim);if(res){for(const k in res)setPath(draft,p+k,res[k]);markDirty();renderForm()}return}
  if(act==="pick"){const cur=getPath(draft,p+"c")??1,curR=getPath(draft,p+"r")??1;
    const res=await pickCell(+cur,+curR);if(res){setPath(draft,p+"c",res[0]);setPath(draft,p+"r",res[1]);markDirty();renderForm()}return}
  if(act==="add"){const arr=getPath(draft,p);const item=TPL[b.dataset.tpl]();if(Array.isArray(arr))arr.push(item);else setPath(draft,p,[item]);markDirty();return renderForm()}
  if(act==="del"){const [pp,i]=parentOf(p);getPath(draft,pp).splice(i,1);markDirty();return renderForm()}
  if(act==="up"||act==="down"){const [pp,i]=parentOf(p);const a=getPath(draft,pp),j=act==="up"?i-1:i+1;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];markDirty();return renderForm()}
  if(act==="runcheck"){lastCheck=null;return renderCheck()}
  if(act==="openref"){const [coll,id]=b.dataset.ref.split(":");return openEditorDraft(coll,id,C[coll][id])}
});
function newDraft(){
  const st0=settings().start||{},st=st0.map&&st0.map!=="world"?{c:4,r:28}:{c:+st0.c||4,r:+st0.r||28},o=Date.now();
  const T={things:{name:"New person",kind:"npc",c:+st.c,r:+st.r,x:17,y:15,sprite:"",appearsWhen:[],pages:[{when:[],steps:[{type:"say",speaker:"",text:"Hello!"}]}],order:o},
    gates:{name:"New gate",edges:[{c:+st.c,r:+st.r,side:"N"}],openWhen:[],pages:[],order:o},
    oneways:{c:+st.c,r:+st.r,side:"N",from:"N",order:o},items:{name:"New item",description:"",kind:"consumable",use:[],order:o},flags:{name:"",notes:"",order:o},
    tiletypes:{name:"New tile",color:"#88aa66",solid:false,oneway:"",sprite:"",code:nextCode(),order:o},
    rooms:{name:"New room",w:10,h:8,floor:"#c8b08a",loc:"",order:o},
    locations:{name:"New place",code:nextPlaceCode(),color:PLACE_COLS[Object.keys(C.locations).length%PLACE_COLS.length],seeded:true,order:o},
    enemies:{name:"New enemy",color:"#2e6b3a",hp:20,spd:4,str:4,def:2,abilities:[],type:baseElem(),exp:10,order:o},
    statuses:{name:"New status",description:"",icon:"",tmin:2,tmax:4,effects:[{kind:"hpPct",amount:5}],after:"end",order:o},
    anims:{name:"New animation",w:1,h:1,defMs:120,mode:"loop",frames:[],order:o},
    abilities:{name:"New ability",description:"",accuracy:95,element:baseElem(),effects:[{type:"damage",target:"enemy",power:5}],order:o}};
  if(cat==="tiletypes"&&!T.tiletypes.code){notifyEd("No more tile codes left (62 max)");return}
  if(isThingCat(cat)){const base={c:+st.c,r:+st.r,x:17,y:15,sprite:"",appearsWhen:[],order:o};
    const mk={t_npc:T.things,t_obj:{...base,name:"New object",kind:"object",w:1,h:1,solid:true,appears:"default",pages:[{when:[],steps:[]}]},t_trig:{...base,name:"New floor trigger",kind:"step",pages:[{when:[],steps:[]}]},
      t_door:{...base,name:"New door",kind:"step",pages:[{when:[],steps:[STEP_RESET.warp()]}]},t_auto:{...base,name:"New cutscene",kind:"auto",pages:[{when:[],steps:[{type:"say",speaker:"",text:""}]}]}}[cat];
    return openEditorDraft("things",null,mk)}
  if(T[cat])openEditorDraft(cat,null,T[cat]);
}
function cleanDraft(){
  const d=draft,num=(v,a,b,def)=>{v=Number(v);return Number.isFinite(v)?clamp(Math.round(v),a,b):def};
  if("c" in d)d.c=num(d.c,1,AW,1);if("r" in d)d.r=num(d.r,1,AH,1);if("x" in d)d.x=num(d.x,1,SUB,17);if("y" in d)d.y=num(d.y,1,SUB,17);
  if(d.start){const srm=d.start.map&&d.start.map!=="world"&&C.rooms[d.start.map];
    if(srm){d.start.x=num(d.start.x,1,srm.w,1);d.start.y=num(d.start.y,1,srm.h,1)}
    else{d.start.map="world";d.start.c=num(d.start.c,1,AW,4);d.start.r=num(d.start.r,1,AH,28);d.start.x=num(d.start.x,1,SUB,17);d.start.y=num(d.start.y,1,SUB,17)}}
  for(const e of d.edges||[]){e.c=num(e.c,1,AW,1);e.r=num(e.r,1,AH,1)}
  const fixC=l=>(l||[]).forEach(c=>{if(c.flag)c.flag=c.flag.trim();if("n" in c)c.n=c.type==="temp"||c.type==="charge"?num(c.n,-99,99,0):num(c.n,1,999,1);if(c.type==="synthUse"){c.fns=(c.fns||[]).filter(f=>SYNTH_CODES.includes(f));c.sample=c.sample||""}});
  for(const p of d.synthPages||[])fixC(p.when);
  fixC(d.appearsWhen);fixC(d.openWhen);
  for(const p of d.pages||[]){fixC(p.when);p.steps=p.steps||[];
    for(const s of flatSteps(p.steps)){if(s.type==="ask"){s.yes=s.yes||[];s.no=s.no||[]}if(s.type==="give"||s.type==="take")s.n=num(s.n,1,999,1);if(s.type==="move")s.n=num(s.n,1,64,1);if(s.type==="wait")s.sec=Math.max(0,Math.min(10,Number(s.sec)||0));if(s.flag)s.flag=s.flag.trim()}}
  if(dColl==="things"){if(d.kind!=="object")delete d.pickup;else if(d.pickup){const k=d.pickup.kind==="gold"?"gold":"item";d.pickup=k==="gold"?{kind:"gold",n:num(d.pickup.n,1,999999,10)}:{kind:"item",item:d.pickup.item||"",n:num(d.pickup.n,1,99,1)}}}
  if(dColl==="things"){if(d.kind==="object"){d.appears=["default","sprite","anim","invisible"].includes(d.appears)?d.appears:objLook(d);if(!["auto","below","sorted","above"].includes(d.layer))delete d.layer;d.solid=d.solid!==false}else{delete d.appears;delete d.solid}}
  if(dColl==="things"&&d.painted){d.kind="step";const g=dId&&trigRegionOf(dId);if(g){const [ax,ay]=g.anchor;d.map=g.map;if(g.map==="world"){const f=fromWorld(ax,ay);Object.assign(d,{c:f.c,r:f.r,x:f.x,y:f.y})}else Object.assign(d,{c:1,r:1,x:ax+1,y:ay+1})}}
  if(dColl==="things")cleanSynthThing(d,num);
  if(dColl==="locations"){const t=Math.round(+d.temp||0);if(t){d.temp=Math.max(-99,Math.min(99,t));d.tempDmg=num(d.tempDmg??1,0,9999,1);d.tempRate=Math.max(.2,Math.min(600,+d.tempRate||2))}else{delete d.temp;delete d.tempDmg;delete d.tempRate}}
  if(dColl==="things"&&(d.kind==="step"||d.kind==="object")){d.w=num(d.w||1,1,SUB,1);d.h=num(d.h||1,1,SUB,1)}
  for(const p of [...(d.pages||[]),...(d.battle&&d.battle.dismiss||[]),...(d.synthPages||[])])for(const a of flatSteps(p.steps)){if(a.type==="move"&&a.to&&a.to!=="steps"&&a.to!=="tile"){delete a.map;delete a.c;delete a.r}if(a.type==="move"&&!moveWalkOK(a)&&a.to!=="steps")a.how="warp";if(a.type==="move"&&a.who==="player")delete a.newHome;}
  for(const p of [...(d.pages||[]),...(d.battle&&d.battle.dismiss||[]),...(d.synthPages||[])])for(const a of flatSteps(p.steps))if(isWarpStep(a)||a.type==="move"&&a.to==="tile"){if(!a.map)a.map="world";a.x=num(a.x,1,SUB,17);a.y=num(a.y,1,SUB,17);if(a.map==="world"){a.c=num(a.c,1,AW,4);a.r=num(a.r,1,AH,28)}else{delete a.c;delete a.r}}
  if(dColl==="things"&&mapOf(d)!=="world"){const rm=C.rooms[d.map];if(rm){d.x=num(d.x,1,rm.w,1);d.y=num(d.y,1,rm.h,1)}}
  if(dColl==="rooms"){const nw=num(d.w,3,SUB,10),nh=num(d.h,3,SUB,8);
    if(dId&&C.rooms[dId]){const old=C.rooms[dId];d.t=resizeStr(roomStr(dId),old.w,old.h,nw,nh);delete paintLocal["room:"+dId]}else d.t=newRoomStr(nw,nh);
    d.w=nw;d.h=nh;if(!/^#[0-9a-f]{6}$/i.test(d.floor||""))d.floor="#c8b08a"}
  const stat0=(o,defs)=>{for(const [k] of STATS)o[k]=num(o[k]??defs[k]??0,statMin(k),999,defs[k]??0)};
  const ids=l=>(l||[]).filter(Boolean);
  if(dColl==="items"&&d.kind==="equipment"){d.slot=eqType(d);d.slot=EQ_TYPES.some(t=>t[0]===d.slot)?d.slot:"1H";if(d.slot==="Projectile")d.hands=+d.hands===1?1:2;else delete d.hands;if(d.slot==="Accessory"||!elemOK(d.element))delete d.element;for(const k of ["mst","mdf"])if(d.bonus)delete d.bonus[k];d.bonus=d.bonus||{};for(const [k] of STATS)d.bonus[k]=num(d.bonus[k]||0,-999,999,0);d.grants=ids(d.grants);d.use=[];delete d.battle}
  if(dColl==="items"&&d.kind==="consumable"){d.battle={effects:itemFx(d).map(e=>{const o={effect:e.effect,target:ITEM_TGT.some(t=>t[0]===e.target)?e.target:"ally"};
      if(e.effect==="status"||e.effect==="cure"){o.status=statusDef(e.status)?e.status:"";if(e.effect==="status")o.chance=num(e.chance??100,0,100,100)}
      else{o.amount=num(e.amount,1,9999,20);if(!o.effect.startsWith("hp"))o.turns=num(e.turns,1,99,3)}return o}).filter(e=>e.effect!=="status"||e.status)}}
  if(dColl==="zones"){d.roam=!!d.roam;d.monsters=(d.monsters||[]).filter(x=>x.enemy).map(x=>{const mn=num(x.min,1,6,1);return {enemy:x.enemy,weight:Math.max(0,Number(x.weight)||0),min:mn,max:num(x.max,mn,6,mn)}});
    {const g=dId&&computeZones().regions.find(r=>r.doc===dId);if(g){d.map=g.map;d.ax=g.anchor[0];d.ay=g.anchor[1]}}
    d.every=Math.max(.5,Math.min(600,Number(d.every)||6));d.max=num(d.max,1,20,3);d.despawn=Math.max(3,Math.min(3600,Number(d.despawn)||40));d.step=Math.max(.15,Math.min(30,Number(d.step)||.8));d.map=d.map||"world"}
  if(dColl==="enemies"){const bl=d.blob||{};d.blob={steps:num(bl.steps??1,1,3,1),speed:[1,1.5,2,.6,.35].includes(Number(bl.speed))?Number(bl.speed):1,player:["toward","away"].includes(bl.player)?bl.player:"",sense:num(bl.sense??6,1,40,6),
      tiles:(bl.tiles||[]).filter(t=>t&&t.code).map(t=>({code:t.code,mode:t.mode==="away"?"away":"toward"})),pass:ids(bl.pass)}}
  if(dColl==="enemies"){const dr=d.drops||{};d.drops={counts:(dr.counts||[]).map(r=>({n:num(r.n,0,20,1),weight:num(r.weight,0,9999,1)})),
      pool:(dr.pool||[]).map(x=>x.kind==="gold"?{kind:"gold",amount:num(x.amount,1,999999,10),weight:num(x.weight,0,9999,1)}:{kind:"item",item:x.item||"",weight:num(x.weight,0,9999,1)})}}
  if(dColl==="enemies")cleanSample(d,num,true);
  if(dColl==="things"&&(d.kind==="npc"||d.kind==="object"))cleanSample(d,num,false);
  if(dColl==="enemies"){stat0(d,{hp:20,spd:4,str:4,def:2,acc:0});for(const k of ["mst","mdf","weak"])delete d[k];d.type=elemOr(d.type);d.abilities=ids(d.abilities).slice(0,4);d.exp=num(d.exp,0,99999,10);if(!/^#[0-9a-f]{6}$/i.test(d.color||""))d.color="#2e6b3a"}
  if(dColl==="anims"){d.w=num(d.w,1,16,1);d.h=num(d.h,1,16,1);d.defMs=num(d.defMs,16,10000,120);if(!ANIM_MODES.some(m=>m[0]===d.mode))d.mode="loop";
    d.frames=(d.frames||[]).filter(f=>f&&typeof f==="object").map(f=>{const o={sprite:f.sprite||""};if(f.ms!==""&&f.ms!=null&&Number(f.ms)!==d.defMs)o.ms=num(f.ms,16,10000,d.defMs);return o})}
  if(dColl==="abilities"){d.accuracy=num(d.accuracy??95,1,100,95);d.element=elemOr(d.element);
    d.effects=(d.effects||[]).map(x=>{const t=TARGETS.some(o=>o[0]===x.target)?x.target:"enemy";
      if(x.type==="heal")return {type:"heal",target:t,mode:HEAL_MODES.some(m=>m[0]===x.mode)?x.mode:"fixed",amount:num(x.amount??x.power,0,9999,8)};
      if(x.type==="status")return {type:"status",target:t,status:statusDef(x.status)?x.status:"",chance:num(x.chance,0,100,30)};
      if(x.type==="cure")return {type:"cure",target:t,status:statusDef(x.status)?x.status:""};
      if(x.type==="resist")return {type:"resist",target:t,element:elemOr(x.element),amount:num(x.amount,0,100,20),turns:num(x.turns,1,99,2)};
      if(x.type==="grant")return {type:"grant",target:t,element:elemOr(x.element),turns:num(x.turns,1,99,2)};
      if(x.type==="stat")return {type:"stat",target:t,turns:num(x.turns,1,99,3),mods:(x.mods||[]).filter(m=>BUFF_STATS.some(s=>s[0]===m.stat)).map(m=>({stat:m.stat,amount:num(m.amount,-999,999,0)})).filter(m=>m.amount)};
      return {type:"damage",target:t,power:num(x.power,0,999,5)}}).filter(x=>x.type!=="status"||x.status);
    for(const k of ["effect","target","dmgType","power"])delete d[k]}
  if(dColl==="things"&&d.battle){d.battle.stats=d.battle.stats||{};stat0(d.battle.stats,DEF_STATS.npc);for(const k of ["mst","mdf"])delete d.battle.stats[k];d.battle.abilities=ids(d.battle.abilities);d.battle.type=elemOr(d.battle.type);d.battle.learn=cleanLearn(d.battle.learn,num)}
  if(dColl==="statuses")cleanStatus(d,num);
  if(dColl==="items"){d.buyPrice=num(d.buyPrice,0,999999,0);d.sellPrice=num(d.sellPrice,0,999999,0)}
  if(dColl==="settings"&&dId==="synth")cleanSynth(d,num);
  else if(dColl==="settings"){d.startGold=num(d.startGold,0,999999,10);d.screenTile=num(d.screenTile??16,4,64,16);d.playerStats=d.playerStats||{};stat0(d.playerStats,DEF_STATS.player);for(const k of ["mst","mdf"])delete d.playerStats[k];d.playerAbilities=ids(d.playerAbilities);cleanRules(d);d.playerType=(d.elements||[]).some(e=>e.id===d.playerType)?d.playerType:(d.elements&&d.elements[0]?d.elements[0].id:"neutral");d.playerLearn=cleanLearn(d.playerLearn,num)}
  const fixBattle=list=>{for(const s of flatSteps(list))if(s.type==="battle"){s.enemies=ids(s.enemies);s.flee=s.flee!==false;s.loseMode=s.loseMode==="continue"?"continue":"gameover";s.intro=s.intro||[];s.win=s.win||[];s.lose=s.lose||[];s.tips=(s.tips||[]).map(t=>({turn:num(t.turn,1,99,2),steps:t.steps||[]}))}};
  for(const p of d.pages||[])fixBattle(p.steps);fixBattle(d.use);
  if(dColl==="items"&&d.kind==="module"){d.family=SYNTH_FAMILIES.some(f=>f[0]===d.family)?d.family:"amplifier";d.cross=!!d.cross;d.cost=num(d.cost,0,9999,1);for(const k of ["slot","bonus","grants","battle","element","hands"])delete d[k]}
  if(dColl==="items"&&d.kind!=="equipment"){d.kind=d.kind==="consumable"?"consumable":d.kind==="module"?"module":"key";d.use=d.use||[];for(const s of flatSteps(d.use)){if(s.type==="ask"){s.yes=s.yes||[];s.no=s.no||[]}if(s.n!=null&&s.type!=="move")s.n=num(s.n,1,999,1)}}
  if(d.order==null)d.order=Date.now();
}
async function saveDraft(){
  if(!canEdit||!db)return;cleanDraft();
  const pre={things:"t",gates:"g",oneways:"ob",items:"it",locations:"loc",sprites:"sp",rooms:"rm",enemies:"en",abilities:"ab",zones:"zn",flags:"fl",statuses:"st"}[dColl];
  if(dColl==="flags"){draft.name=(draft.name||"").trim();if(!draft.name){status("Give the flag a name",true);return}
    if(Object.keys(C.flags||{}).some(i=>i!==dId&&C.flags[i].name===draft.name)){status("There's already a flag with that name",true);return}
    const old=dId&&C.flags[dId]?.name;if(old&&old!==draft.name){const r=flagIndex().get(old),uses=r?r.on.length+r.off.length+r.cond.length:0;
      if(uses&&(await askConfirm(`“${old}” is used in ${uses} place(s). Rename it there too?`,"Rename everywhere"))){status("Renaming…");try{const n=await renameFlagEverywhere(old,draft.name);status(`Renamed in ${n} entr${n===1?"y":"ies"}`)}catch(e){status("Couldn't rename it everywhere",true);return}}}}
  const id=dColl==="settings"?(dId==="synth"?"synth":"game"):dColl==="tiletypes"?(dId||"tt_"+draft.code):dId||uid(pre);
  try{status("Saving…");await db.collection(dColl).doc(id).set(draft);dId=id;dirty=false;status("Saved");renderForm()}
  catch(err){status(err&&err.code==="quota_exceeded"?"Storage is full":"Couldn't save — try again",true)}
}
async function deleteDraft(){
  if(dColl==="sprites"){const u=usesOfSprite(dId);if(u.length){notifyEd(`Still used by ${u.join(", ")} — change those first.`);return}}
  if(dColl==="rooms"){const inside=Object.values(C.things).filter(t=>mapOf(t)===dId).length,ins=entrancesOf(dId).length;
    if(!(await askConfirm(`Delete this room for good?${inside?` ${inside} thing(s) inside it will be hidden.`:""}${ins?` ${ins} door(s) lead here and will stop working.`:""}`,"Delete")))return}
  else if(dColl==="tiletypes"&&tileUse(draft.code)){if(!(await askConfirm(`This tile type is painted in ${tileUse(draft.code)} cell(s). Those tiles will go back to their default look. Delete anyway?`,"Delete")))return}
  else if(dColl==="items"&&itemInUse(dId)){if(!(await askConfirm("This item is used in conditions or actions. Delete anyway?","Delete")))return}
  else if(dColl==="flags"){const r=flagIndex().get(draft.name),u=r?r.on.length+r.off.length+r.cond.length:0;if(!(await askConfirm(u?`Remove “${draft.name}” from the Flags tab? It's still used in ${u} place(s), so it will keep showing up here until those are changed.`:"Delete this flag?","Delete")))return}
  else if(dColl==="locations"){if(!(await askConfirm(`Delete this place for good?${placeInfo[dId]?" Its painted tiles will be cleared.":""} Anything that checks “visited ${draft.name||"this place"}” will stop working.`,"Delete")))return}
  else if(!(await askConfirm(isPaintedTrig(draft)?"Delete this trigger for good? Its painted tiles will be erased too.":"Delete this for good?","Delete")))return;
  try{status("Deleting…");await deleteEntry(dColl,dId,draft);status("Deleted");closeDraft()}catch(e){status("Couldn't delete",true)}
}
async function deleteEntry(coll,id,d){                      // no questions asked: erase its painted tiles / picture, then the entry
  if(coll==="locations"&&d.code)eraseLayerChar("place",ch=>ch===d.code);
  if(coll==="things"&&isPaintedTrig(d)&&d.code){const m=mapOf(d);eraseLayerChar("trig",ch=>ch===d.code,m==="world"?[...layerKeys("trig")].filter(k=>!k.startsWith("room:")):["room:"+m])}
  if(coll==="sprites"&&assets&&d.assetId){try{await assets.delete(d.assetId)}catch(e){}}
  await db.collection(coll).doc(id).delete()}
const CODES="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
function nextCode(){const used=new Set(Object.values(C.tiletypes).map(t=>t.code));return [...CODES].find(ch=>!used.has(ch))||""}
function tileUse(code){let n=0;for(const k in cellPaint)if(cellPaint[k].includes(code))n++;return n}
function itemInUse(iid){const s=JSON.stringify([C.things,C.gates]);return s.includes(`"item":"${iid}"`)}
function notifyEd(msg){status(msg,true)}
async function replaceSprite(sid,f){                       // new picture, same sprite id → every use updates
  if(!assets){notifyEd("Uploading needs edit access");return}const cur=C.sprites[sid];if(!cur||!f)return;
  try{status("Uploading "+f.name+"…");const r=await assets.upload(f),old=cur.assetId;
    const T={...cur,assetId:r.id};await db.collection("sprites").doc(sid).set(T);C.sprites[sid]=T;
    if(dColl==="sprites"&&dId===sid&&draft){draft.assetId=r.id;renderForm()}
    if(old&&old!==r.id){try{await assets.delete(old)}catch(e){}}
    status("Image replaced — used by "+(usesOfSprite(sid).length||"nothing yet")+(usesOfSprite(sid).length?" thing(s)":""))}
  catch(e){status("Replace failed: "+(e&&e.message||"error"),true)}}
document.addEventListener("change",e=>{if(e.target&&e.target.id==="replSp"&&e.target.files[0]&&dColl==="sprites"&&dId)replaceSprite(dId,e.target.files[0])});
async function uploadSprites(files){
  if(!assets){notifyEd("Uploading needs edit access");return}
  for(const f of files){
    try{status("Uploading "+f.name+"…");const r=await assets.upload(f);
      const name=f.name.replace(/\.[^.]+$/,"").slice(0,60)||"Sprite";
      await db.collection("sprites").doc(uid("sp")).set({name,assetId:r.id,order:Date.now()});status("Uploaded")}
    catch(e){status("Upload failed: "+(e&&e.message||"error"),true)}
  }
}
// ---- small modals ----
function askText(text,def=""){
  return new Promise(res=>{const m=$("modal");$("modalIn").innerHTML=`<p style="margin:4px 0 10px">${esc(text)}</p><input id="mTxt" value="${esc(def)}" style="width:100%;min-height:44px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:inherit;padding:0 10px;font-size:16px"><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">OK</button></div>`;
    m.hidden=false;const done=v=>{m.hidden=true;res(v)};$("mNo").onclick=()=>done(null);$("mYes").onclick=()=>done($("mTxt").value);$("mTxt").onkeydown=e=>{if(e.key==="Enter")done($("mTxt").value)};const t=$("mTxt");t.focus();t.select()});
}
function eraseLayerChar(name,pred,keys){                 // clear tiles of a layer (whole map or given bases) and save
  for(const k of keys||layerKeys(name)){const s=layerStr(name,k);if(![...s].some(pred))continue;paintLocal[LAYERS[name].pre+k]=[...s].map(ch=>pred(ch)?".":ch).join("");queuePaintSave(LAYERS[name].pre+k)}
  layerChanged(name);
}
function askConfirm(text,yes="OK"){
  return new Promise(res=>{const m=$("modal");$("modalIn").innerHTML=`<p style="margin:4px 0 14px">${esc(text)}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" id="mNo">Cancel</button><button class="btn pri" type="button" id="mYes">${esc(yes)}</button></div>`;
    m.hidden=false;const done=v=>{m.hidden=true;res(v)};$("mNo").onclick=()=>done(false);$("mYes").onclick=()=>done(true);$("mYes").focus()});
}
function pickCell(c0,r0){
  return new Promise(res=>{const m=$("modal"),S2=12;
    $("modalIn").innerHTML=`<p style="margin:0 0 8px"><b>Tap a cell</b> <span class="muted" id="pkInfo"></span></p><canvas id="pk" width="${AW*S2}" height="${AH*S2}"></canvas><div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn" type="button" id="pkC">Cancel</button></div>`;
    m.hidden=false;const cvs=$("pk"),g=cvs.getContext("2d");
    for(let y=0;y<AH;y++)for(let x=0;x<AW;x++){g.fillStyle=MAPCOL[G[y][x]];g.fillRect(x*S2,y*S2,S2,S2);g.strokeStyle="#0003";g.strokeRect(x*S2+.5,y*S2+.5,S2,S2)}
    g.strokeStyle="#f4d03f";g.lineWidth=2;g.strokeRect((c0-1)*S2+1,(r0-1)*S2+1,S2-2,S2-2);
    $("pkInfo").textContent=`Current: (${c0}, ${r0}) ${placeOf(c0,r0)}`;
    const done=v=>{m.hidden=true;res(v)};$("pkC").onclick=()=>done(null);
    cvs.onclick=e=>{const r=cvs.getBoundingClientRect();done([clamp(Math.floor((e.clientX-r.left)/r.width*AW)+1,1,AW),clamp(Math.floor((e.clientY-r.top)/r.height*AH)+1,1,AH)])};
  });
}

// ======================= Dependency checker =======================
function runCheck(){
  const F=new Set(),I=new Set(),V=new Set(),passed=new Set();
  // Assumes the player does everything they can and flags only ever turn on, so "is off" means "not turned on yet".
  const ok=c=>{if(!["item","visited","flag"].includes(c.type||"flag"))return true;const has=c.type==="item"?I.has(c.item):c.type==="visited"?V.has(c.loc):F.has(c.flag);return c.is===false?!has:has};
  const all=l=>(l||[]).every(ok);
  const D4=Object.values(STEP);
  const dimsOf=m=>m==="world"?[TW,TH]:[C.rooms[m].w,C.rooms[m].h];
  const walkM=(m,x,y)=>m==="world"?walkable(x,y):walkIn(m,x,y);
  const area=t=>{const big=t.kind==="step"||t.kind==="object";return [big?clamp(+t.w||1,1,SUB):1,big?clamp(+t.h||1,1,SUB):1]};
  const s0=startPos(),sx=s0.x,sy=s0.y;
  const seeds=new Map([[s0.m,[[sx,sy]]]]),seedKeys=new Set([s0.m+"@"+sx+","+sy]);
  const addSeed=(m,x,y)=>{const k=m+"@"+x+","+y;if(seedKeys.has(k))return false;seedKeys.add(k);if(!seeds.has(m))seeds.set(m,[]);seeds.get(m).push([x,y]);return true};
  const badWarps=new Map(),wallArrivals=new Map();
  const stages=[];let seen={},cellsSeen=new Set(),prevCount=0,lastBlocked=new Set();const thingSeen=new Set();
  for(let round=0;round<300;round++){
    const blocked=new Set();lastBlocked=blocked;                            // tiles covered by solid people/objects that are currently there
    for(const id in C.things){const t=C.things[id];if(!isSolid(t)||!all(t.appearsWhen))continue;const m=mapOf(t);if(m!=="world"&&!C.rooms[m])continue;const [x,y]=thingXY(t),[w,h]=area(t);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++)blocked.add(m+"@"+(x+i)+","+(y+j))}
    seen={};cellsSeen=new Set();let count=0;const passedBefore=passed.size,seedsBefore=seedKeys.size;
    for(const [m,list] of seeds){
      if(m!=="world"&&!C.rooms[m])continue;const [w,h]=dimsOf(m),S1=new Uint8Array(w*h),q=[];
      for(const [x,y] of list)if(x>=0&&y>=0&&x<w&&y<h&&!S1[y*w+x]){S1[y*w+x]=1;q.push(y*w+x)}
      for(let hd=0;hd<q.length;hd++){const i=q[hd],x=i%w,y=(i-x)/w;if(m==="world")cellsSeen.add(ck(Math.floor(x/SUB)+1,Math.floor(y/SUB)+1));
        for(const [dx,dy] of D4){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const j=ny*w+nx;if(S1[j]||!walkM(m,nx,ny))continue;
          const key=m+"@"+nx+","+ny;if(blocked.has(key))continue;
          const from=owFrom(m,nx,ny);if(from&&!passed.has(key)){const mv=STEP[OPP[from]];if(dx!==mv[0]||dy!==mv[1])continue;for(const [a2,b2] of owStrip(m,nx,ny))passed.add(m+"@"+a2+","+b2)}
          S1[j]=1;q.push(j)}}
      seen[m]=S1;count+=q.length;
    }
    const newPlaces=[],newFlags=[],newItems=[];
    const visit=id=>{if(id&&!V.has(id)){V.add(id);newPlaces.push(locName(id))}};
    for(const k of cellsSeen){const s=layerStr("place",k);if(/^\.+$/.test(s)){const id=locAt[k];if(id&&!C.locations[id].code)visit(id);continue}
      const [c,r]=k.split(",").map(Number),S1=seen.world;for(let i=0;i<s.length;i++){const id=placeByCode[s[i]];if(!id||V.has(id))continue;if(S1&&S1[((r-1)*SUB+Math.floor(i/SUB))*TW+(c-1)*SUB+i%SUB])visit(id)}}
    for(const m in seen)if(m!=="world"&&C.rooms[m].loc)visit(C.rooms[m].loc);
    const at=(m,x,y)=>{const S1=seen[m];if(!S1)return false;const [w,h]=dimsOf(m);return x>=0&&y>=0&&x<w&&y<h&&!!S1[y*w+x]};
    const apply=(o,ref)=>{if(o.pickup&&o.pickup.kind!=="gold"&&o.pickup.item&&!I.has(o.pickup.item)){I.add(o.pickup.item);newItems.push(itemName(o.pickup.item))}
      for(const p of o.pages||[])if(all(p.when))for(const a of pageActs(p)){
      if(a.type==="flagOn"&&a.flag&&!F.has(a.flag)){F.add(a.flag);newFlags.push(a.flag)}
      if((a.type==="give"||a.type==="equip")&&a.item&&!I.has(a.item)){I.add(a.item);newItems.push(itemName(a.item))}
      if(isWarpStep(a)){const m=a.map&&a.map!=="world"?a.map:"world";
        if(!isPlayerWarp(a)){if(m!=="world"&&!C.rooms[m])badWarps.set(ref,[o.name||"(unnamed)",ref,"sends someone to a room that no longer exists"]);continue}
        if(m!=="world"&&!C.rooms[m]){badWarps.set(ref,[o.name||"(unnamed)",ref,"goes to a room that no longer exists"]);continue}
        const [x,y]=m==="world"?toWorld(+a.c||1,+a.r||1,+a.x||17,+a.y||17):[(+a.x||1)-1,(+a.y||1)-1];
        if(!walkM(m,x,y))wallArrivals.set(ref,[o.name||"(unnamed)",ref,`arrives inside a wall in ${mapLabel(m)}`]);
        addSeed(m,x,y)}}};
    for(const id in C.things){const th=C.things[id],m=mapOf(th);if(!seen[m]||!all(th.appearsWhen))continue;const [x,y]=thingXY(th),[w,h]=area(th);let reach=false;
      if(th.kind==="auto")reach=m==="world"?cellsSeen.has(ck(+th.c,+th.r)):true;
      else if(th.kind==="step"){if(th.painted){const g=trigRegionOf(id);reach=!!g&&g.tiles.some(i=>at(g.map,i%g.w,Math.floor(i/g.w)))}else for(let j=0;j<h&&!reach;j++)for(let i=0;i<w&&!reach;i++)reach=at(m,x+i,y+j)}
      else{for(let j=-1;j<=h&&!reach;j++)for(let i=-1;i<=w&&!reach;i++){const edge=(i===-1||i===w)!==(j===-1||j===h);if(edge)reach=at(m,x+i,y+j)}}   // stand next to it, facing it
      if(reach){thingSeen.add(id);apply(th,`things:${id}`)}}
    for(const iid of [...I]){const it=C.items[iid];if(it&&(it.use||[]).length)apply({name:it.name,pages:[{when:[],steps:it.use}]},`items:${iid}`)}
    const grew=count>prevCount||seedKeys.size>seedsBefore;
    if(grew||newFlags.length||newItems.length||round===0)stages.push({tiles:count-prevCount,places:newPlaces,flags:newFlags,items:newItems});
    prevCount=count;
    if(!grew&&!newFlags.length&&!newItems.length&&!newPlaces.length&&passed.size===passedBefore)break;
  }
  const P2=[];
  const unreached=byOrder("locations").filter(id=>!V.has(id)).map(id=>[locName(id),`locations:${id}`,placeInfo[id]||!C.locations[id].code?"none of its tiles can be reached":"it isn't painted anywhere"]);
  if(unreached.length)P2.push(["Places the player can never reach",unreached]);
  const routesMissed=[];for(let r=1;r<=AH;r++)for(let c=1;c<=AW;c++)if(cellAt(c,r)==="Y"&&!cellsSeen.has(ck(c,r)))routesMissed.push([`Route (${c}, ${r})`]);
  if(routesMissed.length)P2.push(["Route cells the player can never reach",routesMissed]);
  const roomsMissed=Object.keys(C.rooms).filter(id=>!seen[id]);
  if(roomsMissed.length)P2.push(["Rooms the player can never enter",roomsMissed.map(id=>[roomName(id),`rooms:${id}`,entrancesOf(id).length?"its doors are never reached or never work":"nothing leads here"])]);
  if(badWarps.size)P2.push(["Doors that go nowhere",[...badWarps.values()]]);
  if(wallArrivals.size)P2.push(["Doors that drop the player inside a wall",[...wallArrivals.values()]]);
  {const drift=[],wallRoute=[],rel=[],wanderers=new Set();
    for(const id of byOrder("things")){const t=C.things[id];if(t.kind!=="npc")continue;
      (t.idle||[]).forEach((r,i)=>{if(r.type==="wander")wanderers.add(id);if(r.type!=="patrol")return;const mv=(r.moves||[]).filter(x=>DIR4[x.dir]);let [x,y]=thingXY(t),dx=0,dy=0,hit=false;const m=mapOf(t);
        for(const s of mv){const v=DIR4[s.dir];for(let k=0;k<(+s.n||0);k++){x+=v[0];y+=v[1];dx+=v[0];dy+=v[1];if(!walkIn(m,x,y))hit=true}}
        if(dx||dy)drift.push([t.name||"(unnamed)",`things:${id}`,`routine ${i+1}'s patrol ends ${Math.abs(dx)?Math.abs(dx)+(dx<0?" left":" right"):""}${dx&&dy?" and ":""}${Math.abs(dy)?Math.abs(dy)+(dy<0?" up":" down"):""} of where it starts`]);
        if(hit)wallRoute.push([t.name||"(unnamed)",`things:${id}`,`routine ${i+1}'s patrol walks into a wall (from their editor spot) — they'll wait there forever`])})}
    for(const id of byOrder("things")){const t=C.things[id];for(const p of t.pages||[])for(const s of flatSteps(pageSteps(p))){if(s.type!=="move"||(s.to&&s.to!=="steps"))continue;
      const w=!s.who||s.who==="self"?id:s.who;if(wanderers.has(w)){rel.push([t.name||"(unnamed)",`things:${id}`,`moves ${C.things[w].name||"a wanderer"} “By steps”, but they wander — they may not be on their spot. Use “Back home” or “Near something” first`]);break}}}
    if(drift.length)P2.push(["Patrol routes that don't end where they start",drift]);
    if(wallRoute.length)P2.push(["Patrol routes that run into walls",wallRoute]);
    if(rel.length)P2.push(["Cutscenes that move a wandering person “By steps”",rel]);}
  const stuck=Object.keys(C.things).filter(id=>{const t=C.things[id];return t.kind==="object"&&(t.appearsWhen||[]).length&&all(t.appearsWhen)});
  if(stuck.length)P2.push(["Barriers that never go away",stuck.map(id=>[C.things[id].name||"(unnamed)",`things:${id}`,"still there while "+condsText(C.things[id].appearsWhen)])]);
  const lost=Object.keys(C.things).filter(id=>{const t=C.things[id];return !thingSeen.has(id)&&!(t.kind==="object"&&(t.appearsWhen||[]).length&&!all(t.appearsWhen))});   // barriers that vanish before you reach them are fine
  if(lost.length)P2.push(["Things the player can never reach or see",lost.map(id=>{const t=C.things[id],m=mapOf(t);
    const inMap=m==="world"?cellsSeen.has(ck(+t.c,+t.r)):!!seen[m];
    return [t.name||"(unnamed)",`things:${id}`,m!=="world"&&!C.rooms[m]?"its room was deleted":inMap?((t.appearsWhen||[]).length?"never appears or can't be reached: "+condsText(t.appearsWhen):"can't be reached — walled in?"):(m==="world"?"its cell is never reached":"its room is never entered")]})]);
  const needF=new Map(),needI=new Map(),setF=new Set(),giveI=new Set();
  const note=(mp,k,who)=>{if(!k)return;if(!mp.has(k))mp.set(k,new Set());mp.get(k).add(who)};
  for(const id in C.things){const o=C.things[id],who=o.name||"(unnamed)";
    for(const c of [...(o.appearsWhen||[]),...(o.pages||[]).flatMap(p=>p.when||[])]){if(c.is===false&&c.type!=="flag")continue;if(c.type==="flag"&&c.is!==false)note(needF,c.flag,who);if(c.type==="item"&&c.is!==false)note(needI,c.item,who)}
    for(const p of o.pages||[])for(const a of pageActs(p)){if(a.type==="flagOn")setF.add(a.flag);if(a.type==="give"||a.type==="equip")giveI.add(a.item)}
    if(o.pickup&&o.pickup.item)giveI.add(o.pickup.item)}
  for(const id in C.items)for(const a of flatSteps(C.items[id].use||[]).filter(s=>ACT_TYPES.has(s.type))){if(a.type==="flagOn")setF.add(a.flag);if(a.type==="give")giveI.add(a.item)}
  const noSet=[...needF.keys()].filter(f=>!setF.has(f));
  if(noSet.length)P2.push(["Flags something waits for, but nothing turns on",noSet.map(f=>[`“${f}”`,null,"needed by "+[...needF.get(f)].join(", ")])]);
  const noGive=[...needI.keys()].filter(i=>!giveI.has(i));
  if(noGive.length)P2.push(["Items something needs, but nobody gives",noGive.map(i=>[itemName(i),null,"needed by "+[...needI.get(i)].join(", ")])]);
  const walls=Object.keys(C.things).filter(id=>{const t=C.things[id],m=mapOf(t),[w,h]=area(t);if(t.kind==="auto"||t.painted||w>1||h>1)return false;if(m!=="world"&&!C.rooms[m])return false;const [x,y]=thingXY(t);return !walkM(m,x,y)});
  if(walls.length)P2.push(["Things placed inside a wall",walls.map(id=>[C.things[id].name||"(unnamed)",`things:${id}`,whereThing(C.things[id])])]);
  const usedOff=new Set();for(const id in C.things){const o=C.things[id];for(const c of [...(o.appearsWhen||[]),...(o.pages||[]).flatMap(p=>p.when||[])])if(c.type==="flag")usedOff.add(c.flag)}
  const unused=[...setF].filter(f=>f&&!usedOff.has(f));
  let total=0;for(let r=1;r<=AH;r++)for(let c=1;c<=AW;c++)for(let y=0;y<SUB;y++)for(let x=0;x<SUB;x++)if(walkable((c-1)*SUB+x,(r-1)*SUB+y))total++;
  for(const id in C.rooms){const rm=C.rooms[id];for(let y=0;y<rm.h;y++)for(let x=0;x<rm.w;x++)if(walkIn(id,x,y))total++}
  const onTop=[];
  for(const k of lastBlocked){const [m,xy]=k.split("@"),[x,y]=xy.split(",").map(Number);if(!(m==="world"?walkable(x,y):C.rooms[m]&&walkIn(m,x,y)))continue;
    const S1=seen[m],w=m==="world"?TW:C.rooms[m]?.w;if(S1&&S1[y*w+x]){onTop.push([`${mapLabel(m)} tile (${m==="world"?fromWorld(x,y).x+", "+fromWorld(x,y).y:(x+1)+", "+(y+1)})`,null,"a door or the start puts the player on top of a person or object here"]);continue}
    total--}   // tiles people/objects stand on aren't counted
  if(onTop.length)P2.push(["Arrivals on top of someone",onTop]);
  return {stages,problems:P2,unused,reached:prevCount,total};
}
function renderCheck(){
  const r=runCheck();lastCheck=r;
  const st=r.stages.map((s,i)=>`<li><b>Stage ${i}:</b> ${s.tiles.toLocaleString()} new tiles${s.places.length?" · reaches "+esc(s.places.join(", ")):""}${s.flags.length?" · turns on "+esc(s.flags.map(f=>"“"+f+"”").join(", ")):""}${s.items.length?" · gets "+esc(s.items.join(", ")):""}</li>`).join("");
  const pr=r.problems.map(([title,list])=>`<h4 class="warn">${esc(title)} (${list.length})</h4><ul>${list.map(([name,ref,why])=>`<li>${ref?`<button class="mini" style="padding:0 8px" type="button" data-act="openref" data-ref="${esc(ref)}">${esc(name)}</button>`:esc(name)}${why?` <span class="muted">— ${esc(why)}</span>`:""}</li>`).join("")}</ul>`).join("");
  $("ebody").innerHTML=`<div class="rep"><p class="muted">Walks the whole game tile by tile from the start (people and objects that are there block the way; one-way tiles are respected): reach every tile it can, talk to everyone, step on everything, then repeat with whatever that unlocked. It assumes the player does everything they're able to.</p>
  <button class="btn pri" type="button" data-act="runcheck">Run again</button>
  <h4>${r.problems.length?`<span class="warn">${r.problems.length} kind(s) of problem</span>`:`<span class="ok">No problems found</span>`} · ${r.reached.toLocaleString()} of ${r.total.toLocaleString()} walkable tiles reachable</h4>
  ${pr}<h4>Progression</h4><ul>${st}</ul>
  ${r.unused.length?`<h4>Flags turned on but never used</h4><p class="muted">${esc(r.unused.map(f=>"“"+f+"”").join(", "))}</p>`:""}</div>`;
}
