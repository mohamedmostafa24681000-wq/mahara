'use strict';
/* Shell cache. Pages and assets are kept so the site opens with no connection;
 * API reads and the outbox live in IndexedDB (offline.js), not here. */
const V='mh-v25-20261220';
const PAGES=['/','/index.html','/advisor.html','/internships.html','/companies.html','/courses.html','/community.html',
 '/leaderboard.html','/challenge.html','/exam.html','/interview.html','/tutor.html','/account.html','/admin.html',
 '/auth.html','/legal.html','/offline.html'];
const BASE=['/manifest.webmanifest','/favicon.svg','/logo-icon.svg','/logo-mark.svg','/offline.js',
 '/icons/mark-192-v2.png','/icons/mark-512-v2.png','/icons/mark-maskable-512-v2.png','/icons/mark-180-v2.png',
 '/cover-hero.webp','/cover-prog.webp','/cover-english.webp','/cover-mkt.webp','/cover-data.webp','/cover-biz.webp','/cover-mech.webp','/cover-soft.webp',
 '/courses.json','/journey.json','/companies.json'];
const HASHED=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/;
const STATIC_EXT=/\.(css|js|png|webp|svg|woff2?|json|webmanifest)$/;

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil((async()=>{
 const c=await caches.open(V);
 await Promise.all([...PAGES,...BASE].map(u=>c.add(u).catch(()=>{})));
 // the pages point at hashed bundles; cache the exact names this deploy serves
 try{const r=await fetch('/index.html',{cache:'no-cache'});const t=await r.text();
  const names=[...t.matchAll(/(?:href|src)="(\/(?:style|app)\.[0-9a-f]{10}\.(?:css|js))"/g)].map(m=>m[1]);
  if(names.length)await Promise.all(names.map(u=>c.add(u).catch(()=>{})));}catch(e){}
})())});

self.addEventListener('activate',e=>{e.waitUntil((async()=>{
 const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)));await self.clients.claim()})())});

self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});

self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 let u;try{u=new URL(r.url)}catch(_){return}
 if(u.origin!==location.origin)return;
 // API reads are answered by offline.js from IndexedDB; leaving them alone lets a dead
 // connection fail as a connection error, which is what that layer listens for.
 if(u.pathname.startsWith('/api/'))return;
 const isHTML=r.mode==='navigate'||(r.headers.get('accept')||'').includes('text/html');
 if(isHTML){
  e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const cl=res.clone();caches.open(V).then(c=>c.put(r,cl)).catch(()=>{})}return res})
   .catch(async()=>{
    const hit=(await caches.match(r,{ignoreSearch:true}))||(await caches.match(u.pathname))||(await caches.match('/index.html'));
    return hit||(await caches.match('/offline.html'))||new Response('offline',{status:503,headers:{'content-type':'text/plain; charset=utf-8'}});
   }));
  return}
 if(HASHED.test(u.pathname)||u.pathname.startsWith('/icons/')){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(u.pathname);if(hit)return hit;
   const res=await fetch(r);if(res&&res.ok)c.put(u.pathname,res.clone()).catch(()=>{});return res})
   .catch(async()=>{const hit=await caches.match(u.pathname);return hit||new Response('',{status:504})}));
  return}
 if(STATIC_EXT.test(u.pathname)){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(u.pathname);
   const net=fetch(r).then(res=>{if(res&&res.ok)c.put(u.pathname,res.clone()).catch(()=>{});return res}).catch(()=>null);
   return hit||(await net)||new Response('',{status:504})}));
  return}
});
