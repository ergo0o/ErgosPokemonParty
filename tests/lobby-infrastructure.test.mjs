import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,gate,password,invite,adminInvite,origin} from './fixtures/isolated-party.mjs';

test('isolated registration, admin separation, session switch and lobby reconnection',{timeout:15000},async t=>{
  const x=setup(t);
  const alice=await x.register('Bisasam');
  const bob=await x.register('Glumanda');
  assert.equal((await x.call('register',null,{username:'bisaSAM',password,invite})).status,409);
  assert.equal((await x.call('register',null,{username:'Ho-Oh',password,invite})).status,403);
  const admin=await x.register('Ho-Oh',adminInvite);
  assert.equal((await x.call('profile',admin)).data.identity.role,'admin');
  assert.equal((await x.call('admin/access',alice)).status,403);
  const code=await x.create(alice);
  await x.request(bob,code);
  const id=await x.requestId(alice,code,'Glumanda');
  assert.equal((await x.call('lobby/decide',alice,{code,id,decision:'accept'})).status,200);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  const relog=await x.call('login',alice,{username:'Bisasam',password});
  assert.equal(relog.status,200);assert.notEqual(relog.cookie,alice);
  assert.equal((await x.call('profile',alice)).status,401);
  assert.equal((await x.call('lobby/current',relog.cookie)).data.lobby.code,code);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  assert.equal((await x.call('logout',relog.cookie,{},'POST')).status,200);
  assert.equal((await x.call('profile',relog.cookie)).status,401);
  const fresh=await x.call('login',null,{username:'Bisasam',password});
  assert.equal((await x.call('lobby/current',fresh.cookie)).data.lobby.code,code);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM party_users').get().n,3);
});

test('simultaneous ready actions for both lobby members are not lost',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Pikachu'),b=await x.register('Raichu');
  const code=await x.create(a);await x.request(b,code);
  assert.equal((await x.call('lobby/decide',a,{code,id:await x.requestId(a,code,'Raichu'),decision:'accept'})).status,200);
  const g=gate();let arrivals=0;
  x.setAfter(async(sql)=>{
    if(sql.startsWith('SELECT l.*, EXISTS(SELECT 1 FROM tcg_matches')&&arrivals<2){
      if(++arrivals===2)g.release();await g.releasePromise;
    }
  });
  const results=await Promise.all([x.call('lobby/ready',a,{code,ready:true}),x.call('lobby/ready',b,{code,ready:true})]);
  assert.deepEqual(results.map(z=>z.status),[200,200]);
  const current=await x.call('lobby/current',a);
  assert.equal(current.data.lobby.hostReady,true);assert.equal(current.data.lobby.guestReady,true);
  const duplicate=await x.call('lobby/ready',a,{code,ready:true});
  assert.equal(duplicate.status,200);assert.equal(duplicate.data.lobby.hostReady,true);
});

test('a concurrent spectator acceptance prevents creation of another lobby',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Pikachu'),b=await x.register('Raichu');
  const code=await x.create(a);await x.request(b,code);
  const id=await x.requestId(a,code,'Raichu');
  const g=gate();let once=false;
  x.setBefore(async(sql)=>{if(!once&&sql.startsWith('DELETE FROM tcg_lobbies WHERE expires_at<=?')){once=true;g.enter();await g.releasePromise;}});
  const create=x.call('lobby/create',b,{mode:'catch',variant:'short'});
  await g.entered;
  try{assert.equal((await x.call('lobby/decide',a,{code,id,decision:'spectator'})).status,200);}
  finally{g.release();}
  const result=await create;
  assert.equal(result.status,200);assert.equal(result.data.lobby.code,code);assert.equal(result.data.lobby.spectator,true);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_lobbies').get().n,1);
});

test('concurrent player and spectator acceptance cannot give one account two memberships',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Taubsi'),b=await x.register('Tauboga'),c=await x.register('Raichu');
  const first=await x.create(a),second=await x.create(b);await x.request(c,first);await x.request(c,second);
  const firstId=await x.requestId(a,first,'Raichu'),secondId=await x.requestId(b,second,'Raichu');
  const g=gate();let once=false;
  x.setAfter(async(sql,params)=>{if(!once&&sql.startsWith('SELECT account_key,account_name FROM tcg_lobby_requests WHERE request_id=')&&params[0]===firstId){once=true;g.enter();await g.releasePromise;}});
  const accept=x.call('lobby/decide',a,{code:first,id:firstId,decision:'accept'});
  await g.entered;
  try{assert.equal((await x.call('lobby/decide',b,{code:second,id:secondId,decision:'spectator'})).status,200);}
  finally{g.release();}
  assert.equal((await accept).status,409);
  const current=await x.call('lobby/current',c);
  assert.equal(current.data.lobby.code,second);assert.equal(current.data.lobby.spectator,true);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_lobbies WHERE guest_key IS NOT NULL').get().n,0);
});

test('stale ready request cannot approve a changed lobby configuration',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Pikachu'),b=await x.register('Raichu');
  const code=await x.create(a);await x.request(b,code);
  assert.equal((await x.call('lobby/decide',a,{code,id:await x.requestId(a,code,'Raichu'),decision:'accept'})).status,200);
  const g=gate();let once=false;
  x.setAfter(async(sql,params)=>{if(!once&&sql.startsWith('SELECT l.*, EXISTS(SELECT 1 FROM tcg_matches')){once=true;g.enter();await g.releasePromise;}});
  const ready=x.call('lobby/ready',b,{code,ready:true});
  await g.entered;
  try{assert.equal((await x.call('lobby/configure',a,{code,mode:'catch',variant:'short',timed:false})).status,200);}
  finally{g.release();}
  assert.equal((await ready).status,409);
  const current=await x.call('lobby/current',b);
  assert.equal(current.data.lobby.timed,false);assert.equal(current.data.lobby.guestReady,false);
});

