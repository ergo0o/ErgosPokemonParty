import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {offlineImageURLs,LIMITLESS_ORIGIN} from '../site/src/offline-card-images.js';
import {offlineCardImage} from '../lib/offline-card-image.js';
const png=await readFile(new URL('../site/offline/icon-192.png',import.meta.url));
const all=offlineImageURLs();
const first=new URL(all[0]).pathname;
const req=(path,extra='')=>new Request('https://training.test/offline/card-image?path='+encodeURIComponent(path)+extra);
test('all playable decks have exact original Limitless PNG URLs including previews',()=>{
 assert.equal(all.length,349);
 assert.deepEqual(['historical','standard','mini'].map(f=>offlineImageURLs(f).length),[154,127,93]);
 assert.equal(new Set(all).size,349);
});
test('relay returns original image bytes, strips upstream cookies and restricts outbound fetch',async()=>{
 const res=await offlineCardImage(req(first),async (url,init)=>{
  assert.equal(url,LIMITLESS_ORIGIN+first.replace(/_LG\.png$/,'.png'));assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');
  return new Response(png,{headers:{'Content-Type':'image/png','Set-Cookie':'foo=bar'}});
 });
 assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');assert.equal(res.headers.get('set-cookie'),null);assert.deepEqual(Buffer.from(await res.arrayBuffer()),png);
});
test('relay denies arbitrary paths, alternate domains, duplicate parameters and POST before fetching',async()=>{
 const fetcher=()=>{throw Error('Should not fetch')};
 for(const bad of ['/tpci/other.png','https://evil.test/test.png','/tpci/../admin','//evil.test','/tpci/'+first+'?x=1'])assert.equal((await offlineCardImage(req(bad),fetcher)).status,404);
 assert.equal((await offlineCardImage(req(first,'&path='+encodeURIComponent(first)),fetcher)).status,404);
 assert.equal((await offlineCardImage(new Request(req(first),{method:'POST'}),fetcher)).status,405);
});
test('relay rejects corrupt, HTML, over-limit, unavailable and rate-limited media',async()=>{
 for(const r of [new Response('not a png',{headers:{'Content-Type':'image/png'}}),new Response(png,{headers:{'Content-Type':'text/html'}}),new Response(png,{headers:{'Content-Type':'image/png','Content-Length':'9000000'}}),new Response('missing',{status:404})]){
  assert.equal((await offlineCardImage(req(first),async()=>r)).status,502);
 }
 assert.equal((await offlineCardImage(req(first),async()=>new Response('slow down',{status:429}))).status,429);
});
test('Cloudflare Pages sends only the image endpoint and existing API routes to Functions',async()=>{
 const routes=JSON.parse(await readFile(new URL('../site/_routes.json',import.meta.url),'utf8'));
 assert.deepEqual(routes.include,['/api/*','/offline/card-image']);
 assert.deepEqual(routes.exclude,[]);
});

test('full-resolution Limitless URL is tried before the catalog thumbnail; only missing files get fallback',async()=>{
 const attempts=[];
 const response=await offlineCardImage(req(first),async url=>{attempts.push(url);return attempts.length===1?new Response('missing',{status:404}):new Response(png,{headers:{'Content-Type':'image/png'}});});
 assert.equal(response.status,200);
 assert.deepEqual(attempts,[LIMITLESS_ORIGIN+first.replace(/_LG\.png$/,'.png'),LIMITLESS_ORIGIN+first]);
});
