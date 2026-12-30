import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,maxHp,damageAmount,miniRetreatLocked} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {STANDARD_CARD_ROLES} from '../site/src/standard-tcg-library.js';
import {MINI_DECK_CARDS as cards} from '../site/src/mini-tcg-catalog.js';
const unit=(stack,energy=[],extra={})=>({stack:Array.isArray(stack)?stack:[stack],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(25).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),...extra});
const match=(p,q=player(unit('MEG/104')),extra={})=>createMiniTcgMatch(['crustle','dragapult-blaziken'],{format:'standard',captureMotion:true,random:()=>.1,...extra,tutorialScenario:{turn:4,players:[p,q],...(extra.stadium?{stadium:extra.stadium}:{})}});
const pick=(m,fn)=>{const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt+' '+JSON.stringify(m.decision.options.map(a=>[a.kind,a.card])));m.dispatch(i);};
const act=(m,kind,card)=>pick(m,a=>a.kind===kind&&(!card||a.card===card));
const ai=m=>m.decision.options[chooseMiniTcgAction(m.state,m.decision,'tempo')];
const searchDeck=['MEG/119','MEG/131','SVE/5','MEG/114',...Array(20).fill('SVE/5')];
test('both new exact 60-card decklists have card metadata and individual strategy roles',()=>{
  for(const [id,counts] of [['crustle',[11,37,12]],['dragapult-blaziken',[22,30,8]]]){
    const deck=STANDARD_TCG_DECKS.find(d=>d.id===id);
    assert.deepEqual(deck.counts,counts);
    const actual=[0,0,0];for(const [key,n] of Object.entries(deck.cards)){
      assert.ok(cards[key],key);assert.ok(STANDARD_CARD_ROLES[id][key],key);
      actual[cards[key].kind==='pokemon'?0:cards[key].kind.includes('Energy')?2:1]+=n;
    }assert.deepEqual(actual,counts);
  }
});
for(const [id,spec] of [['OBF/164',unit('OBF/164')],['BRS/123',unit('BRS/123')],['SIT/156',unit('BRS/122',[],{tool:'SIT/156'})]]){
  test(id+' unrestricted searches never publicly reveal the selected cards',()=>{
    const m=match(player(spec,{deck:searchDeck}));
    act(m,'ability',id);
    assert.equal(m.decision.prompt,'searchHand');
    pick(m,a=>a.card==='MEG/131');
    if(id==='BRS/123')pick(m,a=>a.card==='MEG/114');
    assert.equal(m.decision.prompt,'action');
    assert.ok(m.state.players[0].hand.includes('MEG/131'));
    assert.ok(!m.takeMotion().some(a=>a.kind==='publicReveal'));
  });
}
test('legacy replay option preserves the previous public reveal decision',()=>{
  const m=match(player(unit('OBF/164'),{deck:searchDeck}),undefined,{legacyRules:true});
  act(m,'ability','OBF/164');pick(m,a=>a.card==='MEG/131');
  assert.equal(m.decision.prompt,'publicReveal');
});
test('Gallade can Buddy Catch immediately after using Kirlia Refinement and evolving, and still reveals the supporter',()=>{
  const m=match(player(unit('SIT/68'),{hand:['ASR/62','SVE/5'],deck:searchDeck}));
  act(m,'ability','SIT/68');pick(m,a=>a.card==='SVE/5');
  act(m,'evolve','ASR/62');act(m,'ability','ASR/62');
  pick(m,a=>a.card==='MEG/114');assert.equal(m.decision.prompt,'publicReveal');
  assert.deepEqual(m.decision.revealed,['MEG/114']);m.dispatch(0);
  assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='ASR/62'));
});
test('Azurill accelerates special energy from deck onto a benched Dwebble',()=>{
  const m=match(player(unit('DLR/80'),{bench:[unit('DRI/11')],deck:['SVE/5','POR/86','TEF/161',...Array(20).fill('SVE/5')]}));
  act(m,'attack','DLR/80');pick(m,a=>a.card==='POR/86');
  if(m.decision.prompt==='accelerate')m.dispatch(0);
  assert.deepEqual(m.state.players[0].bench[0].energy,['POR/86']);
});
test('Crustle blocks ex damage but not damage counters and gains HP from Grass Energy and Cape',()=>{
  const m=match(player(unit('DRI/12',['POR/86','POR/86','TEF/161'],{tool:'TEF/152'})),player(unit('TWM/130',['MEE/10','MEE/13'])));
  const [p,q]=m.state.players;assert.equal(maxHp(m.state,p.active),290);
  assert.equal(damageAmount(m.state,q.active,p.active,200),0);
  assert.equal(damageAmount(m.state,q.active,p.active,200,{ignoreTargetEffects:true}),200);
});
test('Blaziken accelerates basic energy and AI prioritises a useful acceleration',()=>{
  const m=match(player(unit('MEG/104')),player(unit('TWM/130',['MEE/10']),{bench:[unit(['DRI/40','JTG/24'])],discard:['MEE/13'],hand:[]}));
  act(m,'end');assert.equal(m.decision.player,1);
  assert.equal(ai(m).card,'JTG/24');act(m,'ability','JTG/24');
  if(m.decision.prompt==='accelerate')pick(m,a=>a.target===m.state.players[1].active);
  if(m.decision.prompt==='recoverEnergy')pick(m,a=>a.card==='MEE/13');
  assert.ok(m.state.players[1].active.energy.includes('MEE/13'));
});
test('Pecharunt adds six poison counters per checkup and prevents retreat',()=>{
  const m=match(player(unit('PR-SV/149',['MEE/15','MEE/10'])),player(unit('MEG/104',['MEE/10','MEE/10','MEE/10']),{bench:[unit('DRI/11')]}));
  act(m,'attack','PR-SV/149');
  assert.equal(m.state.players[1].active.damage,70);
  assert.ok(miniRetreatLocked(m.state,m.state.players[1].active));
  assert.ok(!m.decision.options.some(a=>a.kind==='retreat'));
});
test('Patrat blocks Munkidori counter movement, but Watchtower disables Patrat',()=>{
  const p=player(unit('TWM/95',['MEE/15'],{damage:30}));const q=player(unit('MEG/104'),{bench:[unit('CRI/70')]});
  const locked=match(p,q);assert.ok(!locked.decision.options.some(a=>a.kind==='ability'&&a.card==='TWM/95'));
  const open=match(p,q,{stadium:{id:'DRI/180',owner:1}});assert.ok(open.decision.options.some(a=>a.kind==='ability'&&a.card==='TWM/95'));
});
test('healing cards use correct scaling and Spiky Energy retaliates only for damage',()=>{
  const m=match(player(unit('DRI/12',['POR/86','JTG/159','POR/86'],{damage:140}),{hand:['DLR/101','PFL/91'],discard:['DLR/101']}));
  act(m,'play','DLR/101');assert.equal(m.state.players[0].active.damage,80);
  act(m,'play','PFL/91');assert.equal(m.state.players[0].active.damage,0);
  const n=match(player(unit('TWM/129',['MEE/10','MEE/13'])),player(unit('DRI/12',['JTG/159'])));
  act(n,'attack','TWM/129');assert.equal(n.state.players[1].active.damage,70);assert.equal(n.state.players[0].active.damage,20);
});
test('Festival Grounds prevents poison and confusion on an energised Pokémon',()=>{
  const m=match(player(unit('PR-SV/149',['MEE/15','MEE/10']),{hand:['PBL/75']}),player(unit('MEG/104',['MEE/10'])),{stadium:{id:'TWM/149',owner:1}});
  assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='PBL/75'));
  act(m,'attack','PR-SV/149');assert.equal(m.state.players[1].active.damage,10);assert.ok(!m.state.players[1].active.poison);
});
test('AI takes an immediate winning Pecharunt poison KO',()=>{
  const m=match(player(unit('PR-SV/149',['MEE/15','MEE/10']),{prizes:['SVE/5']}),player(unit('MEG/104',[],{damage:240})));
  // AI belongs to the second deck in this setup, so use a public archetype mirror.
  m.state.players[0].deckId='dragapult-blaziken';
  assert.equal(ai(m).kind,'attack');
  act(m,'attack','PR-SV/149');assert.equal(m.decision.prompt,'prize');m.dispatch(0);
  assert.equal(m.state.result.winner,0);
});
