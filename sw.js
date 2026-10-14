const CACHE='tef-reflex-core-v062-broad-dual-normal-v3-singleplayer';
const CORE=['./','./index.html','./styles.css','./app.js','./exposure.html','./exposure.css','./exposure.js','./manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.allSettled(CORE.map(url=>cache.add(url)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('tef-reflex-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==location.origin)return;
  const path=url.pathname;
  const isAudio=path.includes('/audio/');
  const isVolatile=path.endsWith('.json')||path.endsWith('.js')||path.endsWith('.html')||path.endsWith('/');
  if(isAudio){
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
      if(response.ok){const clone=response.clone();caches.open(CACHE).then(cache=>cache.put(request,clone)).catch(()=>{});}
      return response;
    })));
  }else if(isVolatile){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const clone=response.clone();caches.open(CACHE).then(cache=>cache.put(request,clone)).catch(()=>{});}
      return response;
    }).catch(async()=>await caches.match(request)||Response.error()));
  }else{
    event.respondWith(caches.match(request).then(cached=>cached||fetch(request)));
  }
});
