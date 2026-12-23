import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
test('offline worker statically precaches every transitive training module and CSS resource, no account endpoints',()=>{
 const sw=read('offline/sw.js'),manifest=JSON.parse(read('offline/manifest.webmanifest'));
 assert.equal(manifest.scope,'/offline/');assert.equal(manifest.start_url,'/offline/');assert.equal(manifest.display,'standalone');
 const sources=['offline/offline.js'],seen=new Set();
 while(sources.length){
   const path=sources.pop();if(seen.has(path))continue;seen.add(path);
   const source=read(path.split('?')[0]);
   if(path.startsWith('src/'))assert.ok(sw.includes("'"+path.slice(4)+"'"),'Offline cache missing '+path);
   for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"]((?:\/src\/|\.\/)[^'"]+)['"]/g)){
    const url=new URL(match[1],'https://offline.test/'+path);sources.push(url.pathname.slice(1)+url.search);
   }
 }
 assert.ok(seen.size>=20);
 for(const match of read('src/style.css').matchAll(/url\(['"]?\.\.\/public\/([^'")]+)['"]?\)/g)){
   const file=match[1];assert.ok(sw.includes('/public/'+file)||file.startsWith('icons/')&&sw.includes("'"+file.replace('icons/','').replace('.png','')+"'"),'Offline CSS asset missing '+file);
 }
 assert.ok(!seen.has('src/accounts.js'));assert.ok(!seen.has('src/party-transport.js'));
 assert.ok(!sw.includes('/api/'));
});

