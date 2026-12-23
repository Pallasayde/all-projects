
// ======================= Storage & boot =======================
let db=null,assets=null;
function status(msg,bad){const s=$("status");s.textContent=msg;s.classList.toggle("bad",!!bad)}
async function boot(){
  const [x,y]=startTile();placePlayer(x,y);requestAnimationFrame(loop);renderMapContent();
  if(!window.claude||!window.claude.use){status("Offline — no saved content",true);return}
  const [d,a,u]=await Promise.all([claude.use("db"),claude.use("assets"),claude.use("user")]);
  db=d;assets=a;
  try{canEdit=!!(u&&await u.canEdit())}catch(_){canEdit=false}
  if(canEdit&&!db)canEdit=false;
  $("tAdd").hidden=!canEdit;$("tPaint").hidden=!canEdit;$("bExport").hidden=!canEdit;$("bImport").hidden=!canEdit;setTimeout(()=>checkRestore().catch(e=>console.error(e)),1500);
  if(!db){status("Content unavailable (sign in?)",true);return}
  status("Loading…");
  let pending=new Set(COLLS),firstPlaced=false,ready=false;
  const timer=setTimeout(()=>{if(pending.size)status("Content can't be reached yet",true)},10000);
  for(const coll of COLLS){
    db.collection(coll).onSnapshot(snap=>{
      const next={};for(const doc of snap.docs)next[doc.id]=doc.data();C[coll]=next;
      if(!snap.metadata.fromCache)pending.delete(coll);
      if(!pending.size&&!ready){ready=true;clearTimeout(timer);status(canEdit?"Editing enabled":"Read-only");
        if(canEdit&&(Object.keys(C.gates).length||Object.keys(C.oneways).length))upgradeLegacy().catch(e=>{console.error(e);status("Upgrade failed — reload to retry",true)})
        if(canEdit)setTimeout(()=>upgradeWarps().then(upgradeMoveSpeeds).catch(e=>console.error(e)),0);
        if(canEdit&&Object.values(C.locations).some(L=>!L.seeded))setTimeout(()=>upgradePlaces().catch(e=>{console.error(e);status("Place upgrade failed — reload to retry",true)}),0)}
      rebuild();
      if(!pending.size&&!firstPlaced){firstPlaced=true;const s0=startPos();placePlayer(s0.x,s0.y,s0.m);lastWorld=null}   // wait for rooms too
    },err=>{clearTimeout(timer);status(err&&err.code==="revoked"?"Access changed — reload to continue":"Content can't be reached",true)});
  }
}
// Places used to be whole town cells. Give each a code and paint its old cells once (only tiles that aren't painted as another place).
async function upgradeWarps(){                            // one-time: old "Go to" steps become Move → To a tile → Warp
  const has=v=>JSON.stringify(v||null).includes('"type":"warp"');let n=0;
  for(const coll of ["things","items"])for(const id of Object.keys(C[coll])){const d=C[coll][id];if(!has(d.pages)&&!has(d.use)&&!has(d.battle))continue;
    const T=normPages(structuredClone(d));if(has(T.pages)||has(T.use)||has(T.battle))continue;C[coll][id]=T;await db.collection(coll).doc(id).set(T);n++}
  if(n)status(`Updated ${n} door/warp step list${n===1?"":"s"} to the new Move step`);
}
async function upgradeMoveSpeeds(){                      // one-time (2026-11-30): every Move step without a speed becomes "Slow"
  const fix=v=>{let ch=false;(function walk(o){if(Array.isArray(o)){o.forEach(walk);return}if(!o||typeof o!=="object")return;
    if(o.type==="move"&&!o.speed){o.speed="slow";ch=true}for(const k in o)walk(o[k])})(v);return ch};let n=0;
  for(const coll of ["things","items"])for(const id of Object.keys(C[coll])){const T=structuredClone(C[coll][id]);if(!fix(T))continue;C[coll][id]=T;await db.collection(coll).doc(id).set(T);n++}
  if(n)status(`Set ${n} entr${n===1?"y's":"ies'"} Move steps to Slow`);
}
async function upgradePlaces(){
  const todo=byOrder("locations").filter(id=>!C.locations[id].seeded);if(!todo.length)return;status("Painting places in…");
  const used=new Set(Object.values(C.locations).map(l=>l.code).filter(Boolean));
  for(const id of todo){const L=C.locations[id],upd={seeded:true};
    if(!L.code){const code=[...CODES].find(ch=>!used.has(ch));if(!code)break;used.add(code);upd.code=code;if(!L.color)upd.color=PLACE_COLS[Object.keys(C.locations).indexOf(id)%PLACE_COLS.length]}
    const code=upd.code||L.code,g=L.c!=null?groupOf[ck(L.c,L.r)]:null;
    if(g!=null)for(const [c,r] of groups[g]){const k=ck(c,r),s=layerStr("place",k).split("");let ch=false;for(let i=0;i<s.length;i++)if(s[i]==="."){s[i]=code;ch=true}
      if(ch){const t=s.join("");paintLocal[LAYERS.place.pre+k]=t;await db.collection("placemap").doc(c+"_"+r).set({c,r,t})}}
    await db.collection("locations").doc(id).set({...L,...upd});
  }
  layerChanged("place");hud(true);status("Places painted in — tweak them in Paint → Places");
}
// Gates used to be edge blockages with "opens when" conditions, and one-ways used to be OB edges.
// Now gates are objects (there while a flag is off) and one-ways are painted tiles. This converts old content once.
async function upgradeLegacy(){
  status("Upgrading gates and one-ways…");
  const lease=await db.doc("settings/upgrade").acquire({holder:uid("h"),ttlMs:60000});if(!lease.acquired)return;
  const edgeSpan=(c,r,side)=>{                          // walkable positions shared by both rows of a 2-thick edge
    const [dx,dy]=STEP[side],vert=side==="E"||side==="W",rowA=[],rowB=[];
    for(let i=0;i<SUB;i++){const pa=vert?[side==="W"?0:SUB-1,i]:[i,side==="N"?0:SUB-1],pb=vert?[side==="W"?SUB-1:0,i]:[i,side==="N"?SUB-1:0];
      const [ax,ay]=toWorld(c,r,pa[0]+1,pa[1]+1),[bx,by]=toWorld(c+dx,r+dy,pb[0]+1,pb[1]+1);rowA.push([ax,ay]);rowB.push([bx,by]);}
    const idx=[];for(let i=0;i<SUB;i++)if(walkable(...rowA[i])&&walkable(...rowB[i]))idx.push(i);
    return {idx,rowA,rowB,vert};
  };
  let made=0,painted=0;const skipped=[];
  // 1) one-way tile types
  const need={N:"One-way from north",E:"One-way from east",S:"One-way from south",W:"One-way from west"},codeFor={};
  for(const t of Object.values(C.tiletypes))if(STEP[t.oneway])codeFor[t.oneway]=t.code;
  const used=new Set(Object.values(C.tiletypes).map(t=>t.code));let ord=100;
  for(const dir of ["N","E","S","W"])if(!codeFor[dir]){const code=[...CODES].find(ch=>!used.has(ch));if(!code)break;used.add(code);codeFor[dir]=code;
    const tt={code,name:need[dir],color:"#d9a63a",solid:false,oneway:dir,sprite:"",order:ord++};C.tiletypes["tt_"+code]=tt;ttByCode[code]=tt;await db.collection("tiletypes").doc("tt_"+code).set(tt)}
  // 2) OB edges → painted strips
  for(const [id,o] of Object.entries(C.oneways)){const sp=edgeSpan(+o.c,+o.r,o.side),code=codeFor[o.from];
    if(!sp.idx.length||!code){skipped.push(`OB${o.from} (${o.c},${o.r},${o.side})`);continue}
    for(const row of [sp.rowA,sp.rowB])for(const i of sp.idx){const [x,y]=row[i],p=fromWorld(x,y),key=ck(p.c,p.r);
      const arr=(paintLocal[key]??paintOf(p.c,p.r)??".".repeat(SUB*SUB)).split("");arr[(p.y-1)*SUB+(p.x-1)]=code;paintLocal[key]=arr.join("");pendingPaint.add(key);painted++}}
  // 3) gates → objects; several flags → one combined flag, turned on by whichever setter finishes the set
  const thingWrites={};
  for(const [gid,g] of Object.entries(C.gates)){
    const flags=(g.openWhen||[]).filter(c=>c.type==="flag"&&c.is!==false).map(c=>c.flag);let appears=[];
    if(flags.length===1)appears=[{type:"flag",flag:flags[0],is:false}];
    else if(flags.length>1){const combo=(g.name||"Gate")+" open";appears=[{type:"flag",flag:combo,is:false}];
      for(const f of flags){const others=flags.filter(x=>x!==f).map(x=>({type:"flag",flag:x,is:true}));
        for(const s of setters(f)){if(s.coll!=="things")continue;const t=thingWrites[s.id]||structuredClone(C.things[s.id]);thingWrites[s.id]=t;
          const extra=[];for(const p of t.pages||[])if(pageActs(p).some(a=>a.type==="flagOn"&&a.flag===f))extra.push({when:[...(p.when||[]),...others],steps:[...pageSteps(p),{type:"flagOn",flag:combo}]});
          t.pages=[...extra,...(t.pages||[])]}}}
    for(const e2 of g.edges||[]){const c=+e2.c,r=+e2.r,side=e2.side,sp=edgeSpan(c,r,side);if(!sp.idx.length){skipped.push(`${g.name} (${c},${r},${side})`);continue}
      const lo=Math.min(...sp.idx),hi=Math.max(...sp.idx),rows=[sp.rowA,sp.rowB];
      const xs=rows.flatMap(rw=>[rw[lo][0],rw[hi][0]]),ys=rows.flatMap(rw=>[rw[lo][1],rw[hi][1]]);
      const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0+1,h=Math.max(...ys)-y0+1,p=fromWorld(x0,y0);
      const obj={name:(g.edges.length>1?`${g.name} (${c},${r},${side})`:g.name)||"Gate",kind:"object",map:"world",c:p.c,r:p.r,x:p.x,y:p.y,w,h,sprite:"",appearsWhen:appears,pages:structuredClone(g.pages||[]),order:g.order??Date.now()};
      await db.collection("things").doc(uid("t")).set(obj);made++}
  }
  for(const [id,t] of Object.entries(thingWrites))await db.collection("things").doc(id).set(t);
  if(pendingPaint.size){clearTimeout(paintTimer);await flushPaint()}
  for(const id of Object.keys(C.gates))await db.collection("gates").doc(id).delete();
  for(const id of Object.keys(C.oneways))await db.collection("oneways").doc(id).delete();
  status(`Upgraded: ${made} gate object(s), ${painted} one-way tiles${skipped.length?` · skipped ${skipped.join(", ")}`:""}`,!!skipped.length);
}
rebuild();boot();
}
