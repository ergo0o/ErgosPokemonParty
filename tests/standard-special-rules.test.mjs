import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,attackDamage,retreatCost,missingEnergy,energyUnits} from '../site/src/mini-tcg-match.js';
import {applyMiniTurnEffect} from '../site/src/mini-tcg-turn-effects.js';
import {standardPrefersFirst} from '../site/src/standard-tcg-start.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {chooseMiniTcgAction,remainingPublicCopies,nextTurnDragapult,matchupAdjustment,standardPublicThreat} from '../site/src/mini-tcg-opponent.js';
const u=(id,owner,extra={})=>({owner,stack:[id],energy:[],damage:0,...extra});
const player=(index,active,bench=[])=>({index,active,bench,hand:[],discard:[],deck:[],prizes:Array(6).fill('MEE/13')});
const board=(p,q,stadium=null)=>({format:'standard',turn:4,current:0,players:[p,q],stadium:stadium?{id:stadium,owner:0}:null});
test('Shaymin shields non-rule-box Bench from opposing attack damage but not rule-box Pokemon or Active',()=>{
 const a=u('ASC/160',0),b=u('MEG/54',1),ex=u('MEG/104',1),s=u('DRI/10',1);
 const p=player(0,a),q=player(1,ex,[b,s]);const state=board(p,q);
 assert.equal(attackDamage(state,a,b,90).total,0);
 q.active=b;q.bench=[ex,s];
 assert.equal(attackDamage(state,a,b,90).total,90);
 assert.equal(attackDamage(state,a,ex,90).total,90);
 q.active=ex;q.bench=[b];assert.equal(attackDamage(state,a,b,90).total,90);
});
test('Jamming Tower disables Air Balloon and Binding Mochi without detaching either',()=>{
 const a=u('MEG/104',0,{tool:'ASC/181'}),b=u('MEG/104',1);
 const p=player(0,a),q=player(1,b);const state=board(p,q);
 assert.equal(retreatCost(a,state),1);
 state.stadium={id:'TWM/153',owner:0};assert.equal(retreatCost(a,state),3);assert.equal(a.tool,'ASC/181');
 a.tool='PRE/95';a.poison=true;assert.equal(attackDamage(state,a,b,100).total,100);
 state.stadium=null;assert.equal(attackDamage(state,a,b,100).total,140);
});
function openingMatch(tiebreaker=false){
 const m=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',first:0,tiebreaker,openingHands:[['ASC/158','ASC/158','MEG/127','ASC/184','MEE/5','MEG/119','ASC/99'],['ASC/158','ASC/158','MEG/127','ASC/184','MEE/5','MEG/119','ASC/99']]});
 for(let i=0;i<50&&m.decision?.prompt!=='action';i++){
   const pass=m.decision.options.findIndex(a=>a.kind==='pass');
   m.dispatch(pass>=0?pass:0);
 }
 assert.equal(m.decision.prompt,'action');return m;
}
function pick(m,pred){const i=m.decision.options.findIndex(pred);assert.ok(i>=0,JSON.stringify(m.decision.options.map(a=>[a.kind,a.card])));m.dispatch(i);}
test('Risky Ruins marks non-Darkness Basics benched from hand and from search',()=>{
 const m=openingMatch();
 pick(m,a=>a.kind==='stadium'&&a.card==='MEG/127');
 pick(m,a=>a.kind==='bench'&&a.card==='ASC/158');
 assert.equal(m.state.players[0].bench.filter(Boolean)[0].damage,20);
 pick(m,a=>a.kind==='play'&&a.card==='ASC/184');
 pick(m,a=>a.card==='ASC/158');
 assert.equal(m.state.players[0].bench.filter(Boolean).at(-1).damage,20);
});
test('Genesect prohibits ACE SPEC Energy even when Jamming Tower is in play',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 q.bench[0]=u('SFA/40',1,{id:100,tool:'ASC/181',putOnTurn:0});
 p.hand.push('SSP/191');m.state.stadium={id:'TWM/153',owner:1};
 pick(m,a=>a.kind==='attach'&&a.card==='MEE/5');
 // Re-evaluate next player's turn then return to player zero with a fresh attachment allowance.
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='attach'&&a.card==='SSP/191'));
 q.bench[0].tool=null;
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(m.decision.options.some(a=>a.kind==='attach'&&a.card==='SSP/191'));
});
test('All 64 starting preferences are defined and matchup overrides are intentional',()=>{
 for(const d of STANDARD_TCG_DECKS)for(const q of STANDARD_TCG_DECKS)assert.equal(typeof standardPrefersFirst(d.id,q.id),'boolean');
 assert.equal(standardPrefersFirst('mega-excadrill','dragapult-hammers'),false);
 assert.equal(standardPrefersFirst('mega-excadrill','hydrapple'),true);
 assert.equal(standardPrefersFirst('mega-lucario','hydrapple'),true);
 assert.equal(standardPrefersFirst('dragapult-hammers','basic-box'),false);
 assert.equal(standardPrefersFirst('dragapult-hammers','hydrapple'),true);
});
test('Academy protects an evolution from potential hand disruption without a ready attack',()=>{
 const p=player(0,u('ASC/158',0)),q=player(1,u('MEG/54',1));
 p.deckId='dragapult-hammers';q.deckId='alakazam-clefairy';p.hand=['ASC/159','MEE/5'];q.hand=['unknown','unknown','unknown'];p.prizes.length=3;
 const state=board(p,q,'SFA/54');state.lastProgressTurn=4;state.attached=true;
 const d={player:0,prompt:'action',options:[{kind:'end'},{kind:'useStadium',card:'SFA/54'}]};
 assert.equal(chooseMiniTcgAction(state,d,'pro'),1);
 const top={player:0,prompt:'topDeck',options:[{kind:'pass'},{kind:'card',card:'ASC/159'},{kind:'card',card:'MEE/5'}]};
 assert.equal(chooseMiniTcgAction(state,top,'pro'),1);
 state.turn=20;assert.equal(chooseMiniTcgAction(state,d,'pro'),0);
});

for(const targetBench of [true,false]){
 test('Battle Cage '+(targetBench?'prevents':'allows')+' Munkidori damage counter transfer '+(targetBench?'to Bench':'to Active'),()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  const source=p.active;source.damage=30;
  p.bench[0]=u('TWM/95',0,{id:101,energy:['MEE/15'],putOnTurn:0});
  q.bench[0]=u('ASC/158',1,{id:102,putOnTurn:0});
  m.state.stadium={id:'PFL/85',owner:1};
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='ability'&&a.card==='TWM/95');
  if(m.decision.prompt==='moveCountersFrom')pick(m,a=>a.target?.id===source.id);
  const target=targetBench?q.bench[0]:q.active;
  pick(m,a=>a.target?.id===target.id);
  pick(m,a=>a.number===3);
  assert.equal(source.damage,targetBench?30:0);
  assert.equal(target.damage,targetBench?0:30);
 });
}
test('Watchtower suppresses active Colorless draw ability',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active=u('MEG/104',0,{id:103,putOnTurn:0});
 m.state.stadium={id:'DRI/180',owner:1};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='MEG/104'));
 m.state.stadium=null;
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(m.decision.options.some(a=>a.kind==='ability'&&a.card==='MEG/104'));
});
test('Watchtower suppresses Tornadus entry ability',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 q.bench[0]=u('ASC/158',1,{id:104,putOnTurn:0});
 p.hand.push('BRS/126');m.state.stadium={id:'DRI/180',owner:1};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 const before=q.active;
 pick(m,a=>a.kind==='bench'&&a.card==='BRS/126');
 assert.equal(m.decision.prompt,'action');
 assert.equal(q.active,before);
});

test('Battle Cage prevents Phantom Dive bench counters but not active attack damage',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('ASC/160',0,{id:110,energy:['MEE/2','MEE/5','MEE/7'],putOnTurn:0});
 q.active=u('MEG/104',1,{id:111,putOnTurn:0});
 q.bench[0]=u('ASC/158',1,{id:112,putOnTurn:0});
 m.state.stadium={id:'PFL/85',owner:1};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
 for(let i=0;i<6&&m.decision?.prompt==='spreadCounter';i++)pick(m,a=>a.target?.id===112);
 assert.equal(q.bench[0].damage,0);
 assert.ok(q.active.damage>0);
});
test('Watchtower prevents Eevee evolution exception on first turn',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active=u('SSP/143',0,{id:113,putOnTurn:0});
 p.hand.push('SFA/22');
 m.state.stadium={id:'DRI/180',owner:1};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 p.active.putOnTurn=m.state.turn+2;
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='evolve'&&a.card==='SFA/22'));
 m.state.stadium=null;p.active.putOnTurn=m.state.turn+2;
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(m.decision.options.some(a=>a.kind==='evolve'&&a.card==='SFA/22'));
});

test('Cornerstone protection respects ability suppression and attacks bypassing defensive effects',()=>{
 const a=u('MEG/104',0),b=u('TWM/112',1);
 const state=board(player(0,a),player(1,b));
 assert.equal(attackDamage(state,a,b,100).total,0);
 state.stadium={id:'DRI/180',owner:0};
 assert.equal(attackDamage(state,a,b,100).total,100);
 state.stadium=null;
 assert.equal(attackDamage(state,a,b,100,{ignoreTargetEffects:true}).total,100);
});
test('Tera bench protection prevents damage from both players',()=>{
 const a=u('ASC/160',0),b=u('TWM/112',1),c=u('TWM/25',0);
 const state=board(player(0,a,[c]),player(1,u('MEG/104',1),[b]));
 assert.equal(attackDamage(state,a,b,100).total,0);
 assert.equal(attackDamage(state,a,c,100).total,0);
});

test('Boomerang Energy returns when discarded by its own Pokemon attack',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('BRS/24',0,{id:120,energy:['MEE/2','TWM/166'],putOnTurn:0});
 q.active=u('MEG/104',1,{id:121,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 pick(m,a=>a.card==='TWM/166');
 assert.ok(p.active.energy.includes('TWM/166'));
 assert.ok(!p.discard.includes('TWM/166'));
});
for(const jammed of [false,true]){
 test('Powerglass '+(jammed?'is suppressed by Jamming Tower':'recovers basic energy at end of turn'),()=>{
  const m=openingMatch(),p=m.state.players[0];
  p.active.tool='SFA/63';p.discard.push('MEE/5','TWM/166');
  if(jammed)m.state.stadium={id:'TWM/153',owner:1};
  pick(m,a=>a.kind==='end');
  if(!jammed){
   assert.equal(m.decision.prompt,'recoverEnergy');
   assert.ok(!m.decision.options.some(a=>a.card==='TWM/166'));
   pick(m,a=>a.card==='MEE/5');
  }
  assert.equal(p.active.energy.includes('MEE/5'),!jammed);
  assert.equal(p.discard.includes('MEE/5'),jammed);
 });
 test('Handheld Fan '+(jammed?'is suppressed by Jamming Tower':'moves energy to attacker Bench'),()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('ASC/158',0,{id:122,energy:['MEE/5'],putOnTurn:0});
  p.bench[0]=u('ASC/158',0,{id:123,putOnTurn:0});
  q.active=u('MEG/104',1,{id:124,tool:'TWM/150',putOnTurn:0});
  if(jammed)m.state.stadium={id:'TWM/153',owner:1};
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  if(m.decision?.prompt==='transferAttached')pick(m,a=>a.card==='MEE/5');
  if(m.decision?.prompt==='accelerate')pick(m,a=>a.target?.id===123);
  assert.equal(p.active.energy.includes('MEE/5'),jammed);
  assert.equal(p.bench[0].energy.includes('MEE/5'),!jammed);
 });
}