test('a stale tab cannot read, change or log out the account now owning the cookie',{timeout:15000},async t=>{
  const x=setup(t),alice=await x.register('Bisasam'),bob=await x.register('Glumanda');
  const code=await x.create(bob);
  assert.equal((await x.call('lobby/current',bob,undefined,'GET','Bisasam')).status,401);
  assert.equal((await x.call('lobby/leave',bob,{code},'POST','Bisasam')).status,401);
  assert.equal((await x.call('logout',bob,{},'POST','Bisasam')).status,401);
  assert.equal((await x.call('profile',bob,undefined,'GET','Glumanda')).status,200);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  assert.equal((await x.call('profile',alice)).status,200);
});

test('a spectator promotion cannot resurrect a lobby expired after the request was read',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Pikachu'),b=await x.register('Raichu');
  const code=await x.create(a);await x.request(b,code);
  const id=await x.requestId(a,code,'Raichu');
  assert.equal((await x.call('lobby/decide',a,{code,id,decision:'spectator'})).status,200);
  let once=false;
  x.setAfter(async(sql)=>{if(!once&&sql.startsWith('SELECT account_key,account_name FROM tcg_lobby_requests WHERE lobby_id=')&&sql.includes("status='spectator'")){once=true;x.sqlite.prepare('UPDATE tcg_lobbies SET expires_at=0 WHERE code=?').run(code);}});
  assert.equal((await x.call('lobby/role',a,{code,id,role:'player'})).status,409);
  assert.equal(x.sqlite.prepare('SELECT guest_key FROM tcg_lobbies WHERE code=?').get(code).guest_key,null);
});

