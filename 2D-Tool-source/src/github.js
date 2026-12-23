// ======================= A project kept in a GitHub repo (only on a page that names one) =======================
// The browser keeps a working copy (offline.js); this loads it from the repo when the page opens and saves it back in one go.
// The key (a GitHub access token) stays in this browser and is only ever sent to api.github.com.
(()=>{
  const G=window.__LOCAL.git,API="https://api.github.com",TK="2dtool.ghkey."+G.owner+"/"+G.repo,root=G.path.replace(/^\/+|\/+$/g,"")+"/";
  const OURS=/^(game\.json|FORMAT\.md|(settings|data|maps|assets|saves)\/.+)$/;        // the only files here that saving may change or remove
  let key=null,L=null,busy=false;try{key=localStorage.getItem(TK)}catch(_){}
  const h=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  class GErr extends Error{constructor(status,msg){super(msg);this.status=status}}
  async function call(path,opt={}){
    for(let t=0;;t++){let r;try{r=await fetch(path.startsWith("http")?path:API+path,{method:opt.method||"GET",cache:"no-store",headers:{Authorization:"Bearer "+key,Accept:opt.raw?"application/vnd.github.raw+json":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",...(opt.body?{"Content-Type":"application/json"}:{})},body:opt.body?JSON.stringify(opt.body):undefined})}
      catch(e){if(t<2&&!opt.body){await new Promise(s=>setTimeout(s,800));continue}throw new GErr(0,"GitHub can't be reached. Check your connection.")}
      if(r.ok)return opt.raw?new Uint8Array(await r.arrayBuffer()):r.json();
      const wait=+r.headers.get("retry-after")||0;if((r.status===429||r.status===403&&wait)&&t<3){await new Promise(s=>setTimeout(s,(wait||10)*1000));continue}
      let m="";try{m=(await r.json()).message||""}catch(_){}
      throw new GErr(r.status,r.status===401?"GitHub didn't accept this key. It may have expired or been mistyped.":r.status===404?`This key can't see ${G.owner}/${G.repo}. Check that it was given access to that repo.`:r.status===403?`GitHub refused: ${m||"no permission"}. The key needs “Contents: Read and write” on ${G.repo}.`:`GitHub said: ${m||r.status}`)}}
  async function gql(query,variables){const r=await call("/graphql",{method:"POST",body:{query,variables}});if(r.errors&&r.errors.length){const e=r.errors[0];throw new GErr(e.type==="STALE_DATA"||/expected.*(oid|head)|out of date/i.test(e.message)?409:e.type==="FORBIDDEN"?403:400,e.type==="FORBIDDEN"?`The key needs “Contents: Read and write” on ${G.repo}.`:"GitHub said: "+e.message)}return r.data}
  const repo="/repos/"+G.owner+"/"+G.repo;
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
  async function shaOf(v){const b=await FMT.bytesOf(v),p=new TextEncoder().encode("blob "+b.length+"\0"),a=new Uint8Array(p.length+b.length);a.set(p);a.set(b,p.length);return hex(await crypto.subtle.digest("SHA-1",a))}
  async function shas(files){const o={};for(const p in files)o[p]=await shaOf(files[p]);return o}
  const b64=b=>{let s="";for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)};
  // what's in the repo now → {branch, head (null = empty repo), files:{path: blob sha}}
  async function remote(){const R=await call(repo),branch=G.branch||R.default_branch||"main";let head;
    try{head=(await call(`${repo}/git/ref/heads/${encodeURIComponent(branch)}`)).object.sha}catch(e){if(e.status===409||e.status===404)return {branch,head:null,files:{}};throw e}
    const t=await call(`${repo}/git/trees/${head}?recursive=1`);if(t.truncated)throw new GErr(0,"The repo is too big to read in one go.");
    const files={};for(const e of t.tree)if(e.type==="blob"&&e.path.startsWith(root)){const p=e.path.slice(root.length);if(OURS.test(p))files[p]=e.sha}
    return {branch,head,files}}
  const sameFiles=(a,b)=>{const x=Object.keys(a),y=Object.keys(b);return x.length===y.length&&x.every(k=>a[k]===b[k])};
  async function fetchFiles(list,step){                    // [[path, sha]] → {path: string|Uint8Array}; text in batches, pictures one by one
    const out={},text=list.filter(([p])=>/\.(json|md)$/.test(p)),bin=list.filter(([p])=>!/\.(json|md)$/.test(p));let n=0;const total=list.length,tick=k=>step(n+=k,total);
    const jobs=[];for(let i=0;i<text.length;i+=80){const part=text.slice(i,i+80);jobs.push(async()=>{
      const d=await gql(`query($o:String!,$r:String!){repository(owner:$o,name:$r){${part.map(([,s],j)=>`f${j}:object(oid:"${s}"){... on Blob{text isTruncated isBinary}}`).join(" ")}}}`,{o:G.owner,r:G.repo});
      for(let j=0;j<part.length;j++){const b=d.repository["f"+j];if(b&&b.text!=null&&!b.isTruncated)out[part[j][0]]=b.text;else bin.push(part[j])}tick(part.length)})}
    const run=async(q,k)=>Promise.all(Array.from({length:k},async()=>{while(q.length)await q.shift()()}));await run(jobs,4);
    await run(bin.map(([p,s])=>async()=>{out[p]=await call(`${repo}/git/blobs/${s}`,{raw:true});if(!/\.(json|md)$/.test(p))tick(1)}),6);return out}
  const localFiles=()=>FMT.toFiles(L.project()).files;
  async function pull(R,step){                             // make the working copy match the repo, downloading only what differs
    const have=L.empty()?{}:localFiles(),hs=await shas(have),files={},need=[];
    for(const p in R.files)if(hs[p]===R.files[p])files[p]=have[p];else need.push([p,R.files[p]]);
    Object.assign(files,await fetchFiles(need,step));
    const P=await FMT.fromFiles(files);await L.replaceAll(P);await L.meta("git",{head:R.head,files:R.files});L.clean("git")}
  // ---- screens ----
  let ov=null;
  function screen(html){if(!ov){ov=document.createElement("div");ov.className="ghov";document.body.appendChild(ov)}ov.innerHTML=`<div class="ghbox">${html}</div>`;return ov}
  const closeS=()=>{if(ov){ov.remove();ov=null}};
  const note=m=>screen(`<b>${h(G.title||G.path)}</b><p>${h(m)}</p>`);
  const ask=(title,text,btns)=>new Promise(res=>{const o=screen(`<b>${h(title)}</b><p>${h(text)}</p><div class="ghrow">${btns.map(([v,l],i)=>`<button type="button" class="btn${i===0?" pri":""}" data-v="${v}">${h(l)}</button>`).join("")}</div>`);o.onclick=e=>{const b=e.target.closest("[data-v]");if(!b)return;o.onclick=null;closeS();res(b.dataset.v)}});
  const askKey=msg=>new Promise(res=>{const o=screen(`<b>This page needs a key</b><p>${msg?`<span class="ghbad">${h(msg)}</span><br>`:""}It opens a private project. If it's yours, paste your GitHub access token. It stays in this browser and is only sent to GitHub.</p><form id="ghF"><input type="password" id="ghK" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub access token"><div class="ghrow"><button class="btn pri" type="submit">Open</button></div></form><p class="muted">Looking for the tool itself? <a href="../">Open an empty 2D Tool</a>.</p>`);
    o.querySelector("#ghF").onsubmit=e=>{e.preventDefault();const v=o.querySelector("#ghK").value.trim();if(v)res(v)};o.querySelector("#ghK").focus()});
  // ---- when the page opens ----
  async function sync(api){L=api;let msg="";
    for(;;){
      if(!key){key=await askKey(msg);}
      note("Checking GitHub…");let R;
      try{R=await remote();try{localStorage.setItem(TK,key)}catch(_){}}
      catch(e){if([401,403,404].includes(e.status)){key=null;msg=e.message;continue}
        const has=!L.empty(),v=await ask("Can't load from GitHub",e.message+(has?" You can carry on with the copy in this browser and save later.":""),has?[["go","Use this browser's copy"],["again","Try again"]]:[["again","Try again"]]);if(v==="go")return;continue}
      try{
        const base=L.meta("git"),has=!L.empty(),step=(n,t)=>note(`Getting your project… ${n} of ${t} files`);
        if(!Object.keys(R.files).length){if(has&&base&&Object.keys(base.files||{}).length&&!L.isDirty("git"))await L.meta("changes",{...(L.meta("changes")||{}),git:true});closeS();if(!has)L.cfg.noStart=false;return}
        if(!has){await pull(R,step);closeS();return}
        if(base&&sameFiles(base.files,R.files)){closeS();return}
        if(base&&!L.isDirty("git")){await pull(R,step);closeS();return}
        const v=await ask("Two versions of this project","This browser has changes that were never saved to GitHub, and GitHub has a newer version from somewhere else.",[["mine","Keep this browser's version"],["theirs","Use GitHub's version"]]);
        if(v==="theirs"&&await ask("Use GitHub's version?","The unsaved changes in this browser will be lost.",[["no","Go back"],["yes","Yes, use GitHub's"]])==="yes"){await pull(R,step);closeS();return}
        if(v==="mine"){closeS();return}                       // saving will ask again before it replaces GitHub's version
      }catch(e){console.error(e);const v=await ask("Couldn't open the project from GitHub",e.message,[["again","Try again"],...(L.empty()?[]:[["go","Use this browser's copy"]])]);if(v==="go")return}
    }}
  // ---- saving ----
  async function save(){if(busy)return;busy=true;const S=window.__studio;
    try{if(S.flush)await S.flush();
      note("Checking GitHub…");const at=L.edits(),f=await S.files();if(f.missing.length)throw new Error(`${f.missing.length} sprite picture(s) couldn't be read, so nothing was saved.`);
      const files=f.files,mine=await shas(files);let R=await remote();const base=L.meta("git");
      if(Object.keys(R.files).length&&!sameFiles((base||{}).files||{},R.files)&&!sameFiles(mine,R.files)){
        const v=await ask("GitHub has a newer version","The project was changed on GitHub since this browser last loaded or saved it. Saving now replaces that version. (It stays in the repo's history.)",[["no","Cancel"],["yes","Replace it with mine"]]);if(v!=="yes"){S.status("Not saved to GitHub",true);return}}
      const add=Object.keys(files).filter(p=>mine[p]!==R.files[p]).sort(),del=Object.keys(R.files).filter(p=>!(p in files));
      if(!add.length&&!del.length){await L.meta("git",{head:R.head,files:R.files});L.clean("git",at);closeS();S.status("GitHub already has this version");return}
      if(!R.head){note("Setting up the empty repo…");await call(`${repo}/contents/${encodeURI(root+"FORMAT.md")}`,{method:"PUT",body:{message:"Start the project",content:b64(await FMT.bytesOf(FMT.DOC))}});R=await remote();if(!R.head)throw new Error("the repo is still empty")}
      // one commit normally; a very large save is split (files stay whole, and running it again finishes the job)
      const parts=[];let cur=[],size=0;for(const p of add){const b=await FMT.bytesOf(files[p]);if(cur.length&&(cur.length>=400||size+b.length>6e6)){parts.push(cur);cur=[];size=0}cur.push([p,b]);size+=b.length}if(cur.length||!parts.length)parts.push(cur);
      const now={...R.files};let head=R.head,done=0;
      for(let i=0;i<parts.length;i++){note(`Saving to GitHub… ${done} of ${add.length} files`);const last=i===parts.length-1;
        const d=await gql(`mutation($i:CreateCommitOnBranchInput!){createCommitOnBranch(input:$i){commit{oid}}}`,{i:{branch:{repositoryNameWithOwner:G.owner+"/"+G.repo,branchName:R.branch},message:{headline:`${G.title||G.path}: ${add.length} changed, ${del.length} removed`+(parts.length>1?` (part ${i+1} of ${parts.length})`:"")},expectedHeadOid:head,fileChanges:{additions:parts[i].map(([p,b])=>({path:root+p,contents:b64(b)})),deletions:last?del.map(p=>({path:root+p})):[]}}});
        head=d.createCommitOnBranch.commit.oid;for(const [p] of parts[i])now[p]=mine[p];if(last)for(const p of del)delete now[p];done+=parts[i].length;await L.meta("git",{head,files:{...now}})}
      await S.keepIds(f.fileids);L.clean("git",at);closeS();S.status(`Saved to GitHub: ${add.length} file${add.length===1?"":"s"} changed${del.length?`, ${del.length} removed`:""}`)}
    catch(e){console.error(e);await ask("Not saved to GitHub",(e.status===409?"The repo changed while saving. Try again.":e.message)+" Your work is still in this browser.",[["ok","OK"]]);S.status("Not saved to GitHub",true)}
    finally{busy=false;if(ov&&!ov.querySelector("[data-v],form"))closeS()}}
  async function latest(){if(L.isDirty("git")&&await ask("Get the version on GitHub?","The unsaved changes in this browser will be lost.",[["no","Cancel"],["yes","Get GitHub's version"]])!=="yes")return;
    try{note("Checking GitHub…");const R=await remote();if(!Object.keys(R.files).length)throw new Error("There's nothing saved on GitHub yet.");await pull(R,(n,t)=>note(`Getting your project… ${n} of ${t} files`));location.reload()}
    catch(e){console.error(e);await ask("Couldn't get it",e.message,[["ok","OK"]])}}
  async function panel(){if(busy)return;const d=L.isDirty("git"),v=await ask(G.title||G.path,`${d?"This browser has changes that aren't on GitHub yet.":"Everything here is saved to GitHub."} (${G.repo}/${G.path})`,[["save","Save to GitHub"],["get","Get the latest from GitHub"],["key","Forget the key on this device"],["x","Close"]]);
    if(v==="save")save();else if(v==="get")latest();else if(v==="key"){try{localStorage.removeItem(TK)}catch(_){}const w=await ask("Key forgotten","The project's working copy is still in this browser. Remove that too?"+(d?" It has changes that aren't on GitHub yet.":""),[["no","Keep it"],["yes","Remove it"]]);if(w==="yes"){await L.replaceAll({collections:{},assets:{},fileids:{}});await L.meta("git",{files:{}});await L.meta("changes",{})}location.reload()}}
  window.__LOCAL.sync=sync;window.__git={save,panel,_shaOf:shaOf};
})();
