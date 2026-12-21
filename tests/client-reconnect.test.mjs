import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../site/src/'+name,import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function context(extra={}){
  const listeners={};
  const ctx=vm.createContext({AbortController,setTimeout,clearTimeout,console,location:{protocol:'https:'},document:{hidden:false,getElementById(){return null},addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},addEventListener(name,fn){listeners[name]=fn},...extra});
  ctx.window=ctx;
  return {ctx,listeners,load(name){vm.runInContext(source(name),ctx,{filename:name})}};
}
test('transport aborts stalled fetches and reports HTTP errors without replaying writes',async()=>{
  let calls=0, last;
  const x=context({fetch:async(url,options)=>{calls++;last=options;return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));}});
  x.load('party-transport.js');
  await assert.rejects(x.ctx.TCGTransport.request('lobby/ready',{method:'POST',body:{ready:true},account:'Alice',timeout:10}),e=>e.status===0&&/Zeitüberschreitung/.test(e.message));
  assert.equal(calls,1);assert.equal(last.headers['X-Party-Account'],'Alice');assert.equal(last.signal.aborted,true);
  x.ctx.fetch=async()=>({ok:false,status:401,json:async()=>({error:'Bitte erneut anmelden.'})});
  await assert.rejects(x.ctx.TCGTransport.request('lobby/current'),e=>e.status===401);
  x.ctx.fetch=async()=>({ok:true,status:200,json:async()=>({lobby:null})});
  assert.equal((await x.ctx.TCGTransport.request('lobby/current')).lobby,null);
});

test('late profile save cannot overwrite revision or data of a newly signed-in account',async()=>{
  let resolveOld;const writes=[];
  const x=context({TCGTransport:{async request(route,options){
    if(route==='login')return {identity:{username:options.body.username,role:'player'},values:{},revision:options.body.username==='Alice'?4:7};
    if(route==='profile'&&options.method==='PUT'){
      writes.push(options);
      if(options.account==='Alice')return new Promise(resolve=>resolveOld=resolve);
      return {revision:8};
    }
    throw Error(route);
  }}});
  x.load('accounts.js');
  await x.ctx.TCGAccount.login('Alice','test');
  x.ctx.TCGStore.setItem('tcg-v21-profiles',JSON.stringify({Alice:{wins:1}}));
  const saving=x.ctx.TCGAccount.flush();await tick();
  assert.equal(writes[0].account,'Alice');
  await x.ctx.TCGAccount.login('Bob','test');
  resolveOld({revision:99});await saving;
  x.ctx.TCGStore.setItem('tcg-v21-profiles',JSON.stringify({Bob:{wins:2}}));
  assert.equal(await x.ctx.TCGAccount.flush(),true);
  assert.equal(writes[1].account,'Bob');assert.equal(writes[1].body.revision,7);
  assert.equal(writes[1].body.values['tcg-v21-profiles'],JSON.stringify({Bob:{wins:2}}));
});
test('online event reconnects and a missing match returns to lobby discovery instead of polling the missing match',async()=>{
  const status={textContent:''},area={textContent:'',children:[]};
  const host={isConnected:true,innerHTML:'',querySelector(selector){return selector==='#lobbyBody'?area:status}};
  let mode='first',renders=[],calls=[];
  const x=context({escapeStat:s=>String(s),TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m){renders.push(m.id)},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,options){
    calls.push(route);assert.equal(options.account,'Alice');
    if(route==='lobby/current')return {lobby:{code:'lobby-'+mode,matchStarted:true},open:[],running:[],requests:[]};
    if(route==='match/current'){
      if(mode==='missing'){mode='second';throw Object.assign(Error('Keine aktive Lobby.'),{status:404});}
      return {match:{mode:'catch',id:mode,phase:'active'}};
    }
    throw Error(route);
  }}});
  x.load('lobby.js');
  x.ctx.TCGLobby.open(host);await tick();await tick();
  assert.deepEqual(renders,['first']);
  mode='missing';x.listeners.online();await tick();await tick();
  assert.deepEqual(renders,['first','second']);
  assert.deepEqual(calls,['lobby/current','match/current','match/current','lobby/current','match/current']);
  x.ctx.TCGLobby.stop();
});
test('expired lobby session stops automatic polling rather than issuing more requests',async()=>{
  const status={textContent:''},area={textContent:'',children:[]};
  const host={isConnected:true,innerHTML:'',querySelector(selector){return selector==='#lobbyBody'?area:status}};
  let calls=0;
  const x=context({escapeStat:s=>String(s),TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(){calls++;throw Object.assign(Error('Bitte erneut anmelden.'),{status:401})}}});
  x.load('lobby.js');
  x.ctx.TCGLobby.open(host);await tick();
  assert.match(area.textContent,/erneut an/);assert.equal(calls,1);
  x.listeners.online();await tick();assert.equal(calls,1);
  x.ctx.TCGLobby.stop();
});

