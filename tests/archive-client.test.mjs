import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../site/src/progress.js',import.meta.url),'utf8');
test('archive retry preserves prior results and does not duplicate entries',async()=>{
  const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[],insertAdjacentHTML(position,html){assert.equal(position,'beforeend');this.innerHTML+=html;}}]));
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


test('account switch invalidates loaded archive, pending page and delayed file import',async()=>{
  const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[],insertAdjacentHTML(position,html){assert.equal(position,'beforeend');this.innerHTML+=html;}}]));
  const account={admin:true,name:'admin',generation:1},listeners={},opened=[];
  const row={game_id:'secret',player0_name:'Privater Name',player1_name:'Other',winner:null,ended_at:1000,score0:0,score1:0,mode:'catch',end_reason:'admin',duration_ms:1000};
  let resolvePage,resolveFile,calls=0;
  const ctx=vm.createContext({MESEngine:{deckNames:{}},TCGAccount:account,TCGReplay:{open:log=>opened.push(log)},info:()=>({querySelector:id=>nodes[id]}),window:{addEventListener:(event,fn)=>listeners[event]=fn,TCGTransport:{request:async()=>++calls===1?{results:[row],nextCursor:{endedAt:1000,id:'secret'}}:new Promise(resolve=>resolvePage=resolve)}}});
  vm.runInContext(script+'\nopenMatchArchive();',ctx);
  await new Promise(resolve=>setImmediate(resolve));
  const list=nodes['#matchArchiveList'],more=nodes['#moreMatches'],upload=nodes['#replayImport'];
  assert.match(list.innerHTML,/Privater Name/);
  const pending=more.onclick();
  const importing=upload.onchange({target:{files:[{size:10,text:()=>new Promise(resolve=>resolveFile=resolve)}]}});
  account.name='player';account.admin=false;account.generation++;listeners['party-account-changed']?.();
  assert.equal(list.innerHTML,'');assert.equal(more.hidden,true);
  resolvePage({results:[row],nextCursor:null});resolveFile('{"mode":"catch"}');
  await Promise.all([pending,importing]);
  assert.equal(list.innerHTML,'');assert.equal(opened.length,0);assert.equal(upload.disabled,true);
  account.name='admin';account.generation++;
  await more.onclick();assert.equal(calls,2);
});

test('late replay file errors allow selecting the same file again',async()=>{
 const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[],insertAdjacentHTML(position,html){assert.equal(position,'beforeend');this.innerHTML+=html;}}]));
 const opened=[],ctx=vm.createContext({MESEngine:{deckNames:{}},TCGAccount:{name:'player',generation:1},TCGReplay:{open:x=>opened.push(x)},info:()=>({querySelector:id=>nodes[id]}),window:{TCGTransport:{request:async()=>({results:[],nextCursor:null})}}});
 vm.runInContext(script+'\nopenMatchArchive();',ctx);
 await new Promise(resolve=>setImmediate(resolve));
 const upload=nodes['#replayImport'];upload.value='broken.json';
 await upload.onchange({target:{files:[{size:5,text:async()=>'null'}]}});
 assert.match(nodes['#replayImportStatus'].textContent,/Ungültiges Replay/);assert.equal(upload.value,'');assert.equal(opened.length,0);
});

test('archive rejects non-progressing pagination without losing loaded rows or duplicating requests',async()=>{
 const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[],insertAdjacentHTML(position,html){assert.equal(position,'beforeend');this.innerHTML+=html;}}]));
 const row=id=>({game_id:id,player0_name:id,player1_name:'Opponent',winner:null,ended_at:1000,score0:0,score1:0,mode:'catch',end_reason:'admin',duration_ms:10});
 let count=0,resolveSecond;
 const ctx=vm.createContext({MESEngine:{deckNames:{}},TCGAccount:{admin:true,name:'admin'},info:()=>({querySelector:id=>nodes[id]}),window:{TCGTransport:{request:async()=>{count++;if(count===1)return {results:[row('first')],nextCursor:{endedAt:1000,id:'first'}};if(count===2)return new Promise(r=>resolveSecond=r);return {results:[row('older')],nextCursor:null};}}}});
 vm.runInContext(script+'\nopenMatchArchive();',ctx);await new Promise(r=>setImmediate(r));
 const more=nodes['#moreMatches'],list=nodes['#matchArchiveList'],status=nodes['#matchArchiveStatus'];
 const pending=more.onclick();await more.onclick();assert.equal(count,2);
 resolveSecond({results:[row('duplicate')],nextCursor:{endedAt:1000,id:'first'}});await pending;
 assert.match(status.textContent,/Ungültige Archivseite/);assert.match(list.innerHTML,/first/);assert.doesNotMatch(list.innerHTML,/duplicate/);
 await more.onclick();assert.match(list.innerHTML,/older/);assert.equal(more.hidden,true);assert.equal(count,3);
});

test('long archive session appends 120 pages without re-rendering earlier rows or mixing device accounts',async()=>{
 const setup=(name)=>{
  const nodes=Object.fromEntries(['matchArchiveList','moreMatches','matchArchiveStatus','replayImport','replayImportStatus'].map(id=>['#'+id,{isConnected:true,querySelectorAll:()=>[]}]));
  const account={name,generation:1},listeners={},list=nodes['#matchArchiveList'];let pages=0,appended=0,writes=0,html='';
  Object.defineProperty(list,'innerHTML',{get:()=>html,set:v=>{writes++;html=v;}});
  list.insertAdjacentHTML=(position,markup)=>{assert.equal(position,'beforeend');appended+=(markup.match(/<details>/g)||[]).length;html+=markup;};
  const ctx=vm.createContext({MESEngine:{deckNames:{}},TCGAccount:account,info:()=>({querySelector:id=>nodes[id]}),window:{addEventListener:(e,f)=>listeners[e]=f,TCGTransport:{request:async(endpoint,opts)=>{
   assert.equal(opts.account,name);
   const page=pages++;const row=i=>({game_id: name+'-'+i,player0_name:name,player1_name:'Other',winner:null,ended_at:10000-i,score0:1,score1:0,mode:'catch',end_reason:'admin',duration_ms:1000});
   const results=Array.from({length:10},(_,i)=>row(page*10+i));
   if(page)results.unshift(row(page*10-1)); // overlapping page, not an additional entry
   return {results,nextCursor:page<119?{endedAt:10000-(page*10+9),id:name+'-'+(page*10+9)}:null};
  }}}});
  vm.runInContext(script+'\nopenMatchArchive();',ctx);
  return {account,list,more:nodes['#moreMatches'],listeners,stats:()=>({pages,appended,writes})};
 };
 const a=setup('DeviceAlice'),b=setup('DeviceBob');await new Promise(r=>setImmediate(r));
 for(let i=1;i<120;i++)await Promise.all([a.more.onclick(),b.more.onclick()]);
 for(const d of [a,b]){assert.deepEqual(d.stats(),{pages:120,appended:1190,writes:1});assert.equal((d.list.innerHTML.match(/<details>/g)||[]).length,1200);assert.equal(d.more.hidden,true);}
 assert.doesNotMatch(a.list.innerHTML,/DeviceBob/);assert.doesNotMatch(b.list.innerHTML,/DeviceAlice/);
 a.account.generation++;a.listeners['party-account-changed']();assert.equal(a.list.innerHTML,'');assert.match(b.list.innerHTML,/DeviceBob/);
});