test('Boomerang Energy stays discarded when paying retreat cost',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active=u('ASC/158',0,{id:125,energy:['TWM/166'],putOnTurn:0});
 p.bench[0]=u('ASC/158',0,{id:126,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='retreat'&&a.target?.id===126);
 assert.ok(p.discard.includes('TWM/166'));
 assert.equal(p.bench[0].energy.length,0);
});
test('Powerglass is optional and does not attach when declined',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active.tool='SFA/63';p.discard.push('MEE/5');
 pick(m,a=>a.kind==='end');
 assert.equal(m.decision.prompt,'recoverEnergy');
 pick(m,a=>a.kind==='pass');
 assert.ok(p.discard.includes('MEE/5'));
 assert.ok(!p.active.energy.includes('MEE/5'));
});
test('Handheld Fan moves energy before knockout cleanup',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('ASC/158',0,{id:127,energy:['MEE/5'],putOnTurn:0});
 p.bench[0]=u('ASC/158',0,{id:128,putOnTurn:0});
 q.active=u('BRS/24',1,{id:129,tool:'TWM/150',damage:40,putOnTurn:0});
 q.bench[0]=u('ASC/158',1,{id:130,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 if(m.decision?.prompt==='transferAttached')pick(m,a=>a.card==='MEE/5');
 if(m.decision?.prompt==='accelerate')pick(m,a=>a.target?.id===128);
 assert.ok(p.bench[0].energy.includes('MEE/5'));
 assert.ok(!p.active.energy.includes('MEE/5'));
 assert.ok(q.discard.includes('TWM/150'));
});

test('Luminous Energy supplies only one energy and loses rainbow typing with another special energy',()=>{
 const a=u('ASC/158',0,{energy:['PAL/191']});
 assert.equal(missingEnergy(a,'P'),0);
 assert.equal(missingEnergy(a,'RP'),1);
 a.energy.push('MEE/5');assert.equal(missingEnergy(a,'RP'),0);
 a.energy.push('TEF/161');assert.equal(missingEnergy(a,'RP'),1);
});
test('Ignition Energy supplies three colorless only on evolved Pokemon and is discarded at end of turn',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active.energy=['WHT/86'];
 assert.equal(missingEnergy(p.active,'CCC'),2);
 p.active.stack=['ASC/158','ASC/159'];
 assert.equal(missingEnergy(p.active,'CCC'),0);
 pick(m,a=>a.kind==='end');
 assert.ok(p.discard.includes('WHT/86'));
 assert.ok(!p.active.energy.includes('WHT/86'));
});
test('Enriching Energy draws four cards when attached from hand',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.hand.push('SSP/191');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 const n=p.hand.length;
 pick(m,a=>a.kind==='attach'&&a.card==='SSP/191');
 assert.equal(p.hand.length,n+3);
 assert.ok(p.active.energy.includes('SSP/191'));
});
test('Telepathic Psychic Energy searches only Psychic Basics and allows two choices',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active=u('MEG/54',0,{id:140,putOnTurn:0});
 p.hand.push('POR/88');p.deck.push('MEG/54','MEG/54','MEG/55');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attach'&&a.card==='POR/88'&&a.target?.id===140);
 for(let i=0;i<2;i++){
  assert.equal(m.decision.prompt,'searchBench');
  assert.ok(!m.decision.options.some(a=>a.card==='MEG/55'||a.card==='ASC/158'));
  pick(m,a=>a.card==='MEG/54');
 }
 assert.equal(p.bench.filter(b=>b?.stack[0]==='MEG/54').length,2);
});
for(const [energy,id,protectedTarget] of [['TEF/161','ASC/158',true],['POR/87','MEG/76',true],['POR/87','ASC/158',false]]){
 test(energy+' counter protection on '+id,()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('ASC/160',0,{id:141,energy:['MEE/2','MEE/5','MEE/7'],putOnTurn:0});
  q.active=u('MEG/104',1,{id:142,putOnTurn:0});
  q.bench[0]=u(id,1,{id:143,energy:[energy],putOnTurn:0});
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
  for(let i=0;i<6&&m.decision?.prompt==='spreadCounter';i++)pick(m,a=>a.target?.id===143);
  assert.equal(q.bench[0].damage,protectedTarget?0:60);
  assert.ok(q.active.damage>0);
 });
}

test('Gloria excludes Basic Pokemon with Rule Boxes from search',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.hand.push('BRS/141');p.deck.push('MEG/104','MEG/54');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='play'&&a.card==='BRS/141');
 assert.ok(m.decision.options.some(a=>a.card==='MEG/54'));
 assert.ok(!m.decision.options.some(a=>a.card==='MEG/104'));
 pick(m,a=>a.card==='MEG/54');
 assert.ok(p.bench.some(b=>b?.stack[0]==='MEG/54'));
});
test('Wondrous Patch cannot target Active or non-Psychic Bench',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.active=u('MEG/54',0,{id:150,putOnTurn:0});
 p.bench[0]=u('ASC/158',0,{id:151,putOnTurn:0});
 p.hand.push('PFL/94');p.discard.push('MEE/5','MEE/2');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='PFL/94'));
 p.bench[1]=u('MEG/54',0,{id:152,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='play'&&a.card==='PFL/94');
 if(m.decision.prompt==='accelerate'){
  assert.ok(m.decision.options.every(a=>a.target?.id===152));
  pick(m,a=>a.target?.id===152);
 }
 if(m.decision.prompt==='recoverEnergy'){
  assert.ok(m.decision.options.every(a=>a.card==='MEE/5'));
  pick(m,a=>a.card==='MEE/5');
 }
 assert.deepEqual(p.bench[1].energy,['MEE/5']);
 assert.equal(p.active.energy.length,0);
});

test('Precious Trolley permits Rule Box Basics but excludes evolutions',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.hand.push('SSP/185');p.deck.push('MEG/104','ASC/160');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='play'&&a.card==='SSP/185');
 assert.ok(m.decision.options.some(a=>a.card==='MEG/104'));
 assert.ok(!m.decision.options.some(a=>a.card==='ASC/160'));
 pick(m,a=>a.card==='MEG/104');
 assert.ok(p.bench.some(b=>b?.stack[0]==='MEG/104'));
});
test('Unfair Stamp requires knockout on previous opponent turn and resets hands to five and two',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.hand.push('TWM/165');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='TWM/165'));
 pick(m,a=>a.kind==='end');
 p.lastOpponentTurnKnockout=m.state.turn;
 pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='play'&&a.card==='TWM/165');
 assert.equal(p.hand.length,5);assert.equal(q.hand.length,2);
});
test('Secret Box requires three other cards in hand',()=>{
 const m=openingMatch(),p=m.state.players[0];
 pick(m,a=>a.kind==='end');
 p.hand=['TWM/163','MEE/5'];
 pick(m,a=>a.kind==='end');
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='TWM/163'));
 pick(m,a=>a.kind==='end');
 p.hand=['TWM/163','MEE/5','MEE/2','MEE/7'];
 pick(m,a=>a.kind==='end');
 assert.ok(m.decision.options.some(a=>a.kind==='play'&&a.card==='TWM/163'));
});

test('Dig prevents opposing attack damage on the next turn but not attacks ignoring effects',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 m.state.random=()=>0;
 p.active=u('TEF/128',0,{id:160,energy:['MEE/5','MEE/5'],putOnTurn:0});
 q.active=u('MEG/104',1,{id:161,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
 assert.equal(attackDamage(m.state,q.active,p.active,100).total,0);
 assert.equal(attackDamage(m.state,q.active,p.active,100,{ignoreTargetEffects:true}).total,100);
 pick(m,a=>a.kind==='end');
 assert.equal(attackDamage(m.state,q.active,p.active,100).total,100);
});

test('Forest of Vitality permits consecutive Grass evolutions',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.hand.push('TWM/17','TWM/18','SCR/14','MEG/125');
 m.state.stadium={id:'MEG/117',owner:0};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='bench'&&a.card==='TWM/17');
 const unit=p.bench.find(u=>u?.stack.at(-1)==='TWM/17');
 assert.ok(unit);
 pick(m,a=>a.kind==='evolve'&&a.card==='TWM/18'&&a.target===unit);
 pick(m,a=>a.kind==='evolve'&&a.card==='SCR/14'&&a.target===unit);
 assert.deepEqual(unit.stack,['TWM/17','TWM/18','SCR/14']);
});
test('Handheld Fan on Bench does not move energy after bench attack damage',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('SFA/47',0,{id:901,energy:['MEE/11','MEE/11','MEE/16','MEE/16','MEE/5'],putOnTurn:0});
 p.bench[0]=u('ASC/158',0,{id:902,putOnTurn:0});
 q.active=u('MEG/104',1,{id:903,putOnTurn:0});
 q.bench[0]=u('MEG/104',1,{id:904,tool:'TWM/150',putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 if(m.decision?.prompt==='snipe')pick(m,a=>a.target?.id===904);
 assert.equal(q.bench[0].damage,110);
 assert.equal(p.bench[0].energy.length,0);
});

test('Forest of Vitality does not allow Rare Candy on a newly benched Basic',()=>{
 const m=openingMatch(),p=m.state.players[0];
 // Isolate the evolution line from randomly drawn Dragapult deck cards.
 p.deck=Array(12).fill('MEE/5');
 p.hand=['TWM/17','SCR/14','MEG/125'];
 m.state.stadium={id:'MEG/117',owner:0};
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='bench'&&a.card==='TWM/17');
 const unit=p.bench.find(u=>u?.stack.at(-1)==='TWM/17');
 assert.ok(unit);
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='MEG/125'));
 assert.deepEqual(unit.stack,['TWM/17']);
 // Positive control: on the next own turn the same target becomes eligible.
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='play'&&a.card==='MEG/125');
 if(m.decision.prompt==='rareCandyTarget')pick(m,a=>a.target===unit);
 if(m.decision.prompt==='rareCandy')pick(m,a=>a.card==='SCR/14');
 assert.deepEqual(unit.stack,['TWM/17','SCR/14']);
});

for(const [label,activeEnergy,benchEnergy,shouldSwitch] of [
 ['unprotected Active',[],[],true],
 ['Mist Energy on Active',['TEF/161'],[],false],
 ['Mist Energy on Bench',[],['TEF/161'],true],
]){
 test('Bayleef forced switch: '+label,()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('MEG/9',0,{id:920,energy:['MEE/9','MEE/5'],putOnTurn:0});
  const original=u('MEG/104',1,{id:921,energy:activeEnergy,putOnTurn:0});
  const replacement=u('MEG/104',1,{id:922,energy:benchEnergy,putOnTurn:0});
  q.active=original;q.bench=q.bench.map(()=>null);q.bench[0]=replacement;
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  if(m.decision?.prompt==='forcedSwitch')pick(m,a=>a.target===replacement);
  assert.equal(original.damage,50);
  assert.equal(q.active,shouldSwitch?replacement:original);
  assert.equal(q.bench[0],shouldSwitch?original:replacement);
 });
}

for(const [label,energy,protectedTarget] of [
 ['no protection',[],false],
 ['Mist Energy',['TEF/161'],true],
 ['Rock Fighting Energy on non-Fighting Pokemon',['POR/87'],false],
]){
 test('Drapion poison and paralysis: '+label,()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  const attacker=u('POR/52',0,{id:930,energy:['MEE/7','MEE/7','MEE/7'],putOnTurn:0});
  const target=u('MEG/104',1,{id:931,energy,putOnTurn:0});
  p.active=attacker;q.active=target;
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
  assert.equal(Boolean(target.poison),!protectedTarget);
  assert.equal(Boolean(target.paralyzed),!protectedTarget);
  assert.equal(target.damage,protectedTarget?100:110);
  assert.equal(attacker.damage,70);
 });
}
test('Rock Fighting Energy prevents Drapion conditions on a Fighting Pokemon',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('POR/52',0,{id:932,energy:['MEE/7','MEE/7','MEE/7'],putOnTurn:0});
 const target=u('MEG/77',1,{id:933,energy:['POR/87'],putOnTurn:0});
 q.active=target;
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
 assert.ok(target.damage>0);
 assert.equal(Boolean(target.poison),false);
 assert.equal(Boolean(target.paralyzed),false);
});