test('offline cache rejects unreadable or damaged WebP containers before reporting readiness',async()=>{
 const verify=runInNewContext(read('offline/sw.js')+'\nreadableWebP',{URL,self:{location:{origin:'https://offline.test'},addEventListener(){}}});
 const response=(data,type='image/webp')=>new Response(data,{headers:{'Content-Type':type}});
 // A synthetic, structurally valid RIFF container; the browser regression
 // additionally requires successful decoding of the real WebP fixture.
 const container=Buffer.alloc(24);
 container.write('RIFF');container.writeUInt32LE(16,4);container.write('WEBPVP8 ',8);container.writeUInt32LE(4,16);
 assert.equal((await verify(response(container))).byteLength,24);
 assert.equal(await verify(response(container,'image/png')),null);
 assert.equal(await verify(response(container.subarray(0,20))),null);
 const invalidChunk=Buffer.from(container);invalidChunk.writeUInt32LE(80,16);
 assert.equal(await verify(response(invalidChunk)),null);
 assert.equal(await verify(response(Buffer.alloc(120001))),null);
 assert.equal(await verify({ok:true,headers:new Headers({'Content-Type':'image/webp'}),arrayBuffer:async()=>{throw Error('unreadable');}}),null);
 assert.equal(await verify(undefined),null);
});
test('offline worker status removes bad cached entries and prepare fetches only missing ones',async()=>{
 const callbacks={},origin='https://offline.test',cdn='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com';
 const urls=[cdn+'/tpci/test/one.png',cdn+'/tpci/test/two.png',cdn+'/tpci/test/three.png'];
 const container=Buffer.alloc(24);
 container.write('RIFF');container.writeUInt32LE(16,4);container.write('WEBPVP8 ',8);container.writeUInt32LE(4,16);
 const valid=()=>new Response(container,{headers:{'Content-Type':'image/webp'}});
 const entries=new Map([[urls[0],valid()],[urls[1],new Response('damaged',{headers:{'Content-Type':'image/webp'}})]]);
 const media={match:k=>Promise.resolve(entries.get(k)?.clone()),delete:k=>Promise.resolve(entries.delete(k)),put:(k,r)=>{entries.set(k,r);return Promise.resolve();}};
 const requested=[];
 runInNewContext(read('offline/sw.js'),{
  URL,Response,AbortSignal,self:{location:{origin},addEventListener:(name,fn)=>callbacks[name]=fn},
  caches:{open:async name=>name.endsWith('-core')?{match:async()=>new Response('shell')}:media},
  fetch:async path=>{requested.push(path);return valid();}
 });
 async function send(type){
  const messages=[];let result;
  callbacks.message({ports:[{postMessage:m=>messages.push(m)}],data:{type,urls},source:{url:origin+'/offline/'},waitUntil:p=>result=p});
  await result;return messages.at(-1);
 }
 const status=await send('status');
 assert.equal(status.complete,1);assert.equal(status.failed,2);assert.equal(entries.has(urls[1]),false);
 assert.deepEqual(requested,[]);
 const prepared=await send('prepare');assert.equal(prepared.complete,3);assert.equal(prepared.failed,0);
 assert.deepEqual(requested,['/offline/card-images/tpci/test/two.webp','/offline/card-images/tpci/test/three.webp']);
 assert.equal((await send('prepare')).complete,3);
 assert.equal(requested.length,2);
});
test('interrupted media downloads and quota failures preserve valid entries for retry',async()=>{
 const callbacks={},origin='https://offline.test',cdn='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com';
 const urls=['one','two','three'].map(x=>cdn+'/tpci/test/'+x+'.png');
 const bytes=Buffer.alloc(24);bytes.write('RIFF');bytes.writeUInt32LE(16,4);bytes.write('WEBPVP8 ',8);bytes.writeUInt32LE(4,16);
 const valid=()=>new Response(bytes,{headers:{'Content-Type':'image/webp'}});
 const entries=new Map(),requested=[];let blocked=true;
 const media={match:async k=>entries.get(k)?.clone(),delete:async k=>entries.delete(k),put:async(k,r)=>{if(blocked&&k===urls[2])throw Object.assign(Error('quota'),{name:'QuotaExceededError'});entries.set(k,r);}};
 runInNewContext(read('offline/sw.js'),{URL,Response,AbortSignal,self:{location:{origin},addEventListener:(name,fn)=>callbacks[name]=fn},caches:{open:async name=>name.endsWith('-core')?{match:async()=>new Response('shell')}:media},fetch:async path=>{requested.push(path);if(blocked&&path.endsWith('two.webp'))throw Error('network interrupted');return valid();}});
 async function send(){let result;const messages=[];callbacks.message({ports:[{postMessage:m=>messages.push(m)}],data:{type:'prepare',urls},source:{url:origin+'/offline/'},waitUntil:p=>result=p});await result;return messages.at(-1);}
 let r=await send();assert.equal(r.complete,1);assert.equal(r.failed,2);assert.equal(r.quotaFailures,1);
 assert.equal(entries.size,1);blocked=false;requested.length=0;
 r=await send();assert.equal(r.complete,3);assert.equal(r.failed,0);assert.equal(r.quotaFailures,0);
 assert.deepEqual(requested,['/offline/card-images/tpci/test/two.webp','/offline/card-images/tpci/test/three.webp']);
});
test('a fresh worker bypasses HTTP cache but waits for open old-version clients before activation',async()=>{
 for(const alreadyActive of [false,true]){
  const callbacks={},removed=[],requests=[];let skipped=0,claimed=0,fail=false;
  const cache={addAll:async values=>{requests.push(...values);if(fail)throw Error('network');}};
  const cdn='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/FST/FST_113_R_';
  const obsolete=cdn+'EN_LG.png',german=cdn+'DE_LG.png',other='https://offline.test/other.png';
  const mediaEntries=new Set([obsolete,german,other]);
  const media={keys:async()=>[...mediaEntries].map(url=>new Request(url)),delete:async req=>mediaEntries.delete(req.url)};
  runInNewContext(read('offline/sw.js'),{URL,Request,self:{location:{origin:'https://offline.test'},registration:{active:alreadyActive?{}:null},addEventListener:(n,f)=>callbacks[n]=f,skipWaiting:async()=>skipped++,clients:{claim:async()=>claimed++}},caches:{open:async name=>name==='ergo-offline-media-v3'?media:cache,keys:async()=>['ergo-offline-old-core','ergo-offline-v1-core','ergo-offline-media-v3','unrelated'],delete:async key=>removed.push(key)}});
  let task;callbacks.install({waitUntil:p=>task=p});await task;
  assert.ok(requests.length>20);assert.ok(requests.every(r=>r.cache==='no-store'));
  assert.equal(skipped,alreadyActive?0:1);assert.deepEqual(removed,[]);
  fail=true;callbacks.install({waitUntil:p=>task=p});await assert.rejects(task,/network/);assert.deepEqual(removed,[]);
  callbacks.activate({waitUntil:p=>task=p});await task;
  assert.ok(removed.includes('ergo-offline-old-core'));assert.ok(!removed.includes('ergo-offline-media-v3'));assert.ok(!removed.includes('unrelated'));assert.equal(claimed,1);
  assert.deepEqual([...mediaEntries],[german,other]);
 }
});

