// Scope is /offline/ only. Never intercept account, API or normal website navigations.
const VERSION='ergo-offline-v1';
const CORE=VERSION+'-core', MEDIA='ergo-offline-media-v3';
const paths=[
 '/offline/','/offline/offline.js','/offline/offline.css','/offline/manifest.webmanifest','/offline/icon-192.png','/offline/icon-512.png','/offline/icon-maskable-512.png',
 '/src/style.css?v=0296','/src/brand.css?v=2','/src/ergos-pixel.woff','/src/historical-zone.css?v=8','/public/audio/pixel-duel.mp3','/public/audio/pixel-lounge.mp3','/public/cards/back.webp','/public/heads.webp','/public/tails.webp','/public/energy_symbols.webp',
 ...['colorless','darkness','dragon','fighting','fire','grass','lightning','metal','psychic','water'].map(x=>'/public/icons/'+x+'.png'),
 ...['hand-gesture.js','offline-image-runtime.js','historical-ui-feedback.js','mes-engine.js','multiplayer-formats.js','tcg-formats.js','mini-tcg-board.js','mini-tcg-sound.js','mini-tcg-music.js','mini-tcg-coach.js','standard-tcg-library.js','historical-deck-library.js','card-display-de.js','mini-tcg-match.js','mini-tcg-catalog.js','mini-tcg-match-effects.js','mini-tcg-conditions.js','mini-tcg-turn-effects.js','mini-tcg-opponent.js','mini-tcg-setup.js','mini-tcg-replay-core.js','mini-tcg-play-options.js','standard-tcg-start.js','standard-tcg-decks.js','historical-training.js','offline-card-images.js','historical-opponent.js','bst-par-decks.js','bst-paf-engine-cards.js','mini-tcg-opponent-motion.js?v=historical-training2','mini-tcg-card-areas.js?v=historical-training4','mini-tcg-table-motion.js?v=historical-zone2'].map(x=>'/src/'+x)
];
const coreURLs=new Set(paths.map(p=>new URL(p,self.location.origin).href));
const remoteCard=url=>url.protocol==='https:'&&url.hostname==='limitlesstcg.nyc3.cdn.digitaloceanspaces.com'&&url.pathname.startsWith('/tpci/');
// CacheStorage presence alone is not proof that an image survived intact.
// Check the readable WebP container before counting it or skipping a repair.
async function readableWebP(response){
 if(!response?.ok||response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='image/webp')return null;
 let bytes;try{bytes=await response.arrayBuffer();}catch{return null;}
 if(bytes.byteLength<20||bytes.byteLength>120000)return null;
 const data=new Uint8Array(bytes),tag=(offset)=>String.fromCharCode(...data.subarray(offset,offset+4));
 const view=new DataView(bytes);
 if(tag(0)!=='RIFF'||tag(8)!=='WEBP'||view.getUint32(4,true)!==bytes.byteLength-8)return null;
 if(!['VP8 ','VP8L','VP8X'].includes(tag(12)))return null;
 for(let offset=12;offset<bytes.byteLength;){
  if(offset+8>bytes.byteLength)return null;
  const size=view.getUint32(offset+4,true);
  offset+=8+size+(size%2); // RIFF chunks are padded to an even length.
  if(offset>bytes.byteLength)return null;
 }
 return bytes;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CORE);
 // Fetch the new revision rather than reuse HTTP-cached module URLs.
 await cache.addAll(paths.map(path=>new Request(new URL(path,self.location.origin),{cache:'no-store'})));
 // A waiting update activates only after the older controlled windows close.
 // This prevents an open training page from mixing two shell revisions.
 if(!self.registration.active)await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('ergo-offline-')&&key.endsWith('-core')&&key!==CORE)await caches.delete(key);
 await caches.delete('ergo-offline-media-v1');await caches.delete('ergo-offline-media-v2'); // remove padded opaque media from older installations
 // Retain valid German downloads, but release obsolete English artwork.
 const media=await caches.open(MEDIA);
 for(const request of await media.keys()){
  const url=new URL(request.url);
  if(remoteCard(url)&&/_R_EN(?:_LG)?\.png$/.test(url.pathname))await media.delete(request);
 }
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET')return;
 if(req.mode==='navigate'&&url.origin===self.location.origin&&['/offline/','/offline/index.html'].includes(url.pathname)){
  e.respondWith((async()=>{const cache=await caches.open(CORE);const cached=await cache.match('/offline/');
   if(!cached)return fetch(req,{cache:'no-store'});
   // The versioned CacheStorage is authoritative; never allow a navigation
   // response from an old worker to populate the browser HTTP cache.
   const headers=new Headers(cached.headers);
   headers.set('Cache-Control','no-store');
   headers.set('X-Ergo-Offline-Version',VERSION);
   headers.delete('Content-Length');headers.delete('Content-Encoding');
   return new Response(cached.body,{status:cached.status,statusText:cached.statusText,headers});})());return;
 }
 if(coreURLs.has(url.href)){e.respondWith((async()=>{
  const c=await caches.open(CORE),cached=await c.match(req);
  if(!cached)return fetch(req);
  // Safari and mobile media elements may request byte ranges even offline.
  const range=req.headers.get('Range');
  if(['/public/audio/pixel-duel.mp3','/public/audio/pixel-lounge.mp3'].includes(url.pathname)&&range){
   const bytes=await cached.arrayBuffer(),size=bytes.byteLength;
   const m=/^bytes=(\d*)-(\d*)$/.exec(range);
   const start=m?(m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))):size;
   const end=m&&m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
   if(!m||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
   return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
  }
  return cached;
 })());return;}
 if(remoteCard(url)&&req.destination==='image'){
  e.respondWith((async()=>{const c=await caches.open(MEDIA);return await c.match(req,{ignoreVary:true})||fetch(req);})());
 }
});
// A single worker serves all open tabs. Coalesce same-image requests and
// limit network transfers globally, not per requesting tab.
const mediaJobs=new Map();
let transfers=0;
const transferQueue=[];
async function withTransfer(work){
 if(transfers>=4)await new Promise(resolve=>transferQueue.push(resolve));
 else transfers++;
 try{return await work();}
 finally{const next=transferQueue.shift();if(next)next();else transfers--;}
}
function mediaJob(href,type,work){
 const existing=mediaJobs.get(href);
 if(existing){
  // A status request can reuse a completed/pending preparation; a prepare
  // must still try to repair a missing entry after a status-only check.
  if((existing.type===type&&type!=='invalidate')||(existing.type==='prepare'&&type==='status'))return existing.promise;
  return existing.promise.then(()=>mediaJob(href,type,work),()=>mediaJob(href,type,work));
 }
 const entry={type};
 entry.promise=Promise.resolve().then(work).finally(()=>{if(mediaJobs.get(href)===entry)mediaJobs.delete(href);});
 mediaJobs.set(href,entry);
 return entry.promise;
}
let shellRepair=null;
async function ensureShell(type){
 const shell=await caches.open(CORE),absent=[];
 for(const p of paths)if(!await shell.match(p))absent.push(p);
 if(!absent.length)return true;
 if(type!=='prepare')return false;
 if(!shellRepair){
  shellRepair=shell.addAll(absent.map(path=>new Request(new URL(path,self.location.origin),{cache:'no-store'}))).finally(()=>shellRepair=null);
 }
 await shellRepair;
 for(const p of paths)if(!await shell.match(p))return false;
 return true;
}
async function digest(bytes){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function inspectMedia(cache,href,type,hash){
 try{
  const cached=await cache.match(href,{ignoreVary:true});
  if(type==='invalidate'){
   // The page decoded this exact response unsuccessfully. Never delete an
   // image repaired by another tab while the older response was decoding.
   if(cached&&await digest(await cached.arrayBuffer())===hash)await cache.delete(href,{ignoreVary:true});
   return {ok:true};
  }
  if(cached&&await readableWebP(cached))return {ok:true};
  if(cached)await cache.delete(href,{ignoreVary:true});
  if(type==='status')return {ok:false};
  return await withTransfer(async()=>{
   const source=new URL(href);
   const path='/offline/card-images'+source.pathname.replace(/\.png$/,'.webp');
   // A transient CDN error or truncated response must not permanently
   // invalidate a pack. Retrying is shared across tabs by mediaJob.
   for(let attempt=0;attempt<3;attempt++){
    try{
     const response=await fetch(path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000)});
     const bytes=await readableWebP(response);
     if(!bytes)throw Error('Ungültiges oder nicht verfügbares Bild');
     await cache.put(href,new Response(bytes,{headers:{'Content-Type':'image/webp'}}));
     return {ok:true};
    }catch(err){
     if(err?.name==='QuotaExceededError'||attempt===2)throw err;
     await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));
    }
   }
  });
 }catch(err){return {ok:false,quota:err?.name==='QuotaExceededError'};}
}
self.addEventListener('message',e=>{
 const port=e.ports[0],m=e.data;
 if(!port||!e.source?.url||!new URL(e.source.url).pathname.startsWith('/offline/'))return;
 if(m?.type==='version'){port.postMessage({type:'version',version:VERSION});return;}
 if(!['prepare','status','invalidate'].includes(m?.type))return;
 const urls=Array.isArray(m.urls)?[...new Set(m.urls)].filter(x=>{try{return typeof x==='string'&&remoteCard(new URL(x));}catch{return false;}}):[];
 if(!Array.isArray(m.urls)||urls.length>500||urls.length!==new Set(m.urls).size||
    (m.type==='invalidate'&&(urls.length!==1||typeof m.hash!=='string'||! /^[0-9a-f]{64}$/.test(m.hash)))){
  port.postMessage({type:'error',message:'Ungültiges Kartenpaket.'});return;
 }
 e.waitUntil((async()=>{
  const coreReady=m.type==='invalidate'?true:await ensureShell(m.type);
  const cache=await caches.open(MEDIA);let complete=0,failed=0,quotaFailures=0;
  for(let i=0;i<urls.length;i+=4){
   await Promise.all(urls.slice(i,i+4).map(async href=>{
    const result=await mediaJob(href,m.type,()=>inspectMedia(cache,href,m.type,m.hash));
    if(result.ok)complete++;else{failed++;if(result.quota)quotaFailures++;}
   }));
   if(m.type!=='invalidate')port.postMessage({type:'progress',complete,failed,quotaFailures,total:urls.length});
  }
  port.postMessage({type:'done',complete,failed,quotaFailures,total:urls.length,coreReady});
 })().catch(err=>port.postMessage({type:'error',message:err.message})));
});
