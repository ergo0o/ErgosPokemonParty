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
  x.ctx.TCGStore.setItem('tcg-v21-profiles','old');
  const saving=x.ctx.TCGAccount.flush();await tick();
  assert.equal(writes[0].account,'Alice');
  await x.ctx.TCGAccount.login('Bob','test');
  resolveOld({revision:99});await saving;
  x.ctx.TCGStore.setItem('tcg-v21-profiles','new');
  assert.equal(await x.ctx.TCGAccount.flush(),true);
  assert.equal(writes[1].account,'Bob');assert.equal(writes[1].body.revision,7);
  assert.equal(writes[1].body.values['tcg-v21-profiles'],'new');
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