test('Evolution clears poison and paralysis but preserves damage, energy and tool',()=>{
 const m=openingMatch(),p=m.state.players[0];
 const unit=u('ASC/158',0,{id:940,putOnTurn:0,damage:10,energy:['MEE/5'],tool:'ASC/181'});
 p.active=unit;p.hand=['ASC/159'];p.deck=Array(12).fill('MEE/5');
 pick(m,a=>a.kind==='end');
 unit.poison=true;unit.paralyzed=true;unit.paralyzedTurn=m.state.turn;
 pick(m,a=>a.kind==='end');
 const damage=unit.damage;
 pick(m,a=>a.kind==='evolve'&&a.card==='ASC/159'&&a.target===unit);
 assert.deepEqual(unit.stack,['ASC/158','ASC/159']);
 assert.ok(!unit.poison&&!unit.paralyzed);
 assert.equal(unit.paralyzedTurn,undefined);
 assert.equal(unit.damage,damage);
 assert.deepEqual(unit.energy,['MEE/5']);assert.equal(unit.tool,'ASC/181');
});
for(const condition of ['paralyzed','asleep']){
 test('Switch Item clears '+condition+' and poison while manual retreat and attacks are blocked',()=>{
  const m=openingMatch(),p=m.state.players[0];
  const original=u('MEG/104',0,{id:941,putOnTurn:0,damage:20,energy:['MEE/5','MEE/5','MEE/5'],tool:'ASC/181'});
  const replacement=u('ASC/158',0,{id:942,putOnTurn:0});
  p.active=original;p.bench=p.bench.map(()=>null);p.bench[0]=replacement;
  p.hand=['MEG/130'];p.deck=Array(12).fill('MEE/5');
  pick(m,a=>a.kind==='end');
  original[condition]=true;original.poison=true;
  if(condition==='paralyzed')original.paralyzedTurn=m.state.turn;
  m.state.random=()=>0.99;
  pick(m,a=>a.kind==='end');
  assert.ok(original[condition]);
  assert.ok(!m.decision.options.some(a=>a.kind==='retreat'||a.kind==='attack'));
  const damage=original.damage;
  pick(m,a=>a.kind==='play'&&a.card==='MEG/130');
  if(m.decision?.prompt==='switch')pick(m,a=>a.target===replacement);
  assert.equal(p.active,replacement);assert.equal(p.bench[0],original);
  assert.ok(!original[condition]&&!original.poison);
  assert.equal(original.paralyzedTurn,undefined);
  assert.equal(original.damage,damage);
  assert.deepEqual(original.energy,['MEE/5','MEE/5','MEE/5']);assert.equal(original.tool,'ASC/181');
 });
}

test('Lillies Clefairy grants Psychic weakness to opposing Active Dragon only',()=>{
 const a=u('SFA/22',0),c=u('JTG/56',0),d=u('ASC/160',1),b=u('ASC/158',1);
 const p=player(0,a,[c]),q=player(1,d,[b]),state=board(p,q);
 assert.equal(attackDamage(state,a,d,90).total,180);
 assert.equal(attackDamage(state,a,b,90).total,90);
 assert.equal(attackDamage(state,a,d,90,{ignoreWeakness:true}).total,90);
 p.bench=[];assert.equal(attackDamage(state,a,d,90).total,90);
 q.bench.push(u('JTG/56',1));assert.equal(attackDamage(state,a,d,90).total,90);
});
test('Stacked attacker bonuses apply before weakness and defender reduction after it',()=>{
 const a=u('MEG/77',0,{poison:true,tool:'PRE/95'}),d=u('MEG/104',1);
 const p=player(0,a),q=player(1,d),state=board(p,q);
 p.blackBeltTurn=4;
 applyMiniTurnEffect(p,'fightingDamageBonus',4,{amount:30,stack:true});
 applyMiniTurnEffect(p,'fightingDamageBonus',4,{amount:30,stack:true});
 applyMiniTurnEffect(d,'attackDamageTaken',4,{amount:-30});
 assert.equal(attackDamage(state,a,d,130).total,510);
 assert.equal(attackDamage(state,a,d,130,{ignoreTargetEffects:true}).total,540);
 state.turn=5;assert.equal(attackDamage(state,a,d,130).total,340);
});
test('Resistance and defensive reduction cannot produce negative attack damage',()=>{
 const a=u('MEG/76',0),d=u('SSP/76',1);
 const state=board(player(0,a),player(1,d));
 applyMiniTurnEffect(d,'attackDamageTaken',4,{amount:-30});
 assert.equal(attackDamage(state,a,d,20).total,0);
 assert.equal(attackDamage(state,a,d,100).total,40);
 assert.equal(attackDamage(state,a,d,100,{ignoreResistance:true}).total,70);
 assert.equal(attackDamage(state,a,d,100,{ignoreTargetEffects:true}).total,70);
});

for(const [id,damage,tool,stadium,count] of [
 ['MEG/54',0,null,null,1],
 ['ASC/160',260,null,null,2],
 ['MEG/104',240,null,null,3],
 ['JTG/56',130,'JTG/151',null,1],
 ['JTG/56',130,'JTG/151','TWM/153',2],
]){
 test('Prize count for '+id+' with stadium '+stadium,()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('ASC/160',0,{id:950,energy:['MEE/5'],putOnTurn:0});
  q.active=u(id,1,{id:951,damage,tool,putOnTurn:0});
  q.bench=q.bench.map(()=>null);q.bench[0]=u('MEG/104',1,{id:952,putOnTurn:0});
  m.state.stadium=stadium?{id:stadium,owner:0}:null;
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  const before=p.prizes.length;
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
  if(m.decision?.prompt==='promote')pick(m,a=>a.target?.id===952);
  assert.equal(p.prizes.length,before-count);
  assert.equal(q.active.id,952);
  assert.ok(q.discard.includes(id));
 });
}
test('Lillies Pearl does not reduce prizes for a poison checkup knockout',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 q.active=u('JTG/56',1,{id:953,damage:180,poison:true,tool:'JTG/151',putOnTurn:0});
 q.bench=q.bench.map(()=>null);q.bench[0]=u('MEG/104',1,{id:954,putOnTurn:0});
 const before=p.prizes.length;
 pick(m,a=>a.kind==='end');
 while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
 if(m.decision?.prompt==='promote')pick(m,a=>a.target?.id===954);
 assert.equal(p.prizes.length,before-2);
});

test('Phantom Dive collects prizes for simultaneous Active and Bench knockouts',()=>{
 const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
 p.active=u('ASC/160',0,{id:960,energy:['MEE/2','MEE/5'],putOnTurn:0});
 q.active=u('JTG/56',1,{id:961,putOnTurn:0});
 q.bench=q.bench.map(()=>null);
 q.bench[0]=u('MEG/54',1,{id:962,putOnTurn:0});
 q.bench[1]=u('MEG/104',1,{id:963,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 const before=p.prizes.length;
 pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
 for(let i=0;i<6&&m.decision?.prompt==='spreadCounter';i++)pick(m,a=>a.target?.id=== (i<5?962:963));
 while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
 if(m.decision?.prompt==='promote')pick(m,a=>a.target?.id===963);
 assert.equal(p.prizes.length,before-3);
 assert.equal(q.active.id,963);
 assert.ok(q.discard.includes('JTG/56')&&q.discard.includes('MEG/54'));
});
for(const [label,prizes,hasBench] of [['last prize',1,true],['last Pokemon',6,false]]){
 test('Standard victory by '+label,()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('ASC/160',0,{id:964,energy:['MEE/5'],putOnTurn:0});
  q.active=u('MEG/54',1,{id:965,putOnTurn:0});
  q.bench=q.bench.map(()=>null);
  if(hasBench)q.bench[0]=u('MEG/104',1,{id:966,putOnTurn:0});
  p.prizes=p.prizes.slice(0,prizes);
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
  assert.equal(m.state.result?.winner,0);
  assert.equal(m.decision,null);
 });
}
for(const unequal of [false,true]){
 test('Simultaneous poison knockouts with '+(unequal?'unequal':'equal')+' victory conditions',()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('MEG/54',0,{id:967,damage:40,poison:true,putOnTurn:0});
  q.active=u('MEG/54',1,{id:968,damage:40,poison:true,putOnTurn:0});
  p.bench=p.bench.map(()=>null);q.bench=q.bench.map(()=>null);
  if(unequal)p.prizes=p.prizes.slice(0,1);
  pick(m,a=>a.kind==='end');
  while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
  assert.ok(m.state.result);
  assert.equal(m.state.result.winner,unequal?0:null);
 });
}
test('Drawing the final deck card is legal; next empty-deck turn loses',()=>{
 const m=openingMatch(),p=m.state.players[0];
 p.deck=['MEE/5'];p.knownBottom=[];
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.equal(p.deck.length,0);
 assert.equal(m.state.result,null);
 assert.equal(m.decision.prompt,'action');
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 assert.deepEqual(m.state.result,{winner:1,reason:'deck'});
 assert.equal(m.decision,null);
});

test('Standard TCG tiebreaker starts with six prizes and ends after first prize lead',()=>{
 const m=openingMatch(true),p=m.state.players[0],q=m.state.players[1];
 assert.deepEqual(m.state.players.map(p=>p.prizes.length),[6,6]);
 p.active=u('ASC/160',0,{id:970,energy:['MEE/5'],putOnTurn:0});
 q.active=u('MEG/54',1,{id:971,putOnTurn:0});
 q.bench=q.bench.map(()=>null);q.bench[0]=u('MEG/104',1,{id:972,putOnTurn:0});
 pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 while(m.decision?.prompt==='prize')pick(m,a=>a.kind==='prize');
 assert.equal(p.prizes.length,5);
 assert.deepEqual(m.state.result,{winner:0,reason:'tiebreaker'});
});

for(const count of [0,1,2,3]){
 test('Mega Lucario Aura Jab allows '+count+' basic Fighting Energy attachments',()=>{
  const m=openingMatch(),p=m.state.players[0],q=m.state.players[1];
  p.active=u('MEG/77',0,{id:801,energy:['HS/120'],putOnTurn:0});
  p.bench[0]=u('MEG/76',0,{id:802,putOnTurn:0});
  q.active=u('MEG/104',1,{id:803,putOnTurn:0});
  p.discard.push('HS/120','HS/120','HS/120');
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  for(let i=0;i<count;i++){
   assert.equal(m.decision.prompt,'recoverEnergy');
   pick(m,a=>a.card==='HS/120');
   if(m.decision?.prompt==='accelerate')pick(m,a=>a.target?.id===802);
  }
  if(count<3){assert.equal(m.decision.prompt,'recoverEnergy');pick(m,a=>a.kind==='pass');}
  assert.equal(p.bench[0].energy.length,count);
  assert.equal(p.discard.filter(id=>id==='HS/120').length,3-count);
 });
}

