import assert from 'node:assert/strict';
import test from 'node:test';
import { multiplayerFormat, isPlayableFormat, deckFitsFormat } from '../lib/multiplayer-formats.js';
import * as Catch from '../lib/catch-online.js';
import * as MES from '../lib/mes-online.js';

test('keeps the available modes, points, and established match durations', () => {
  for (const [variant, goal] of [['short',4],['long',6]]) {
    assert.equal(isPlayableFormat('catch',variant),true);
    const match=Catch.create(variant,100,[]);
    assert.equal(match.goal,goal);
    assert.equal(Catch.coin(match,'heads',200),true);
    assert.equal(match.endAt-match.startAt,600_000);
  }
  assert.equal(isPlayableFormat('mes','standard'),true);
  const match=MES.create(['fire','water'],100);
  assert.equal(match.goal,3);
  assert.equal(MES.coin(match,'heads',200),true);
  assert.equal(match.endAt-match.startAt,900_000);
  assert.equal(isPlayableFormat('mes','short'),false);
  assert.equal(multiplayerFormat('__proto__','standard'),null);
  assert.equal(multiplayerFormat('catch','constructor'),null);
  assert.equal(multiplayerFormat(['catch'],'short'),null);
});

test('enables both 30-card and 60-card formats', () => {
  for (const [variant, size, time] of [['mini',30,900_000],['standard',60,1_800_000]]) {
    assert.equal(multiplayerFormat('tcg',variant).deckSize,size);
    assert.equal(multiplayerFormat('tcg',variant).durationMs,time);
    assert.equal(isPlayableFormat('tcg',variant),true);
    assert.equal(deckFitsFormat('tcg',variant,Array(size).fill('test-card')),true);
    assert.equal(deckFitsFormat('tcg',variant,Array(size-1).fill('test-card')),false);
    assert.equal(deckFitsFormat('tcg',variant,Array(size+1).fill('test-card')),false);
  }
  assert.equal(deckFitsFormat('tcg','mini',Array(60).fill('test-card')),false);
  assert.equal(deckFitsFormat('tcg','standard',Array(30).fill('test-card')),false);
});

test('rejects missing cards, malformed IDs and formats without deck rules', () => {
  const deck=Array(30).fill('test-card');
  assert.equal(deckFitsFormat('tcg','mini',null),false);
  assert.equal(deckFitsFormat('tcg','mini',Array(30)),false);
  const sparse=deck.slice();
  delete sparse[0];
  assert.equal(deckFitsFormat('tcg','mini',sparse),false);
  for (const wrong of ['', '   ', ' card', 0, null, {}]) {
    assert.equal(deckFitsFormat('tcg','mini',[wrong,...deck.slice(1)]),false);
  }
  assert.equal(deckFitsFormat('mes','standard',deck),false);
  assert.equal(deckFitsFormat('tcg','pocket',deck),false);
});

test('Catch server accepts alternating player actions and rejects wrong player and consumed cards',()=>{
 const s=Catch.create('long',100,[]);Catch.coin(s,'heads',200);
 let now=s.startAt;
 for(let n=0;n<6&&s.phase==='play';n++){
  const p=s.turn,q=1-p,id=s.players[p].hand[0].id,slot=s.board.findIndex(Boolean);
  const before=JSON.stringify(s);
  assert.equal(Catch.play(s,q,id,slot,now),false);
  assert.equal(JSON.stringify(s),before);
  assert.equal(Catch.play(s,p,id,slot,now++),true);
  assert.equal(s.players[p].hand.some(c=>c.id===id),false);
  assert.equal(Catch.play(s,p,id,slot,now),false);
  if(s.phase==='play'){assert.equal(s.turn,q);assert.equal(Catch.publicState(s,q).turn,q);}
 }
});

test('MES server validates fallback targets, consumed cards and alternating turns',()=>{
 const s=MES.create(['grass','lightning'],100);MES.coin(s,'heads',200);
 let now=s.startAt;
 for(let n=0;n<6;n++){
  const p=s.turn,q=1-p;
  const view=MES.publicState(s,p),opponent=MES.publicState(s,q);
  assert.equal(opponent.legal.length,0);
  assert.equal(opponent.game.players[p].hand.length,0);
  const action=view.legal.find(a=>a.kind==='play');
  if(action){
   const before=JSON.stringify(s);
   assert.equal(MES.play(s,q,action,now),false);
   assert.equal(MES.play(s,p,{...action,i:99},now),false);
   assert.equal(JSON.stringify(s),before);
   assert.equal(MES.play(s,p,action,now++),true);
   assert.equal(MES.play(s,p,action,now),false);
   assert.equal(s.game.players[p].hand.some(c=>c.id===action.id),false);
  }
  assert.equal(MES.play(s,p,{kind:'end'},now++),true);
  assert.equal(s.turn,q);
  assert.equal(MES.publicState(s,p).legal.length,0);
  assert.ok(MES.publicState(s,q).legal.length);
 }
});

