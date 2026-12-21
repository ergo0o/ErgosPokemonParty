import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from '../scripts/compare-isolated-results.mjs';
const focus=['pidgeot-control','regigigas','zoroark-toolbox','banette'];
function reports(){return focus.flatMap(id=>['baseline','candidate'].map(mode=>({gamesPerOpponent:2,opponents:1,focus:[id],versions:{[mode]:{completed:2,failures:[],games:[{id,foe:'opponent',seed:1,first:0,winner:0,reason:'goal'},{id,foe:'opponent',seed:1,first:1,winner:1,reason:'deck'}],tally:{[id]:{wins:1,losses:1,draws:0,deckOutLosses:1}}}}})));}
test('paired comparison totals are recomputed from complete unique game rows',()=>{
 const result=summarize(reports());assert.equal(result.completed,16);assert.equal(result.failures,0);assert.equal(result.rows.length,4);assert.equal(result.rows[0].candidate.deckOutLosses,1);
});
test('comparison aggregator rejects missing, duplicate, unpaired, failed or inaccurate shards',()=>{
 let r=reports();assert.throws(()=>summarize(r.slice(1)),/Missing or unmatched/);
 assert.throws(()=>summarize([...r,r[0]]),/Duplicate shard/);
 let v=r[0].versions.baseline;v.games[1].first=0;assert.throws(()=>summarize(r),/duplicate game/);
 r=reports();v=r[0].versions.baseline;v.games.forEach(g=>g.seed=2);assert.throws(()=>summarize(r),/Missing or unmatched/);
 r=reports();r[0].versions.baseline.failures.push({error:'network'});assert.throws(()=>summarize(r),/Incomplete or failed/);
 r=reports();r[0].versions.baseline.tally[focus[0]].wins=4;assert.throws(()=>summarize(r),/tally differs/);
});