import {auraJabMission,phantomDiveMission,megaPrizeMission,ignitionMission,conditionMission,stadiumMission,trainerExamMission} from '../site/src/standard-tcg-scenarios.js';
for(const n of [0,1,2,3]){
 test('Prepared Aura Jab tutorial: '+n+' attachments, goal only with three',()=>{
  const tutorial=auraJabMission(()=>{});
  const m=createMiniTcgMatch(['mega-lucario','dragapult-hammers'],{format:'standard',tutorialScenario:tutorial.scenario});
  assert.equal(m.decision.prompt,'action');
  assert.equal(m.state.current,0);
  assert.equal(m.state.players[0].active.stack.at(-1),'MEG/77');
  assert.equal(tutorial.goal(m.state),false);
  pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
  for(let i=0;i<n;i++){
   assert.equal(m.decision.prompt,'recoverEnergy');
   pick(m,a=>a.card==='HS/120');
   if(m.decision?.prompt==='accelerate')pick(m,a=>a.target===m.state.players[0].bench[0]);
  }
  if(n<3)pick(m,a=>a.kind==='pass');
  assert.equal(m.state.players[1].active.damage,130);
  assert.equal(m.state.players[0].bench[0].energy.length,n);
  assert.equal(tutorial.goal(m.state),n===3);
  assert.equal(m.state.current,1);
  assert.equal(tutorial.scenario.players[0].discard.length,3);
 });
}
test('Prepared Aura Jab tutorial cannot be used online or as a tiebreaker',()=>{
 const tutorialScenario=auraJabMission(()=>{}).scenario;
 for(const flags of [{online:true},{tiebreaker:true}]){
  assert.throws(()=>createMiniTcgMatch(['mega-lucario','dragapult-hammers'],{format:'standard',tutorialScenario,...flags}),/local Standard/);
 }
});
test('Prepared Aura Jab tutorial cannot be completed just by ending the turn',()=>{
 const t=auraJabMission(()=>{});
 const m=createMiniTcgMatch(['mega-lucario','dragapult-hammers'],{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='end');
 assert.equal(t.goal(m.state),false);
});

for(const n of [0,1,2,3,4,5,6]){
 test('Phantom Dive tutorial: '+n+' counters on first Riolu',()=>{
  const t=phantomDiveMission(()=>{});
  const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
  const q=m.state.players[1];
  assert.equal(t.goal(m.state),false);
  pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
  for(let i=0;i<6;i++){
   assert.equal(m.decision.prompt,'spreadCounter');
   assert.equal(t.goal(m.state),false);
   pick(m,a=>a.target===q.bench[i<n?0:1]);
  }
  assert.equal(q.active.damage,200);
  assert.equal(q.bench[0].damage,n*10);
  assert.equal(q.bench[1].damage,(6-n)*10);
  assert.equal(t.goal(m.state),n===4);
  assert.equal(m.state.current,1);
 });
}
test('Phantom Dive tutorial: first attack cannot complete the mission',()=>{
 const t=phantomDiveMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(t.goal(m.state),false);
});

test('Mega prize tutorial requires all three prize selections after knockout',()=>{
 const t=megaPrizeMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 assert.equal(t.goal(m.state),false);
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 for(let i=0;i<3;i++){
  assert.equal(m.decision.prompt,'prize');
  assert.equal(m.state.players[0].prizes.length,3-i);
  assert.equal(t.goal(m.state),false);
  pick(m,a=>a.kind==='prize');
 }
 assert.equal(m.state.result.winner,0);
 assert.equal(t.goal(m.state),true);
});
test('Mega prize tutorial cannot be won by ending turn',()=>{
 const t=megaPrizeMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='end');
 assert.equal(t.goal(m.state),false);
});

for(const target of ['active','bench']){
 test('Ignition tutorial: attaching to '+target+' provides correct units and mission outcome',()=>{
  const t=ignitionMission(()=>{});
  const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
  const p=m.state.players[0],q=m.state.players[1];
  assert.equal(energyUnits(p.active,'WHT/86',m.state),'CCC');
  assert.equal(energyUnits(p.bench[0],'WHT/86',m.state),'C');
  assert.equal(m.decision.options.some(a=>a.kind==='attack'),false);
  pick(m,a=>a.kind==='attach'&&a.card==='WHT/86'&&a.target===(target==='active'?p.active:p.bench[0]));
  assert.equal(t.goal(m.state),false);
  if(target==='active'){
   pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
   assert.equal(q.active.damage,60);
  }else{
   assert.equal(m.decision.options.some(a=>a.kind==='attack'),false);
   pick(m,a=>a.kind==='end');
  }
  assert.ok(p.discard.includes('WHT/86'));
  assert.ok(!p.active.energy.includes('WHT/86')&&!p.bench[0].energy.includes('WHT/86'));
  assert.equal(t.goal(m.state),target==='active');
 });
}
test('Ignition tutorial: attaching correctly but ending without attack does not complete mission',()=>{
 const t=ignitionMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='attach'&&a.card==='WHT/86'&&a.target===m.state.players[0].active);
 pick(m,a=>a.kind==='end');
 assert.equal(t.goal(m.state),false);
});

test('Condition tutorial: Switch clears both conditions and enables Riolu attack',()=>{
 const t=conditionMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 const p=m.state.players[0],old=p.active;
 assert.ok(old.paralyzed&&old.poison);
 assert.equal(m.decision.options.some(a=>['attack','retreat'].includes(a.kind)),false);
 pick(m,a=>a.kind==='play'&&a.card==='MEG/130');
 if(m.decision.prompt!=='action')pick(m,a=>a.target===p.bench[0]);
 assert.equal(p.bench[0],old);
 assert.ok(!old.paralyzed&&!old.poison);
 assert.equal(t.goal(m.state),false);
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(t.goal(m.state),true);
});
test('Condition tutorial: ending turn without Switch fails',()=>{
 const t=conditionMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='end');
 assert.equal(t.goal(m.state),false);
});

test('Stadium tutorial disables Air Balloon without discarding it',()=>{
 const t=stadiumMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 const q=m.state.players[1];
 assert.equal(retreatCost(q.active,m.state),1);
 pick(m,a=>a.kind==='stadium'&&a.card==='TWM/153');
 assert.equal(retreatCost(q.active,m.state),3);
 assert.equal(q.active.tool,'ASC/181');
 assert.equal(t.goal(m.state),false);
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(t.goal(m.state),true);
});
test('Stadium tutorial attack alone is insufficient',()=>{
 const t=stadiumMission(()=>{});
 const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(t.goal(m.state),false);
});
for(const first of [4,5,6,0,3]){
 test('Trainer exam: '+first+' counters on injured Riolu',()=>{
  const t=trainerExamMission(()=>{});
  const m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario});
  const [p,q]=m.state.players;
  assert.ok(p.active.paralyzed&&p.active.poison);
  assert.equal(m.decision.options.some(a=>a.kind==='attack'||a.kind==='retreat'),false);
  pick(m,a=>a.kind==='play'&&a.card==='MEG/130');
  if(m.decision.prompt!=='action')pick(m,a=>a.target===p.bench[0]);
  assert.equal(p.active.stack.at(-1),'ASC/160');
  assert.ok(!p.bench[0].paralyzed&&!p.bench[0].poison);
  assert.equal(m.decision.options.some(a=>a.kind==='attack'&&a.attackIndex===1),false);
  pick(m,a=>a.kind==='attach'&&a.card==='HS/119'&&a.target===p.active);
  const injured=q.bench[0],healthy=q.bench[1];
  pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
  for(let i=0;i<6;i++){
   assert.equal(m.decision.prompt,'spreadCounter');
   pick(m,a=>a.target===(i<first?injured:healthy));
  }
  let prizes=0;
  while(m.decision?.prompt==='prize'){
   assert.equal(t.goal(m.state),false);
   pick(m,a=>a.kind==='prize');prizes++;
  }
  if(m.decision?.prompt==='promote')pick(m,a=>a.kind==='target');
  assert.equal(prizes,first>=5?4:3);
  assert.equal(t.goal(m.state),first>=5);
 });
}

test('Excadrill AI bench search builds two energy engines, attacker and Genesect',()=>{
 const p=player(0,u('ASC/142',0),Array(5).fill(null));
 p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  const options=['ASC/142','DRI/10','BLK/67','PBL/46','TEF/113'].map(card=>({kind:'search',card})).concat({kind:'pass'});
  const d={player:0,prompt:'searchBench',options};
  for(const expected of ['TEF/113','PBL/46','TEF/113','BLK/67','PBL/46']){
   const chosen=options[chooseMiniTcgAction(state,d,strategy)];
   assert.equal(chosen.card,expected);
   p.bench[p.bench.indexOf(null)]=u(chosen.card,0);
  }
 }
});
test('Excadrill AI avoids redundant supports and preserves Metang slots',()=>{
 const p=player(0,u('PBL/46',0),[u('TEF/114',0),u('BLK/67',0),u('ASC/142',0),u('PBL/46',0),null]);
 p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'search',card:'ASC/142'},{kind:'search',card:'BLK/67'},{kind:'search',card:'DRI/10'},{kind:'pass'},{kind:'search',card:'TEF/113'}];
 const d={player:0,prompt:'searchBench',options};
 assert.equal(chooseMiniTcgAction(state,d,'pro'),4);
 d.options=options.slice(0,4);
 assert.equal(chooseMiniTcgAction(state,d,'pro'),3);
});

test('Excadrill AI prioritizes Metang and Mega Excadrill without energy',()=>{
 const b=u('TEF/113',0),d=u('PBL/46',0);
 const p=player(0,d,[b]);p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'end'},{kind:'evolve',card:'PBL/65',target:d},{kind:'evolve',card:'TEF/114',target:b}];
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),1);
 }
});
test('Excadrill AI preserves Metang unless an immediate KO justifies evolution',()=>{
 const m=u('TEF/114',0,{stack:['TEF/113','TEF/114'],energy:['MEE/16']});
 const p=player(0,m,[u('PBL/46',0)]);p.deckId='mega-excadrill';
 p.deck=Array(8).fill('MEE/16'); // A legal Metal Maker decision requires cards in deck.
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'end'},{kind:'evolve',card:'CRI/61',target:m},{kind:'ability',card:'TEF/114',target:m}];
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),0);
  q.active.damage=270;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),1);
  q.active.damage=0;
 }
});

test('Excadrill AI accelerates toward five Metal energy before charging reserve',()=>{
 const main=u('PBL/65',0,{energy:Array(3).fill('MEE/16')});
 const metang=u('TEF/114',0),reserve=u('PBL/65',0),support=u('BLK/67',0);
 const p=player(0,main,[metang,reserve,support]);p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[metang,main,reserve,support].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro']){
  main.energy=Array(4).fill('MEE/16');
  const d={player:0,prompt:'accelerate',options,context:{energies:['MEE/16']}};
  assert.equal(chooseMiniTcgAction(state,d,strategy),1);
  main.energy.push('MEE/16');
  assert.equal(chooseMiniTcgAction(state,d,strategy),2);
 }
});
test('Excadrill AI chooses available Metal Maker energy instead of passing',()=>{
 const p=player(0,u('PBL/65',0),[u('TEF/114',0)]);p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const d={player:0,prompt:'metalMaker',options:[{kind:'pass'},{kind:'card',card:'MEE/16'}]};
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,d,strategy),1);
});

test('Excadrill AI chooses efficient knockout, high damage, or deckout attack',()=>{
 const main=u('PBL/65',0,{energy:Array(5).fill('MEE/16')});
 const p=player(0,main,[u('TEF/114',0)]);p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'end'},...[
  {name:'Untergraben',cost:'MM',damage:90},
  {name:'Maximalbohrer',cost:'MMM',damage:200}
 ].map((attack,attackIndex)=>({kind:'attack',card:'PBL/65',attack,attackIndex}))];
 const d={player:0,prompt:'action',options};
 for(const strategy of ['tempo','pro']){
  q.deck=Array(20).fill('MEE/16');q.active.damage=240;
  assert.equal(chooseMiniTcgAction(state,d,strategy),1);
  q.active.damage=0;
  assert.equal(chooseMiniTcgAction(state,d,strategy),2);
  q.deck=q.deck.slice(0,2);
  assert.equal(chooseMiniTcgAction(state,d,strategy),1);
 }
});
test('Excadrill AI uses Family Call to establish missing Metang lines',()=>{
 const main=u('PBL/46',0,{energy:Array(3).fill('MEE/16')});
 const p=player(0,main,Array(5).fill(null));p.deckId='mega-excadrill';p.deck=Array(20).fill('MEE/16');
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'end'},...[
  {name:'Familienruf',cost:'C',damage:0},
  {name:'Schaufelkrallen',cost:'CCC',damage:50}
 ].map((attack,attackIndex)=>({kind:'attack',card:'PBL/46',attack,attackIndex}))];
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  p.bench=[u('TEF/114',0),u('TEF/114',0),u('BLK/67',0),null,null];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
 }
});
test('Metal Hammer AI discards energy only when bonus damage secures knockout',()=>{
 const p=player(0,u('CRI/61',0,{energy:Array(4).fill('MEE/16')}));p.deckId='mega-excadrill';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const d={player:0,prompt:'metalHammer',options:[{kind:'pass'},{kind:'confirm'}]};
 for(const strategy of ['tempo','pro']){
  q.active.damage=50;assert.equal(chooseMiniTcgAction(state,d,strategy),1);
  q.active.damage=200;assert.equal(chooseMiniTcgAction(state,d,strategy),0);
  q.active.damage=0;assert.equal(chooseMiniTcgAction(state,d,strategy),0);
 }
});