import * as Mini from '../lib/mini-tcg-online.js';

test('Mini TCG tied rounds retain identity, decks and history with fresh clocks and sequences',()=>{
 const s=Mini.create(['fire','solrock'],100,[1,2,3,4]);
 const id=s.id,decks=structuredClone(s.replay.deckLists);
 assert.equal(Mini.coin(s,'heads',200),true);
 const firstEnd=s.endAt;
 assert.equal(Mini.advance(s,firstEnd),true);
 assert.equal(s.phase,'coin');assert.equal(s.winner,null);
 assert.equal(s.id,id);assert.deepEqual(s.replay.deckLists,decks);
 assert.equal(s.replay.tiebreaker,true);assert.equal(s.replay.rounds.length,1);
 assert.equal(s.replay.rounds[0].end.winner,'draw');
 assert.equal(s.completedDurationMs,900000);
 const seq=Mini.publicState(s,0).sequence;
 assert.equal(Mini.play(s,0,0,firstEnd),false);
 assert.equal(Mini.canConfirm(s,0),false);
 assert.equal(Mini.publicState(s,1).game,null);
 assert.equal(Mini.coin(s,'tails',firstEnd+100),true);
 assert.equal(s.endAt-s.startAt,900000);
 const restored=JSON.parse(JSON.stringify(s));
 for(const seat of [0,1]){
  assert.deepEqual(Mini.publicState(restored,seat),Mini.publicState(s,seat));
  assert.equal(Mini.publicState(s,seat).tiebreaker,true);
 }
 assert.equal(Mini.advance(restored,restored.endAt),true);
 assert.equal(restored.phase,'coin');assert.equal(restored.replay.rounds.length,2);
 assert.equal(restored.completedDurationMs,1800000);
 assert.ok(Mini.publicState(restored,0).sequence>seq);
 assert.equal(restored.id,id);
});

test('Mini TCG non-tied timeout ends the entire match rather than creating another round',()=>{
 const s=Mini.create(['fire','solrock'],100,[1,2,3,4]);
 Mini.coin(s,'heads',200);Mini.advance(s,s.endAt);
 Mini.coin(s,'heads',s.coinDeadline-1);
 s.score=[1,0];
 assert.equal(Mini.advance(s,s.endAt),true);
 assert.equal(s.phase,'finished');assert.equal(s.winner,0);
 assert.equal(s.replay.rounds.length,1);
 assert.equal(Mini.advance(s,s.endAt+1),false);
});

