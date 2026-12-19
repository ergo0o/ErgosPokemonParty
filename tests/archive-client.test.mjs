import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../site/src/progress.js',import.meta.url),'utf8');
test('archive retry preserves prior results and does not duplicate entries',async()=>{
  const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[]}]));
  const list=nodes['#matchArchiveList'],more=nodes['#moreMatches'],status=nodes['#matchArchiveStatus'];
  const row=id=>({game_id:id,player0_name:id,player1_name:'Opponent',winner:null,ended_at:1000,score0:0,score1:0,mode:'catch',end_reason:'admin',duration_ms:1000,has_replay:true});
  const calls=[];
  const ctx=vm.createContext({MESEngine:{deckNames:{}},TCGAccount:{admin:true,name:'admin'},info:()=>({querySelector:id=>nodes[id]}),window:{TCGTransport:{request:async endpoint=>{
    calls.push(endpoint);
    if(calls.length===1)return {results:[row('first')],nextCursor:{endedAt:1000,id:'first'}};
    if(calls.length===2)throw Error('offline');
    return {results:[row('first'),row('second')],nextCursor:null};
  }}}});
  vm.runInContext(script+'\nopenMatchArchive();',ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(list.innerHTML,/first/);
  assert.equal(more.hidden,false);
  await more.onclick();
  assert.match(list.innerHTML,/first/);
  assert.equal(status.textContent,'offline');
  assert.equal(more.hidden,false);
  await more.onclick();
  assert.equal((list.innerHTML.match(/<details>/g)||[]).length,2);
  assert.equal(status.textContent,'');
  assert.equal(more.hidden,true);
  assert.deepEqual(calls,['results/recent','results/recent?before=1000&beforeId=first','results/recent?before=1000&beforeId=first']);
});