test('Dragapult AI opens with Budew and prioritizes three Dreepy lines',()=>{
 const p=player(0,u('ASC/16',0),Array(5).fill(null));p.deckId='dragapult-hammers';
 const q=player(1,u('PBL/65',1));q.deckId='mega-excadrill';
 const state=board(p,q);
 const options=['ASC/142','ASC/99','TEF/128','ASC/158','ASC/16'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'starter',options},strategy),4);
  p.bench.fill(null);
  const choices=[...options,{kind:'pass'}];
  for(const expected of ['ASC/158','ASC/158','ASC/158','TEF/128']){
   const chosen=choices[chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options:choices},strategy)];
   assert.equal(chosen.card,expected);
   p.bench[p.bench.indexOf(null)]=u(chosen.card,0);
  }
 }
});
test('Dragapult AI develops Drakloak without energy and retains last unready draw engine',()=>{
 const a=u('ASC/16',0),b=u('ASC/158',0),d=u('ASC/159',0,{stack:['ASC/158','ASC/159']});
 const p=player(0,a,[b,d]);p.deckId='dragapult-hammers';
 const q=player(1,u('PBL/65',1));q.deckId='mega-excadrill';
 const state=board(p,q);
 const options=[{kind:'end'},{kind:'evolve',card:'ASC/160',target:d},{kind:'evolve',card:'ASC/159',target:b}];
 for(const strategy of ['tempo','pro']){
  d.energy=[];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),0);
  d.energy=['MEE/2','MEE/5'];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),1);
 }
});

test('Dragapult AI attaches missing attack types and activates Munkidori with Darkness',()=>{
 const main=u('ASC/160',0,{energy:['MEE/2']}),monkey=u('ASC/99',0),budew=u('ASC/16',0);
 const p=player(0,main,[monkey,budew]);p.deckId='dragapult-hammers';
 const q=player(1,u('PBL/65',1));q.deckId='mega-excadrill';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  for(const [card,expected] of [['MEE/5',0],['MEE/7',1]]){
   const options=[main,monkey,budew].map(target=>({kind:'attach',card,target}));
   assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),expected);
  }
 }
});
test('Phantom Dive AI finishes damaged bench Pokemon rather than wasting counters',()=>{
 const p=player(0,u('ASC/160',0));p.deckId='dragapult-hammers';
 const a=u('TEF/114',1,{damage:90}),b=u('PBL/65',1,{damage:280}),c=u('TEF/113',1);
 const q=player(1,u('PBL/65',1),[a,b,c]);q.deckId='mega-excadrill';
 const state=board(p,q);
 const options=[b,c,a].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro']){
  a.damage=90;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',options},strategy),2);
  a.damage=100;
  assert.notEqual(chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',options},strategy),2);
 }
});

test('Adrena Brain AI heals damaged active and prioritizes immediate bench knockout',()=>{
 const main=u('ASC/160',0,{damage:80,energy:['MEE/2','MEE/5']});
 const monkey=u('ASC/99',0,{energy:['MEE/7']});
 const reserve=u('ASC/159',0,{damage:20});
 const p=player(0,main,[monkey,reserve]);p.deckId='dragapult-hammers';
 const engine=u('TEF/114',1,{damage:80}),other=u('TEF/113',1);
 const q=player(1,u('PBL/65',1),[engine,other]);q.deckId='mega-excadrill';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const from=[reserve,main].map(target=>({kind:'target',target}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'moveCountersFrom',options:from},strategy),1);
  const to=[q.active,other,engine].map(target=>({kind:'target',target}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'moveCountersTo',options:to},strategy),2);
  const count=[1,2,3].map(number=>({kind:'counterCount',number}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'moveCounterCount',options:count},strategy),2);
 }
});
test('Crushing Hammer AI reduces active Excadrill damage threshold instead of bench Metang',()=>{
 const p=player(0,u('ASC/160',0));p.deckId='dragapult-hammers';
 const main=u('PBL/65',1,{energy:Array(5).fill('MEE/16')});
 const metang=u('TEF/114',1,{energy:['MEE/16']});
 const q=player(1,main,[metang]);q.deckId='mega-excadrill';q.deck=Array(20).fill('MEE/16');
 const state=board(p,q);
 const options=[metang,main].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'discardEnergyTarget',options},strategy),1);
});
test('Crushing Hammer AI selects energy that disables Phantom Dive or Adrena Brain',()=>{
 const p=player(0,u('PBL/65',0));p.deckId='mega-excadrill';
 const main=u('ASC/160',1,{energy:['MEE/7','MEE/2','MEE/5']});
 const monkey=u('ASC/99',1,{energy:['MEE/5','MEE/7']});
 const q=player(1,main,[monkey]);q.deckId='dragapult-hammers';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  for(const target of [main,monkey]){
   const options=target.energy.map((card,index)=>({kind:'card',card,index,zone:'attached'}));
   const i=chooseMiniTcgAction(state,{player:0,prompt:'discardAttached',options,context:{target,hammer:true}},strategy);
   if(target===main)assert.notEqual(options[i].card,'MEE/7');
   else assert.equal(options[i].card,'MEE/7');
  }
 }
});

test('Alakazam AI builds two Abra lines and a Dunsparce draw engine',()=>{
 const p=player(0,u('JTG/120',0),Array(5).fill(null));p.deckId='alakazam-clefairy';
 const q=player(1,u('PBL/65',1));q.deckId='mega-excadrill';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  const options=['JTG/56','MEG/54','JTG/120','TWM/80'].map(card=>({kind:'card',card}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'starter',options},strategy),2);
  const d={player:0,prompt:'searchBench',options:[...options,{kind:'pass'}]};
  for(const expected of ['MEG/54','MEG/54','JTG/120']){
   const chosen=d.options[chooseMiniTcgAction(state,d,strategy)];
   assert.equal(chosen.card,expected);
   p.bench[p.bench.indexOf(null)]=u(chosen.card,0);
  }
 }
});
test('Alakazam AI develops draw engines even without energy',()=>{
 const a=u('JTG/120',0),b=u('MEG/54',0),d=u('MEG/55',0,{stack:['MEG/54','MEG/55']});
 const p=player(0,a,[b,d]);p.deckId='alakazam-clefairy';
 const q=player(1,u('PBL/65',1));q.deckId='mega-excadrill';
 const state=board(p,q);
 const options=[{kind:'end'},{kind:'evolve',card:'MEG/56',target:d},{kind:'evolve',card:'MEG/55',target:b},{kind:'evolve',card:'TEF/129',target:a}];
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),1);
 }
});

test('Alakazam AI protects a decisive knockout from unnecessary hand expenditure',()=>{
 const a=u('MEG/56',0,{energy:['MEE/5']});
 const p=player(0,a,[u('MEG/54',0)]);p.deckId='alakazam-clefairy';
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 p.hand=Array(7).fill('MEG/131');p.prizes=['MEE/5'];p.deck=Array(15).fill('MEE/5');
 const state=board(p,q);
 const options=[{kind:'play',card:'MEG/131'},{kind:'attack',card:'MEG/56',attackIndex:0,attack:{cost:'P',damage:0}},{kind:'end'}];
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});
test('Alakazam AI takes optional evolution draw only with sufficient deck buffer',()=>{
 const p=player(0,u('MEG/56',0));p.deckId='alakazam-clefairy';
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 const state=board(p,q),options=[{kind:'draw',number:3},{kind:'pass'}];
 for(const strategy of ['tempo','pro']){
  p.deck=Array(5).fill('MEE/5');
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'evolutionDraw',options},strategy),0);
  p.deck=Array(4).fill('MEE/5');
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'evolutionDraw',options},strategy),1);
 }
});
test('Alakazam AI uses Run Away Draw with one or more deck cards and skips empty deck',()=>{
 const a=u('MEG/56',0,{energy:['MEE/5']}),d=u('TEF/129',0,{stack:['JTG/120','TEF/129']});
 const p=player(0,a,[d]);p.deckId='alakazam-clefairy';p.hand=Array(12).fill('MEE/5');
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 const state=board(p,q),options=[{kind:'end'},{kind:'ability',card:'TEF/129',target:d}];
 for(const strategy of ['tempo','pro']){
  for(const size of [1,2,3,4,8]){
   p.deck=Array(size).fill('MEE/5');
   assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  }
  p.deck=[];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
 }
});

test('Alakazam AI energizes the main attacker rather than the draw engine',()=>{
 const main=u('MEG/56',0),draw=u('TEF/129',0),abra=u('MEG/54',0);
 const p=player(0,main,[draw,abra]);p.deckId='alakazam-clefairy';p.hand=Array(10).fill('MEE/13');
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 const state=board(p,q);
 const options=[draw,abra,main].map(target=>({kind:'attach',card:'MEE/13',target}));
 for(const strategy of ['tempo','pro']){
  main.energy=[];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  main.energy=['MEE/13'];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
 }
});
test('Alakazam AI prefers a one-prize knockout over an equivalent two-prize attacker',()=>{
 const main=u('MEG/56',0,{energy:['MEE/13']}),backup=u('JTG/121',0,{energy:['MEE/13']});
 const p=player(0,main,[backup]);p.deckId='alakazam-clefairy';p.hand=Array(8).fill('MEE/13');
 const q=player(1,u('PBL/65',1,{damage:300}),[u('JTG/56',1)]);q.deckId='mega-excadrill';
 const state=board(p,q);
 const options=[{kind:'retreat',target:backup,payment:[0]},{kind:'attack',card:'MEG/56',attackIndex:0,attack:{cost:'P',damage:0}}];
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});
test('Alakazam AI protects bench from Dragapult counters and assigns tools by role',()=>{
 const main=u('MEG/56',0),genesect=u('SFA/40',0),clefairy=u('JTG/56',0);
 const p=player(0,main,[genesect,clefairy]);p.deckId='alakazam-clefairy';p.hand=['TWM/150','JTG/151','PFL/85'];
 const q=player(1,u('ASC/160',1,{energy:['MEE/2','MEE/5']}));q.deckId='dragapult-hammers';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  for(const [card,wanted] of [['TWM/150',1],['JTG/151',2]]){
   const options=[main,genesect,clefairy].map(target=>({kind:'tool',card,target}));
   assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),wanted);
  }
  const options=[{kind:'end'},{kind:'stadium',card:'PFL/85'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  q.deckId='mega-excadrill';q.active=u('PBL/65',1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
  q.deckId='dragapult-hammers';q.active=u('ASC/160',1,{energy:['MEE/2','MEE/5']});
 }
});

test('Basic Box AI prioritizes Kangaskhan opener, Latias mobility and Ogerpon engine',()=>{
 const p=player(0,u('MEG/104',0),Array(5).fill(null));p.deckId='basic-box';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q),options=['POR/62','MEG/104','TWM/25','SSP/76','JTG/56'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'starter',options},strategy),1);
  const d={player:0,prompt:'searchBench',options:[...options,{kind:'pass'}]};
  for(const expected of ['SSP/76','TWM/25','JTG/56']){
   const chosen=d.options[chooseMiniTcgAction(state,d,strategy)];
   assert.equal(chosen.card,expected);
   p.bench[p.bench.indexOf(null)]=u(chosen.card,0);
  }
 }
});
test('Basic Box AI draws with Kangaskhan and Ogerpon before committing energy',()=>{
 const main=u('MEG/104',0,{energy:['MEE/13','MEE/13']}),engine=u('TWM/25',0);
 const p=player(0,main,[engine]);p.deckId='basic-box';p.hand=['MEE/9','MEE/13'];p.deck=Array(12).fill('MEE/13');
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 const options=[{kind:'attach',card:'MEE/13',target:main},{kind:'ability',card:'TWM/25',target:engine},{kind:'ability',card:'MEG/104',target:main}];
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),2);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:options.slice(0,2)},strategy),1);
 }
});
test('Basic Box AI transfers surplus Ogerpon energy to complete active Kangaskhan attack',()=>{
 const main=u('MEG/104',0,{energy:['MEE/13','MEE/13']});
 const engine=u('TWM/25',0,{energy:Array(4).fill('MEE/9')});
 const pivot=u('SSP/76',0,{energy:['MEE/13']});
 const p=player(0,main,[engine,pivot]);p.deckId='basic-box';p.hand=['MEG/115'];
 const q=player(1,u('ASC/160',1,{damage:180}));q.deckId='dragapult-hammers';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const donors=[main,pivot,engine].map(target=>({kind:'target',target}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'energySwitchFrom',options:donors},strategy),2);
  const recipients=[pivot,main].map(target=>({kind:'target',target}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'energySwitchTo',options:recipients,context:{energySwitch:true,from:engine,index:0}},strategy),1);
  const actions=[{kind:'end'},{kind:'play',card:'MEG/115'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:actions},strategy),1);
 }
});