test('Standard server separates deck pools, supports both coin winners and restores private state',()=>{
 assert.equal(Mini.isDeck('fire','standard'),false);
 assert.equal(Mini.isDeck('dragapult-hammers','mini'),false);
 assert.throws(()=>Mini.create(['fire','dragapult-hammers'],100,[1,2,3,4],'standard'));
 for(const winner of [0,1])for(const first of [0,1]){
  const s=Mini.create(['dragapult-hammers','alakazam-clefairy'],100,[1,2,3,4],'standard');
  assert.equal(s.goal,6);
  assert.ok(s.replay.deckLists.every(d=>d.length===60));
  Mini.coin(s,'heads',200);
  // Fix the fixture outcome independently of the secure production RNG.
  s.turn=winner;s.coin.result=winner===0?'heads':'tails';
  assert.equal(s.phase,'startChoice');
  assert.equal(Mini.publicState(s,0).game,null);
  assert.equal(Mini.chooseFirst(s,1-winner,first,s.choiceAt),false);
  assert.equal(Mini.chooseFirst(s,winner,first,s.choiceAt-1),false);
  assert.equal(Mini.chooseFirst(s,winner,2,s.choiceAt),false);
  assert.equal(Mini.chooseFirst(s,winner,first,s.choiceAt),true);
  assert.equal(s.replay.first,first);
  assert.equal(s.endAt-s.startAt,1800000);
  assert.equal(Mini.chooseFirst(s,winner,first,s.startAt),false);
  let now=s.startAt;
  for(let i=0;i<100;i++){
   const views=[0,1].map(seat=>Mini.publicState(s,seat));
   for(const v of views){
    assert.equal(v.game.format,'standard');
    assert.equal(v.game.players[1-v.you].hand.length,0);
    assert.equal(v.game.players[1-v.you].deck,undefined);
    assert.equal(v.game.players[1-v.you].prizes,undefined);
    assert.deepEqual(Mini.publicState(JSON.parse(JSON.stringify(s)),v.you),v);
   }
   const spectator=Mini.publicState(s,0,true);
   assert.equal(spectator.decision,null);
   assert.ok(spectator.game.players.every(p=>p.hand.length===0));
   const v=views.find(v=>v.decision);
   assert.ok(v);
   if(v.decision.prompt==='action'){
    assert.equal(v.game.current,first);
    assert.ok(v.game.players.every(p=>p.active&&p.prizeCount===6&&p.bench.length===5));
    assert.equal(v.decision.options.some(a=>a.kind==='attack'),false);
    assert.equal(Mini.play(s,1-v.you,0,now),false);
    assert.equal(Mini.play(s,v.you,999,now),false);
    const end=v.decision.options.findIndex(a=>a.kind==='end');
    assert.equal(Mini.play(s,v.you,end,now++),true);
    assert.equal(Mini.publicState(s,1-v.you).game.current,1-first);
    break;
   }
   const pass=v.decision.options.findIndex(a=>a.kind==='pass');
   assert.equal(Mini.play(s,v.you,Math.max(0,pass),now++),true);
   if(i===99)assert.fail('opening not finished');
  }
  assert.equal(Mini.advance(s,s.endAt),true);
  assert.equal(s.phase,'finished');
  assert.equal(s.winner,'draw');
  assert.equal(s.replay.tiebreaker,undefined);
 }
});
test('Standard start selection and action timeout are automatic and bounded',()=>{
 const s=Mini.create(['slowking','hydrapple'],100,[9,8,7,6],'standard');
 assert.equal(Mini.advance(s,s.coinDeadline-1),false);
 assert.equal(Mini.advance(s,s.coinDeadline),true);
 const winner=s.turn;
 assert.equal(Mini.chooseFirst(s,winner,1-winner,s.coinDeadline),false);
 assert.equal(Mini.advance(s,s.coinDeadline),true);
 assert.equal(s.replay.first,winner);
 assert.equal(Mini.advance(s,s.actionAt-1),false);
 assert.equal(Mini.advance(s,s.actionAt),true);
 assert.equal(s.replay.events.at(-1)[2],true);
});

test('Untimed matches accept legal moves hours after opening without auto-play',()=>{
 const c=Catch.create('long',100,[],false);Catch.coin(c,'heads',200);
 const m=MES.create(['grass','lightning'],100,false);MES.coin(m,'heads',200);
 for(const [engine,state] of [[Catch,c],[MES,m]]){
  assert.equal(state.endAt,null);assert.equal(state.actionAt,null);
  const late=state.startAt+4*3600000;
  assert.equal(engine.advance(state,late),false);
  assert.equal(engine.publicState(state,state.turn).timed,false);
  if(engine===Catch)assert.equal(engine.play(state,state.turn,state.players[state.turn].hand[0].id,state.board.findIndex(Boolean),late),true);
  else assert.equal(engine.play(state,state.turn,{kind:'end'},late),true);
  assert.equal(state.actionAt,null);
 }
 for(const [variant,decks] of [['mini',['fire','solrock']],['standard',['dragapult-hammers','alakazam-clefairy']]]){
  const state=Mini.create(decks,100,[1,2,3,4],variant,false);
  Mini.coin(state,'heads',200);
  if(variant==='standard')Mini.chooseFirst(state,state.turn,0,state.choiceAt);
  const late=state.startAt+4*3600000;
  assert.equal(state.endAt,null);assert.equal(state.actionAt,null);
  assert.equal(Mini.advance(state,late),false);
  const v=[0,1].map(seat=>Mini.publicState(state,seat)).find(v=>v.decision);
  assert.equal(v.timed,false);
  assert.equal(Mini.play(state,v.you,0,late),true);
  assert.equal(state.actionAt,null);
  assert.equal(Mini.advance(JSON.parse(JSON.stringify(state)),late+3600000),false);
 }
});

