'use strict';
// Optional free persistence: keeps a copy of the SQLite file in a private GitHub repo.
// Enabled only when GITHUB_TOKEN and BACKUP_REPO (e.g. "user/mahara-data") are set. Never put them in the code.
const fs=require('node:fs'),path=require('node:path');
const E=process.env,API=E.GITHUB_API||'https://api.github.com',REPO=E.BACKUP_REPO,TOKEN=E.GITHUB_TOKEN,FILE='mehara.db';
const enabled=()=>!!(REPO&&TOKEN);
const H=(extra)=>({authorization:'Bearer '+TOKEN,'user-agent':'mahara-backup','x-github-api-version':'2022-11-28',...extra});
const url=()=>`${API}/repos/${REPO}/contents/${FILE}`;
async function restore(dbFile){
  if(!enabled()||fs.existsSync(dbFile))return 'skip';
  const r=await fetch(url(),{headers:H({accept:'application/vnd.github.raw+json'}),signal:AbortSignal.timeout(30000)});
  if(r.status===404){console.log('[backup] no snapshot yet, starting empty');return 'empty'}
  if(!r.ok)throw new Error('restore failed '+r.status);
  const buf=Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(dbFile),{recursive:true});fs.writeFileSync(dbFile,buf);
  console.log('[backup] restored',buf.length,'bytes');return 'restored';
}
let sha=null,last='',busy=false;
async function getSha(){const r=await fetch(url(),{headers:H({accept:'application/vnd.github+json'}),signal:AbortSignal.timeout(30000)});if(r.status===404)return null;if(!r.ok)throw new Error('sha '+r.status);return (await r.json()).sha}
function start(db,dbFile){
  if(!enabled()){console.log('[backup] off (set GITHUB_TOKEN and BACKUP_REPO to keep data across restarts)');return{flush:async()=>{}}}
  const tmp=dbFile+'.snap';
  async function save(force){
    if(busy)return;
    let st;try{st=fs.statSync(dbFile)}catch{return}
    const sig=st.mtimeMs+':'+st.size;if(!force&&sig===last)return;
    busy=true;
    try{
      try{fs.unlinkSync(tmp)}catch{}
      db.exec(`VACUUM INTO '${tmp.replace(/'/g,"''")}'`);
      const content=fs.readFileSync(tmp).toString('base64');fs.unlinkSync(tmp);
      for(let i=0;i<2;i++){
        if(sha===null)sha=await getSha();
        const body={message:'backup '+new Date().toISOString(),content,...(sha?{sha}:{})};
        const r=await fetch(url(),{method:'PUT',headers:H({accept:'application/vnd.github+json','content-type':'application/json'}),body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
        if(r.ok){sha=(await r.json()).content.sha;last=sig;console.log('[backup] saved',Math.round(content.length*0.75),'bytes');break}
        if(r.status===409||r.status===422){sha=await getSha();continue}
        throw new Error('save failed '+r.status);
      }
    }catch(e){console.error('[backup] error:',String(e.message).slice(0,200))}finally{busy=false}
  }
  const t=setInterval(()=>save(false),60000);t.unref();
  return{flush:()=>save(true)};
}
module.exports={enabled,restore,start};
if(require.main===module&&process.argv[2]==='restore'){
  const dbFile=E.DB_FILE||path.join(__dirname,'mehara.db');
  restore(dbFile).then(()=>process.exit(0),e=>{console.error('[backup] '+e.message);process.exit(3)});
}