test('result archive paginates tied timestamps without skipping or revealing unrelated games',{timeout:15000},async t=>{
  const x=setup(t);const alice=await x.register('Bisasam'),bob=await x.register('Glumanda'),admin=await x.register('Ho-Oh',adminInvite);
  const key=name=>x.sqlite.prepare('SELECT id FROM party_users WHERE username=?').get(name).id;
  const a=key('Bisasam'),b=key('Glumanda');
  const stmt=x.sqlite.prepare('INSERT INTO tcg_match_results(game_id,mode,variant,player0_key,player1_key,player0_name,player1_name,winner,score0,score1,end_reason,ended_at,duration_ms,replay) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  for(let i=0;i<75;i++)stmt.run('own-'+String(i).padStart(3,'0'),'catch','short',a,b,'Bisasam','Glumanda',i%2,4,2,'goal',i<70?1000:900,1000,i===0?'{"rounds":[]}':null);
  for(let i=0;i<8;i++)stmt.run('private-'+i,'catch','short','other1','other2','Other1','Other2',0,4,2,'goal',1000,1000,'{"rounds":[]}');
  const ids=[];
  for(let cursor=null;;){
    const r=await x.call('results/recent'+(cursor?'?before='+cursor.endedAt+'&beforeId='+cursor.id:''),alice);
    assert.equal(r.status,200);assert.ok(r.data.results.length<=50);
    ids.push(...r.data.results.map(row=>row.game_id));cursor=r.data.nextCursor;
    if(!cursor)break;
  }
  assert.equal(ids.length,75);assert.equal(new Set(ids).size,75);assert.ok(ids.every(id=>id.startsWith('own-')));
  assert.equal((await x.call('results/recent?beforeId=own-000',alice)).status,400);
  assert.equal((await x.call('results/replay?id=private-0',alice)).status,404);
  assert.equal((await x.call('results/replay?id=private-0',admin)).status,200);
  assert.equal((await x.call('results/replay?id=own-000',bob)).status,200);
  const all=await x.call('results/recent',admin);assert.equal(all.data.results.length,50);assert.ok(all.data.nextCursor);
});

test('admin can initialize a new account profile and simultaneous changes cannot overwrite each other',{timeout:15000},async t=>{
  const x=setup(t),player=await x.register('Schiggy'),admin=await x.register('Ho-Oh',adminInvite);
  const initial=await x.call('admin/accounts',admin);assert.equal(initial.data.accounts[0].revision,0);
  const change=(id,revision)=>x.call('admin/change',admin,{username:'Schiggy',revision,action:'accessory',id,enabled:true});
  assert.equal((await change('grass',0)).status,200);
  const first=await x.call('profile',player);assert.equal(first.data.revision,1);
  assert.deepEqual(JSON.parse(first.data.values['tcg-access:v21:Schiggy']).unlocked,['grass']);
  const g=gate();let arrivals=0;
  x.setAfter(async(sql)=>{if(sql.startsWith('SELECT u.id AS account_key')&&arrivals<2){if(++arrivals===2)g.release();await g.releasePromise;}});
  const results=await Promise.all([change('fire',1),change('water',1)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const final=await x.call('profile',player);assert.equal(final.data.revision,2);
  const unlocked=JSON.parse(final.data.values['tcg-access:v21:Schiggy']).unlocked;
  assert.equal(unlocked.length,2);assert.ok(unlocked.includes('grass'));
  const stale=await x.call('profile',player,{username:'Schiggy',revision:0,values:{}},'PUT');assert.equal(stale.status,409);
});

test('stale administrator confirmations cannot undo newer access or pause states',{timeout:15000},async t=>{
  const x=setup(t),admin=await x.register('Ho-Oh',adminInvite);
  const access=await x.call('admin/access?revision=1',admin);assert.equal(access.data.revision,-1);
  assert.equal((await x.call('admin/access',admin,{locked:true,confirm:'SPERREN',expectedRevision:-1})).status,200);
  const locked=await x.call('admin/access?revision=1',admin);assert.equal(locked.data.revision,0);
  assert.equal((await x.call('admin/access',admin,{locked:false,confirm:'FREIGEBEN',expectedRevision:0})).status,200);
  assert.equal((await x.call('admin/access',admin,{locked:true,confirm:'SPERREN',expectedRevision:-1})).status,409);
  assert.equal((await x.call('admin/access',admin)).data.locked,false);
  const pause=await x.call('admin/pause?revision=1',admin);assert.equal(pause.data.revision,-1);
  assert.equal((await x.call('admin/pause',admin,{paused:true,confirm:true,expectedRevision:-1})).status,200);
  const paused=await x.call('admin/pause?revision=1',admin);assert.equal(paused.data.revision,0);
  assert.equal((await x.call('admin/pause',admin,{paused:false,confirm:true,expectedRevision:0})).status,200);
  assert.equal((await x.call('admin/pause',admin,{paused:true,confirm:true,expectedRevision:-1})).status,409);
  assert.equal((await x.call('admin/pause',admin)).data.paused,false);
});

test('parallel administrative finishes and result backfill write one immutable result per game',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('Bisasam'),b=await x.register('Glumanda'),admin=await x.register('Ho-Oh',adminInvite);
  const code=await x.create(a);await x.request(b,code);
  assert.equal((await x.call('lobby/decide',a,{code,id:await x.requestId(a,code,'Glumanda'),decision:'accept'})).status,200);
  x.sqlite.prepare('UPDATE tcg_lobbies SET host_ready=1,guest_ready=1 WHERE code=?').run(code);
  // Only generic persisted match metadata and empty counters are required for result processing.
  const state={id:'result-fixture',mode:'catch',variant:'short',phase:'play',players:[{caught:[],hand:[]},{caught:[],hand:[]}],startAt:Date.now()-1000,endAt:Date.now()+10000};
  x.sqlite.prepare('INSERT INTO tcg_matches(code,game_id,state) VALUES(?,?,?)').run(code,state.id,JSON.stringify(state));
  const g=gate();let arrivals=0;
  x.setAfter(async(sql)=>{if(sql.startsWith('SELECT l.*,m.state,m.game_id,m.revision AS match_revision')&&arrivals<2){if(++arrivals===2)g.release();await g.releasePromise;}});
  const results=await Promise.all([x.call('admin/end-match',admin,{id:state.id,confirm:true}),x.call('admin/end-match',admin,{id:state.id,confirm:true})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const row=x.sqlite.prepare('SELECT * FROM tcg_match_results').get();assert.equal(row.game_id,state.id);assert.equal(row.winner,null);assert.equal(row.end_reason,'admin');
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_match_results').get().n,1);
  // Simulate an old missing archive row, then two independent recovery polls.
  x.sqlite.prepare('DELETE FROM tcg_match_results WHERE game_id=?').run(state.id);
  const repair=await Promise.all([x.call('match/current',a),x.call('match/current',b)]);
  assert.ok(repair.every(r=>r.status===200));
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_match_results').get().n,1);
  const stats=await x.call('results/mine',a);assert.equal(stats.data.opponents[0].games,1);assert.equal(stats.data.opponents[0].draws,1);
});


test('malformed stored replay is not advertised or returned, including after account switch',async t=>{
 const x=setup(t),alice=await x.register('Bisasam'),bob=await x.register('Glumanda'),outsider=await x.register('Enton');
 const key=name=>x.sqlite.prepare('SELECT id FROM party_users WHERE username=?').get(name).id;
 const stmt=x.sqlite.prepare('INSERT INTO tcg_match_results VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const [id,replay] of [['bad','{'],['array','[]'],['valid','{"mode":"catch"}']])stmt.run(id,'catch','short',key('Bisasam'),key('Glumanda'),'Bisasam','Glumanda',null,0,0,'admin',1000,10,replay);
 const rows=(await x.call('results/recent',alice)).data.results;
 assert.deepEqual(Object.fromEntries(rows.map(r=>[r.game_id,r.has_replay])),{valid:1,bad:0,array:0});
 for(const id of ['bad','array'])assert.equal((await x.call('results/replay?id='+id,bob)).status,404);
 assert.equal((await x.call('results/replay?id=valid',bob)).status,200);
 assert.equal((await x.call('results/replay?id=valid',outsider)).status,404);
 assert.equal((await x.call('results/replay?id=valid',bob,undefined,'GET','Bisasam')).status,401);
});

test('expired and acknowledged completed lobbies preserve missing results before cascade',async t=>{
 const x=setup(t),a=await x.register('Bisasam'),b=await x.register('Glumanda'),c=await x.register('Enton');
 const key=name=>x.sqlite.prepare('SELECT id FROM party_users WHERE username=?').get(name).id;
 const lobby=x.sqlite.prepare('INSERT INTO tcg_lobbies(code,host_key,host_name,guest_key,guest_name,host_ready,guest_ready,variant,expires_at) VALUES(?,?,?,?,?,1,1,?,?)');
 const add=(code,expiry)=>{
  lobby.run(code,key('Bisasam'),'Bisasam',key('Glumanda'),'Glumanda','short',expiry);
  const state={id:code+'-game',mode:'catch',variant:'short',phase:'finished',winner:'draw',endReason:'admin',players:[{caught:[],hand:[]},{caught:[],hand:[]}],startAt:Date.now()-1000,endAt:Date.now()};
  x.sqlite.prepare('INSERT INTO tcg_matches(code,game_id,state) VALUES(?,?,?)').run(code,state.id,JSON.stringify(state));
 };
 add('expired',Date.now()-1);add('ack',Date.now()+60000);
 assert.equal((await x.call('lobby/leave',a,{code:'ack'})).status,200);
 assert.equal((await x.call('lobby/leave',b,{code:'ack'})).status,200);
 assert.equal(x.sqlite.prepare("SELECT count(*) n FROM tcg_lobbies WHERE code='ack'").get().n,0);
 assert.ok(x.sqlite.prepare("SELECT game_id FROM tcg_match_results WHERE game_id='ack-game'").get());
 await x.create(c);
 assert.equal(x.sqlite.prepare("SELECT count(*) n FROM tcg_lobbies WHERE code='expired'").get().n,0);
 const results=x.sqlite.prepare('SELECT game_id FROM tcg_match_results ORDER BY game_id').all();
 assert.deepEqual(results.map(r=>r.game_id),['ack-game','expired-game']);
 assert.equal(x.sqlite.prepare('SELECT count(*) n FROM tcg_matches').get().n,0);
});


test('stale match and start commands cannot affect the new lobby at the same revision; concurrent device commands save once',async t=>{
 const x=setup(t),a=await x.register('Bisasam'),b=await x.register('Glumanda');
 const second=await x.call('login',null,{username:'Bisasam',password});assert.equal(second.status,200);
 const key=name=>x.sqlite.prepare('SELECT id FROM party_users WHERE username=?').get(name).id;
 const code='new-lobby',gameId='new-game';
 x.sqlite.prepare('INSERT INTO tcg_lobbies(code,host_key,host_name,guest_key,guest_name,host_ready,guest_ready,variant,expires_at) VALUES(?,?,?,?,?,1,1,?,?)').run(code,key('Bisasam'),'Bisasam',key('Glumanda'),'Glumanda','short',Date.now()+60000);
 const state={id:gameId,mode:'catch',variant:'short',phase:'play',timed:false,turn:0,players:[{caught:[],hand:[]},{caught:[],hand:[]}],startAt:Date.now()-1000,endAt:Date.now()+50000};
 x.sqlite.prepare('INSERT INTO tcg_matches(code,game_id,state) VALUES(?,?,?)').run(code,gameId,JSON.stringify(state));
 const stale=await x.call('match/forfeit',a,{lobbyCode:code,gameId:'old-game',revision:0});assert.equal(stale.status,409);
 assert.equal((await x.call('match/forfeit',a,{revision:0})).status,409);
 assert.equal((await x.call('match/start',a,{lobbyCode:'old-lobby',lobbyRevision:0})).status,409);
 assert.equal((await x.call('match/start',a,{lobbyCode:code,lobbyRevision:99})).status,409);
 assert.equal(x.sqlite.prepare('SELECT revision FROM tcg_matches').get().revision,0);
 const g=gate();let arrivals=0;
 x.setAfter(async sql=>{if(sql.startsWith('SELECT * FROM tcg_matches WHERE code=')&&arrivals<2){if(++arrivals===2)g.release();await g.releasePromise;}});
 const body={lobbyCode:code,gameId,revision:0};
 const results=await Promise.all([x.call('match/forfeit',a,body),x.call('match/forfeit',second.cookie,body)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal(x.sqlite.prepare('SELECT revision FROM tcg_matches').get().revision,1);
 assert.equal(x.sqlite.prepare('SELECT count(*) n FROM tcg_match_results').get().n,1);
 x.sqlite.prepare('UPDATE party_sessions SET expires_at=0 WHERE user_id=?').run(key('Bisasam'));
 assert.equal((await x.call('match/forfeit',a,{...body,revision:1})).status,401);
});


test('profile save receipt permits exact replay but rejects competing or altered writes',{timeout:15000},async t=>{
  const x=setup(t),player=await x.register('Schiggy'),admin=await x.register('Ho-Oh',adminInvite);
  const body={username:'Schiggy',revision:0,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Schiggy:{wins:1}})}};
  const save=b=>x.call('profile',player,b,'PUT');
  const competing={...body,saveId:crypto.randomUUID()};
  const results=await Promise.all([save(body),save(competing)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const winner=results[0].status===200?body:competing,loser=winner===body?competing:body;
  assert.equal((await save(winner)).data.revision,1);
  assert.equal((await save(loser)).status,409);
  assert.equal((await save({...winner,values:{}})).status,409);
  const profile=await x.call('profile',player);assert.equal(profile.data.revision,1);assert.equal(profile.data.lastSaveId,winner.saveId);assert.deepEqual(profile.data.values,body.values);
  const list=await x.call('admin/accounts',admin);assert.deepEqual(list.data.accounts[0].values,body.values);
  assert.equal((await x.call('admin/change',admin,{username:'Schiggy',revision:1,action:'reset',confirm:'Schiggy'})).status,200);
  assert.equal((await save(winner)).status,409);
  const reset=await x.call('profile',player);assert.equal(reset.data.revision,2);assert.deepEqual(reset.data.values,{});assert.equal(reset.data.lastSaveId,undefined);
});

test('historical profile receipts acknowledge earlier operations after intervening saves without rewriting values',{timeout:15000},async t=>{
  const x=setup(t),player=await x.register('Abra');
  const save=b=>x.call('profile',player,{username:'Abra',...b},'PUT');
  const first={revision:0,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Abra:{wins:1}})}};
  assert.equal((await save(first)).status,200);
  const second={revision:1,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Abra:{wins:2}})}};
  assert.equal((await save(second)).status,200);
  const replay=await save(first);assert.equal(replay.status,200);assert.equal(replay.data.revision,1);assert.equal(replay.data.currentRevision,2);
  assert.equal((await save({...first,revision:2})).status,409);
  assert.equal((await save({...first,values:second.values})).status,409);
  const current=await x.call('profile',player);assert.equal(current.data.revision,2);assert.deepEqual(current.data.values,second.values);
  assert.equal(current.data.receipts,undefined);
});

test('administrative revision barrier persists through later normal writes and old receipts cannot resurrect a reset',{timeout:15000},async t=>{
  const x=setup(t),player=await x.register('Kadabra'),admin=await x.register('Ho-Oh',adminInvite);
  const first={username:'Kadabra',revision:0,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Kadabra:{wins:1}})}};
  assert.equal((await x.call('profile',player,first,'PUT')).status,200);
  assert.equal((await x.call('admin/change',admin,{username:'Kadabra',revision:1,action:'reset',confirm:'Kadabra'})).status,200);
  const reset=await x.call('profile',player);assert.equal(reset.data.adminRevision,2);assert.deepEqual(reset.data.values,{});
  const next=await x.call('profile',player,{username:'Kadabra',revision:2,saveId:crypto.randomUUID(),values:{'mesWarn:v21:Kadabra:notice':'true'}},'PUT');
  assert.equal(next.status,200);assert.equal(next.data.adminRevision,2);
  assert.equal((await x.call('profile',player,first,'PUT')).status,409);
  const after=await x.call('profile',player);assert.equal(after.data.adminRevision,2);assert.equal(after.data.revision,3);assert.deepEqual(after.data.values,{'mesWarn:v21:Kadabra:notice':'true'});
});

