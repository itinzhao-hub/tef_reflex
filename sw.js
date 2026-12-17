const CACHE='tef-reflex-core-v072-cloud-v1',AUDIO='tef-reflex-audio-v1';
const CORE=['./','./index.html','./styles.css','./app.js','./exposure.html','./exposure.css?v=071','./recognition.js?v=071','./sync-core.js?v=071','./cloud-config.js?v=071','./cloud-sync.js?v=071','./exposure.js?v=072','./manifest.webmanifest','./exposure.webmanifest','./icons/tef-192.png','./icons/tef-512.png','./data/broad_units.json?broad_build=0720','./data/broad_sources.json?broad_build=0720','./data/broad_report.json?broad_build=0720'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await Promise.allSettled(CORE.map(url=>c.add(new Request(url,{cache:'reload'}))));await self.skipWaiting()})()));
// Do not delete old caches during this upgrade: they may contain many existing MP3s.
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function audioResponse(request){const store=await caches.open(AUDIO),key=new Request(request.url),range=request.headers.get('Range');let full=await store.match(key);if(!full){const old=await caches.match(key);if(old?.status===200)full=old;}
 if(!full){full=await fetch(key);if(full.status!==200)return range?fetch(request):full;try{await store.put(key,full.clone());}catch(e){/* quota full: streaming still works */}}
 if(!range)return full;
 const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match)return fetch(request);
 const data=await full.arrayBuffer(),size=data.byteLength;let start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2])),end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(!Number.isFinite(start)||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
 return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':full.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;const p=u.pathname;if(p.includes('/audio/')){e.respondWith(audioResponse(r).catch(()=>Response.error()));return;}
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok)try{await c.put(r,res.clone())}catch{}return res;}catch{return await c.match(r)||Response.error();}})());
});