test('simultaneous login and registration are serialized by rejecting the second attempt',async()=>{
  let resolveLogin,calls=0;
  const x=context({TCGTransport:{async request(){calls++;return new Promise(resolve=>resolveLogin=resolve)}}});
  x.load('accounts.js');
  const first=x.ctx.TCGAccount.login('Alice','test');
  await assert.rejects(x.ctx.TCGAccount.register('Bob','test','invite'),/Anmeldung läuft/);
  assert.equal(calls,1);resolveLogin({identity:{username:'Alice',role:'player'},values:{},revision:0});await first;
  assert.equal(x.ctx.TCGAccount.name,'Alice');
});


test('another tab changing session clears the old account and does not write to guest storage',async()=>{
  const persisted=new Map(),events=[];
  const x=context({Event,localStorage:{getItem:k=>persisted.get(k),setItem:(k,v)=>persisted.set(k,v)},TCGTransport:{async request(route,options){
    if(route==='login')return {identity:{username:options.body.username,role:'player'},values:{'tcg-v21-profiles':'private'},revision:2};
    throw Error(route);
  }},dispatchEvent:e=>events.push(e.type)});
  x.load('accounts.js');await x.ctx.TCGAccount.login('Alice','pass');
  const marker=persisted.get('party-session-change:v1');
  assert.ok(marker);assert.equal(x.ctx.TCGStore.getItem('tcg-v21-profiles'),'private');
  x.listeners.storage?.({key:'party-session-change:v1',newValue:'next'});
  assert.equal(x.ctx.TCGAccount.online,false);assert.equal(x.ctx.TCGStore.getItem('tcg-v21-profiles'),null);
  assert.ok(events.includes('party-session-invalidated'));
  x.ctx.TCGStore.setItem('tcg-v21-profiles','stale private');
  assert.equal(persisted.has('tcg-v21-profiles'),false);
  await x.ctx.TCGAccount.login('Bob','pass');
  assert.equal(x.ctx.TCGAccount.name,'Bob');
});

test('expired session invalidates current account but late 401 cannot invalidate a newer login',async()=>{
  let resolveOld;
  const x=context({Event,dispatchEvent(){},fetch:async(url,options)=>{
    if(url.endsWith('/login')){const b=JSON.parse(options.body);return {ok:true,status:200,json:async()=>({identity:{username:b.username,role:'player'},values:{},revision:0})};}
    if(url.endsWith('/results/recent'))return new Promise(resolve=>resolveOld=resolve);
    return {ok:false,status:401,json:async()=>({error:'Bitte erneut anmelden.'})};
  }});
  x.load('party-transport.js');x.load('accounts.js');await x.ctx.TCGAccount.login('Alice','pass');
  const old=x.ctx.TCGTransport.request('results/recent',{account:'Alice'});
  await x.ctx.TCGAccount.login('Alice','pass');
  resolveOld({ok:false,status:401,json:async()=>({error:'expired'})});
  await assert.rejects(old,e=>e.status===401);
  assert.equal(x.ctx.TCGAccount.online,true);
  await assert.rejects(x.ctx.TCGTransport.request('lobby/current',{account:'Alice'}),e=>e.status===401);
  assert.equal(x.ctx.TCGAccount.online,false);
});