test('recovery writes form a persistent barrier and historical receipts retain their original barrier',{timeout:15000},async t=>{
 const x=setup(t),player=await x.register('Simsala');
 const save=b=>x.call('profile',player,{username:'Simsala',...b},'PUT');
 const a={revision:0,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Simsala:{wins:1}})}};
 assert.equal((await save(a)).status,200);
 const b={revision:1,saveId:crypto.randomUUID(),recovery:true,values:{'tcg-v21-profiles':JSON.stringify({Simsala:{wins:2}})}};
 const recovered=await save(b);assert.equal(recovered.status,200);assert.equal(recovered.data.adminRevision,2);
 const replay=await save(a);assert.equal(replay.status,200);assert.equal(replay.data.adminRevision,0);assert.equal(replay.data.currentRevision,2);
 const current=await x.call('profile',player);assert.equal(current.data.adminRevision,2);assert.deepEqual(current.data.values,b.values);
 assert.equal((await save({...b,recovery:true})).data.revision,2);
 assert.equal((await save({revision:2,recovery:true,values:{}})).status,400);
 assert.equal((await save({revision:2,recovery:false,saveId:crypto.randomUUID(),values:{}})).status,400);
});

test('evicted receipts cannot replay an older recovery after 32 newer saves',{timeout:15000},async t=>{
 const x=setup(t),player=await x.register('Machollo');
 const save=b=>x.call('profile',player,{username:'Machollo',...b},'PUT');
 const first={revision:0,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Machollo:{wins:1}})}};
 assert.equal((await save(first)).status,200);
 let last;
 for(let revision=1;revision<=32;revision++){
  last={revision,saveId:crypto.randomUUID(),values:{'tcg-v21-profiles':JSON.stringify({Machollo:{wins:revision+1}})}};
  assert.equal((await save(last)).status,200);
 }
 assert.equal((await save({...first,recovery:true})).status,409);
 assert.equal((await save(last)).data.revision,33);
 const current=await x.call('profile',player);assert.equal(current.data.revision,33);assert.deepEqual(current.data.values,last.values);
});

