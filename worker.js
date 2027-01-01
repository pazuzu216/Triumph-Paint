const scope=self.registration.scope, prefix='DPaint:'+scope+':', id='__ID__', name=prefix+id;
const assets=new Map(__FILES__.map(([p,h])=>[new URL(p,scope).href,h]));
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(name);
 await cache.addAll(Array.from(assets,([url,digest])=>new Request(url,{cache:'reload',integrity:'sha256-'+digest})));
})());
self.onactivate=e=>e.waitUntil((async()=>{
 const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==name);
 if(!old.length) await self.clients.claim();
 await Promise.all(old.map(k=>caches.delete(k)));
})());
self.onmessage=e=>e.source.postMessage({paintBuild:id});
self.onfetch=e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 const url=new URL(r.url);
 if(r.mode==='navigate'&&[scope,scope+'index.html'].includes(url.origin+url.pathname)){
   url.search='';url.pathname=new URL('index.html',scope).pathname;
 }
 if(!assets.has(url.href))return;
 e.respondWith(caches.open(name).then(async c=>await c.match(url.href)||fetch(r)));
};
