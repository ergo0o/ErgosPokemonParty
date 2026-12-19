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
   if(r){if(r.revision===b.revision+1&&JSON.stringify(r.values)===JSON.stringify(b.values))return {revision:r.revision,currentRevision:revision,adminRevision:r.adminRevision};throw error(409);}
   if(b.revision!==revision)throw error(409);
   revision++;if(b.recovery)adminRevision=revision;values=b.values;lastSaveId=b.saveId;if(b.saveId)receipts.set(b.saveId,{revision,values:clone(values),adminRevision});
   if(lose){lose=false;throw error(0);}return {revision,adminRevision};
  }throw Error(route);
 },get values(){return values},get revision(){return revision}};
}
function client(server,drafts=new Map(),confirm=()=>false,durable=new Map(),options={}){
 const callbacks=new Map(),timers=new Map(),navigator={onLine:true};let next=0;
 const storage=map=>({get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(options.fail?.(map,k,v))throw Error('QuotaExceededError');map.set(k,v);},removeItem:k=>map.delete(k)});
 const ctx=vm.createContext({crypto:{randomUUID},sessionStorage:storage(drafts),localStorage:storage(durable),document:{getElementById:()=>null},navigator,location:{protocol:'https:'},setTimeout:(f,delay)=>{timers.set(++next,{f,delay});return next},clearTimeout:i=>timers.delete(i),addEventListener:(n,f)=>callbacks.set(n,f),confirm,TCGTransport:{request:server.request.bind(server)}});
 if(options.blockStorage)Object.defineProperty(ctx,'localStorage',{get(){throw Error('SecurityError')}});ctx.window=ctx;vm.runInContext(source,ctx);return {account:ctx.TCGAccount,store:ctx.TCGStore,drafts,durable,callbacks,timers,navigator};
}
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
 assert.equal(await a.account.flush(),true);
 assert.deepEqual(getProfile(server),{wins:3,losses:1});assert.equal(server.revision,3);assert.equal(a.drafts.size,0);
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

