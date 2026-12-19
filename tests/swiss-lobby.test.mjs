import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import {createHash} from 'node:crypto';
import { onRequest } from '../functions/api/[[route]].js';

function fixture(tournaments=true) {
  const db = new DatabaseSync(':memory:');
  const migrations = ['schema','lobbies','mes-lobbies','lobby-requests','matches','results','party-auth'];
  if (tournaments) migrations.push('swiss-tournaments');
  for (const name of migrations) db.exec(readFileSync(new URL('../db/'+name+'.sql',import.meta.url),'utf8'));
  const env = {
    TCG_DB: {
      prepare(sql) {
        const statement=db.prepare(sql);
        const bind=(...args)=>({
          first:async()=>statement.get(...args),
          all:async()=>({results:statement.all(...args)}),
          run:async()=>({meta:statement.run(...args)}),
          runInBatch:()=>({meta:statement.run(...args)})
        });
        return {bind,...bind()};
      },
      async batch(queries) {
        db.exec('BEGIN');
        try {
          // D1 executes each batch as one SQLite transaction.
          const output=queries.map(query=>query.runInBatch());
          db.exec('COMMIT');
          return output;
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      }
    }
  };
  const origin='https://arena.test';
  const hash=s=>createHash('sha256').update(s).digest('hex');
  const tokens=new Map();
  function sessionFor(name){
    if(name==='Ergo')name='admin:fixture';
    if(!name)return '';
    if(!tokens.has(name)){
      const username=name==='admin:fixture'?'Ergo':name;
      const token=hash('fixture:'+name);
      db.prepare('INSERT INTO party_users(id,username,password_hash,salt,iterations,role,created_at) VALUES(?,?,?,?,?,?,?)').run(name,username,'fixture','fixture',600000,name==='admin:fixture'?'admin':'player',0);
      db.prepare('INSERT INTO party_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(hash(token),name,9000000000000);
      tokens.set(name,token);
    }
    return tokens.get(name);
  }
  async function call(route, token, body, expected=200) {
    const request=new Request(origin+'/api/'+route,{
      method:body===undefined?'GET':'POST',
      headers:{Origin:origin,...(token?{Cookie:'party_session='+sessionFor(token)}:{}),'Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)
    });
    const response=await onRequest({request,env,params:{route:route.split('?')[0].split('/')}});
    const payload=await response.json();
    assert.equal(response.status,expected,route+': '+JSON.stringify(payload));
    return payload;
  }
  return {db,call};
}

const admin='admin:fixture';
const createBody={name:'Winterturnier',mode:'mes',variant:'standard',flamingoPlays:false};

test('normal lobbies work while the tournament migration is absent', async () => {
  const {call}=fixture(false);
  const normal=await call('lobby/current','Fuchs');
  assert.deepEqual(normal.open,[]);
  assert.equal(normal.tournament,null);
  await call('tournaments/current','Fuchs',undefined,503);
});

test('Swiss lobby, private matches, simultaneous polls, pause, withdrawal and archive', async () => {
  const {call,db}=fixture();
  const realNow=Date.now;
  let time=1_800_000_000_000;
  Date.now=()=>time;
  try {
    await call('tournaments/current','',undefined,401);
    await call('tournaments/create','Fuchs',createBody,403);
    await call('tournaments/create',admin,{...createBody,mode:'unreleased'},400);
    await call('tournaments/create',admin,{...createBody,mode:'tcg',variant:'mini'},400);
    const created=(await call('tournaments/create',admin,createBody,201)).tournament;
    const id=created.id;
    await call('tournaments/create',admin,createBody,409);
    assert.equal((await call('lobby/current','Fuchs')).tournament.id,id);
    await call('tournaments/join',admin,{tournament:id,deck:'fire'},403);
    await call('tournaments/start',admin,{tournament:id},409);
    await call('tournaments/join','Fuchs',{tournament:id,deck:'bogus'},400);
    for(const [p,deck] of [['Fuchs','fire'],['Otter','water'],['Dachs','grass'],['Marder','lightning'],['Hase','fire']]) {
      await call('tournaments/join',p,{tournament:id,deck});
      time++;
    }
    const opened=(await call('tournaments/start',admin,{tournament:id})).tournament;
    assert.equal(opened.rounds,3);
    assert.equal(opened.round,1);
    assert.equal(opened.matches.filter(m=>m.outcome==='pending').length,2);
    assert.equal((await call('lobby/current','Fuchs')).tournament,null);
    await call('tournaments/join','Fuchs',{tournament:id,deck:'grass'},409);
    const fixtures=opened.matches.filter(m=>m.game);
    const first=fixtures[0];
    const second=fixtures[1];
    const bystander=opened.matches.find(m=>m.outcome==='bye').first;
    await call('tournaments/match/current?id='+first.game,'Elch',undefined,403);
    await call('tournaments/match/current?id='+second.game,first.first,undefined,403);
    await call('tournaments/match/current?id='+first.game,bystander);
    await call('tournaments/match/current?id='+first.game,admin);
    const coin=(await call('tournaments/match/current?id='+first.game,first.first)).match;
    assert.equal(coin.phase,'coin');
    const played=(await call('tournaments/match/coin',first.first,{id:first.game,revision:coin.revision,choice:'heads'})).match;
    const privateView=(await call('tournaments/match/current?id='+first.game,bystander)).match;
    assert(privateView.spectator);
    assert(privateView.game.players.every(p=>!p.hand.length));
    assert.equal((await call('tournaments/match/current?id='+first.game,first.second)).match.game.players[0].hand.length,0);
    await call('tournaments/match/play',bystander,{id:first.game,revision:played.revision,action:{kind:'end'}},403);
    time=played.startAt+10;
    const turn=played.turn===0?first.first:first.second;
    const afterMove=(await call('tournaments/match/play',turn,{id:first.game,revision:played.revision,action:{kind:'end'}})).match;
    assert.notEqual(afterMove.turn,played.turn);
    const done=(await call('tournaments/match/forfeit',first.second,{id:first.game,revision:afterMove.revision})).match;
    assert.equal(done.winner,0);
    assert.equal((await call('tournaments/match/current?id='+second.game,first.first)).match.spectator,true);
    await call('results/replay?id='+first.game,first.first);
    await call('results/replay?id='+first.game,bystander,undefined,404);
    await call('results/replay?id='+first.game,admin);
    const readyToWait=(await call('tournaments/withdraw',second.second,{tournament:id})).tournament;
    assert.equal(readyToWait.standings.find(p=>p.name===second.second).withdrawn,true);
    assert.equal(readyToWait.nextAt,time+30_000);

    time+=10_000;
    await call('admin/pause',admin,{paused:true,confirm:true});
    time+=120_000;
    const held=(await call('tournaments/current','Fuchs')).tournament;
    assert.equal(held.round,1);
    assert.equal(held.paused,true);
    assert.equal(held.nextAt-held.serverNow,20_000);
    await call('admin/pause',admin,{paused:false,confirm:true});
    time+=19_999;
    assert.equal((await call('tournaments/current','Fuchs')).tournament.round,1);
    time++;
    await Promise.all([call('tournaments/match/current?id='+first.game,first.first),call('tournaments/current','Otter')]);
    const round2=(await call('tournaments/current','Fuchs')).tournament;
    assert.equal(round2.round,2);
    assert.equal(round2.matches.length,2);
    assert(!round2.matches.some(p=>[p.first,p.second].includes(second.second)));
    assert.equal(db.prepare('SELECT count(*) AS n FROM tcg_tournament_rounds WHERE tournament_id=?').get(id).n,2);

    const finish = async snapshot => {
      for (const pairing of snapshot.matches) {
        const preview=(await call('tournaments/match/current?id='+pairing.game,pairing.second)).match;
        await call('tournaments/match/forfeit',pairing.second,{id:pairing.game,revision:preview.revision});
      }
    };
    await finish(round2);
    const break2=(await call('tournaments/current','Fuchs')).tournament;
    assert.equal(break2.nextAt-break2.serverNow,30_000);
    time+=30_000;
    const round3=(await call('tournaments/current','Fuchs')).tournament;
    assert.equal(round3.round,3);
    await finish(round3);
    assert.equal((await call('tournaments/current','Fuchs')).tournament,null);
    const archive=(await call('tournaments/archive','Elch')).archive;
    assert.equal(archive[0].id,id);
    const archived=(await call('tournaments/archive?id='+id,'Elch')).tournament;
    assert.equal(archived.status,'finished');
    assert.equal(archived.standings.length,5);
    assert.equal(archived.results.length,7);
    assert.deepEqual([...new Set(archived.results.map(p=>p.round))],[1,2,3]);
    assert.equal(db.prepare('SELECT count(*) AS n FROM tcg_match_results').get().n,6);
  } finally {
    Date.now=realNow;
  }
});

test('Ergo can play and Catch keeps its chosen game format', async () => {
  const {call}=fixture();
  const {tournament}=await call('tournaments/create',admin,{
    ...createBody,name:'Catch-Abend',mode:'catch',variant:'long',flamingoPlays:true
  },201);
  const id=tournament.id;
  await call('tournaments/join','Fuchs',{tournament:id});
  await call('tournaments/join','Otter',{tournament:id});
  await call('tournaments/start',admin,{tournament:id},409);
  await call('tournaments/join',admin,{tournament:id});
  const active=(await call('tournaments/start',admin,{tournament:id})).tournament;
  const game=active.matches.find(m=>m.game);
  const initial=(await call('tournaments/match/current?id='+game.game,game.first)).match;
  assert.equal(initial.goal,6);
  assert.equal(initial.variant,'long');
  const after=(await call('tournaments/match/coin',game.first,{id:game.game,revision:initial.revision,choice:'heads'})).match;
  assert.equal(after.phase,'play');
  assert.equal(after.endAt-after.startAt,600_000);
});

test('normal multiplayer matches still write results through the shared recorder', async () => {
  const {call}=fixture();
  const opened=(await call('lobby/create','Fuchs',{mode:'catch',variant:'short'})).lobby;
  await call('lobby/request','Otter',{code:opened.code});
  const requested=(await call('lobby/current','Fuchs')).lobby.requests[0];
  await call('lobby/decide','Fuchs',{code:opened.code,id:requested.id,decision:'accept'});
  for(const person of ['Fuchs','Otter']) await call('lobby/ready',person,{code:opened.code,ready:true});
  const {match}=await call('match/start','Fuchs',{lobbyCode:opened.code,lobbyRevision:(await call('lobby/current','Fuchs')).lobby.revision});
  await call('match/forfeit','Otter',{lobbyCode:opened.code,gameId:match.id,revision:match.revision});
  const results=await call('results/mine','Fuchs');
  assert.deepEqual(results.opponents,[{opponent:'Otter',mode:'catch',games:1,wins:1,losses:0,draws:0}]);
});


test('Mini-TCG lobby starts a real two-player game, protects private state, and records the result', async () => {
  const {call,db}=fixture();
  await call('tournaments/create',admin,{...createBody,mode:'tcg',variant:'mini'},400);
  const {lobby}=await call('lobby/create','Fuchs',{mode:'tcg',variant:'mini'});
  const room={code:lobby.code};
  assert.equal(lobby.mode,'tcg');
  assert.equal((await call('lobby/current','Otter')).open[0].mode,'tcg');
  await call('lobby/request','Otter',room);
  const {requests}=(await call('lobby/current','Fuchs')).lobby;
  await call('lobby/decide','Fuchs',{...room,id:requests[0].id,decision:'accept'});
  await call('lobby/ready','Otter',{...room,ready:true},409);
  await call('lobby/deck','Fuchs',{...room,deck:'__proto__'},400);
  await call('lobby/deck','Fuchs',{...room,deck:'psychic'});
  await call('lobby/deck','Otter',{...room,deck:'random'});
  assert.equal((await call('lobby/current','Fuchs')).lobby.ownDeck,'psychic');
  assert.equal((await call('lobby/current','Otter')).lobby.ownDeck,'random');
  for(const seat of ['Fuchs','Otter']) await call('lobby/ready',seat,{...room,ready:true});
  const names=['Fuchs','Otter'];
  let {match}=await call('match/start','Fuchs',{lobbyCode:room.code,lobbyRevision:(await call('lobby/current','Fuchs')).lobby.revision});
  assert.equal(match.mode,'tcg');
  assert.equal(match.phase,'coin');
  await call('match/coin','Otter',{lobbyCode:room.code,gameId:match.id,revision:match.revision,choice:'heads'},409);
  ({match}=await call('match/coin','Fuchs',{lobbyCode:room.code,gameId:match.id,revision:match.revision,choice:'heads'}));
  assert.equal(match.endAt-match.startAt,900_000);
  const stored=db.prepare('SELECT state FROM tcg_matches WHERE code=?').get(room.code);
  const state=JSON.parse(stored.state);
  assert.equal(state.replay.deckLists[0].filter(x=>x==='HS/119').length,3);
  assert.equal(state.replay.deckLists[0].filter(x=>x==='PAL/191').length,2);
  state.startAt=Date.now()-20;
  state.actionAt=state.startAt+30000;
  db.prepare('UPDATE tcg_matches SET state=? WHERE code=?').run(JSON.stringify(state),room.code);
  await call('lobby/watch','Dachs',room);
  const watching=(await call('match/current','Dachs')).match;
  assert.equal(watching.spectator,true);
  assert.equal(watching.decision,null);
  assert.equal(watching.replay,undefined);
  assert.ok(watching.game.players.every(p=>p.hand.length===0&&!p.deck&&!p.prizes));
  await call('match/play','Dachs',{lobbyCode:room.code,gameId:watching.id,revision:watching.revision,index:0},403);
  for(let tries=0;tries<40;tries++){
    const views=await Promise.all(names.map(name=>call('match/current',name).then(j=>j.match)));
    for(const view of views){
      assert.equal(view.game.players[1-view.you].hand.length,0);
      assert.equal(view.game.players[1-view.you].deck,undefined);
      assert.equal(view.game.players[1-view.you].prizes,undefined);
      if(view.game.turn===0) assert.equal(view.game.players[1-view.you].active,null);
    }
    const next=views.find(v=>v.decision);
    if(next.decision.prompt==='action'){
      assert.equal(next.game.turn,1);
      assert.ok(next.game.players.every(p=>p.active&&p.prizeCount===3&&p.bench.length===3));
      assert.equal(next.decision.options.some(a=>a.kind==='attack'),false);
      await call('match/play',names[1-next.you],{lobbyCode:room.code,gameId:next.id,revision:next.revision,index:0},409);
      await call('match/play',names[next.you],{lobbyCode:room.code,gameId:next.id,revision:next.revision,index:999},409);
      const ended=(await call('match/play',names[next.you],{lobbyCode:room.code,gameId:next.id,revision:next.revision,index:0})).match;
      assert.equal(ended.game.turn,2);
      await call('match/play',names[next.you],{lobbyCode:room.code,gameId:next.id,revision:next.revision,index:0},409);
      await call('match/forfeit','Otter',{lobbyCode:room.code,gameId:ended.id,revision:ended.revision});
      const results=await call('results/mine','Fuchs');
      assert.deepEqual(results.opponents,[{opponent:'Otter',mode:'tcg',games:1,wins:1,losses:0,draws:0}]);
      assert.equal((await call('results/replay?id='+ended.id,'Fuchs')).replay.mode,'tcg');
      await call('results/replay?id='+ended.id,'Dachs',undefined,404);
      assert.equal((await call('match/current','Fuchs')).match.phase,'finished');
      const archive=(await call('results/recent','Fuchs')).results;
      assert.equal(archive.length,1);
      return;
    }
    const pass=next.decision.options.findIndex(action=>action.kind==='pass');
    await call('match/play',names[next.you],{lobbyCode:room.code,gameId:next.id,revision:next.revision,index:Math.max(0,pass)});
  }
  assert.fail('Opening did not reach the first action');
});

test('Standard TCG full lobby lifecycle with two accounts and separate stored variant', async()=>{
 const {call,db}=fixture();
 const {lobby}=await call('lobby/create','Fuchs',{mode:'tcg',variant:'standard'});
 const room={code:lobby.code};
 assert.equal(db.prepare('SELECT variant FROM tcg_lobbies WHERE code=?').get(room.code).variant,'tcg-standard');
 const open=(await call('lobby/current','Otter')).open[0];
 assert.equal(open.mode,'tcg');assert.equal(open.variant,'standard');
 await call('lobby/request','Otter',room);
 const {requests}=(await call('lobby/current','Fuchs')).lobby;
 await call('lobby/decide','Fuchs',{...room,id:requests[0].id,decision:'accept'});
 await call('lobby/deck','Fuchs',{...room,deck:'fire'},400);
 await call('lobby/deck','Fuchs',{...room,deck:'dragapult-hammers'});
 await call('lobby/deck','Otter',{...room,deck:'alakazam-clefairy'});
 const names=['Fuchs','Otter'];
 for(const name of names)await call('lobby/ready',name,{...room,ready:true});
 let {match}=await call('match/start','Fuchs',{lobbyCode:room.code,lobbyRevision:(await call('lobby/current','Fuchs')).lobby.revision});
 assert.equal(match.variant,'standard');assert.equal(match.goal,6);
 ({match}=await call('match/coin','Fuchs',{lobbyCode:room.code,gameId:match.id,revision:match.revision,choice:'heads'}));
 assert.equal(match.phase,'startChoice');assert.equal(match.game,null);
 const winner=match.turn;
 const load=()=>JSON.parse(db.prepare('SELECT state FROM tcg_matches WHERE code=?').get(room.code).state);
 const store=state=>db.prepare('UPDATE tcg_matches SET state=? WHERE code=?').run(JSON.stringify(state),room.code);
 let state=load();state.choiceAt=Date.now()-10;store(state);
 await call('match/first',names[1-winner],{lobbyCode:room.code,gameId:match.id,revision:match.revision,first:winner},409);
 ({match}=await call('match/first',names[winner],{lobbyCode:room.code,gameId:match.id,revision:match.revision,first:1-winner}));
 assert.equal(match.endAt-match.startAt,1800000);
 state=load();assert.equal(state.replay.first,1-winner);assert.ok(state.replay.deckLists.every(d=>d.length===60));
 state.startAt=Date.now()-10;state.actionAt=state.startAt+30000;store(state);
 await call('lobby/watch','Dachs',room);
 for(let i=0;i<100;i++){
  const views=await Promise.all(names.map(name=>call('match/current',name).then(r=>r.match)));
  for(const v of views){
   assert.equal(v.game.format,'standard');
   assert.equal(v.game.players[1-v.you].hand.length,0);
   assert.equal(v.game.players[1-v.you].deck,undefined);
  }
  const spectator=(await call('match/current','Dachs')).match;
  assert.equal(spectator.decision,null);assert.ok(spectator.game.players.every(p=>p.hand.length===0));
  const v=views.find(v=>v.decision);assert.ok(v);
  if(v.decision.prompt==='action'){
   assert.equal(v.game.current,1-winner);
   assert.ok(v.game.players.every(p=>p.active&&p.prizeCount===6&&p.bench.length===5));
   const end=v.decision.options.findIndex(a=>a.kind==='end');
   await call('match/play',names[1-v.you],{lobbyCode:room.code,gameId:v.id,revision:v.revision,index:end},409);
   const next=(await call('match/play',names[v.you],{lobbyCode:room.code,gameId:v.id,revision:v.revision,index:end})).match;
   await call('match/forfeit','Otter',{lobbyCode:room.code,gameId:next.id,revision:next.revision});
   const archive=(await call('results/recent','Fuchs')).results;
   assert.equal(archive.length,1);assert.equal(archive[0].variant,'standard');assert.equal(archive[0].mode,'tcg');
   const replay=(await call('results/replay?id='+next.id,'Fuchs')).replay;
   assert.equal(replay.variant,'standard');assert.ok(replay.deckLists.every(d=>d.length===60));
   await call('results/replay?id='+next.id,'Dachs',undefined,404);
   return;
  }
  const pass=v.decision.options.findIndex(a=>a.kind==='pass');
  await call('match/play',names[v.you],{lobbyCode:room.code,gameId:v.id,revision:v.revision,index:Math.max(0,pass)});
 }
 assert.fail('Standard opening did not finish');
});

import { STANDARD_TCG_DECKS } from '../site/src/standard-tcg-decks.js';
test('Standard Swiss tournament: eight decks, three rounds, twelve recorded matches',async()=>{
 const {call,db}=fixture(),realNow=Date.now;
 let time=1800000000000;Date.now=()=>time;
 try{
  const names=['Fuchs','Otter','Dachs','Marder','Hase','Elch','Igel','Wolf'];
  const decks=new Map(names.map((name,i)=>[name,STANDARD_TCG_DECKS[i].id]));
  const {tournament}=await call('tournaments/create',admin,{...createBody,mode:'tcg',variant:'standard'},201);
  const id=tournament.id;
  await call('tournaments/join','Fuchs',{tournament:id,deck:'fire'},400);
  for(const [name,deck] of decks){await call('tournaments/join',name,{tournament:id,deck});time++;}
  let current=(await call('tournaments/start',admin,{tournament:id})).tournament;
  assert.equal(current.rounds,3);assert.equal(current.ready,8);
  await call('tournaments/join','Fuchs',{tournament:id,deck:decks.get('Otter')},409);
  const pairs=new Set();
  for(let round=1;round<=3;round++){
   assert.equal(current.round,round);assert.equal(current.matches.length,4);
   for(const pair of current.matches){
    const key=[pair.first,pair.second].sort().join(':');
    assert.ok(!pairs.has(key));pairs.add(key);
    const get=name=>call('tournaments/match/current?id='+pair.game,name).then(r=>r.match);
    let m=await get(pair.first);
    assert.equal(m.variant,'standard');assert.equal(m.goal,6);
    m=(await call('tournaments/match/coin',pair.first,{id:pair.game,revision:m.revision,choice:'heads'})).match;
    assert.equal(m.phase,'startChoice');
    const seats=[pair.first,pair.second],winner=m.turn;
    time=m.choiceAt;
    await call('tournaments/match/first',seats[1-winner],{id:pair.game,revision:m.revision,first:1-winner},409);
    m=(await call('tournaments/match/first',seats[winner],{id:pair.game,revision:m.revision,first:1-winner})).match;
    assert.equal(m.endAt-m.startAt,1800000);
    const row=db.prepare('SELECT state FROM tcg_tournament_pairings WHERE game_id=?').get(pair.game);
    const state=JSON.parse(row.state);
    assert.deepEqual(state.replay.decks,seats.map(n=>decks.get(n)));
    assert.ok(state.replay.deckLists.every(d=>d.length===60));
    time=m.startAt;
    for(let i=0;i<100;i++){
     const views=await Promise.all(seats.map(get));
     for(const v of views){assert.equal(v.game.format,'standard');assert.equal(v.game.players[1-v.you].hand.length,0);}
     const v=views.find(v=>v.decision);assert.ok(v);
     if(v.decision.prompt==='action'){
      assert.ok(v.game.players.every(p=>p.prizeCount===6&&p.bench.length===5));
      const end=v.decision.options.findIndex(a=>a.kind==='end');
      m=(await call('tournaments/match/play',seats[v.you],{id:pair.game,revision:v.revision,index:end,sequence:v.sequence})).match;
      break;
     }
     const pass=v.decision.options.findIndex(a=>a.kind==='pass');
     await call('tournaments/match/play',seats[v.you],{id:pair.game,revision:v.revision,index:Math.max(0,pass),sequence:v.sequence});
     if(i===99)assert.fail('opening not finished');
    }
    m=await get(pair.second);
    await call('tournaments/match/forfeit',pair.second,{id:pair.game,revision:m.revision});
   }
   if(round<3){
    const waiting=(await call('tournaments/current','Fuchs')).tournament;
    assert.equal(waiting.nextAt-time,30000);
    time=waiting.nextAt;
    current=(await call('tournaments/current','Fuchs')).tournament;
   }
  }
  const archived=(await call('tournaments/archive?id='+id,'Fuchs')).tournament;
  assert.equal(archived.status,'finished');assert.equal(archived.results.length,12);
  assert.equal(archived.standings.length,8);
  assert.equal(db.prepare("SELECT count(*) AS n FROM tcg_match_results WHERE mode='tcg' AND variant='standard'").get().n,12);
 }finally{Date.now=realNow;}
});

test('Lobby host controls untimed Standard matches; guests cannot change timing',async()=>{
 const {call,db}=fixture();
 const {lobby}=await call('lobby/create','Fuchs',{mode:'tcg',variant:'standard',timed:false});
 const room={code:lobby.code};
 assert.equal(lobby.timed,false);
 assert.equal((await call('lobby/current','Otter')).open[0].timed,false);
 await call('lobby/request','Otter',room);
 const {requests}=(await call('lobby/current','Fuchs')).lobby;
 await call('lobby/decide','Fuchs',{...room,id:requests[0].id,decision:'accept'});
 await call('lobby/configure','Otter',{...room,mode:'tcg',variant:'standard',timed:true},409);
 for(const timed of [true,false]){
  const v=(await call('lobby/configure','Fuchs',{...room,mode:'tcg',variant:'standard',timed})).lobby;
  assert.equal(v.timed,timed);
  assert.equal((await call('lobby/current','Otter')).lobby.timed,timed);
 }
 await call('lobby/deck','Fuchs',{...room,deck:'dragapult-hammers'});
 await call('lobby/deck','Otter',{...room,deck:'alakazam-clefairy'});
 for(const name of ['Fuchs','Otter'])await call('lobby/ready',name,{...room,ready:true});
 const {match}=await call('match/start','Fuchs',{lobbyCode:room.code,lobbyRevision:(await call('lobby/current','Fuchs')).lobby.revision});
 assert.equal(match.timed,false);assert.equal(match.variant,'standard');
 assert.equal(JSON.parse(db.prepare('SELECT state FROM tcg_matches WHERE code=?').get(room.code).state).timed,false);
});
test('Ergo creates untimed Standard tournament and each launched match inherits timing',async()=>{
 const {call,db}=fixture();
 const {tournament}=await call('tournaments/create',admin,{...createBody,mode:'tcg',variant:'standard',timed:false},201);
 assert.equal(tournament.timed,false);assert.equal(tournament.variant,'standard');
 for(const [name,deck] of [['Fuchs','dragapult-hammers'],['Otter','alakazam-clefairy']])await call('tournaments/join',name,{tournament:tournament.id,deck});
 const active=(await call('tournaments/start',admin,{tournament:tournament.id})).tournament;
 assert.equal(active.timed,false);
 for(const pair of active.matches){
  const {match}=await call('tournaments/match/current?id='+pair.game,pair.first);
  assert.equal(match.timed,false);assert.equal(match.variant,'standard');
  assert.equal(JSON.parse(db.prepare('SELECT state FROM tcg_tournament_pairings WHERE game_id=?').get(pair.game).state).timed,false);
 }
});

test('Lobby timing is propagated for Catch, MES and Mini TCG',async()=>{
 for(const [mode,variant] of [['catch','short'],['catch','long'],['mes','standard'],['tcg','mini']]){
  const {call}=fixture();
  const {lobby}=await call('lobby/create','Fuchs',{mode,variant,timed:false});
  const room={code:lobby.code};
  assert.equal(lobby.timed,false);
  await call('lobby/request','Otter',room);
  const {requests}=(await call('lobby/current','Fuchs')).lobby;
  await call('lobby/decide','Fuchs',{...room,id:requests[0].id,decision:'accept'});
  await call('lobby/configure','Otter',{...room,mode,variant,timed:true},409);
  for(const timed of [true,false]){
   const v=(await call('lobby/configure','Fuchs',{...room,mode,variant,timed})).lobby;
   assert.equal(v.timed,timed);
   assert.equal((await call('lobby/current','Otter')).lobby.timed,timed);
  }
 }
});

