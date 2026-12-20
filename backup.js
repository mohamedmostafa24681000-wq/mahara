'use strict';
// Optional free persistence: keeps a copy of the SQLite file in a private GitHub repo.
// Enabled only when GITHUB_TOKEN and BACKUP_REPO (e.g. "user/mahara-data") are set. Never put them in the code.
const fs=require('node:fs'),path=require('node:path');
const E=process.env,API=E.GITHUB_API||'https://api.github.com',REPO=E.BACKUP_REPO,TOKEN=E.GITHUB_TOKEN,FILE='mehara.db';
const enabled=()=>!!(REPO&&TOKEN);
// ok: the last real save worked. probeOk: the last read-only API probe worked (null = not run yet).
// unsavedSince: when a database change was first seen that no successful save has covered yet.
// A quiet site has nothing to save, so "how long ago did we save" says nothing about health on
// its own: the alarm reads unsavedSince, not lastSaveAt.
const ST={enabled:enabled(),ok:enabled(),lastSaveAt:0,lastCheckAt:0,lastError:'',restores:0,restoredBytes:0,snapshotBytes:0,saves:0,restoreState:'none',bootAt:0,unsavedSince:0,probeAt:0,probeOk:null};
const state=()=>({...ST,ok:ST.ok&&ST.probeOk!==false,saveOk:ST.ok,lastSaveAgoSec:ST.lastSaveAt?Math.round((Date.now()-ST.lastSaveAt)/1000):null,unsavedAgoSec:ST.unsavedSince?Math.round((Date.now()-ST.unsavedSince)/1000):null,probeAgoSec:ST.probeAt?Math.round((Date.now()-ST.probeAt)/1000):null,saveNeeded:!!ST.unsavedSince,loopAgoSec:ST.lastCheckAt?Math.round((Date.now()-ST.lastCheckAt)/1000):null,upSec:ST.bootAt?Math.round((Date.now()-ST.bootAt)/1000):null,firstSavePending:ST.saves===0&&ST.bootAt?Date.now()-ST.bootAt<120000:false});
const H=(extra)=>({authorization:'Bearer '+TOKEN,'user-agent':'mahara-backup','x-github-api-version':'2022-11-28',...extra});
const url=()=>`${API}/repos/${REPO}/contents/${FILE}`;
async function restore(dbFile){
  if(!enabled()||fs.existsSync(dbFile)){ST.restoreState=enabled()?'skipped_file_exists':'disabled';return 'skip'}
  const r=await fetch(url(),{headers:H({accept:'application/vnd.github.raw+json'}),signal:AbortSignal.timeout(30000)});
  if(r.status===404){console.log('[backup] no snapshot yet, starting empty');ST.restoreState='no_snapshot';return 'empty'}
  if(!r.ok){ST.restoreState='failed';ST.ok=false;ST.lastError='restore failed '+r.status;throw new Error('restore failed '+r.status)}
  const buf=Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(dbFile),{recursive:true});fs.writeFileSync(dbFile,buf);
  ST.restoreState='restored';ST.restores++;ST.restoredBytes=buf.length;ST.snapshotBytes=buf.length;console.log('[backup] restored',buf.length,'bytes');return 'restored';
}
let sha=null,last='',busy=false;
async function getSha(){const r=await fetch(url(),{headers:H({accept:'application/vnd.github+json'}),signal:AbortSignal.timeout(30000)});if(r.status===404)return null;if(!r.ok)throw new Error('sha '+r.status);return (await r.json()).sha}
function start(db,dbFile){
  if(!enabled()){console.log('[backup] off (set GITHUB_TOKEN and BACKUP_REPO to keep data across restarts)');return{flush:async()=>{}}}
  const tmp=dbFile+'.snap';
  async function save(force){
    if(busy)return;
    // the database runs in WAL mode, so most writes land in the -wal file and leave the main
    // file untouched; watch both, or a save is skipped while real data changed.
    const sig=()=>{let a='';for(const f of [dbFile,dbFile+'-wal']){try{const s=fs.statSync(f);a+=s.mtimeMs+':'+s.size+'|'}catch{a+='-|'}}return a};
    let sg;try{sg=sig()}catch{return}
    // unchanged since the last snapshot: the loop is alive and there is nothing to write. This is
    // the normal state of a site nobody is using, so it must not read as a stalled save.
    if(!force&&sg===last){ST.unsavedSince=0;return}
    if(!ST.unsavedSince)ST.unsavedSince=Date.now();
    busy=true;
    try{
      try{fs.unlinkSync(tmp)}catch{}
      db.exec(`VACUUM INTO '${tmp.replace(/'/g,"''")}'`);
      const content=fs.readFileSync(tmp).toString('base64');fs.unlinkSync(tmp);
      for(let i=0;i<2;i++){
        if(sha===null)sha=await getSha();
        const body={message:'backup '+new Date().toISOString(),content,...(sha?{sha}:{})};
        const r=await fetch(url(),{method:'PUT',headers:H({accept:'application/vnd.github+json','content-type':'application/json'}),body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
        if(r.ok){sha=(await r.json()).content.sha;last=sg;ST.ok=true;ST.lastError='';ST.lastSaveAt=Date.now();ST.saves++;ST.unsavedSince=0;ST.snapshotBytes=Math.round(content.length*0.75);console.log('[backup] saved',ST.snapshotBytes,'bytes');break}
        if(r.status===409||r.status===422){sha=await getSha();continue}
        throw new Error('save failed '+r.status);
      }
    }catch(e){ST.ok=false;ST.lastError=String(e.message).slice(0,200);console.error('[backup] error:',ST.lastError)}finally{busy=false}
  }
  // read-only probe of the same endpoint the save writes to: catches a dead token or an API the
  // site cannot reach without writing a snapshot, so an idle site still proves the path works.
  async function probe(){
    try{
      const r=await fetch(url(),{headers:H({accept:'application/vnd.github+json'}),signal:AbortSignal.timeout(20000)});
      if(!r.ok&&r.status!==404)throw new Error('probe '+r.status);
      ST.probeAt=Date.now();ST.probeOk=true;
    }catch(e){ST.probeAt=Date.now();ST.probeOk=false;ST.lastError=('probe: '+String(e.message)).slice(0,200);console.error('[backup] probe failed:',String(e.message).slice(0,200))}
  }
  ST.lastCheckAt=Date.now();ST.bootAt=Date.now();
  // save a few seconds after writes stop, instead of waiting for the next loop tick:
  // the WAL file is where SQLite actually writes, so watching it is watching real changes
  let pend=0;
  const schedule=()=>{if(pend)clearTimeout(pend);pend=setTimeout(()=>{pend=0;ST.lastCheckAt=Date.now();save(false)},3000);};
  const watchers=[];
  for(const f of [dbFile+'-wal',dbFile]){
   try{const w=fs.watch(f,{persistent:false},()=>schedule());watchers.push(w)}catch(e){}
  }
  const t=setInterval(()=>{ST.lastCheckAt=Date.now();save(false)},15000);t.unref();
  setTimeout(probe,45000).unref();
  const pt=setInterval(probe,5*60*1000);pt.unref();
  return{flush:()=>save(true)};
}
const markRestored=(existed)=>{if(existed){ST.restores++;ST.restoreState='restored'}else{ST.restoreState='no_snapshot'}};
const markRestoreFailed=(msg)=>{ST.ok=false;ST.restoreState='failed';ST.lastError=String(msg||'restore failed').slice(0,200)};
module.exports={enabled,restore,start,state,markRestoreFailed,markRestored};
if(require.main===module&&process.argv[2]==='restore'){
  const dbFile=E.DB_FILE||path.join(__dirname,'mehara.db');
  restore(dbFile).then(()=>process.exit(0),e=>{console.error('[backup] '+e.message);process.exit(3)});
}