test('reconnect sends the current match identity and ignores callbacks belonging to the previous match',async()=>{
 const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector(s){return s==='#lobbyBody'?area:status}};
 let phase='one',firstAction,lastAction,posts=[];
 const x=context({escapeStat:String,TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m,action){firstAction??=action;lastAction=action;},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,o){
   if(route==='lobby/current')return {lobby:{code:'code-'+phase,matchStarted:true,revision:3},open:[],running:[],requests:[]};
   if(route==='match/current'){if(phase==='missing'){phase='two';throw Object.assign(Error('missing'),{status:404});}return {match:{id:phase,revision:0,mode:'catch',phase:'active'}};}
   posts.push(o.body);return {match:{id:phase,revision:1,mode:'catch',phase:'active'}};
 }}});
 x.load('lobby.js');x.ctx.TCGLobby.open(host);await tick();await tick();
 phase='missing';x.listeners.online();await tick();await tick();
 await firstAction('forfeit',{revision:0});assert.equal(posts.length,0);
 await lastAction('forfeit',{revision:0});assert.equal(posts.length,1);
 assert.equal(posts[0].gameId,'two');assert.equal(posts[0].lobbyCode,'code-two');
 x.ctx.TCGLobby.stop();
});

test('stale offline callbacks and timed-out responses cannot send or retry a previous account request',async()=>{
 let rejectOld,calls=0;
 const account={online:true,name:'Alice',generation:1,invalidateSession(){throw Error('must not invalidate new account');}};
 const x=context({TCGAccount:account,fetch:async()=>{calls++;return new Promise((_,reject)=>rejectOld=reject);}});
 x.load('party-transport.js');
 const old=x.ctx.TCGTransport.request('lobby/current',{account:'Alice'});
 account.name='Bob';account.generation++;
 rejectOld(Error('network lost'));
 await assert.rejects(old,e=>e.status===401);
 await assert.rejects(x.ctx.TCGTransport.request('lobby/ready',{method:'POST',body:{ready:true},account:'Alice'}),e=>e.status===401);
 assert.equal(calls,1);
 account.online=false;
 await assert.rejects(x.ctx.TCGTransport.request('lobby/current',{account:'Bob'}),e=>e.status===401);
 assert.equal(calls,1);
});

test('reconnect while a write is in flight queues exactly one read and never retries the write',async()=>{
 const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector(s){return s==='#lobbyBody'?area:status}};
 let action,finish,calls=[];
 const x=context({escapeStat:String,TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m,fn){action=fn},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,o){
  calls.push(route);if(route==='lobby/current')return {lobby:{code:'lobby',matchStarted:true},open:[],running:[],requests:[]};
  if(route==='match/current')return {match:{id:'one',mode:'catch',phase:'active',revision:1}};
  return new Promise((resolve,reject)=>finish=reject);
 }}});
 x.load('lobby.js');x.ctx.TCGLobby.open(host);await tick();await tick();
 const writing=action('play',{revision:1});await tick();
 x.listeners.online();x.listeners.online();x.listeners.online();
 finish(Object.assign(Error('Verbindung unterbrochen'),{status:0}));await writing;await tick();await tick();
 assert.deepEqual(calls,['lobby/current','match/current','match/play','match/current']);
 x.ctx.TCGLobby.stop();
});

test('30 consecutive server-side match disappearances refresh the directory immediately and reject stale device callbacks',async()=>{
 const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector(s){return s==='#lobbyBody'?area:status}};
 let id=0,missing=false,action,reads=0,writes=0;
 const x=context({escapeStat:String,TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m,fn){action=fn},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route){
  if(route==='lobby/current'){reads++;return {lobby:{code:'code-'+id,matchStarted:true},open:[],running:[],requests:[]};}
  if(route==='match/current'){if(missing){missing=false;id++;return {match:null};}return {match:{id:String(id),mode:'catch',phase:'active',revision:0}};}
  writes++;throw Error('unexpected write');
 }}});
 x.load('lobby.js');x.ctx.TCGLobby.open(host);
 try{
  await tick();await tick();
  for(let i=0;i<30;i++){
   const stale=action;missing=true;x.listeners.online();await tick();await tick();
   assert.equal(reads,i+2);assert.notEqual(action,stale);await stale('play',{revision:0});assert.equal(writes,0);
  }
 }finally{x.ctx.TCGLobby.stop();}
});

