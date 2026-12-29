const V='treino-c2190a9d3a',L=["index.html", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png", "ouvido.js", "voz.wav", "pdf.min.js", "pdf.worker.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(['./',...L].map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('treino-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.apk'))return;
  e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request).catch(()=>new Response('',{status:404}))))});