test('Basic Box AI stops Raging Bolt energy discards at the knockout threshold',()=>{
 const main=u('TEF/123',0,{energy:['MEE/11','MEE/12']}),engine=u('TWM/25',0,{energy:Array(4).fill('MEE/9')});
 const p=player(0,main,[engine]);p.deckId='basic-box';
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 const state=board(p,q),options=[{kind:'target',target:engine},{kind:'pass'}];
 for(const strategy of ['tempo','pro']){
  for(const [count,expected] of [[1,0],[2,1]]){
   assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'discardEnergyTarget',options,context:{bolt:true,count,attacker:main,target:q.active}},strategy),expected);
  }
 }
});
test('Basic Box AI stops Iron Leaves transfer once its attack is funded',()=>{
 const main=u('TEF/25',0,{energy:['MEE/9','MEE/9']}),engine=u('TWM/25',0,{energy:Array(4).fill('MEE/9')});
 const p=player(0,main,[engine]);p.deckId='basic-box';
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';
 const state=board(p,q),options=[{kind:'target',target:engine},{kind:'pass'}];
 for(const strategy of ['tempo','pro']){
  main.energy=['MEE/9','MEE/9'];
  const d={player:0,prompt:'energySwitchFrom',options,context:{ironLeaves:true,target:main}};
  assert.equal(chooseMiniTcgAction(state,d,strategy),0);
  main.energy.push('MEE/9');
  assert.equal(chooseMiniTcgAction(state,d,strategy),1);
 }
});
test('Basic Box AI uses Area Zero only with a beneficial Tera board and takes Wellspring bench knockout',()=>{
 const main=u('TWM/64',0,{energy:['MEE/14','MEE/13','MEE/13']});
 const p=player(0,main,[u('MEG/104',0)]);p.deckId='basic-box';
 const victim=u('MEG/54',1),q=player(1,u('MEG/56',1),[victim]);q.deckId='alakazam-clefairy';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  p.active=main;
  const options=[{kind:'end'},{kind:'stadium',card:'SCR/131'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  const pump=[{kind:'confirm'},{kind:'pass'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'pumpBonus',options:pump},strategy),0);
  p.active=u('MEG/104',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
 }
});

test('Slowking AI establishes two evolution lines and funds Inspiration Search',()=>{
 const main=u('MEG/104',0),slow=u('SCR/58',0,{energy:['MEE/13']});
 const p=player(0,main,[slow,null,null,null,null]);p.deckId='slowking';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q),options=['SFA/47','SSP/76','SCR/57'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),2);
  const actions=[{kind:'attach',card:'MEE/13',target:main},{kind:'attach',card:'MEE/13',target:slow}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:actions},strategy),1);
 }
});
test('Slowking AI selects Kyurem for multiple knockouts and preserves prepared top card',()=>{
 const main=u('SCR/58',0,{energy:['MEE/13','MEE/13']}),draw=u('MEG/104',0);
 const p=player(0,main,[draw]);p.deckId='slowking';p.hand=['CRI/61','SFA/47'];p.deck=Array(12).fill('MEE/13');
 const q=player(1,u('MEG/54',1),[u('MEG/54',1),u('SCR/57',1)]);
 const state=board(p,q,'SFA/54');
 for(const strategy of ['tempo','pro']){
  const options=p.hand.map(card=>({kind:'card',card}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'topDeck',options},strategy),1);
  p.knownTop=['SFA/47'];
  const actions=[{kind:'ability',card:'MEG/104',target:draw},{kind:'attack',card:'SCR/58',attackIndex:0,attack:{cost:'PC',damage:0}}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:actions},strategy),1);
 }
});
test('Slowking AI selects attainable multi-prize snipe and counter knockouts',()=>{
 const main=u('SCR/58',0),p=player(0,main);p.deckId='slowking';
 const large=u('MEG/104',1),small=u('MEG/54',1),ex=u('SSP/76',1,{damage:50});
 const q=player(1,u('MEG/56',1),[large,small,ex]);
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const options=[large,ex].map(target=>({kind:'target',target}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'snipe',options,context:{copyDamage:210,attacker:main}},strategy),1);
  small.damage=20;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',options:[large,small].map(target=>({kind:'target',target})),context:{counterDamage:50}},strategy),1);
 }
});
test('Slowking AI retreats to a funded copy attacker when Night Academy can prepare a multi-knockout',()=>{
 const main=u('MEG/104',0),slow=u('SCR/58',0,{energy:['MEE/13','MEE/13']});
 const p=player(0,main,[slow]);p.deckId='slowking';p.hand=['SFA/47'];
 const q=player(1,u('MEG/54',1),[u('SCR/57',1),u('MEG/54',1)]);
 const state=board(p,q,'SFA/54');state.usedStadium=new Set();
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[{kind:'end'},{kind:'retreat',target:slow,payment:[]}]},strategy),1);
 }
});

test('N Zoroark AI reserves setup slots for Zorua and Zekrom',()=>{
 const p=player(0,u('JTG/97',0),Array(5).fill(null));p.deckId='ns-zoroark';
 const q=player(1,u('MEG/104',1));const state=board(p,q);
 const options=['ASC/142','ASC/155','JTG/97','TWM/95'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),2);
  p.bench[0]=u('JTG/97',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
 }
});
test('N Zoroark AI discards spare Darkness energy and accelerates into a ready attacker',()=>{
 const main=u('JTG/98',0,{energy:['MEE/15']}),backup=u('JTG/98',0,{energy:['MEE/15']}),template=u('ASC/155',0);
 const p=player(0,main,[backup,template]);p.deckId='ns-zoroark';
 p.hand=['MEE/15','MEE/15','JTG/153','ASC/155'];p.deck=Array(12).fill('MEE/15');
 const q=player(1,u('MEG/104',1));const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'discard',options:['ASC/155','MEE/15','JTG/153'].map(card=>({kind:'card',card}))},strategy),1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'accelerate',options:[template,backup].map(target=>({kind:'target',target}))},strategy),1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[{kind:'attach',target:template,card:'MEE/15'},{kind:'attach',target:main,card:'MEE/15'}]},strategy),1);
 }
});
test('N Zoroark AI avoids Zekrom attack lock for small knockouts but uses 250 damage when necessary',()=>{
 const main=u('JTG/98',0,{energy:['MEE/15','MEE/15']}),template=u('ASC/155',0);
 const p=player(0,main,[template]);p.deckId='ns-zoroark';
 const q=player(1,u('MEG/104',1,{damage:240}));const state=board(p,q);
 const options=[{kind:'attackChoice',target:template,attackIndex:0,attack:{damage:70}},{kind:'attackChoice',target:template,attackIndex:1,attack:{damage:250}}];
 for(const strategy of ['tempo','pro']){
  q.active.damage=240;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'copyAttack',options},strategy),0);
  q.active.damage=100;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'copyAttack',options},strategy),1);
 }
});
test('N Zoroark AI equips Binding Mochi on Zoroark and prioritizes N Castle mobility',()=>{
 const main=u('JTG/98',0,{poison:true,energy:['MEE/15','MEE/15']}),template=u('ASC/155',0),helper=u('TWM/95',0);
 const p=player(0,main,[template,helper]);p.deckId='ns-zoroark';
 const q=player(1,u('MEG/104',1));const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[{kind:'tool',card:'PRE/95',target:helper},{kind:'tool',card:'PRE/95',target:main}]},strategy),1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[{kind:'end'},{kind:'stadium',card:'JTG/152'}]},strategy),1);
 }
});

test('Hydrapple AI reserves bench space for both evolution lines',()=>{
 const p=player(0,u('TWM/25',0),Array(5).fill(null));p.deckId='hydrapple';
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 const options=['MEG/12','TWM/25','ASC/8','TWM/17'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),2);
  p.bench[0]=u('ASC/8',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),3);
 }
});
test('Hydrapple AI funds main attacker and prioritizes Meganium evolution',()=>{
 const main=u('SCR/14',0),oger=u('TWM/25',0,{energy:['MEE/9','MEE/9','MEE/9']}),leaf=u('MEG/9',0);
 const p=player(0,main,[oger,leaf]);p.deckId='hydrapple';
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const options=[{kind:'attach',target:oger,card:'MEE/9'},{kind:'attach',target:main,card:'MEE/9'}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[...options,{kind:'evolve',target:leaf,card:'MEG/10'}]},strategy),2);
 }
});

test('Hydrapple AI recognizes lethal doubled Grass energy and keeps its attacker active',()=>{
 const main=u('SCR/14',0,{energy:['MEE/9']}),oger=u('TWM/25',0,{energy:['MEE/9','MEE/9','MEE/9']}),leaf=u('MEG/10',0,{energy:['MEE/9']});
 const p=player(0,main,[oger,leaf]);p.deckId='hydrapple';p.prizes=['MEE/9'];
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const options=[{kind:'end'},{kind:'attack',card:'SCR/14',attackIndex:0,attack:{cost:'CC',damage:30}},{kind:'retreat',target:oger,payment:[]}];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
 }
});
test('Hydrapple AI heals and funds its active attacker with ripening charge',()=>{
 const main=u('SCR/14',0,{damage:90}),oger=u('TWM/25',0,{energy:['MEE/9','MEE/9','MEE/9']}),leaf=u('MEG/10',0);
 const p=player(0,main,[oger,leaf]);p.deckId='hydrapple';
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'accelerate',options:[oger,main].map(target=>({kind:'target',target}))},strategy),1);
 }
});

test('Mega Lucario AI establishes Solrock Lunatone engine and two Riolu lines',()=>{
 const p=player(0,u('MEG/75',0),Array(5).fill(null));p.deckId='mega-lucario';
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 const options=['MEG/72','MEG/76','MEG/74','MEG/75'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  p.bench.fill(null);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),2);
  p.bench[0]=u('MEG/74',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
  p.bench[1]=u('MEG/76',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
 }
});
test('Mega Lucario AI prioritizes backup Lucario energy over an already funded Solrock',()=>{
 const main=u('MEG/77',0,{energy:['MEE/14','MEE/14']}),backup=u('MEG/76',0,{energy:['MEE/14']}),sun=u('MEG/75',0,{energy:['MEE/14']});
 const p=player(0,main,[backup,sun,u('MEG/74',0)]);p.deckId='mega-lucario';
 const q=player(1,u('MEG/104',1)),state=board(p,q);
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'accelerate',options:[sun,backup].map(target=>({kind:'target',target}))},strategy),1);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options:[{kind:'attach',card:'MEE/14',target:sun},{kind:'attach',card:'MEE/14',target:backup}]},strategy),1);
 }
});
test('Mega Lucario AI chooses Aura Jab for a small knockout and Mega Brave for a larger knockout',()=>{
 const main=u('MEG/77',0,{energy:['MEE/14','MEE/14']}),backup=u('MEG/76',0);
 const p=player(0,main,[backup]);p.deckId='mega-lucario';p.discard=['MEE/14','MEE/14'];
 const q=player(1,u('SCR/14',1,{damage:210})),state=board(p,q);
 const options=[{kind:'attack',card:'MEG/77',attackIndex:0,attack:{cost:'F',damage:130}},{kind:'attack',card:'MEG/77',attackIndex:1,attack:{cost:'FF',damage:270}}];
 for(const strategy of ['tempo','pro']){
  q.active.damage=210;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
  q.active.damage=100;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
 }
});
test('Mega Lucario AI uses Premium Power Pro to reach a knockout but saves it otherwise',()=>{
 const main=u('MEG/77',0,{energy:['MEE/14','MEE/14']}),p=player(0,main);p.deckId='mega-lucario';p.hand=['MEG/124','MEG/124'];
 const q=player(1,u('SCR/14',1,{damage:30})),state=board(p,q);
 const options=[{kind:'end'},{kind:'play',card:'MEG/124'}];
 for(const strategy of ['tempo','pro']){
  q.active.damage=30;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  q.active.damage=100;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
 }
});

