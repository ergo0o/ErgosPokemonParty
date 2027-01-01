import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MINI_DECK_CARDS} from '../site/src/mini-tcg-catalog.js';
import {miniCardActionAreas} from '../site/src/mini-tcg-card-areas.js';

const pokemon=Object.entries(MINI_DECK_CARDS).filter(([,c])=>c.kind==='pokemon');
const rect=(r,label)=>{
 assert.ok(Array.isArray(r)&&r.length===4,label);
 assert.ok(r.every(Number.isFinite),label);
 assert.ok(r[0]>=0&&r[1]>=0&&r[2]<=100&&r[3]<=100,label);
 assert.ok(r[0]<r[2]&&r[1]<r[3],label);
};
const overlap=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);

test('existing Pokemon prints retain measured areas; new prints have safe labelled fallbacks',()=>{
 for(const [id,c] of pokemon){
  const a=miniCardActionAreas(id);
  assert.ok(a,id);
  const newPrints=['DRI/11','DRI/12','DLR/80','DRI/40','DRI/41','JTG/24','PR-SV/149','CRI/70','TWM/130','SCR/114','SCR/115','SCR/118','PBL/39','PBL/33','PBL/34','PBL/5','PBL/6','PBL/35','TWM/141','SCR/128','SSP/57'];
  assert.equal(Boolean(a.provisional),newPrints.includes(id),id);
  assert.equal(a.attacks.length,c.attacks.length,id);
  assert.equal(Boolean(a.ability),Boolean(c.ability),id);
 }
});

test('all action rectangles are finite, ordered and within the card',()=>{
 for(const [id] of pokemon){
  const a=miniCardActionAreas(id);
  for(const r of [...a.attacks,...(a.ability?[a.ability]:[]),a.retreat])rect(r,id);
 }
});

test('attack and ability hitboxes never overlap',()=>{
 for(const [id] of pokemon){
  const a=miniCardActionAreas(id);
  const regions=[...a.attacks,...(a.ability?[a.ability]:[])];
  for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++)
   assert.ok(!overlap(regions[i],regions[j]),id+' '+i+'/'+j);
 }
});

test('trainers and energies do not acquire Pokemon action rectangles',()=>{
 for(const [id,c] of Object.entries(MINI_DECK_CARDS))
  if(c.kind!=='pokemon')assert.equal(miniCardActionAreas(id),null,id);
});

