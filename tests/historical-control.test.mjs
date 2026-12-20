import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field,missingEnergy,miniRetreatLocked,damageAmount,maxHp} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
function pick(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function match(active,extra={},foe={}){
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:()=>0.1,tutorialScenario:{turn:4,players:[
 {active,bench:[mon('EVS/102')],hand:[],deck:Array(10).fill('SVI/194'),prizes:Array(6).fill('SVE/3'),...extra},
 {active:mon('FST/114'),bench:[mon('LOR/79')],hand:[],deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3'),...foe}]}})
}
test('Block stops manual retreat, not switching by trainer',()=>{
 const m=match(mon('ASR/60',['SVE/3']),{hand:['SVI/194']},{active:mon('PGO/55')});const p=m.state.players[0];assert.equal(miniRetreatLocked(m.state,p.active),true);assert.ok(!m.decision.options.some(a=>a.kind==='retreat'));pick(m,a=>a.kind==='play'&&a.card==='SVI/194');assert.equal(p.active.stack[0],'EVS/102');
});
test('Safeguard blocks VMAX and ex attack damage but not damage counters',()=>{
 const m=match(mon('FST/114'),{},{active:mon('PAL/97')});const [p,q]=m.state.players;assert.equal(damageAmount(m.state,p.active,q.active,200),0);
 const n=match(mon('PAL/97',['SVE/5','SVE/3']),{},{active:mon('PAL/97')});const target=n.state.players[1].active;pick(n,a=>a.kind==='attack');assert.equal(target.damage,70);
});
test('Penny returns a basic and its attachments; Cheryl heals only evolved Pokémon',()=>{
 const m=match(mon('PGO/55',['BRS/151'],{tool:'PAL/173',damage:90}),{hand:['SVI/183']});const p=m.state.players[0];pick(m,a=>a.kind==='play'&&a.card==='SVI/183');pick(m,a=>a.target===p.active);while(m.decision?.prompt==='promote')m.dispatch(0);assert.ok(p.hand.includes('PGO/55')&&p.hand.includes('BRS/151')&&p.hand.includes('PAL/173'));
 const n=match(mon('OBF/164',['SVE/2'],{damage:100}),{hand:['BST/123'],bench:[mon('PGO/55',[],{damage:40})]});pick(n,a=>a.kind==='play'&&a.card==='BST/123');assert.equal(n.state.players[0].active.damage,0);assert.equal(n.state.players[0].active.energy.length,0);assert.equal(n.state.players[0].bench[0].damage,40);
});
test('Erika reveals, benches and gusts a basic; Giacomo discards one special per Pokémon',()=>{
 const m=match(mon('PGO/55'),{hand:['MEW/160']},{hand:['LOR/79','PAL/185']});pick(m,a=>a.kind==='play'&&a.card==='MEW/160');assert.equal(m.state.players[1].active.stack[0],'LOR/79');assert.deepEqual(m.state.players[1].hand,['PAL/185']);
 const n=match(mon('PGO/55'),{hand:['PAL/182']},{active:mon('FST/114',['BRS/151','SVE/3']),bench:[mon('LOR/79',['BRS/151'])]});pick(n,a=>a.kind==='play'&&a.card==='PAL/182');assert.deepEqual(n.state.players[1].active.energy,['SVE/3']);assert.deepEqual(n.state.players[1].bench[0].energy,[]);
});
test('Miss Fortune Sisters only discards items; Peonia restores the original prize count',()=>{
 const m=match(mon('PGO/55'),{hand:['LOR/164']},{deck:['SVI/194','SVE/3','PAL/185','SVI/181','PAL/173','SVE/3']});pick(m,a=>a.kind==='play'&&a.card==='LOR/164');while(m.decision?.prompt==='millItems')pick(m,a=>a.kind==='card');assert.deepEqual(m.state.players[1].discard.sort(),['SVI/181','SVI/194']);
 const n=match(mon('PGO/55'),{hand:['CRE/149'],prizes:['SVE/3','SVE/2','SVE/5']});pick(n,a=>a.kind==='play'&&a.card==='CRE/149');while(n.decision?.prompt==='peoniaPrize')pick(n,a=>a.kind==='prize');while(n.decision?.prompt==='peoniaReturn')n.dispatch(0);assert.equal(n.state.players[0].prizes.length,3);assert.equal(n.state.result,null);
});
test('Bravery Charm and Defiance tools apply only in their proper situations',()=>{
 const m=match(mon('PGO/55',[],{tool:'PAL/173'}));assert.equal(maxHp(m.state,m.state.players[0].active),200);
 const n=match(mon('PGO/55',[],{tool:'PAR/162'}),{},{active:mon('FST/114',[],{tool:'SVI/169'}),prizes:['SVE/3']});const [p,q]=n.state.players;assert.equal(damageAmount(n.state,q.active,p.active,100),60);p.active.tool='SVI/169';assert.equal(damageAmount(n.state,p.active,q.active,100),130);
});
test('Cyllene restores two selected cards in order, Sidney discards only eligible cards',()=>{
 const m=match(mon('PGO/55'),{hand:['ASR/138'],discard:['SVI/194','PAL/185']});pick(m,a=>a.kind==='play'&&a.card==='ASR/138');pick(m,a=>a.card==='PAL/185');pick(m,a=>a.card==='SVI/194');assert.deepEqual(m.state.players[0].deck.slice(0,2),['PAL/185','SVI/194']);
 const n=match(mon('PGO/55'),{hand:['FST/241']},{hand:['BRS/151','PAL/185','PAL/173','SVE/2']});pick(n,a=>a.kind==='play'&&a.card==='FST/241');pick(n,a=>a.card==='BRS/151');pick(n,a=>a.card==='PAL/173');assert.deepEqual(n.state.players[1].hand,['PAL/185','SVE/2']);
});
test('Chi-Yu mills exactly two cards and Stormy Mountains searches only basic Lightning or Dragon',()=>{
 const m=match(mon('PAL/40',['SVE/2']));pick(m,a=>a.kind==='attack'&&a.attackIndex===0);assert.equal(m.state.players[1].discard.length,2);
 const n=match(mon('PGO/55'),{hand:['EVS/161'],deck:['SVE/3','ASR/50','LOR/130','PAL/97']});pick(n,a=>a.kind==='stadium');pick(n,a=>a.kind==='useStadium');assert.ok(n.decision.options.some(a=>a.card==='ASR/50'));assert.ok(n.decision.options.some(a=>a.card==='LOR/130'));assert.ok(!n.decision.options.some(a=>a.card==='PAL/97'));pick(n,a=>a.card==='ASR/50');assert.ok(n.state.players[0].bench.some(v=>v?.stack[0]==='ASR/50'));assert.ok(!n.decision.options.some(a=>a.kind==='useStadium'));
});
test('60 complete Pidgeot Control matches conserve every card and use control effects',()=>{
 const attacks={},abilities={},reasons={},wins={};
 for(const foe of ['pidgeot-control','rapid-strike-urshifu-inteleon','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch(['pidgeot-control',foe],{format:'standard',historical:true,random:seed(i+40),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[j];if(d.player===0&&a.kind==='attack')attacks[a.attack.name]=(attacks[a.attack.name]??0)+1;if(d.player===0&&a.kind==='ability')abilities[a.card]=(abilities[a.card]??0)+1;m.dispatch(j);}
  assert.ok(m.state.result,foe+' '+i);reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;if(m.state.result.winner===0)wins[foe]=(wins[foe]??0)+1;
  for(const p of m.state.players){const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];const counts={};for(const id of list)counts[id]=(counts[id]??0)+1;assert.deepEqual(counts,HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);}
 }
 console.log({attacks,abilities,reasons,wins});assert.ok(abilities['OBF/164']>=10);
});