test('exported pending snapshot imports once and repeated import acknowledges its receipt',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);
 await a.account.login('Alice','pass');a.store.setItem(key,profile(1));const raw=a.account.draft();
 await b.account.login('Alice','pass');assert.equal(await b.account.importDraft(raw),true);
 assert.equal(server.revision,1);assert.equal(server.values[key],profile(1));
 assert.equal(await b.account.importDraft(raw),true);assert.equal(server.revision,1);
 assert.equal(await a.account.flush(),true);assert.equal(server.revision,1);
});
test('foreign or malformed imports fail before any writes and preserve the current profile',async()=>{
 const server=backend(),a=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 const base={version:2,account:'Alice',revision:0,adminRevision:0,base:{},values:{[key]:profile(1)},snapshotId:randomUUID()};
 for(const draft of [{...base,account:'Bob'},{...base,values:{[key]:JSON.stringify({Bob:{wins:1}})}},{...base,values:{[key]:JSON.stringify({Alice:{wins:'bad'}})}},{...base,values:{[key]:'{"Alice":{"__proto__":{"bad":true}}}'}},{...base,values:{'party-session-change:v1':'bad'}},{...base,base:{[key]:profile(2)}},{...base,revision:-1},{...base,snapshotId:'bad'}]){
  await assert.rejects(a.account.importDraft(JSON.stringify(draft)));assert.equal(server.writes.length,0);assert.equal(a.store.getItem(key),null);
 }
 await assert.rejects(a.account.importDraft('not json'));assert.equal(server.writes.length,0);
});
test('imports do not discard a separate unsaved local draft or write without confirmation',async()=>{
 const server=backend(),a=client(server),b=client(server);await a.account.login('Alice','pass');await b.account.login('Alice','pass');
 a.store.setItem(key,profile(1));const raw=a.account.draft();assert.equal(await b.account.importDraft(raw),false);
 b.store.setItem(key,profile(2));await assert.rejects(b.account.importDraft(raw),/aktuellen lokalen Entwurf/);assert.equal(b.store.getItem(key),profile(2));assert.equal(server.writes.length,0);
});
test('full browser-session loss leaves a separate durable account-scoped recovery copy',async()=>{
 const server=backend(),durable=new Map(),a=client(server,new Map(),()=>false,durable);
 await a.account.login('Alice','pass');a.store.setItem(key,profile(1));const savedKey=[...durable.keys()].find(k=>k.startsWith('party-profile-recovery'));
 assert.ok(savedKey);
 const b=client(server,new Map(),()=>true,durable);assert.equal(b.store.getItem(savedKey),null);
 await b.account.login('Bob','pass');assert.equal(b.account.recoveryList().length,0);assert.equal(b.store.getItem(savedKey),null);
 await b.account.login('Alice','pass');const rows=b.account.recoveryList();assert.equal(rows.length,1);
 assert.equal(await b.account.recoverLocal(rows[0].id),true);assert.equal(server.values[key],profile(1));assert.equal(durable.has(savedKey),false);
});
test('two tabs write separate durable snapshots and one save cannot erase the other',async()=>{
 const server=backend(),durable=new Map(),a=client(server,new Map(),()=>true,durable),b=client(server,new Map(),()=>true,durable);
 await a.account.login('Alice','pass');await b.account.login('Alice','pass');a.store.setItem(key,profile(1));b.store.setItem(key,profile(2));
 assert.equal([...durable.keys()].filter(k=>k.startsWith('party-profile-recovery')).length,2);
 await a.account.flush();assert.equal([...durable.keys()].filter(k=>k.startsWith('party-profile-recovery')).length,1);
 assert.equal(await b.account.flush(),true);assert.equal(server.values[key],profile(3));
});
test('an older saved receipt plus pending tail imports exactly once',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();a.store.setItem(key,profile(2));const raw=a.account.draft();
 await b.account.login('Alice','pass');assert.equal(await b.account.importDraft(raw),true);assert.equal(server.revision,2);assert.equal(server.values[key],profile(2));
 assert.equal(await b.account.importDraft(raw),true);assert.equal(server.revision,2);
 assert.equal(await a.account.flush(),true);assert.equal(server.revision,2);
});
test('recovery barrier prevents the source tab from adding an already imported prefix again',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 a.store.setItem(key,profile(1));const raw=a.account.draft();a.store.setItem(key,profile(2));
 await b.account.login('Alice','pass');assert.equal(await b.account.importDraft(raw),true);
 assert.equal(await a.account.flush(),false);assert.equal(server.values[key],profile(1));assert.equal(a.account.conflict,true);
});
test('historical replay uses the original barrier rather than blessing an overlapping newer snapshot',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 a.store.setItem(key,profile(1));server.loseNext();await a.account.flush();a.store.setItem(key,profile(2));const raw=a.account.draft();a.store.setItem(key,profile(3));
 await b.account.login('Alice','pass');assert.equal(await b.account.importDraft(raw),true);
 assert.equal(await a.account.flush(),false);assert.equal(server.values[key],profile(2));
});
test('stale import after receipt eviction or administrative reset never resurrects progress',async()=>{
 const server=backend(),a=client(server),b=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 a.store.setItem(key,profile(1));const raw=a.account.draft();await a.account.flush();server.reset();server.forgetReceipts();
 await b.account.login('Alice','pass');assert.equal(await b.account.importDraft(raw),false);assert.equal(server.values[key],undefined);assert.equal(b.account.conflict,true);
});
test('a late login after cross-tab session invalidation does not install the stale identity',async()=>{
 const server=backend();let release;const request=server.request.bind(server);server.request=async function(route,o){if(route==='login'){await new Promise(r=>release=r);}return request(route,o);};
 const a=client(server);const login=a.account.login('Alice','pass');a.callbacks.get('storage')({key:'party-session-change:v1',newValue:'other-tab'});release();
 await assert.rejects(login,/Sitzung wurde/);assert.equal(a.account.online,false);assert.equal(a.store.getItem(key),null);
});