test('managed invitations are admin-only, redacted, limited, expiring and deactivatable',{timeout:15000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite),player=await x.register('Pichu');
 const body={label:'Friends',expiresAt:Date.now()+3600000,maxUses:2};
 assert.equal((await x.call('admin/invitations',null)).status,401);
 assert.equal((await x.call('admin/invitations',player)).status,403);
 assert.equal((await x.call('admin/invitations',player,body)).status,403);
 assert.equal((await x.call('admin/invitations',admin,body,'POST','Pichu')).status,401);
 for(const patch of [{label:''},{maxUses:0},{maxUses:1001},{expiresAt:Date.now()-1},{expiresAt:Date.now()+367*86400000}])assert.equal((await x.call('admin/invitations',admin,{...body,...patch})).status,400);
 const created=await x.call('admin/invitations',admin,body);assert.equal(created.status,201);assert.match(created.data.code,/^EP-[a-f0-9]{32}$/);
 const {code,invitation:{id}}=created.data;
 const row=x.sqlite.prepare('SELECT * FROM party_invites WHERE id=?').get(id);assert.equal(row.code_hash.length,64);assert.notEqual(row.code_hash,code);
 const listed=await x.call('admin/invitations',admin);assert.equal(listed.data.invitations.length,1);assert.equal(listed.data.invitations[0].uses,0);
 assert.equal(JSON.stringify(listed.data).includes(code),false);assert.equal(JSON.stringify(listed.data).includes(row.code_hash),false);
 assert.equal((await x.call('register',null,{username:'Ho-Oh',password,invite:code})).status,403);
 assert.equal((await x.call('register',null,{username:'Pichu',password,invite:code})).status,409);
 assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(id).uses,0);
 const first=await x.register('Evoli',code.toUpperCase());await x.register('Aquana',code);
 assert.equal((await x.call('register',null,{username:'Blitza',password,invite:code})).status,403);
 assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(id).uses,2);
 const unlimited=await x.call('admin/invitations',admin,{...body,label:'Unlimited',maxUses:null});
 assert.equal(unlimited.status,201);await x.register('Flamara',unlimited.data.code);
 assert.equal((await x.call('admin/invitations/disable',player,{id:unlimited.data.invitation.id,confirm:true})).status,403);
 assert.equal((await x.call('admin/invitations/disable',admin,{id:unlimited.data.invitation.id,confirm:false})).status,400);
 assert.equal((await x.call('admin/invitations/disable',admin,{id:unlimited.data.invitation.id,confirm:true})).status,200);
 assert.equal((await x.call('admin/invitations/disable',admin,{id:unlimited.data.invitation.id,confirm:true})).status,200);
 assert.equal((await x.call('register',null,{username:'Psiana',password,invite:unlimited.data.code})).status,403);
 assert.equal((await x.call('profile',first)).status,200);
 const expired=await x.call('admin/invitations',admin,{...body,label:'Expired'});
 x.sqlite.prepare('UPDATE party_invites SET created_at=?,expires_at=? WHERE id=?').run(Date.now()-2000,Date.now()-1000,expired.data.invitation.id);
 assert.equal((await x.call('register',null,{username:'Nachtara',password,invite:expired.data.code})).status,403);
 await x.register('Folipurba');
});
test('concurrent registrations cannot spend a single-use invitation twice or consume a duplicate username',{timeout:15000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite);
 const c=await x.call('admin/invitations',admin,{label:'One use',expiresAt:Date.now()+3600000,maxUses:1});
 const requests=await Promise.all(['Glaziola','Feelinara'].map(username=>x.call('register',null,{username,password,invite:c.data.code})));
 assert.deepEqual(requests.map(r=>r.status).sort(),[200,403]);assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(c.data.invitation.id).uses,1);
 const multi=await x.call('admin/invitations',admin,{label:'Many',expiresAt:Date.now()+3600000,maxUses:5});
 const duplicate=await Promise.all([1,2].map(()=>x.call('register',null,{username:'Mauzi',password,invite:multi.data.code})));
 assert.deepEqual(duplicate.map(r=>r.status).sort(),[200,409]);assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(multi.data.invitation.id).uses,1);
});
test('deactivating an invitation while registration is in flight prevents account creation',{timeout:15000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite),c=await x.call('admin/invitations',admin,{label:'Race',expiresAt:Date.now()+3600000,maxUses:2});
 const g=gate();x.setAfter(async(sql)=>{if(sql.startsWith('SELECT id FROM party_invites WHERE code_hash=')){g.enter();await g.releasePromise;}});
 const pending=x.call('register',null,{username:'Snobilikat',password,invite:c.data.code});await g.entered;
 assert.equal((await x.call('admin/invitations/disable',admin,{id:c.data.invitation.id,confirm:true})).status,200);g.release();
 assert.equal((await pending).status,403);assert.equal(x.sqlite.prepare('SELECT COUNT(*) AS n FROM party_users WHERE username=?').get('Snobilikat').n,0);assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(c.data.invitation.id).uses,0);
});

