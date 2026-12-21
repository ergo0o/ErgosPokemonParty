import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {HISTORICAL_TRAINING_DECKS as decks} from '../site/src/historical-training.js';
const script=fileURLToPath(new URL('../scripts/historical-isolated.mjs',import.meta.url));
const source=fileURLToPath(new URL('../site/src/',import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[script,source,...args],{encoding:'utf8',timeout:30000});
test('comparison harness rejects overlapping seeds and invalid or duplicate shard IDs',()=>{
 for(const args of [['202','unused.json'],['2','unused.json','both','banette,banette'],['2','unused.json','both','unknown']]){
  const result=run(...args);
  assert.equal(result.status,1);assert.match(result.stderr,/unique focus IDs/);
 }
});
test('comparison shard writes a complete atomic result with unique paired seeds and expected coverage',()=>{
 const folder=mkdtempSync(join(tmpdir(),'comparison-shard-'));
 try{
  const output=join(folder,'shard.json'),result=run('2',output,'baseline','banette');
  assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(readFileSync(output,'utf8')),v=report.versions.baseline;
  assert.deepEqual(report.focus,['banette']);assert.deepEqual(Object.keys(report.versions),['baseline']);
  assert.equal(report.opponents,decks.length-1);assert.equal(v.completed,2*(decks.length-1));
  assert.deepEqual(v.failures,[]);
  assert.equal(new Set(v.games.map(g=>[g.id,g.foe,g.first,g.seed].join(':'))).size,v.completed);
  for(const foe of decks.filter(d=>d.id!=='banette')){
   const pair=v.games.filter(g=>g.foe===foe.id);assert.equal(pair.length,2);
   assert.equal(pair[0].seed,pair[1].seed);assert.deepEqual(pair.map(g=>g.first),[0,1]);
  }
  assert.deepEqual(readdirSync(folder),['shard.json']);
 }finally{rmSync(folder,{recursive:true,force:true});}
});
