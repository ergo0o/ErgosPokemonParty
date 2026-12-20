import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field,missingEnergy,retreatCost} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
function pick(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function match(active,bench=[],hand=[],foeBench=[mon('LOR/79'),mon('LOR/79')],stadium=null){
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:seed(12),tutorialScenario:{turn:4,stadium,players:[
 {active,bench,hand,deck:Array(10).fill('SVI/194'),prizes:Array(6).fill('SVE/3')},
 {active:mon('ASR/40'),bench:foeBench,hand:[],deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3')}]}})
}
test('Rapid Strike Energy gives two flexible Water/Fighting units and cannot attach to other Pokémon',()=>{
 const m=match(mon('BST/88'),[mon('PAR/33'),mon('FST/79')],['BST/140']);const p=m.state.players[0];
 assert.ok(!m.decision.options.some(a=>a.kind==='attach'&&a.target===p.bench[0]));
 pick(m,a=>a.kind==='attach'&&a.target===p.active);
 assert.equal(missingEnergy(p.active,'FF',m.state),0);assert.equal(missingEnergy(p.active,'WF',m.state),0);assert.equal(missingEnergy(p.active,'WW',m.state),0);assert.equal(missingEnergy(p.active,'P',m.state),1);
});
test('Tower of Waters grants free retreat and Gale Thrust gains damage after switching in',()=>{
 const m=match(mon('FST/78'),[mon('BST/88',['BST/140'])],[],[],{id:'BST/138',owner:0});const [p,q]=m.state.players;
 assert.equal(retreatCost(p.active,m.state),0);pick(m,a=>a.kind==='retreat'&&a.target===p.bench[0]);
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);assert.equal(q.active.damage,150);
});
test('Double Gunner discards water and puts two counters on each of two distinct bench targets',()=>{
 const m=match(mon('FST/79'),[],['SVE/3']);const q=m.state.players[1];
 pick(m,a=>a.kind==='ability'&&a.card==='FST/79');pick(m,a=>a.target===q.bench[0]); // second target automatically selected
 assert.deepEqual(q.bench.filter(Boolean).map(u=>u.damage),[20,20]);assert.deepEqual(m.state.players[0].discard,['SVE/3']);
});
test('Yoga Loop knockout grants a consecutive turn, skips poison checkup and cannot repeat next turn',()=>{
 const m=match(mon('EVS/83',['BST/140'],{conditions:['poison']}),[],[],[mon('LOR/79',[],{damage:50}),mon('LOR/79')]);const [p,q]=m.state.players;const turn=p.turns;
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);pick(m,a=>a.target===q.bench[0]);
 while(m.decision?.prompt==='prize')m.dispatch(0);
 assert.equal(m.decision.player,0);assert.equal(p.turns,turn+1);assert.equal(p.active.damage,0);assert.ok(!m.decision.options.some(a=>a.kind==='attack'&&a.attackIndex===0));
});
test('60 complete Rapid Strike matches conserve every card and use VMAX attacks',()=>{
 const attacks={},abilities={},reasons={};
 for(const foe of ['rapid-strike-urshifu-inteleon','giratina-lost-zone','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch(['rapid-strike-urshifu-inteleon',foe],{format:'standard',historical:true,random:seed(i+40),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[j];if(d.player===0&&a.kind==='attack')attacks[a.attack.name]=(attacks[a.attack.name]??0)+1;if(d.player===0&&a.kind==='ability')abilities[a.card]=(abilities[a.card]??0)+1;m.dispatch(j);}
  assert.ok(m.state.result,foe+' '+i);reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;
  for(const p of m.state.players){const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];const counts={};for(const id of list)counts[id]=(counts[id]??0)+1;assert.deepEqual(counts,HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);}
 }
 console.log({attacks,abilities,reasons});assert.ok(attacks['G-Max Spiral']>=20);assert.ok(attacks['G-Max Rapid Flow']>=10);assert.ok(abilities['FST/79']>=10);
});