test('parallel overlapping preparations share a single fetch per image and respect a global four-transfer limit',async()=>{
 const callbacks={},origin='https://offline.test',cdn='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com';
 const urls=Array.from({length:12},(_,i)=>cdn+'/tpci/test/'+i+'.png');
 const bytes=Buffer.alloc(24);bytes.write('RIFF');bytes.writeUInt32LE(16,4);bytes.write('WEBPVP8 ',8);bytes.writeUInt32LE(4,16);
 const valid=()=>new Response(bytes,{headers:{'Content-Type':'image/webp'}});
 const entries=new Map(),requested=[];let active=0,peak=0;
 const media={match:async k=>entries.get(k)?.clone(),delete:async k=>entries.delete(k),put:async(k,r)=>entries.set(k,r)};
 runInNewContext(read('offline/sw.js'),{URL,Response,AbortSignal,self:{location:{origin},addEventListener:(n,f)=>callbacks[n]=f},caches:{open:async name=>name.endsWith('-core')?{match:async()=>new Response('shell')}:media},
  fetch:async p=>{requested.push(p);peak=Math.max(peak,++active);await new Promise(r=>setTimeout(r,5));active--;return valid();}});
 async function send(type,selected){let task;const messages=[];callbacks.message({ports:[{postMessage:m=>messages.push(m)}],data:{type,urls:selected},source:{url:origin+'/offline/'},waitUntil:p=>task=p});await task;return messages.at(-1);}
 const results=await Promise.all([send('prepare',urls.slice(0,8)),send('prepare',urls.slice(2)),send('prepare',urls)]);
 assert.deepEqual(results.map(r=>r.failed),[0,0,0]);assert.equal(entries.size,12);
 assert.equal(requested.length,12,'overlapping tabs must not duplicate downloads');
 assert.ok(peak<=4,'four network transfers maximum across all tabs');
 const status=await send('status',urls);assert.equal(status.complete,12);
 entries.delete(urls[4]);assert.equal((await send('status',urls)).complete,11);
 assert.equal((await send('prepare',urls)).complete,12);assert.equal(requested.length,13);
});

test('a delayed decode invalidation cannot delete a newer image repaired by another tab',async()=>{
 const callbacks={},origin='https://offline.test',href='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/test/one.png';
 const old=Buffer.from('bad old response'),fresh=Buffer.alloc(24);fresh.write('RIFF');fresh.writeUInt32LE(16,4);fresh.write('WEBPVP8 ',8);fresh.writeUInt32LE(4,16);
 const wrap=b=>new Response(b,{headers:{'Content-Type':'image/webp'}});
 let entry=wrap(old);const media={match:async()=>entry?.clone(),delete:async()=>{entry=null;},put:async(k,r)=>{entry=r;}};
 runInNewContext(read('offline/sw.js'),{URL,Response,AbortSignal,crypto:globalThis.crypto,self:{location:{origin},addEventListener:(n,f)=>callbacks[n]=f},caches:{open:async name=>name.endsWith('-core')?{match:async()=>new Response('shell')}:media},fetch:async()=>wrap(fresh)});
 const hash=b=>crypto.subtle.digest('SHA-256',b).then(x=>Buffer.from(x).toString('hex'));
 async function send(type,hash){let task;const messages=[];callbacks.message({ports:[{postMessage:m=>messages.push(m)}],data:{type,urls:[href],hash},source:{url:origin+'/offline/'},waitUntil:p=>task=p});await task;return messages.at(-1);}
 assert.equal((await send('prepare')).complete,1);
 assert.equal((await send('invalidate',await hash(old))).complete,1);
 assert.ok(entry);assert.deepEqual(Buffer.from(await entry.clone().arrayBuffer()),fresh);
 assert.equal((await send('invalidate',await hash(fresh))).complete,1);
 assert.equal(entry,null);
});

