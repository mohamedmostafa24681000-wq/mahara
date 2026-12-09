'use strict';
const V='mh-v10-20261209';
const STATIC=['./','./style.css','./app.js','./offline.html','./icons/mark-192-v2.png','./icons/mark-512-v2.png','./icons/mark-maskable-512-v2.png','./manifest.webmanifest','./logo-icon.svg','./favicon.svg'];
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
    if(isHTML){const hit=await caches.match(r);if(hit)return hit;return (await caches.match('./offline.html'))||new Response('offline',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}})}
    return new Response(JSON.stringify({error:'offline'}),{status:503,headers:{'content-type':'application/json'}})
   }));
  return}
 e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res}).catch(()=>new Response('',{status:504}))));
});
