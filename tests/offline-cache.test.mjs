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