test('German and English aliases reserve the same species, including concurrent registration and invite consumption',{timeout:15000},async t=>{
 const x=setup(t);
 const reserved=await x.call('registration/pokemon-name?name=Ho-Oh',null);assert.equal(reserved.data.adminOnly,true);assert.equal(reserved.data.available,false);
 assert.equal((await x.call('register',null,{username:'Ho-Oh',password,invite})).status,403);
 const admin=await x.register('Ho-Oh',adminInvite);assert.equal(x.sqlite.prepare('SELECT COUNT(*) AS n FROM party_pokemon_claims WHERE species_id=250').get().n,1);
 assert.equal((await x.call('register',null,{username:'NotAPokemon',password,invite})).status,400);
 const initial=await x.call('registration/pokemon-name?name=Charizard',null);assert.equal(initial.data.available,true);assert.equal(initial.data.german,'Glurak');
 const c=await x.call('admin/invitations',admin,{label:'Two names',expiresAt:Date.now()+3600000,maxUses:2});
 const requests=await Promise.all(['Glurak','Charizard'].map(username=>x.call('register',null,{username,password,invite:c.data.code})));
 assert.deepEqual(requests.map(r=>r.status).sort(),[200,409]);
 assert.equal(x.sqlite.prepare('SELECT uses FROM party_invites WHERE id=?').get(c.data.invitation.id).uses,1);
 assert.equal(x.sqlite.prepare('SELECT COUNT(*) AS n FROM party_pokemon_claims WHERE species_id=6').get().n,1);
 for(const name of ['GLURAK','charizard'])assert.equal((await x.call('registration/pokemon-name?name='+encodeURIComponent(name),null)).data.available,false);
 const winner=requests.find(r=>r.status===200);assert.equal((await x.call('profile',winner.cookie)).status,200);
 const special=await x.call('register',null,{username:'nidoran♀',password,invite:c.data.code});assert.equal(special.status,200);assert.equal(special.data.identity.username,'Nidoran♀');
 assert.equal((await x.call('profile',special.cookie,undefined,'GET','Nidoran♀')).status,200);
 assert.equal((await x.call('login',null,{username:'NIDORAN♀',password})).status,200);
 const mime=await x.call('register',null,{username:'Mr. Mime',password,invite});assert.equal(mime.status,200);
 assert.equal((await x.call('register',null,{username:'Pantimos',password,invite})).status,409);
 await x.register("Farfetch'd");assert.equal((await x.call('login',null,{username:"Farfetch’d",password})).status,200);
});
test('existing legacy accounts still sign in and reserve a matching species without being renamed',{timeout:15000},async t=>{
 const x=setup(t);await x.register('Pikachu');
 const source=x.sqlite.prepare("SELECT password_hash,salt,iterations FROM party_users WHERE username='Pikachu'").get();
 const insert=x.sqlite.prepare("INSERT INTO party_users(id,username,password_hash,salt,iterations,role,created_at) VALUES(?,?,?,?,?,'player',?)");
 insert.run(crypto.randomUUID(),'LegacyAccount',source.password_hash,source.salt,source.iterations,Date.now());
 insert.run(crypto.randomUUID(),'Bulbasaur',source.password_hash,source.salt,source.iterations,Date.now());
 assert.equal((await x.call('login',null,{username:'LegacyAccount',password})).status,200);
 assert.equal((await x.call('login',null,{username:'Bulbasaur',password})).status,200);
 assert.equal((await x.call('register',null,{username:'Bisasam',password,invite})).status,409);
});