test('two independent sessions handle disappearing initial matches with one immediate retry and bounded polling',async()=>{
 function device(account){
  const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector(s){return s==='#lobbyBody'?area:status}};
  let available=false,lookup=0,reads=0,renders=0,posts=0;const timers=new Map();let id=0;
  const x=context({setTimeout(fn,delay){timers.set(++id,{fn,delay});return id;},clearTimeout(i){timers.delete(i);},escapeStat:String,TCGAccount:{online:true,testing:false,name:account},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m){assert.equal(m.id,account);renders++;},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,o){
   assert.equal(o.account,account);
   if(route==='lobby/current'){reads++;return {lobby:{code:account,matchStarted:true},open:[],running:[],requests:[]};}
   if(route==='match/current'){lookup++;if(available)return {match:{id:account,mode:'catch',phase:'active',revision:0}};if(lookup%2===0)throw Object.assign(Error('missing'),{status:404});return {match:null};}
   posts++;throw Error('unexpected write');
  }}});
  x.load('lobby.js');x.ctx.TCGLobby.open(host);
  return {x,area,timers,stats:()=>({reads,lookup,renders,posts}),restore:()=>{available=true;x.listeners.online();}};
 }
 const a=device('Alice'),b=device('Bob');
 try{
  await tick();await tick();
  for(const d of [a,b]){assert.deepEqual(d.stats(),{reads:2,lookup:2,renders:0,posts:0});assert.equal(d.timers.size,1);assert.match(d.area.textContent,/nicht mehr verfügbar/);}
  a.restore();await tick();await tick();
  assert.deepEqual(a.stats(),{reads:3,lookup:3,renders:1,posts:0});
  assert.equal(b.stats().renders,0);
  b.restore();await tick();await tick();
  assert.deepEqual(b.stats(),{reads:3,lookup:3,renders:1,posts:0});
 }finally{a.x.ctx.TCGLobby.stop();b.x.ctx.TCGLobby.stop();}
});

test('two independent devices discard stale actions in the same match across 60 revision changes',async()=>{
 let revision=0,writes=0,reads=0;
 function device(account){
  const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector:s=>s==='#lobbyBody'?area:status};
  let send;
  const x=context({escapeStat:String,TCGAccount:{online:true,testing:false,name:account},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m,fn){send=fn;},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,o){
   assert.equal(o.account,account);
   if(route==='lobby/current')return {lobby:{code:'same',matchStarted:true},open:[],running:[],requests:[]};
   if(route==='match/current')reads++;
   else{writes++;assert.equal(o.body.revision,revision);revision++;}
   return {match:{id:'same',mode:'catch',phase:'active',revision}};
  }}});
  x.load('lobby.js');x.ctx.TCGLobby.open(host);return {x,send:(...args)=>send(...args)};
 }
 const a=device('Alice'),b=device('Bob');
 try{
  await tick();await tick();
  for(let i=0;i<60;i++){
   const old=revision;await a.send('play',{revision:old});
   b.x.listeners.online();await tick();await tick();
   const before=reads;await b.send('play',{revision:old});await tick();await tick();
   assert.equal(writes,i+1);assert.equal(reads,before+1);
  }
 }finally{a.x.ctx.TCGLobby.stop();b.x.ctx.TCGLobby.stop();}
});

test('stale same-match responses after reconnect cannot rewind the lobby revision or reject a valid subsequent action',async()=>{
 const status={textContent:''},area={textContent:'',children:[]},host={isConnected:true,innerHTML:'',querySelector:s=>s==='#lobbyBody'?area:status};
 let revision=5,send,writes=0,reads=0;const rendered=[];
 const x=context({escapeStat:String,TCGAccount:{online:true,testing:false,name:'Alice'},TCGPauseOverlay:{show(){}},TCGOnline:{stop(){},render(a,m,fn){rendered.push(m.revision);send=fn;},status(){}},TCGMESOnline:{stop(){}},TCGTransport:{async request(route,o){
   if(route==='lobby/current')return {lobby:{code:'same',matchStarted:true},open:[],running:[],requests:[]};
   if(route==='match/current')reads++;
   else{writes++;assert.equal(o.body.revision,5);revision=6;}
   return {match:{id:'same',mode:'catch',phase:'active',revision}};
 }}});
 x.load('lobby.js');x.ctx.TCGLobby.open(host);
 try{
  await tick();await tick();
  assert.deepEqual(rendered,[5]);
  revision=4;x.listeners.online();await tick();await tick();
  assert.deepEqual(rendered,[5]);assert.equal(reads,2);
  await send('play',{revision:5});assert.equal(writes,1);assert.deepEqual(rendered,[5,6]);
 }finally{x.ctx.TCGLobby.stop();}
});
