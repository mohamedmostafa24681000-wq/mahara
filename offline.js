'use strict';
/* Mehara offline layer.
 * Keeps the last good answer for every API read on the device, and holds writes in an outbox
 * until the connection comes back. Writes carry a client operation id; the server stores the
 * first result for that id, so a retry after a lost response cannot create a second post.
 * Runs in the browser tab and in the installed app; the service worker only caches the shell.
 */
(function(){
 if(window.MAH)return;
 const AI=/^\/api\/(ai|ai\/exam|assistant)(\/|$)/;
 const READS=['/api/catalog','/api/journey','/api/exam/plan','/api/exam/bank','/api/exam/today','/api/community','/api/me','/api/leaderboard','/api/challenge'];
 const TRACKS=['prog','english','mkt','data','biz','mech'];
 const orig=window.fetch?window.fetch.bind(window):null;
 let dbp=null,pending=0,busy=false;

 function open(){if(dbp)return dbp;dbp=new Promise((ok,no)=>{
  if(!window.indexedDB)return no(new Error('no idb'));
  const r=indexedDB.open('mahara-offline',1);
  r.onupgradeneeded=()=>{const d=r.result;
   if(!d.objectStoreNames.contains('api'))d.createObjectStore('api');
   if(!d.objectStoreNames.contains('out'))d.createObjectStore('out',{keyPath:'id',autoIncrement:true});};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('blocked'));});return dbp}

 function tx(store,mode,fn){return open().then(d=>new Promise((ok,no)=>{
  let t;try{t=d.transaction(store,mode)}catch(e){return no(e)}
  const s=t.objectStore(store);let req;try{req=fn(s)}catch(e){return no(e)}
  t.oncomplete=()=>ok(req&&req.result);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error);}))}

 const get=(k)=>tx('api','readonly',s=>s.get(k)).catch(()=>null);
 const put=(k,v)=>tx('api','readwrite',s=>s.put(v,k)).catch(()=>null);
 const keys=()=>tx('api','readonly',s=>s.getAllKeys()).catch(()=>[]);
 const outAdd=(o)=>tx('out','readwrite',s=>s.add(o)).catch(()=>null);
 const outAll=()=>tx('out','readonly',s=>s.getAll()).catch(()=>[]);
 const outDel=(id)=>tx('out','readwrite',s=>s.delete(id)).catch(()=>null);

 const uid=()=>{try{if(crypto.randomUUID)return crypto.randomUUID();}catch(e){}
  const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')};
 const json=(o,st)=>new Response(JSON.stringify(o),{status:st||200,headers:{'content-type':'application/json; charset=utf-8','x-mah':'offline'}});
 const isApi=u=>typeof u==='string'&&u.indexOf('/api/')===0;

 async function meSnapshot(){const e=await get('/api/me');if(!e)return null;try{return JSON.parse(e.body).user||null}catch(e){return null}}

 // rewrite every cached community feed the same way, so an offline write shows on each tab
 async function feeds(fn){
  const ks=(await keys()).filter(k=>k.indexOf('/api/community')===0);
  for(const k of ks){const e=await get(k);if(!e)continue;
   let j;try{j=JSON.parse(e.body)}catch(_){continue}
   if(fn(j,k))await put(k,{body:JSON.stringify(j),at:e.at});}
 }
 function bumpPost(j,pid,fn){let hit=null;
  for(const p of j.posts||[])if(String(p.id)===String(pid)){fn(p);hit=p}
  if(j.post&&String(j.post.id)===String(pid)){fn(j.post);hit=j.post}
  return hit}

 async function applyLocal(path,body){
  try{
   if(path==='/api/community/post'){
    const u=await meSnapshot();
    const post={id:'tmp-'+uid(),uid:(u&&u.id)||-1,title:body.title,body:body.body,created:Date.now(),pin:0,
     name:(u&&u.name)||'','photo':(u&&u.photo)||null,replies:0,likes:0,liked:false,mine:true,queued:true};
    await feeds(j=>{if(!j.tracks)return false;const t=body.track;
     if(j.track===t){j.posts=[post].concat(j.posts||[]);return true}
     for(const x of j.tracks)if(x.t===t)x.posts=(x.posts||0)+1;
     return true});
   }else if(path==='/api/community/reply'){
    await feeds(j=>{const p=bumpPost(j,body.pid,q=>{q.replies=(q.replies||0)+1;
      if(j.post&&String(j.post.id)===String(body.pid)){j.post.thread=(j.post.thread||[]).concat([{id:'tmp-'+uid(),uid:-1,body:body.body,created:Date.now(),name:'',photo:null,mine:true,queued:true}])}});
     return !!p||!!(j.post&&String(j.post.id)===String(body.pid))});
   }else if(path==='/api/community/like'){
    await feeds(j=>{const p=bumpPost(j,body.pid,q=>{q.liked=!q.liked;q.likes=Math.max(0,(q.likes||0)+(q.liked?1:-1))});return !!p});
   }else if(path==='/api/community/delete'){
    await feeds(j=>{if(!j.posts)return false;const n=j.posts.length;j.posts=j.posts.filter(p=>String(p.id)!==String(body.id));return n!==j.posts.length});
   }
  }catch(e){}
 }

 // the daily exam set for a track, built from the bank kept on the device
 async function synthExam(track){
  const e=await get('/api/exam/bank');if(!e)return null;
  let bank;try{bank=JSON.parse(e.body)}catch(_){return null}
  const sets=(bank.tracks||{})[track];if(!sets||!sets.length)return null;
  const day=Math.floor(Date.now()/864e5)%sets.length;
  const s=sets[day];
  return {track,setId:s.id,setNo:day+1,k:bank.k||sets.length,date:new Date().toISOString().slice(0,10),n:s.qs.length,qs:s.qs,offline:1};
 }

 // ---------- status strip ----------
 let strip=null;
 function paint(){
  const off=!navigator.onLine;
  if(!off&&!pending){if(strip){strip.remove();strip=null}return}
  if(!strip){
   strip=document.createElement('div');strip.id='mah-offline';
   strip.setAttribute('role','status');
   strip.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:9999;max-width:92vw;'+
    'display:flex;gap:8px;align-items:center;padding:8px 14px;border-radius:999px;font:13px/1.5 system-ui,sans-serif;'+
    'background:#1b1426;color:#f4f4f6;border:1px solid #3a2d4d;box-shadow:0 6px 20px rgba(0,0,0,.35)';
   document.body.appendChild(strip);
  }
  const ar=(document.documentElement.lang||'ar').indexOf('ar')===0;
  const parts=[];
  if(off)parts.push(ar?'أنت غير متصل — الموقع شغال من الموبايل':'Offline — running from this device');
  if(pending)parts.push(ar?('· '+pending+' تغيير في انتظار الإنترنت'):('· '+pending+' change'+(pending>1?'s':'')+' waiting to sync'));
  if(!off&&pending)parts[0]=ar?'رجع الاتصال، بنرفع شغلك…':'Back online, sending your changes…';
  strip.textContent=parts.join(' ');
 }
 async function count(){const all=await outAll();pending=(all||[]).length;paint();return pending}

 // ---------- the fetch the app actually calls ----------
 async function mahFetch(input,init){
  const url=typeof input==='string'?input:(input&&input.url)||'';
  if(!orig||!isApi(url))return orig(input,init);
  const method=((init&&init.method)||'GET').toUpperCase();
  const ai=AI.test(url.split('?')[0]);
  const bodyText=init&&init.body?String(init.body):null;
  let body=null;if(bodyText){try{body=JSON.parse(bodyText)}catch(_){body=null}}

  if(method==='GET'){
   try{
    const r=await orig(input,init);
    if(r&&r.ok){try{const t=await r.clone().text();await put(url,{body:t,at:Date.now()})}catch(e){}}
    return r;
   }catch(e){
    const hit=await get(url);
    if(hit)return json(JSON.parse(hit.body));
    const m=/^\/api\/exam\/today/.exec(url);
    if(m){const t=(/[?&]t=([a-z]+)/.exec(url)||[])[1];const s=await synthExam(TRACKS.indexOf(t)>=0?t:'prog');if(s)return json(s)}
    if(url.indexOf('/api/me')===0)return json({error:'auth'},401);
    return json({error:'offline'},503);
   }
  }

  // AI calls are never queued: they need a live model, not an outbox. They still go to the
  // network. Answering them from here without ever trying is what told a connected user the
  // feature "needs internet" on every request (the Dec 2026 assistant bug). Only a request
  // that really fails says so, and each kind of failure says which one it was.
  if(ai){
   try{return await orig(input,init)}
   catch(e){
    if(e&&e.name==='AbortError')return json({error:'timeout'},503);
    if(!navigator.onLine)return json({error:'offline'},503);
    return json({error:'net'},503);
   }
  }

  const op=uid();
  const send=async()=>{
   const h=new Headers((init&&init.headers)||{});
   h.set('x-op-id',op);
   return orig(input,{method,headers:h,body:bodyText,signal:init&&init.signal});
  };
  if(navigator.onLine){
   try{return await send()}
   catch(e){/* fall through to the outbox */}
  }
  await outAdd({op,path:url,body:body||{},at:Date.now()});
  await applyLocal(url,body||{});
  await count();
  return json({ok:1,queued:1});
 }

 // ---------- replay ----------
 async function flush(){
  if(busy||!navigator.onLine||!orig)return;
  busy=true;
  let failed=0;
  try{
   const items=(await outAll()).sort((a,b)=>a.id-b.id);
   let sent=0;
   for(const it of items){
    try{
     const r=await orig(it.path,{method:'POST',headers:{'content-type':'application/json','x-op-id':it.op},body:JSON.stringify(it.body)});
     // 401 keeps the change: the session may come back after a login. Other 4xx are final.
     if(r.ok){await outDel(it.id);sent++}
     else if(r.status>=400&&r.status<500&&r.status!==401){await outDel(it.id);failed++}
     else break;
    }catch(e){break}
   }
   await count();
   if(failed)showFailed(failed);
   if(sent||failed){await refresh();document.dispatchEvent(new CustomEvent('mah:synced',{detail:{sent,failed}}))}
   return {sent,failed};
  }finally{busy=false}
 }

 async function grab(u){try{const r=await orig(u,{headers:{'content-type':'application/json'}});if(r&&r.ok){const t=await r.text();await put(u,{body:t,at:Date.now()});return 1}}catch(e){}return 0}
 // one warm pass per ten minutes, so a normal page view costs nothing extra
 async function refresh(force){
  if(!navigator.onLine||!orig)return;
  try{const m=await tx('api','readonly',s=>s.get('/__refresh'));
   if(!force&&m&&Date.now()-m.at<600000)return}catch(e){}
  let ok=0;
  for(const u of ['/api/catalog','/api/journey','/api/exam/plan','/api/exam/bank','/api/me','/api/leaderboard'])ok+=await grab(u);
  for(const t of TRACKS)ok+=await grab('/api/community?t='+t);
  ok+=await grab('/api/community');
  for(const t of TRACKS)ok+=await grab('/api/exam/today?t='+t);
  // only mark the pass as done once it actually landed, so an interrupted one retries next visit
  if(ok>6)await tx('api','readwrite',s=>s.put({at:Date.now()},'/__refresh'));
 }

 // ---------- wiring ----------
 try{
  if(orig)window.fetch=function(input,init){return mahFetch(input,init)};
  window.MAH={pending:()=>pending,flush,refresh,count,clear:async()=>{const a=await outAll();for(const x of a)await outDel(x.id);await count()}};
 }catch(e){}

 let failTimer=0;
 function showFailed(n){
  try{
   let el=document.getElementById('mah-failed');
   if(!el){el=document.createElement('div');el.id='mah-failed';el.setAttribute('role','alert');
    el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:10000;max-width:92vw;'+
     'display:flex;gap:8px;align-items:center;padding:8px 14px;border-radius:999px;font:13px/1.5 system-ui,sans-serif;'+
     'background:#2a1220;color:#ffd9e2;border:1px solid #7a2440;box-shadow:0 6px 20px rgba(0,0,0,.35)';
    document.body.appendChild(el)}
   const ar=(document.documentElement.lang||'ar').indexOf('ar')===0;
   el.textContent=ar?('مقدرناش نرفع '+n+' تغيير. اتأكد من البيانات وجرب تاني.'):('Could not send '+n+' change'+(n>1?'s':'')+'. Check and try again.');
   clearTimeout(failTimer);failTimer=setTimeout(()=>{try{el.remove()}catch(e){}},12000);
  }catch(e){}
 }
 function repaintPage(){
  try{if(typeof R==='function')R()}catch(e){}
  try{window.dispatchEvent(new Event('mah:online'))}catch(e){}
 }
 addEventListener('online',()=>{count();flush().then(()=>{repaintPage()});setTimeout(repaintPage,1500)});
 addEventListener('offline',()=>count());
 addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){count();if(navigator.onLine)flush()}});
 addEventListener('load',()=>{count();if(navigator.onLine){flush();setTimeout(refresh,1200)}});
 setInterval(()=>{if(navigator.onLine&&pending)flush()},60000);

 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
 count();
})();