test('password changes require current password, preserve profiles, revoke every session and isolate other accounts', {timeout:15000}, async t=>{
 const x=setup(t),a=await x.register('Pikachu'),other=await x.register('Glumanda');
 const second=await x.call('login',null,{username:'Pikachu',password}),b=second.cookie;
 const values={'tcg-v21-profiles':JSON.stringify({Pikachu:{wins:3}})};
 assert.equal((await x.call('profile',a,{username:'Pikachu',revision:0,values},'PUT')).status,200);
 const next='a-fresh-secure-password';
 const args={currentPassword:password,newPassword:next,confirm:true};
 assert.equal((await x.call('security/password',null,args)).status,401);
 assert.equal((await x.call('security/password',a,args,'POST','Glumanda')).status,401);
 assert.equal((await x.call('security/password',a,{...args,currentPassword:'wrong'})).status,403);
 assert.equal((await x.call('security/password',a,{...args,newPassword:'short'})).status,400);
 assert.equal((await x.call('security/password',a,{...args,newPassword:password})).status,400);
 assert.equal((await x.call('security/password',a,{...args,confirm:false})).status,400);
 assert.equal((await x.call('profile',b)).status,200);
 const changed=await x.call('security/password',a,args);assert.equal(changed.status,200);assert.deepEqual(changed.data,{ok:true,reauthenticate:true});
 assert.equal(changed.cookie,undefined);
 for(const token of [a,b])assert.equal((await x.call('profile',token)).status,401);
 assert.equal((await x.call('profile',other)).status,200);
 assert.equal((await x.call('login',null,{username:'Pikachu',password})).status,401);
 const login=await x.call('login',null,{username:'Pikachu',password:next});assert.equal(login.status,200);
 assert.deepEqual(login.data.values,values);
 const again=await x.call('login',null,{username:'Pikachu',password:next});
 assert.equal((await x.call('security/revoke-all',login.cookie,{currentPassword:next,confirm:true})).status,200);
 assert.equal((await x.call('profile',again.cookie)).status,401);
 assert.equal((await x.call('profile',login.cookie)).status,401);
 assert.equal((await x.call('login',null,{username:'Pikachu',password:next})).status,200);
 assert.equal((await x.call('profile',other)).status,200);
});

test('a login verified before password rotation cannot insert a new session afterwards', {timeout:15000}, async t=>{
 const x=setup(t),a=await x.register('Ho-Oh',adminInvite),wait=gate();let held=false;
 x.setBefore(async sql=>{if(!held&&sql.startsWith('INSERT INTO party_sessions')&&sql.includes('password_hash')){held=true;wait.enter();await wait.releasePromise;}});
 const late=x.call('login',null,{username:'Ho-Oh',password});await wait.entered;
 const next='new-admin-test-password';
 try{assert.equal((await x.call('security/password',a,{currentPassword:password,newPassword:next,confirm:true})).status,200);}
 finally{wait.release();}
 const result=await late;assert.equal(result.status,401);assert.equal(result.cookie,undefined);
 assert.equal(x.sqlite.prepare('SELECT COUNT(*) AS n FROM party_sessions').get().n,0);
 const login=await x.call('login',null,{username:'Ho-Oh',password:next});assert.equal(login.status,200);assert.equal(login.data.identity.role,'admin');
});

test('simultaneous password rotations produce one winner; security attempts are rate limited', {timeout:15000}, async t=>{
 const x=setup(t),a=await x.register('Evoli'),b=(await x.call('login',null,{username:'Evoli',password})).cookie;
 const results=await Promise.all([a,b].map((cookie,i)=>x.call('security/password',cookie,{currentPassword:password,newPassword:'new-password-number-'+i,confirm:true})));
 assert.equal(results.filter(r=>r.status===200).length,1);
 assert.ok(results.every(r=>[200,401,403,409].includes(r.status)));
 const winner=results.findIndex(r=>r.status===200),login=await x.call('login',null,{username:'Evoli',password:'new-password-number-'+winner});
 assert.equal(login.status,200);
 for(let i=0;i<8;i++)assert.equal((await x.call('security/revoke-all',login.cookie,{currentPassword:'wrong',confirm:true})).status,403);
 assert.equal((await x.call('security/revoke-all',login.cookie,{currentPassword:'new-password-number-'+winner,confirm:true})).status,429);
 assert.equal((await x.call('profile',login.cookie)).status,200);
});

