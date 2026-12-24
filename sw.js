const N='orobie-app-v1';
// Qui passa solo l'app (codice, icona, catalogo). Le carte stanno in cache separate, «orobie-carta-…», lette da carte.js.
// Una versione dell'app è utilizzabile solo quando è completa (segno "pronta", scritto da app.js):
// finché la nuova non lo è, si continua a servire la precedente. Le cache di altre app dello stesso sito non si toccano.
const SEGNO=new URL('pronta',self.registration.scope).href,num=k=>+k.split('-v')[1]||0;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
async function serve(q){const o={ignoreSearch:true},k=(await caches.keys()).filter(x=>/^orobie-app-v\d+$/.test(x)&&num(x)<=num(N)).sort((a,b)=>num(b)-num(a));
for(const x of k){const c=await caches.open(x);if(await c.match(SEGNO)){const r=await c.match(q,o);if(r)return r;break}}
const r=await(await caches.open(N)).match(q,o);if(r)return r;
try{return await fetch(q,{cache:'no-cache'})}catch(e){for(const x of k){const v=await(await caches.open(x)).match(q,o);if(v)return v}throw e}}
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope)||(e.request.cache==='no-cache'&&e.request.mode!=='navigate'&&!e.request.destination))return;e.respondWith(serve(e.request))});