test('offline sessions retain unsent data without requests and resume on reconnect',async()=>{
 const server=backend(),a=client(server);await a.account.login('Alice','pass');a.navigator.onLine=false;a.store.setItem(key,profile(1));
 assert.equal(await a.account.flush(),false);assert.equal(server.writes.length,0);assert.ok(a.durable.size>=2);
 a.navigator.onLine=true;a.callbacks.get('online')();await new Promise(r=>setImmediate(r));assert.equal(server.values[key],profile(1));
});
test('temporary server failure schedules bounded retry and account switch cancels it',async()=>{
 const server=backend();const request=server.request.bind(server);let attempts=0;
 server.request=async (r,o)=>{if(r==='profile'&&o.method==='PUT'&&++attempts<=2)throw error(503);return request(r,o);};
 const a=client(server);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));assert.equal(await a.account.flush(),false);
 let retry=[...a.timers.values()].find(v=>v.delay===2000);assert.ok(retry);retry.f();await new Promise(r=>setImmediate(r));
 retry=[...a.timers.values()].find(v=>v.delay===4000);assert.ok(retry);
 await a.account.login('Bob','pass');retry.f();await new Promise(r=>setImmediate(r));assert.equal(attempts,2);assert.equal(a.account.name,'Bob');
});
test('duplicating an older session cannot delete a newer draft belonging to the original tab',async()=>{
 const server=backend(),durable=new Map(),a=client(server,new Map(),()=>true,durable);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));
 const cloned=new Map(a.drafts);a.store.setItem(key,profile(2));
 const sourceKey=[...durable.keys()].find(k=>k.startsWith('party-profile-recovery'));
 const b=client(server,cloned,()=>true,durable);await b.account.login('Alice','pass');assert.equal(await b.account.flush(),true);
 assert.ok(durable.has(sourceKey));assert.equal(JSON.parse(durable.get(sourceKey)).values[key],profile(2));assert.equal(await a.account.flush(),false);assert.equal(server.values[key],profile(1));
});
test('a restored older cloned snapshot cannot add progress already saved by its original tab',async()=>{
 const server=backend(),durable=new Map(),a=client(server,new Map(),()=>true,durable);await a.account.login('Alice','pass');a.store.setItem(key,profile(1));
 const cloned=new Map(a.drafts);a.store.setItem(key,profile(2));await a.account.flush();
 const b=client(server,cloned,()=>true,durable);await b.account.login('Alice','pass');assert.equal(await b.account.flush(),false);assert.equal(server.values[key],profile(2));
});
test('an import awaiting server verification is cancelled when the account changes',async()=>{
 const server=backend();const request=server.request.bind(server);let release,started;const waiting=new Promise(r=>started=r);
 server.request=async(r,o)=>{if(r==='profile'&&o.method==='GET'){started();await new Promise(res=>release=res);}return request(r,o);};
 const a=client(server),b=client(server,new Map(),()=>true);await a.account.login('Alice','pass');await b.account.login('Alice','pass');a.store.setItem(key,profile(1));const raw=a.account.draft();
 const importing=b.account.importDraft(raw);await waiting;await b.account.login('Bob','pass');release();
 await assert.rejects(importing,/Konto gewechselt/);assert.equal(b.account.name,'Bob');assert.equal(b.store.getItem(key),null);assert.equal(server.writes.length,0);
});
test('deleting a listed recovery record refuses a newer version written by another tab',async()=>{
 const server=backend(),durable=new Map(),a=client(server,new Map(),()=>true,durable),b=client(server,new Map(),()=>true,durable);
 await a.account.login('Alice','pass');await b.account.login('Alice','pass');a.store.setItem(key,profile(1));
 const row=b.account.recoveryList()[0];a.store.setItem(key,profile(2));
 assert.throws(()=>b.account.discardRecovery(row.id,row),/aktualisiert/);assert.equal(b.account.recoveryList().length,1);
});