test('Area Zero recovery requires reauthentication, stores only hashes, replaces and disables codes, excludes admins',{timeout:15000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite),a=await x.register('Pikachu'),b=await x.register('Evoli');
 const issue={username:'Pikachu',currentPassword:password,confirm:true};
 assert.equal((await x.call('admin/password-reset',a,issue)).status,403);
 assert.equal((await x.call('admin/password-reset',admin,{...issue,currentPassword:'wrong'})).status,403);
 assert.equal((await x.call('admin/password-reset',admin,{...issue,username:'Ho-Oh'})).status,404);
 const first=await x.call('admin/password-reset',admin,issue);assert.equal(first.status,201);assert.match(first.data.code,/^PR-[a-f0-9]{32}$/);
 assert.equal(first.data.expiresAt> Date.now(),true);
 const second=await x.call('admin/password-reset',admin,issue);assert.equal(second.status,201);assert.notEqual(first.data.code,second.data.code);
 const stored=x.sqlite.prepare('SELECT * FROM party_password_resets').get();assert.notEqual(stored.code_hash,second.data.code);assert.equal(stored.code_hash.length,64);
 const next='new-recovered-password';
 const recover=code=>({username:'Pikachu',code,newPassword:next});
 assert.equal((await x.call('security/recover',null,recover(first.data.code))).status,403);
 assert.equal((await x.call('security/recover',null,{...recover(second.data.code),username:'Evoli'})).status,403);
 assert.equal((await x.call('admin/password-reset/disable',admin,issue)).status,200);
 assert.equal((await x.call('security/recover',null,recover(second.data.code))).status,403);
 const expired=await x.call('admin/password-reset',admin,issue);
 x.sqlite.prepare('UPDATE party_password_resets SET issued_at=1,expires_at=2').run();
 assert.equal((await x.call('security/recover',null,recover(expired.data.code))).status,403);
 const fresh=await x.call('admin/password-reset',admin,issue);
 const values={'tcg-v21-profiles':JSON.stringify({Pikachu:{wins:5}})};
 assert.equal((await x.call('profile',a,{username:'Pikachu',revision:0,values},'PUT')).status,200);
 const race=await Promise.all([x.call('security/recover',null,recover(fresh.data.code)),x.call('security/recover',null,recover(fresh.data.code))]);
 assert.deepEqual(race.map(r=>r.status).sort(),[200,403]);assert.equal(race.find(r=>r.status===200).cookie,undefined);
 assert.equal((await x.call('profile',a)).status,401);assert.equal((await x.call('profile',b)).status,200);assert.equal((await x.call('profile',admin)).status,200);
 assert.equal((await x.call('login',null,{username:'Pikachu',password})).status,401);
 const login=await x.call('login',null,{username:'Pikachu',password:next});assert.equal(login.status,200);assert.deepEqual(login.data.values,values);
 assert.equal(x.sqlite.prepare('SELECT COUNT(*) AS n FROM party_password_resets').get().n,0);
});

test('individual sessions expose only derived identifiers and revoke exactly the selected session',{timeout:15000},async t=>{
 const x=setup(t),a=await x.register('Glurak'),other=await x.register('Pikachu'),b=(await x.call('login',null,{username:'Glurak',password})).cookie;
 const list=await x.call('security/sessions',a);assert.equal(list.status,200);assert.equal(list.data.sessions.length,2);
 const current=list.data.sessions.find(s=>s.current),remote=list.data.sessions.find(s=>!s.current);
 const hashes=x.sqlite.prepare('SELECT token_hash FROM party_sessions').all();assert.ok(hashes.every(h=>h.token_hash!==current.id&&h.token_hash!==remote.id));
 assert.equal((await x.call('security/session/revoke',other,{id:remote.id,currentPassword:password,confirm:true})).status,404);
 assert.equal((await x.call('security/session/revoke',a,{id:remote.id,currentPassword:'wrong',confirm:true})).status,403);
 const revoked=await x.call('security/session/revoke',a,{id:remote.id,currentPassword:password,confirm:true});assert.equal(revoked.status,200);assert.equal(revoked.data.reauthenticate,false);
 assert.equal((await x.call('profile',b)).status,401);assert.equal((await x.call('profile',a)).status,200);assert.equal((await x.call('profile',other)).status,200);
 assert.equal((await x.call('security/session/revoke',a,{id:remote.id,currentPassword:password,confirm:true})).status,404);
 const self=await x.call('security/session/revoke',a,{id:current.id,currentPassword:password,confirm:true});assert.equal(self.status,200);assert.equal(self.data.reauthenticate,true);assert.equal(self.cookie,undefined);assert.equal((await x.call('profile',a)).status,401);
});

test('a legitimate password change invalidates an outstanding recovery code',{timeout:15000},async t=>{
 const x=setup(t),admin=await x.register('Ho-Oh',adminInvite),a=await x.register('Evoli');
 const code=(await x.call('admin/password-reset',admin,{username:'Evoli',currentPassword:password,confirm:true})).data.code;
 assert.equal((await x.call('security/password',a,{currentPassword:password,newPassword:'new-legitimate-password',confirm:true})).status,200);
 assert.equal((await x.call('security/recover',null,{username:'Evoli',code,newPassword:'different-password-now'})).status,403);
 assert.equal((await x.call('login',null,{username:'Evoli',password:'new-legitimate-password'})).status,200);
});

test('delayed logout revokes only its captured token and never clears a newer browser cookie',async t=>{
 const x=setup(t),alice=await x.register('Bisasam');
 const barrier=gate();let stalled=false;
 x.setBefore(async sql=>{if(!stalled&&sql.startsWith('DELETE FROM party_sessions WHERE token_hash=')){stalled=true;barrier.enter();await barrier.releasePromise;}});
 const logout=x.call('logout',alice,{},'POST','Bisasam');await barrier.entered;
 const login=await x.call('login',alice,{username:'Bisasam',password});assert.equal(login.status,200);
 barrier.release();const old=await logout;assert.equal(old.status,200);assert.equal(old.cookie,undefined);
 assert.equal((await x.call('profile',alice)).status,401);
 assert.equal((await x.call('profile',login.cookie)).status,200);
});
