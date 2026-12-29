'use strict';
/* Shell cache. Pages and assets are kept so the site opens with no connection;
 * API reads and the outbox live in IndexedDB (offline.js), not here. */
const V='mh-v37-20261229';
const PAGES=['/','/index.html','/journey.html','/advisor.html','/internships.html','/companies.html','/courses.html','/community.html',
 '/leaderboard.html','/challenge.html','/exam.html','/interview.html','/tutor.html','/account.html','/admin.html',
 '/auth.html','/legal.html','/offline.html'];
const BASE=['/manifest.webmanifest','/favicon.svg','/logo-icon.svg','/logo-mark.svg','/offline.js',
 '/icons/mark-192-v2.png','/icons/mark-512-v2.png','/icons/mark-maskable-512-v2.png','/icons/mark-180-v2.png',
 '/cover-hero.webp','/cover-prog.webp','/cover-english.webp','/cover-mkt.webp','/cover-data.webp','/cover-biz.webp','/cover-mech.webp','/cover-soft.webp',
 '/courses.json','/journey.json','/companies.json',
 '/img/hero.webp?v=4','/img/prog.webp?v=4','/img/english.webp?v=4','/img/mkt.webp?v=4','/img/data.webp?v=4','/img/biz.webp?v=4','/img/mech.webp?v=4','/img/soft.webp?v=4'];
const HASHED=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/;
const STATIC_EXT=/\.(css|js|png|webp|svg|woff2?|json|webmanifest)$/;

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil((async()=>{
 const c=await caches.open(V);
 // reload, not the HTTP cache: a returning browser must install the files this deploy serves
 await Promise.all([...PAGES,...BASE].map(u=>fetch(u,{cache:'reload'}).then(r=>{if(r&&r.ok)return c.put(u,r)}).catch(()=>{})));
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
    // Only the home page may fall back to the shell. Any other page answers with itself,
    // then the offline page: pretending to be index.html looks like the app is broken.
    const hit=(await caches.match(r,{ignoreSearch:true}))||(await caches.match(u.pathname));
    if(hit)return hit;
    if(u.pathname==='/'||u.pathname==='/index.html'){
     const home=(await caches.match('/index.html'))||(await caches.match('/'));
     if(home)return home;
    }
    const off=await caches.match('/offline.html');
    if(off)return off;
    return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>مهارة</title><div style="font-family:system-ui;padding:24px;line-height:1.8"><b>الصفحة دي مش محفوظة على الجهاز.</b><p>افتحها مرة واحدة وانت متصل بالإنترنت وبعدها هتفتح عادي.</p></div>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}});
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