test('worker process restart preserves completed images and status reports progress during revalidation',async()=>{
 const origin='https://offline.test',urls=Array.from({length:9},(_,i)=>'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/test/'+i+'.png');
 const bytes=Buffer.alloc(24);bytes.write('RIFF');bytes.writeUInt32LE(16,4);bytes.write('WEBPVP8 ',8);bytes.writeUInt32LE(4,16);
 const valid=()=>new Response(bytes,{headers:{'Content-Type':'image/webp'}});
 const entries=new Map(),requested=[];let interrupted=true;
 const media={match:async k=>entries.get(k)?.clone(),delete:async k=>entries.delete(k),put:async(k,r)=>entries.set(k,r)};
 function boot(){
  const callbacks={};
  runInNewContext(read('offline/sw.js'),{URL,Response,AbortSignal,self:{location:{origin},addEventListener:(n,f)=>callbacks[n]=f},caches:{open:async name=>name.endsWith('-core')?{match:async()=>new Response('shell')}:media},
  fetch:async path=>{requested.push(path);if(interrupted&&Number(path.match(/(\d+)\.webp$/)[1])>=4)throw Error('offline');return valid();}});
  return async(type)=>{let task;const messages=[];callbacks.message({ports:[{postMessage:m=>messages.push(m)}],data:{type,urls},source:{url:origin+'/offline/'},waitUntil:p=>task=p});await task;return messages;};
 }
 const first=await boot()('prepare');assert.equal(first.at(-1).complete,4);assert.equal(entries.size,4);
 interrupted=false;requested.length=0;const send=boot();
 const status=await send('status');assert.equal(status.at(-1).complete,4);assert.equal(status.filter(m=>m.type==='progress').length,3);
 const prepared=await send('prepare');assert.equal(prepared.at(-1).complete,9);assert.equal(requested.length,5);
});

test('cached offline HTML is served with no-store while remaining available in versioned CacheStorage',async()=>{
 const callbacks={},origin='https://offline.test',stored=new Response('<p>current shell</p>',{headers:{'Content-Type':'text/html','Cache-Control':'max-age=3600'}});
 runInNewContext(read('offline/sw.js'),{URL,Response,Headers,self:{location:{origin},addEventListener:(n,f)=>callbacks[n]=f},caches:{open:async()=>({match:async()=>stored.clone()})},fetch:()=>{throw Error('no network');}});
 let response;callbacks.fetch({request:{method:'GET',mode:'navigate',url:origin+'/offline/'},respondWith:p=>response=p});
 const result=await response;assert.equal(result.headers.get('Cache-Control'),'no-store');assert.equal(await result.text(),'<p>current shell</p>');
 assert.equal(await stored.clone().text(),'<p>current shell</p>');
});

test('offline shell version handshake returns only the worker revision for an offline client',()=>{
 const callbacks={},origin='https://offline.test';
 runInNewContext(read('offline/sw.js'),{URL,self:{location:{origin},addEventListener:(n,f)=>callbacks[n]=f}});
 const messages=[];const send=url=>callbacks.message({ports:[{postMessage:m=>messages.push(m)}],source:{url},data:{type:'version'}});
 send(origin+'/');assert.equal(messages.length,0);
 send(origin+'/offline/');assert.equal(messages.length,1);assert.equal(messages[0].version,'ergo-offline-v1');
});

test('offline shell guard reloads a mismatched document at most once, and allows first use or matching versions',async()=>{
 const script=read('offline/index.html').match(/<script id="offline-shell-guard">([\s\S]*?)<\/script>/)[1];
 async function boot(version,href='https://offline.test/offline/',active=true){
  const window={},navigations=[];
  class Channel{constructor(){this.port1={close(){}};this.port2={deliver:msg=>this.port1.onmessage({data:msg})};}}
  const worker={postMessage(m,[port]){assert.equal(m.type,'version');port.deliver({version});}};
  runInNewContext(script,{window,URL,MessageChannel:Channel,setTimeout,clearTimeout,navigator:{serviceWorker:{getRegistration:async()=>({active:active?worker:null})}},document:{querySelector:()=>({content:'ergo-offline-v1'})},location:{href,replace:u=>navigations.push(u)}});
  return {ready:await window.offlineShellReady,navigations};
 }
 assert.deepEqual(await boot('ergo-offline-v1'),{ready:true,navigations:[]});
 assert.deepEqual(await boot('ergo-offline-v2'),{ready:false,navigations:['https://offline.test/offline/?offlineRevision=ergo-offline-v2']});
 assert.deepEqual(await boot('ergo-offline-v2','https://offline.test/offline/?offlineRevision=ergo-offline-v2'),{ready:false,navigations:[]});
 assert.deepEqual(await boot(null,undefined,false),{ready:true,navigations:[]});
});