test('damaged local records are deletable, never recovered, and never disclose foreign records',async()=>{
 const server=backend(),durable=new Map(),drafts=new Map(),a=client(server,drafts,()=>true,durable);
 const alice='party-profile-recovery:v2:Alice:'+randomUUID(),bob='party-profile-recovery:v2:Bob:'+randomUUID();
 durable.set(alice,'broken');durable.set(bob,'private');drafts.set('party-profile-draft:v1:Alice','not json');
 await a.account.login('Alice','pass');
 const rows=a.account.recoveryList();assert.equal(rows.length,2);assert.ok(rows.every(r=>r.invalid));
 assert.equal(a.store.getItem(alice),null);assert.equal(a.store.getItem('party-session-change:v1'),null);
 await assert.rejects(a.account.recoverLocal(rows.find(r=>r.id!=='session').id));assert.equal(server.writes.length,0);
 assert.equal(a.account.discardAllRecovery(),2);assert.equal(durable.has(alice),false);assert.equal(durable.get(bob),'private');assert.equal(drafts.size,0);
});
test('quota errors retain older snapshots and current in-memory progress for export',async()=>{
 const server=backend(),durable=new Map(),drafts=new Map();let full=false;
 const a=client(server,drafts,()=>true,durable,{fail:(map,k)=>full&&k.startsWith('party-profile-')});
 await a.account.login('Alice','pass');a.store.setItem(key,profile(1));
 const slot=[...durable.keys()].find(k=>k.startsWith('party-profile-recovery'));const raw=durable.get(slot);
 full=true;a.navigator.onLine=false;a.store.setItem(key,profile(2));assert.equal(await a.account.flush(),false);
 assert.equal(a.account.storageWarning,true);assert.equal(durable.get(slot),raw);assert.equal(JSON.parse(a.account.draft()).values[key],profile(2));
 full=false;a.navigator.onLine=true;assert.equal(await a.account.flush(),true);assert.equal(server.values[key],profile(2));assert.equal(durable.has(slot),false);
});
test('unavailable localStorage never blocks guest startup or authenticated saves',async()=>{
 const server=backend(),a=client(server,new Map(),()=>true,new Map(),{blockStorage:true});
 a.store.setItem(key,'guest');assert.equal(a.store.getItem(key),'guest');await a.account.login('Alice','pass');assert.equal(a.store.getItem(key),null);
 a.store.setItem(key,profile(1));assert.equal(a.account.storageWarning,true);assert.equal(await a.account.flush(),true);assert.equal(server.values[key],profile(1));
});
test('bulk removal preserves the active slot, foreign accounts and records changed during confirmation',async()=>{
 const server=backend(),durable=new Map(),older='party-profile-recovery:v2:Alice:'+randomUUID(),other='party-profile-recovery:v2:Bob:'+randomUUID();
 durable.set(older,'old');durable.set(other,'foreign');
 const a=client(server,new Map(),()=>{durable.set(older,'new');return true},durable);
 await a.account.login('Alice','pass');a.store.setItem(key,profile(1));assert.equal(a.account.discardAllRecovery(),0);
 assert.equal(durable.get(older),'new');assert.equal(durable.get(other),'foreign');assert.equal([...durable.keys()].filter(k=>k.startsWith('party-profile-recovery:v2:Alice:')).length,2);
});
test('malformed recovery metadata is rejected and UTF-8 limits apply before transmission',async()=>{
 const server=backend(),a=client(server,new Map(),()=>true);await a.account.login('Alice','pass');
 const d={version:2,account:'Alice',revision:0,base:{},values:{[key]:profile(1)},snapshotId:randomUUID()};
 for(const patch of [{storageId:'bad'},{conflict:true},{conflictPaths:[{}]},{updated:-1},{operation:{id:randomUUID(),values:{},uncertain:'yes'}},{values:{[notice]:'界'.repeat(90000)}}]){
  await assert.rejects(a.account.importDraft(JSON.stringify({...d,...patch})));
 }assert.equal(server.writes.length,0);
});

test('a corrupted session baseline is never auto-saved even at the same revision',async()=>{
 const server=backend(),drafts=new Map(),a=client(server,drafts,()=>true);
 drafts.set('party-profile-draft:v1:Alice',JSON.stringify({version:2,account:'Alice',revision:0,base:{[key]:profile(9)},values:{[key]:profile(10)},snapshotId:randomUUID()}));
 await a.account.login('Alice','pass');assert.equal(a.account.conflict,true);assert.equal(await a.account.flush(),false);assert.equal(server.writes.length,0);
});
test('stale callbacks cannot write another account’s profile into the browser draft',async()=>{
 const server=backend(),a=client(server);await a.account.login('Alice','pass');
 a.store.setItem(key,JSON.stringify({Alice:{wins:1},Bob:{wins:99}}));a.store.setItem(key,'broken');
 assert.equal(a.account.draft(),null);assert.equal(a.store.getItem(key),null);assert.equal(server.writes.length,0);
});