import { MINI_DECK_CARDS } from '../site/src/mini-tcg-catalog.js';
test('Standard action timeout resolves all Secret Box categories and Hyper Ball costs in one server update',()=>{
 for(const rule of ['Secret Box','Ultra Ball']){
  const source=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].rule===rule);
  const basic=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind==='pokemon'&&MINI_DECK_CARDS[id].stage===0);
  const categories=['Item','Tool','Supporter','Stadium'].map(kind=>Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind===kind&&id!==source));
  const energy=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind==='Basic Energy');
  let exercised=0;
  for(let seed=1;seed<=40&&exercised<3;seed++){
   const s=Mini.create(['dragapult-hammers','alakazam-clefairy'],100,[seed,2,3,4],'standard');
   // Synthetic legal selection fixture; normal game engine and replay are used.
   s.replay.deckLists[0]=[...Array(12).fill(source),...Array(16).fill(basic),...Array(12).fill(energy),...categories.flatMap(id=>Array(5).fill(id))];
   Mini.coin(s,'heads',200);Mini.chooseFirst(s,s.turn,0,s.choiceAt);
   let now=s.startAt;
   for(let i=0;i<100;i++){
    const v=[0,1].map(seat=>Mini.publicState(s,seat)).find(v=>v.decision);
    if(!v)break;
    if(v.decision.prompt==='action'){
     const index=v.decision.options.findIndex(a=>a.kind==='play'&&a.card===source);
     if(v.you!==0||index<0)break;
     assert.equal(Mini.play(s,0,index,now++),true);
     const before=Mini.publicState(s,0),events=s.replay.events.length;
     assert.equal(before.decision.prompt,'discard');
     assert.equal(Mini.advance(s,s.actionAt),true);
     const after=Mini.publicState(s,0);
     assert.ok(s.replay.events.length-events>=(rule==='Secret Box'?7:3));
     assert.equal(after.decision.prompt,'action');
     assert.ok(s.replay.events.slice(events).every(e=>e[2]===true));
     assert.deepEqual(Mini.publicState(JSON.parse(JSON.stringify(s)),0),after);
     const found=after.game.players[0].hand;
     if(rule==='Secret Box')for(const kind of ['Item','Tool','Supporter','Stadium'])assert.ok(found.some(id=>MINI_DECK_CARDS[id].kind===kind),kind);
     else assert.ok(found.some(id=>MINI_DECK_CARDS[id].kind==='pokemon'));
     exercised++;break;
    }
    const pass=v.decision.options.findIndex(a=>a.kind==='pass');
    assert.equal(Mini.play(s,v.you,Math.max(0,pass),now++),true);
   }
  }
  assert.equal(exercised,3,rule);
 }
});

test('Untimed trainer selections survive long pauses and reconnects',()=>{
 for(const rule of ['Secret Box','Ultra Ball']){
  const source=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].rule===rule);
  const basic=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind==='pokemon'&&MINI_DECK_CARDS[id].stage===0);
  const categories=['Item','Tool','Supporter','Stadium'].map(kind=>Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind===kind&&id!==source));
  const energy=Object.keys(MINI_DECK_CARDS).find(id=>MINI_DECK_CARDS[id].kind==='Basic Energy');
  let exercised=0;
  for(let seed=1;seed<=40&&exercised<3;seed++){
   let s=Mini.create(['dragapult-hammers','alakazam-clefairy'],100,[seed,2,3,4],'standard',false);
   // Synthetic legal selection fixture; normal game engine and replay are used.
   s.replay.deckLists[0]=[...Array(12).fill(source),...Array(16).fill(basic),...Array(12).fill(energy),...categories.flatMap(id=>Array(5).fill(id))];
   Mini.coin(s,'heads',200);Mini.chooseFirst(s,s.turn,0,s.choiceAt);
   let now=s.startAt;
   for(let i=0;i<100;i++){
    const v=[0,1].map(seat=>Mini.publicState(s,seat)).find(v=>v.decision);
    if(!v)break;
    if(v.decision.prompt==='action'){
     const index=v.decision.options.findIndex(a=>a.kind==='play'&&a.card===source);
     if(v.you!==0||index<0)break;
     assert.equal(Mini.play(s,0,index,now++),true);
     const before=Mini.publicState(s,0),events=s.replay.events.length;
     assert.equal(before.decision.prompt,'discard');
     now+=4*3600000;
     s=JSON.parse(JSON.stringify(s));
     assert.equal(Mini.advance(s,now),false);
     assert.equal(s.replay.events.length,events);
     assert.equal(s.actionAt,null);
     // Compare the wire representation: JSON intentionally omits undefined properties.
     assert.deepEqual(JSON.parse(JSON.stringify(Mini.publicState(s,0))),JSON.parse(JSON.stringify(before)));
     assert.equal(Mini.play(s,1,0,now),false);
     assert.equal(Mini.play(s,0,0,now),true);
     assert.equal(s.actionAt,null);
     assert.equal(Mini.advance(s,now+3600000),false);
     exercised++;break;
    }
    const pass=v.decision.options.findIndex(a=>a.kind==='pass');
    assert.equal(Mini.play(s,v.you,Math.max(0,pass),now++),true);
   }
  }
  assert.equal(exercised,3,rule);
 }
});
