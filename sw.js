'use strict';
const V='mh-v14-20261210';
const STATIC=['./','./offline.html','./icons/mark-192-v2.png','./icons/mark-512-v2.png','./icons/mark-maskable-512-v2.png','./manifest.webmanifest','./logo-icon.svg','./favicon.svg'];
const IMMUTABLE=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(STATIC)).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)));await self.clients.claim()})())});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 let u;try{u=new URL(r.url)}catch(_){return}
 if(u.origin!==location.origin)return;
 const isHTML=r.mode==='navigate'||(r.headers.get('accept')||'').includes('text/html');
 if(u.pathname.startsWith('/api/')||isHTML){
  e.respondWith(fetch(r).then(res=>{if(isHTML&&res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res})
   .catch(async()=>{
    if(isHTML){const hit=await caches.match(r,{ignoreSearch:true});if(hit)return hit;return (await caches.match('./offline.html'))||new Response('offline',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}
    return new Response(JSON.stringify({error:'offline'}),{status:503,headers:{'content-type':'application/json'}})
   }));
  return}
 if(IMMUTABLE.test(u.pathname)||u.pathname.startsWith('/icons/')){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(u.pathname);if(hit)return hit;const res=await fetch(r);if(res&&res.ok)c.put(u.pathname,res.clone()).catch(()=>{});return res}).catch(()=>new Response('',{status:504})));
  return}
 e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res})
  .catch(async()=>{const hit=await caches.match(r,{ignoreSearch:true});return hit||new Response('',{status:504})}));
});
'use strict';
const V='mh-v13-20261210';
const STATIC=['./','./offline.html','./icons/mark-192-v2.png','./icons/mark-512-v2.png','./icons/mark-maskable-512-v2.png','./manifest.webmanifest','./logo-icon.svg','./favicon.svg'];
const IMMUTABLE=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(STATIC)).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)));await self.clients.claim()})())});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 let u;try{u=new URL(r.url)}catch(_){return}
 if(u.origin!==location.origin)return;
 const isHTML=r.mode==='navigate'||(r.headers.get('accept')||'').includes('text/html');
 if(u.pathname.startsWith('/api/')||isHTML){
  e.respondWith(fetch(r).then(res=>{if(isHTML&&res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res})
   .catch(async()=>{
    if(isHTML){const hit=await caches.match(r,{ignoreSearch:true});if(hit)return hit;return (await caches.match('./offline.html'))||new Response('offline',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}
    return new Response(JSON.stringify({error:'offline'}),{status:503,headers:{'content-type':'application/json'}})
   }));
  return}
 if(IMMUTABLE.test(u.pathname)||u.pathname.startsWith('/icons/')){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(u.pathname);if(hit)return hit;const res=await fetch(r);if(res&&res.ok)c.put(u.pathname,res.clone()).catch(()=>{});return res}).catch(()=>new Response('',{status:504})));
  return}
 e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res})
  .catch(async()=>{const hit=await caches.match(r,{ignoreSearch:true});return hit||new Response('',{status:504})}));
});
