import test from 'node:test';
import assert from 'node:assert/strict';
import {textImageCache,offlineImageScanner} from '../site/src/offline-image-runtime.js';
const tick=()=>new Promise(r=>setImmediate(r));
test('text fallback cache stays bounded during 2000 distinct image accesses and keeps recent entries',()=>{
 const cache=textImageCache({maxEntries:8,maxChars:40});
 for(let i=0;i<2000;i++){cache.set(i,'12345');assert.ok(cache.size<=8);assert.ok(cache.chars<=40);}
 assert.equal(cache.get(1999),'12345');assert.equal(cache.get(0),undefined);
 cache.get(1992);cache.set(2000,'12345');assert.equal(cache.get(1992),'12345');assert.equal(cache.get(1993),undefined);
 cache.set('oversize','x'.repeat(41));assert.equal(cache.get('oversize'),undefined);
});
test('image scan coalesces bursts, checks identical URLs once and limits concurrency across many elements',async()=>{
 const imgs=Array.from({length:250},(_,i)=>({src:'card-'+i%25,isConnected:true}));
 let calls=0,active=0,peak=0,fallbacks=0,open=0;const jobs=[];
 const scanner=offlineImageScanner({isOffline:()=>true,images:()=>imgs,known:s=>s.startsWith('card-'),openCache:async()=>{open++;return {match:async()=>{calls++;peak=Math.max(peak,++active);await tick();active--;return false;}};},fallback:img=>{fallbacks++;img.src='text';},schedule:fn=>jobs.push(fn)});
 for(let i=0;i<500;i++)scanner.queue();
 assert.equal(jobs.length,1);await jobs.shift()();assert.equal(calls,25);assert.equal(open,1);assert.equal(fallbacks,250);assert.ok(peak<=8);
});
test('in-flight scan never replaces a reused, detached or reconnected image',async()=>{
 let offline=true,resolve;const imgs=[{src:'one',isConnected:true},{src:'one',isConnected:true},{src:'one',isConnected:true}];const jobs=[];const changed=[];
 const scanner=offlineImageScanner({isOffline:()=>offline,images:()=>imgs,known:()=>true,openCache:async()=>({match:()=>new Promise(r=>resolve=r)}),fallback:i=>changed.push(i),schedule:fn=>jobs.push(fn)});
 scanner.queue();const p=jobs.shift()();await tick();imgs[0].src='new';imgs[1].isConnected=false;resolve(false);await p;assert.deepEqual(changed,[imgs[2]]);
 imgs.splice(0,2);scanner.queue();const q=jobs.shift()();await tick();offline=false;resolve(false);await q;assert.equal(changed.length,1);
});
