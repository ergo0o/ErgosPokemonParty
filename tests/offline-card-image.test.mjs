import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {offlineImageURLs,LIMITLESS_ORIGIN} from '../site/src/offline-card-images.js';
import {imageSourceCandidates,validCardPNG,MAX_IMAGE_BYTES} from '../lib/offline-card-image.js';
const png=await readFile(new URL('../site/offline/icon-192.png',import.meta.url));
const all=offlineImageURLs();
test('all playable decks have exact original Limitless PNG URLs including previews',()=>{
 assert.equal(all.length,424);
 assert.deepEqual(['historical','standard','mini'].map(f=>offlineImageURLs(f).length),[230,127,93]);
 assert.equal(new Set(all).size,424);
 for(const url of all)assert.match(url,/_R_DE_LG\.png$/,`Non-German card image: ${url}`);
});
test('build uses correct original Limitless image paths, refuses arbitrary resources',()=>{
 const first=new URL(all[0]).pathname;
 assert.deepEqual(imageSourceCandidates(first),[LIMITLESS_ORIGIN+first.replace(/_LG\.png$/,'.png'),LIMITLESS_ORIGIN+first]);
 for(const bad of ['/tpci/other.png','https://evil.test/test.png','/tpci/../admin','//evil.test'])assert.throws(()=>imageSourceCandidates(bad));
});
test('build rejects invalid, truncated, and oversized images',()=>{
 assert.ok(validCardPNG(png));assert.ok(!validCardPNG(png.slice(0,-4)));assert.ok(!validCardPNG(new Uint8Array(MAX_IMAGE_BYTES+1)));assert.ok(!validCardPNG(Buffer.from('not a png')));
});
test('offline artwork is delivered as static assets, not via the account API',async()=>{
 const routes=JSON.parse(await readFile(new URL('../site/_routes.json',import.meta.url),'utf8'));
 assert.deepEqual(routes.include,['/api/*']);
 const workflow=await readFile(new URL('../.github/workflows/deploy.yml',import.meta.url),'utf8');
 assert.ok(workflow.indexOf('node scripts/download-offline-cards.mjs')<workflow.indexOf('wrangler@4 pages deploy'));
});
