import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
