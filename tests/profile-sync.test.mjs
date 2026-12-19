import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const source=readFileSync(new URL('../site/src/accounts.js',import.meta.url),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
const error=status=>Object.assign(Error('request '+status),{status});
function backend(){
 let revision=0,values={},lastSaveId,adminRevision=0,lose=false;const writes=[],receipts=new Map();
 return {writes,loseNext(){lose=true},forgetReceipts(){receipts.clear();lastSaveId=undefined;},reset(){revision++;adminRevision=revision;values={};receipts.clear();lastSaveId=undefined;},
 async request(route,o){
  if(route==='login'||route==='profile'&&o.method==='GET')return clone({identity:{username:o.body?.username||o.account,role:'player'},revision,values,lastSaveId,adminRevision});
  if(route==='profile'&&o.method==='PUT'){
   const b=clone(o.body);writes.push(b);const r=receipts.get(b.saveId);
   if(r){if(r.revision===b.revision+1&&JSON.stringify(r.values)===JSON.stringify(b.values))return {revision:r.revision,currentRevision:revision,adminRevision};throw error(409);}
   if(b.revision!==revision)throw error(409);
   revision++;values=b.values;lastSaveId=b.saveId;if(b.saveId)receipts.set(b.saveId,{revision,values:clone(values)});
   if(lose){lose=false;throw error(0);}return {revision,adminRevision};
  }throw Error(route);
 },get values(){return values},get revision(){return revision}};
}
function client(server,drafts=new Map(),confirm=()=>false){const callbacks=new Map(),timers=new Map();let next=0;const storage={getItem:k=>drafts.get(k)??null,setItem:(k,v)=>drafts.set(k,v),removeItem:k=>drafts.delete(k)};const ctx=vm.createContext({crypto:{randomUUID},sessionStorage:storage,localStorage:{getItem:()=>null,setItem(){}},document:{getElementById:()=>null},location:{protocol:'https:'},setTimeout:f=>{timers.set(++next,f);return next},clearTimeout:i=>timers.delete(i),addEventListener:(n,f)=>callbacks.set(n,f),confirm,TCGTransport:{request:server.request.bind(server)}});ctx.window=ctx;vm.runInContext(source,ctx);return {account:ctx.TCGAccount,store:ctx.TCGStore,drafts};}
const key='tcg-v21-profiles',notice='mesWarn:v21:Alice:foo',profile=n=>JSON.stringify({Alice:{wins:n}});
test('recover a committed write with lost response without adding another revision',async()=>{const server=backend(),a=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));server.loseNext();assert.equal(await a.account.flush(),false);assert.equal(await a.account.flush(),true);assert.equal(server.revision,1);assert.equal(server.writes[0].saveId,server.writes[1].saveId);assert.equal(a.drafts.size,0);});
test('recover an unsent draft after reload without exposing it to another account',async()=>{const server=backend(),a=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));const b=client(server,a.drafts);await b.account.login('Bob','pass');assert.equal(b.store.getItem(key),null);await b.account.login('Alice','pass');assert.equal(b.store.getItem(key),profile(1));assert.equal(await b.account.flush(),true);assert.equal(server.values[key],profile(1));});
test('recover after response loss with newer local edits pending',async()=>{const server=backend(),a=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();a.store.setItem(key,profile(2));const b=client(server,a.drafts);await b.account.login('Alice','pass');assert.equal(b.store.getItem(key),profile(2));assert.equal(await b.account.flush(),true);assert.equal(server.revision,2);assert.equal(server.values[key],profile(2));});
test('merge disjoint profile keys without dropping a concurrent statistic',async()=>{const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');a.store.setItem(key,profile(1));b.store.setItem(notice,'true');await a.account.flush();assert.equal(await b.account.flush(),true);assert.equal(server.values[key],profile(1));assert.equal(server.values[notice],'true');});

const data=p=>JSON.stringify({Alice:p});
const getProfile=server=>JSON.parse(server.values[key]||'{}').Alice;
test('same counter increments on separate devices are additive even for identical snapshots',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,profile(1));b.store.setItem(key,profile(1));assert.equal(await a.account.flush(),true);assert.equal(await b.account.flush(),true);
 assert.equal(getProfile(server).wins,2);assert.equal(server.revision,2);
});
test('independent nested profile fields merge and monotonic deltas add from the common base',async()=>{
 const server=backend(),a=client(server),b=client(server);
 await a.account.login('Alice','pass');a.store.setItem(key,data({wins:10,losses:4,results:{mes:{deck:{easy:{wins:2}}}}}));await a.account.flush();
 await b.account.login('Alice','pass');a.store.setItem(key,data({wins:11,losses:5,results:{mes:{deck:{easy:{wins:2},pro:{wins:1}}}}}));b.store.setItem(key,data({wins:12,losses:4,results:{mes:{deck:{easy:{wins:3}}}}}));
 await a.account.flush();assert.equal(await b.account.flush(),true);assert.deepEqual(getProfile(server),{wins:13,losses:5,results:{mes:{deck:{easy:{wins:3},pro:{wins:1}}}}});
});
test('conflicting settings stay in the draft; resolution preserves independent local counters',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);
 await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,data({setting:'remote',wins:1}));b.store.setItem(key,data({setting:'local',losses:1}));await a.account.flush();
 assert.equal(await b.account.flush(),false);assert.equal(b.account.conflict,true);assert.match(b.account.draft(),/local/);
 assert.equal(await b.account.retry(),true);assert.deepEqual(getProfile(server),{setting:'remote',wins:1,losses:1});assert.equal(b.drafts.size,0);
});
test('a historical receipt acknowledges a lost response after intervening writes and preserves newer pending changes',async()=>{
 const server=backend(),a=client(server),b=client(server);
 await a.account.login('Alice','pass');a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();
 a.store.setItem(key,profile(2));await b.account.login('Alice','pass');b.store.setItem(key,data({wins:2,losses:1}));await b.account.flush();
 const recovered=client(server,a.drafts);await recovered.account.login('Alice','pass');assert.equal(await recovered.account.flush(),true);
 assert.deepEqual(getProfile(server),{wins:3,losses:1});assert.equal(server.revision,3);assert.equal(recovered.drafts.size,0);
});
test('historical acknowledgement with no pending change refreshes the latest profile',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();
 await b.account.login('Alice','pass');b.store.setItem(key,profile(2));await b.account.flush();
 assert.equal(await a.account.flush(),true);assert.equal(a.store.getItem(key),profile(2));assert.equal(server.revision,2);
});
test('unknown write with an expired receipt is not automatically rebased',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();
 await b.account.login('Alice','pass');b.store.setItem(notice,'true');await b.account.flush();server.forgetReceipts();
 assert.equal(await a.account.flush(),false);assert.equal(server.revision,2);assert.equal(a.drafts.size,1);
});
test('an administrative reset followed by a normal save cannot resurrect stale draft fields',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));await a.account.flush();a.store.setItem(key,profile(2));
 server.reset();await b.account.login('Alice','pass');b.store.setItem(notice,'true');await b.account.flush();
 assert.equal(await a.account.flush(),false);assert.equal(server.values[key],undefined);assert.equal(server.values[notice],'true');
});
test('simultaneous catch discoveries preserve both counts and unique first-discovery order',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,data({fangs:{a:{count:1,first:1}},fangSequence:1}));b.store.setItem(key,data({fangs:{b:{count:1,first:1}},fangSequence:1}));
 await a.account.flush();assert.equal(await b.account.flush(),true);assert.deepEqual(getProfile(server),{fangs:{a:{count:1,first:1},b:{count:1,first:2}},fangSequence:2});
});
test('a conflict stays unresolved across reload until the user confirms',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,data({setting:'a'}));b.store.setItem(key,data({setting:'b'}));await a.account.flush();await b.account.flush();
 const c=client(server,b.drafts);await c.account.login('Alice','pass');assert.equal(c.account.conflict,true);assert.equal(await c.account.flush(),false);assert.equal(await c.account.retry(),false);assert.match(c.account.draft(),/setting/);
});
test('several edits and flush calls during an in-flight save serialize the next snapshot',async()=>{
 const server=backend();let release,startedResolve;const started=new Promise(r=>startedResolve=r);
 const request=server.request.bind(server);let delay=true;
 server.request=async function(route,o){if(delay&&route==='profile'&&o.method==='PUT'){delay=false;startedResolve();await new Promise(r=>release=r);}return request(route,o);};
 const a=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));const first=a.account.flush();await started;
 a.store.setItem(key,profile(2));const second=a.account.flush();a.store.setItem(key,profile(3));const third=a.account.flush();release();
 assert.deepEqual(await Promise.all([first,second,third]),[true,true,true]);assert.equal(server.revision,2);assert.equal(server.values[key],profile(3));assert.equal(server.writes.length,2);
});
test('conflicting counter decrements are never treated as additive increments',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(10));await a.account.flush();await b.account.login('Alice','pass');
 a.store.setItem(key,profile(5));b.store.setItem(key,profile(11));await a.account.flush();assert.equal(await b.account.flush(),false);assert.equal(server.values[key],profile(5));assert.equal(b.account.conflict,true);
});

test('game totals and matching discoveries are additive; numeric lesson completions merge',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,data({games:1,wins:1,variants:{short:{games:1,wins:1}},fangs:{a:{count:1,first:1}},fangSequence:1,mesTutorial:[1]}));
 b.store.setItem(key,data({games:1,wins:1,variants:{short:{games:1,wins:1}},fangs:{a:{count:1,first:1}},fangSequence:1,mesTutorial:[2]}));
 await a.account.flush();assert.equal(await b.account.flush(),true);
 assert.deepEqual(getProfile(server),{fangs:{a:{count:2,first:1}},fangSequence:1,games:2,wins:2,variants:{short:{games:2,wins:2}},mesTutorial:[1,2]});
});
test('changed discovery ordering cannot be silently merged',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');a.store.setItem(key,data({fangs:{a:{count:1,first:1}},fangSequence:1}));await a.account.flush();await b.account.login('Alice','pass');
 a.store.setItem(key,data({fangs:{a:{count:2,first:1}},fangSequence:1}));b.store.setItem(key,data({fangs:{a:{count:2,first:2}},fangSequence:2}));
 await a.account.flush();assert.equal(await b.account.flush(),false);assert.equal(b.account.conflict,true);
});