test('Matchup forecast excludes direct Dreepy to Dragapult without Rare Candy',()=>{
 const p=player(0,u('MEG/104',0)),q=player(1,u('ASC/158',1,{energy:['MEE/2','MEE/5']}));
 q.deckId='dragapult-hammers';p.deckId='basic-box';const state=board(p,q);
 assert.equal(nextTurnDragapult(state,q),false);
 q.active.stack.push('ASC/159');
 assert.equal(nextTurnDragapult(state,q),true);
 q.discard=['ASC/160','ASC/160','ASC/160'];
 assert.equal(nextTurnDragapult(state,q),false);
});
test('Matchup item urgency disappears when both opposing Budew are publicly spent',()=>{
 const p=player(0,u('MEG/104',0)),q=player(1,u('ASC/158',1));p.deckId='basic-box';q.deckId='dragapult-hammers';
 const state=board(p,q),action={kind:'play',card:'MEG/131'};
 assert.ok(matchupAdjustment(state,p,q,action,300)>0);
 q.discard=['ASC/16','ASC/16'];
 assert.equal(matchupAdjustment(state,p,q,action,300),0);
});
test('Matchup public forecast does not depend on hidden opponent hand or deck identities',()=>{
 const p=player(0,u('MEG/104',0)),q=player(1,u('ASC/159',1,{energy:['MEE/2']}));
 p.deckId='basic-box';q.deckId='dragapult-hammers';const state=board(p,q);
 q.hand=['ASC/160','MEE/5'];q.deck=['ASC/16','POR/71'];
 const before=standardPublicThreat(state,q,p.active);
 q.hand=['POR/71','ASC/16'];q.deck=['MEE/5','ASC/160'];
 assert.equal(standardPublicThreat(state,q,p.active),before);
 assert.ok(before>=200);
});
test('Matchup public inventory counts discard and board copies without reading hidden zones',()=>{
 const p=player(0,u('MEG/104',0)),q=player(1,u('ASC/158',1),[u('ASC/16',1)]);q.deckId='dragapult-hammers';
 const state=board(p,q);
 assert.equal(remainingPublicCopies(state,q,'ASC/16'),1);
 q.hand=['ASC/16'];assert.equal(remainingPublicCopies(state,q,'ASC/16'),1);
 q.discard=['ASC/16'];assert.equal(remainingPublicCopies(state,q,'ASC/16'),0);
});
test('Matchup target selection prefers last Meganium over ordinary two-prize target',()=>{
 const p=player(0,u('MEG/77',0,{energy:['MEE/14','MEE/14']})),leaf=u('MEG/10',1),ex=u('TWM/25',1);
 p.deckId='mega-lucario';const q=player(1,u('SCR/14',1),[ex,leaf]);q.deckId='hydrapple';
 const state=board(p,q),options=[ex,leaf].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'gust',options},strategy),1);
});

test('Wellspring matchup preserves last Switch until trap threat is spent',()=>{
 const p=player(0,u('MEG/77',0),[u('MEG/74',0)]),q=player(1,u('MEG/104',1));
 p.deckId='mega-lucario';q.deckId='basic-box';p.hand=['MEG/130'];
 const state=board(p,q),action={kind:'play',card:'MEG/130'};
 assert.equal(matchupAdjustment(state,p,q,action,300),-80);
 q.discard=['TWM/64'];
 assert.equal(matchupAdjustment(state,p,q,action,300),0);
});
test('Alakazam matchup prioritizes hand disruption only for a large opposing hand',()=>{
 const p=player(0,u('PBL/65',0)),q=player(1,u('MEG/56',1));
 p.deckId='mega-excadrill';q.deckId='alakazam-clefairy';
 const state=board(p,q),action={kind:'play',card:'CRI/82'};
 q.hand=Array(8).fill('MEE/13');
 assert.equal(matchupAdjustment(state,p,q,action,300),150);
 q.hand.length=3;
 assert.equal(matchupAdjustment(state,p,q,action,300),0);
});

test('Slowking protects last matchup template against Hydrapple and preserves needed evolution',()=>{
 const p=player(0,u('MEG/104',0),[u('SCR/57',0)]);p.deckId='slowking';
 const q=player(1,u('SCR/14',1));q.deckId='hydrapple';
 p.hand=['POR/52','SCR/58','SFA/54','SFA/54'];
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  const options=['POR/52','SCR/58','SFA/54'].map(card=>({kind:'card',card}));
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'discard',options},strategy),2);
 }
});
test('Slowking prefers second evolution line before Latias then prioritizes mobility',()=>{
 const p=player(0,u('MEG/104',0),[u('SCR/57',0),null,null,null,null]);p.deckId='slowking';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q),options=['SSP/76','SCR/57'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro']){
  p.bench[1]=null;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
  p.bench[1]=u('SCR/57',0);
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),0);
 }
});
test('Slowking prioritizes Telepathic Psychic Energy for early bench setup',()=>{
 const f=u('SCR/57',0),p=player(0,f,[null,null,null,null,null]);p.deckId='slowking';
 const q=player(1,u('MEG/104',1));q.deckId='basic-box';
 const state=board(p,q);
 const options=['MEE/13','POR/88'].map(card=>({kind:'attach',card,target:f}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});

test('Basic Box AI equips Pearl only to Clefairy',()=>{
 const main=u('MEG/104',0),fairy=u('JTG/56',0),p=player(0,main,[fairy]);p.deckId='basic-box';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';q.prizes.length=2;
 const state=board(p,q),options=[main,fairy].map(target=>({kind:'tool',card:'JTG/151',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});
test('Basic Box AI uses Iron Leaves from hand for a reachable knockout but holds it without fuel',()=>{
 const main=u('MEG/104',0),engine=u('TWM/25',0,{energy:['MEE/9','MEE/9','MEE/9']});
 const p=player(0,main,[engine,null,null,null,null]);p.deckId='basic-box';
 const q=player(1,u('MEG/56',1,{damage:50}));q.deckId='alakazam-clefairy';
 const state=board(p,q),options=[{kind:'end'},{kind:'bench',card:'TEF/25'}];
 for(const strategy of ['tempo','pro']){
  engine.energy=['MEE/9','MEE/9','MEE/9'];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  engine.energy=[];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);
 }
});
test('Basic Box AI prefers an immediate winning attack over additional draw',()=>{
 const main=u('MEG/104',0,{energy:['MEE/9','MEE/13','MEE/14']});
 const p=player(0,main);p.deckId='basic-box';p.prizes.length=2;p.deck=Array(12).fill('MEE/9');
 const q=player(1,u('POR/62',1));q.deckId='slowking';
 const state=board(p,q),options=[{kind:'ability',card:'MEG/104',target:main},{kind:'attack',card:'MEG/104',attackIndex:0,attack:{cost:'CCC',damage:200}}];
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});
test('Basic Box AI uses Judge search against a large Alakazam hand rather than redundant setup',()=>{
 const main=u('MEG/104',0),p=player(0,main,[u('TWM/25',0),u('SSP/76',0)]);p.deckId='basic-box';p.hand=['SCR/133'];
 const q=player(1,u('MEG/56',1));q.deckId='alakazam-clefairy';q.hand=Array(9).fill('MEE/13');
 const state=board(p,q),options=['SSP/170','POR/76','SCR/133'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchHand',options},strategy),1);
});
test('Basic Box AI removes threatened damaged mega from shrinking bench before energy engine',()=>{
 const p=player(0,u('TWM/64',0),[u('MEG/104',0,{damage:280}),u('TWM/25',0,{energy:['MEE/9','MEE/9','MEE/9']})]);p.deckId='basic-box';
 const q=player(1,u('ASC/160',1,{energy:['MEE/2','MEE/5']}));q.deckId='dragapult-hammers';
 const state=board(p,q),options=p.bench.map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'benchReduction',options},strategy),0);
});

test('Basic Box Clefairy enables Latias to knock out a full HP Dragapult',()=>{
 const main=u('SSP/76',0,{energy:['MEE/13','MEE/13','MEE/9']}),fairy=u('JTG/56',0);
 const p=player(0,main,[fairy]);p.deckId='basic-box';p.prizes.length=2;
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q);
 assert.equal(attackDamage(state,main,q.active,200).total,400);
 p.bench=[];
 assert.equal(attackDamage(state,main,q.active,200).total,200);
});
test('Basic Box Crispin chooses an immediately useful energy recipient',()=>{
 const main=u('SSP/76',0,{energy:['MEE/13','MEE/9']}),engine=u('TWM/25',0);
 const p=player(0,main,[engine,u('JTG/56',0)]);p.deckId='basic-box';
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q),options=[engine,main].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'accelerate',options,context:{crispin:true,energies:['MEE/13'],selected:['MEE/14']}},strategy),1);
});
test('Basic Box keeps a fully funded winning Latias attack ahead of unrelated draw',()=>{
 const main=u('SSP/76',0,{energy:['MEE/13','MEE/13','MEE/9']}),engine=u('TWM/25',0);
 const p=player(0,main,[engine,u('JTG/56',0)]);p.deckId='basic-box';p.prizes.length=2;p.deck=Array(12).fill('MEE/9');
 const q=player(1,u('ASC/160',1));q.deckId='dragapult-hammers';
 const state=board(p,q),options=[{kind:'ability',card:'TWM/25',target:engine},{kind:'attack',card:'SSP/76',attackIndex:0,attack:{cost:'PPC',damage:200}}];
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});

test('Dragapult plans two bench knockouts within the actual remaining Phantom Dive budget',()=>{
 const p=player(0,u('ASC/160',0,{energy:['MEE/2','MEE/5']}));p.deckId='dragapult-hammers';p.prizes.length=2;
 const a=u('ASC/158',1,{damage:40}),b=u('ASC/158',1,{damage:40}),c=u('MEG/104',1,{damage:250});
 const q=player(1,u('MEG/104',1),[a,b,c]);q.deckId='basic-box';
 const state=board(p,q);
 for(const strategy of ['tempo','pro']){
  a.damage=40;b.damage=40;c.damage=250;
  for(let remaining=6;remaining>0;remaining--){
   const options=[c,a,b].map(target=>({kind:'target',target}));
   const chosen=options[chooseMiniTcgAction(state,{player:0,prompt:'spreadCounter',options,context:{phantomDive:true,remaining}},strategy)].target;
   assert.notEqual(chosen,c);chosen.damage+=10;
  }
  assert.equal(a.damage,70);assert.equal(b.damage,70);
 }
});
test('Dragapult removes Battle Cage before attempting bench counters',()=>{
 const p=player(0,u('ASC/160',0,{energy:['MEE/2','MEE/5']}));p.deckId='dragapult-hammers';
 const q=player(1,u('MEG/56',1),[u('MEG/54',1)]);q.deckId='alakazam-clefairy';
 const state=board(p,q,'PFL/85');state.stadium.owner=1;
 const options=[{kind:'end'},{kind:'stadium',card:'MEG/127'}];
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
});
test('Dragapult Rosa recovers missing Fire rather than excess Psychic',()=>{
 const main=u('ASC/160',0,{energy:['MEE/5']});
 const p=player(0,main);p.deckId='dragapult-hammers';
 const q=player(1,u('MEG/104',1));q.deckId='basic-box';
 const state=board(p,q),options=['MEE/5','MEE/2','MEE/7'].map(card=>({kind:'card',card}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'recoverEnergy',options,context:{rosa:true,target:main,remaining:2}},strategy),1);
});
test('Dragapult Crispin chooses energy recipient that can complete Phantom Dive now',()=>{
 const main=u('ASC/160',0,{energy:[]}),reserve=u('ASC/158',0),monkey=u('ASC/99',0);
 const p=player(0,main,[reserve,monkey]);p.deckId='dragapult-hammers';
 const q=player(1,u('MEG/104',1));q.deckId='basic-box';
 const state=board(p,q),options=[reserve,monkey,main].map(target=>({kind:'target',target}));
 for(const strategy of ['tempo','pro'])assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'accelerate',options,context:{crispin:true,energies:['MEE/2'],selected:['MEE/5']}},strategy),2);
});
test('Dragapult evolves Dudunsparce ex for profitable one-energy attack against crowded ex board',()=>{
 const main=u('ASC/160',0),d=u('TEF/128',0);
 const p=player(0,main,[d]);p.deckId='dragapult-hammers';
 const q=player(1,u('MEG/104',1,{damage:150}),[u('TWM/25',1),u('SSP/76',1),u('JTG/56',1)]);q.deckId='basic-box';
 const state=board(p,q),options=[{kind:'end'},{kind:'evolve',card:'JTG/121',target:d}];
 for(const strategy of ['tempo','pro']){
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),1);
  const old=q.bench;q.bench=[];assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'action',options},strategy),0);q.bench=old;
 }
});

