// Scope is /offline/ only. Never intercept account, API or normal website navigations.
const VERSION='ergo-offline-v1';
const CORE=VERSION+'-core', MEDIA='ergo-offline-media-v3';
const paths=[
 '/offline/','/offline/offline.js','/offline/offline.css','/offline/manifest.webmanifest','/offline/icon-192.png','/offline/icon-512.png',
 '/src/style.css?v=0296','/src/historical-zone.css?v=2','/public/cards/back.webp','/public/heads.webp','/public/tails.webp','/public/energy_symbols.webp',
 ...['colorless','darkness','dragon','fighting','fire','grass','lightning','metal','psychic','water'].map(x=>'/public/icons/'+x+'.png'),
 ...['mes-engine.js','multiplayer-formats.js','tcg-formats.js','mini-tcg-board.js','mini-tcg-match.js','mini-tcg-catalog.js','mini-tcg-match-effects.js','mini-tcg-conditions.js','mini-tcg-turn-effects.js','mini-tcg-opponent.js','mini-tcg-setup.js','mini-tcg-replay-core.js','mini-tcg-play-options.js','standard-tcg-start.js','standard-tcg-decks.js','historical-training.js','offline-card-images.js','historical-opponent.js','bst-par-decks.js','bst-paf-engine-cards.js','mini-tcg-opponent-motion.js?v=historical-training2','mini-tcg-card-areas.js?v=historical-training4','mini-tcg-table-motion.js?v=historical-zone1'].map(x=>'/src/'+x)
];
const coreURLs=new Set(paths.map(p=>new URL(p,self.location.origin).href));
const remoteCard=url=>url.protocol==='https:'&&url.hostname==='limitlesstcg.nyc3.cdn.digitaloceanspaces.com'&&url.pathname.startsWith('/tpci/');
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CORE);await cache.addAll(paths);await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('ergo-offline-')&&key.endsWith('-core')&&key!==CORE)await caches.delete(key);
 await caches.delete('ergo-offline-media-v1');await caches.delete('ergo-offline-media-v2'); // remove padded opaque media from older installations
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET')return;
 if(req.mode==='navigate'&&url.origin===self.location.origin&&['/offline/','/offline/index.html'].includes(url.pathname)){
  e.respondWith((async()=>{const cache=await caches.open(CORE);return await cache.match('/offline/')||fetch(req);})());return;
 }
 if(coreURLs.has(url.href)){e.respondWith((async()=>{const c=await caches.open(CORE);return await c.match(req)||fetch(req);})());return;}
 if(remoteCard(url)&&req.destination==='image'){
  e.respondWith((async()=>{const c=await caches.open(MEDIA);return await c.match(req,{ignoreVary:true})||fetch(req);})());
 }
});
self.addEventListener('message',e=>{
 const port=e.ports[0],m=e.data;
 if(!port||!e.source?.url||!new URL(e.source.url).pathname.startsWith('/offline/')||!['prepare','status'].includes(m?.type))return;
 const urls=Array.isArray(m.urls)?[...new Set(m.urls)].filter(x=>{try{return typeof x==='string'&&remoteCard(new URL(x));}catch{return false;}}):[];
 if(!Array.isArray(m.urls)||urls.length>500||urls.length!==new Set(m.urls).size){port.postMessage({type:'error',message:'Ungültiges Kartenpaket.'});return;}
 e.waitUntil((async()=>{
  const shell=await caches.open(CORE);const absent=[];for(const p of paths)if(!await shell.match(p))absent.push(p);
  if(absent.length&&m.type==='prepare')await shell.addAll(absent);
  const coreReady=absent.length===0||m.type==='prepare';
  const cache=await caches.open(MEDIA);let complete=0,failed=0;
  for(let i=0;i<urls.length;i+=4){
   await Promise.all(urls.slice(i,i+4).map(async href=>{
    try{
     if(!await cache.match(href,{ignoreVary:true})){
      if(m.type==='status'){failed++;return;}
      const source=new URL(href);
      const path='/offline/card-images'+source.pathname.replace(/\.png$/,'.webp');
      const response=await fetch(path,{credentials:'omit',signal:AbortSignal.timeout(25000)});
      if(!response.ok||response.headers.get('Content-Type')!=='image/webp')throw Error('Bild nicht verfügbar');
      // Make the cached response readable and independent of the remote origin.
      // Opaque responses have substantial quota padding and cannot be verified.
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength<20||bytes.byteLength>120000)throw Error('Ungültiges Bild');
      await cache.put(href,new Response(bytes,{headers:{'Content-Type':'image/webp'}}));
     }complete++;
    }catch{failed++;}
   }));
   if(m.type==='prepare')port.postMessage({type:'progress',complete,failed,total:urls.length});
  }
  port.postMessage({type:'done',complete,failed,total:urls.length,coreReady});
 })().catch(err=>port.postMessage({type:'error',message:err.message})));
});