test('Dragapult deprioritizes Munkidori without counter supply against an impending one-shot',()=>{
 const main=u('ASC/160',0,{energy:['MEE/2','MEE/5']}),monkey=u('ASC/99',0);
 const p=player(0,main,[u('ASC/159',0),null,null,null,null]);p.deckId='dragapult-hammers';
 const q=player(1,u('MEG/56',1,{energy:['MEE/13']}));q.deckId='alakazam-clefairy';q.hand=Array(20).fill('POR/81');
 const state=board(p,q),options=[{kind:'pass'},{kind:'card',card:'ASC/99'}];
 for(const strategy of ['tempo','pro']){
  main.damage=0;p.hand=[];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),0);
  main.damage=30;
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
  main.damage=0;p.hand=['MEG/127','ASC/158','ASC/158'];
  assert.equal(chooseMiniTcgAction(state,{player:0,prompt:'searchBench',options},strategy),1);
 }
});

test('Run Away Draw draws exactly the available cards up to three and returns the entire evolution stack and attachments',async()=>{
 const {abilities}=await import('../site/src/mini-tcg-match-effects.js');
 for(const n of [0,1,2,3,4]){
  const unit=u('TEF/129',0,{stack:['JTG/120','TEF/129'],energy:['MEE/13'],tool:'TWM/150'});
  const p=player(0,u('MEG/56',0),[unit]);p.deck=Array(n).fill('MEG/54');
  const r={p,draw:(p,count)=>p.hand.push(...p.deck.splice(0,count)),returnUnit:(p,u,zone)=>{p[zone].push(...u.stack,...u.energy,u.tool);p.bench[p.bench.indexOf(u)]=null;},shuffle:()=>{}};
  assert.equal(Boolean(abilities['TEF/129'].legal(r)),n>0);
  if(!n)continue;
  [...abilities['TEF/129'].run(r,unit)];
  assert.equal(p.hand.length,Math.min(3,n));
  assert.equal(p.deck.length,n-Math.min(3,n)+4);
  assert.equal(p.bench[0],null);
 }
});

test('Actual trainer effects: Hilda, Colress, Secret Box and Bug Catching Set optional searches',async()=>{
 const {MINI_DECK_CARDS:cards}=await import('../site/src/mini-tcg-catalog.js');
 const id=f=>Object.keys(cards).find(k=>f(cards[k]));
 const kind=k=>id(c=>c.kind===k);
 const evo=id(c=>c.kind==='pokemon'&&c.stage>0);
 const grass=id(c=>c.kind==='pokemon'&&c.type==='Grass');
 const grassEnergy=id(c=>c.kind==='Basic Energy'&&c.type==='Grass');
 for(const rule of ['Hilda',"Colress's Tenacity",'Secret Box','Bug Catching Set']){
  const targets=rule==='Hilda'?[evo,'MEE/5']:rule==="Colress's Tenacity"?[kind('Stadium'),'MEE/5']:rule==='Secret Box'?['Item','Tool','Supporter','Stadium'].map(kind):[grass,grassEnergy];
  for(const mode of ['all','none','last']){
   const m=openingMatch(),p=m.state.players[0],source=id(c=>c.rule===rule);
   pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
   p.hand=[source,'MEE/5','MEE/7','MEE/16'];
   p.deck=[...targets,'ASC/158','ASC/158','ASC/158'];p.knownBottom=[];
   // Rebuild legal actions after replacing the fixture hand.
   pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
   p.deck=[...targets,'ASC/158','ASC/158','ASC/158'];p.knownBottom=[];
   pick(m,a=>a.kind==='play'&&a.card===source);
   if(rule==='Secret Box')for(const e of ['MEE/5','MEE/7','MEE/16'])pick(m,a=>a.kind==='card'&&a.card===e);
   const selected=mode==='all'?targets:mode==='last'?[targets.at(-1)]:[];
   if(rule==='Bug Catching Set'){
    for(const target of selected)pick(m,a=>a.kind==='card'&&a.card===target);
    if(selected.length<2&&m.decision.prompt==='bugCatchingSet')pick(m,a=>a.kind==='pass');
   }else for(const target of targets)pick(m,a=>selected.includes(target)?a.kind==='card'&&a.card===target:a.kind==='pass');
   while(m.decision?.prompt==='publicReveal')m.dispatch(0);
   for(const target of selected)assert.ok(!p.deck.includes(target),rule+' '+mode+' selected target removed');
   for(const target of targets.filter(t=>!selected.includes(t)))assert.ok(p.deck.includes(target),rule+' '+mode+' skipped target retained');
   assert.equal(m.decision.prompt,'action');
   if(rule==='Secret Box')for(const e of ['MEE/5','MEE/7','MEE/16'])assert.ok(p.discard.includes(e));
  }
 }
});

test('Actual Crispin effect: zero, one or two different basic energies and their destinations',async()=>{
 const {MINI_DECK_CARDS:cards}=await import('../site/src/mini-tcg-catalog.js');
 const source=Object.keys(cards).find(id=>cards[id].rule==='Crispin');
 for(const mode of ['none','hand','field','two']){
  const m=openingMatch(),p=m.state.players[0];
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  p.hand=[source];p.deck=Array(8).fill('ASC/158');p.knownBottom=[];
  pick(m,a=>a.kind==='end');pick(m,a=>a.kind==='end');
  p.deck=['MEE/5','MEE/5','MEE/7','ASC/158'];p.knownBottom=[];
  const before=p.active.energy.length;
  pick(m,a=>a.kind==='play'&&a.card===source);
  if(mode==='none')pick(m,a=>a.kind==='pass');
  else{
   pick(m,a=>a.kind==='card'&&a.card==='MEE/5');
   assert.ok(!m.decision.options.some(a=>a.kind==='card'&&a.card==='MEE/5'));
   pick(m,a=>mode==='two'?a.kind==='card'&&a.card==='MEE/7':a.kind==='pass');
   if(mode==='two')pick(m,a=>a.kind==='card'&&a.card==='MEE/7');
   else pick(m,a=>a.destination===mode);
   if(m.decision.prompt==='accelerate')pick(m,a=>a.target===p.active);
  }
  while(m.decision?.prompt==='publicReveal')m.dispatch(0);
  assert.equal(m.decision.prompt,'action');
  assert.equal(p.active.energy.length,before+(['field','two'].includes(mode)?1:0));
  assert.equal(p.hand.includes('MEE/5'),['hand','two'].includes(mode));
  if(mode==='field')assert.ok(p.active.energy.includes('MEE/5'));
  if(mode==='two')assert.ok(p.active.energy.includes('MEE/7'));
  assert.equal(p.deck.filter(id=>id==='MEE/5').length,mode==='none'?2:1);
  assert.equal(p.deck.includes('MEE/7'),mode!=='two');
 }
});

import {STANDARD_DECK_MISSIONS} from '../site/src/standard-tcg-scenarios.js';
for(const [deck,missions] of Object.entries(STANDARD_DECK_MISSIONS)){
 for(const mission of missions)test('Deck training real engine: '+deck+' / '+mission.id,()=>{
  const t=mission.create(()=>{}),m=createMiniTcgMatch(t.decks,{format:'standard',tutorialScenario:t.scenario,random:()=>0.9});
  const [p,q]=m.state.players;
  assert.equal(t.goal(m.state),false);
  const act=(kind,card)=>pick(m,a=>a.kind===kind&&(!card||a.card===card));
  const attack=n=>pick(m,a=>a.kind==='attack'&&a.attackIndex===n);
  const attach=(card,target=p.active)=>pick(m,a=>a.kind==='attach'&&a.card===card&&a.target===target);
  const target=u=>pick(m,a=>a.target===u);
  const chooseCard=id=>pick(m,a=>a.card===id);
  const auto=()=>{while(['publicReveal','prize','promote'].includes(m.decision?.prompt))m.dispatch(0);};
  const ability=id=>act('ability',id);
  const evolve=id=>act('evolve',id);
  const key=deck+':'+mission.id;
  switch(key){
   case 'dragapult-hammers:evolve':evolve('ASC/159');break;
   case 'alakazam-clefairy:evolve':evolve('MEG/56');act('draw');break;
   case 'basic-box:draw':ability('MEG/104');break;
   case 'slowking:evolve':evolve('SCR/58');break;
   case 'mega-excadrill:metal':ability('TEF/114');chooseCard('MEE/16');target(p.bench[0]);break;
   case 'ns-zoroark:draw':ability('JTG/98');chooseCard('MEE/15');break;
   case 'hydrapple:dance':ability('TWM/25');if(m.decision.prompt!=='action')chooseCard('MEE/9');break;
   case 'mega-lucario:lunar':ability('MEG/74');if(m.decision.prompt!=='action')chooseCard('MEE/14');break;
   case 'dragapult-hammers:spread':attack(1);for(let i=0;i<6;i++)target(q.bench[i<4?0:1]);break;
   case 'alakazam-clefairy:hand':attack(0);break;
   case 'basic-box:lock':attack(0);break;
   case 'slowking:copy':case 'slowking:exam':
    act('stadium','SFA/54');act('useStadium','SFA/54');chooseCard('CRI/61');attack(0);
    while(m.decision.prompt==='publicReveal')m.dispatch(0);
    pick(m,a=>a.attackIndex===0);break;
   case 'mega-excadrill:drill':case 'mega-excadrill:exam':attach('MEE/16');attack(1);break;
   case 'ns-zoroark:copy':case 'ns-zoroark:exam':attack(0);pick(m,a=>a.attackIndex===1);break;
   case 'hydrapple:heal':ability('SCR/14');if(m.decision.prompt==='attachEnergy')chooseCard('MEE/9');if(m.decision.prompt==='accelerate')target(p.bench[0]);break;
   case 'mega-lucario:aura':attack(0);for(let i=0;i<3;i++){chooseCard('HS/120');if(m.decision?.prompt==='accelerate')target(p.bench[0]);}break;
   case 'dragapult-hammers:exam':
    act('play','MEG/130');if(m.decision.prompt!=='action')target(p.bench[0]);attach('HS/119');attack(1);for(let i=0;i<6;i++)target(q.bench[0]);break;
   case 'alakazam-clefairy:exam':evolve('MEG/56');act('draw');attack(0);break;
   case 'basic-box:exam':act('play','MEG/114');if(m.decision.prompt!=='action')target(q.bench[0]);attack(0);break;
   case 'hydrapple:exam':attach('MEE/9');attack(0);break;
   case 'mega-lucario:exam':act('play','MEG/124');attack(1);break;
   default:assert.fail(key);
  }
  auto();assert.equal(t.goal(m.state),true,key);
 });
}
