import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field,retreatCost} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
function seed(n){return()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32}
function pick(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
function prepared({active='SVI/88',energy=['SVE/5','SVE/5'],hand=[],discard=[],bench=[],foeHand=['SVI/196','PAL/185','SVE/3','SVI/181'],foeBench=[],stadium=null}={}){
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:seed(22),tutorialScenario:{turn:4,stadium,players:[
 {active:{stack:[active],energy},hand,discard,bench:bench.map(x=>({stack:[x]})),deck:Array(10).fill('SVE/5'),prizes:Array(6).fill('SVE/5')},
 {active:{stack:['LOR/130'],damage:0},bench:foeBench.map(x=>({stack:[x]})),hand:foeHand,deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3')}
 ]}});
}
test('Everlasting Darkness locks items but not supporters; Poltergeist counts trainers only',()=>{
 let m=prepared();pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(m.state.players[1].active.damage,30);
 while(m.decision?.prompt!=='action')m.dispatch(0);
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card==='SVI/196'));
 assert.ok(m.decision.options.some(a=>a.kind==='play'&&a.card==='PAL/185'));
 m=prepared();pick(m,a=>a.kind==='attack'&&a.attackIndex===1);assert.equal(m.state.players[1].active.damage,180);
});
test('Puppet Offering recovers Supporter, moves stack to Lost Zone and discards attached cards',()=>{
 const m=prepared({active:'LOR/73',discard:['PAL/185'],bench:['SVI/88']});const p=m.state.players[0];
 p.active.stack.unshift('SVI/87');p.active.tool='SIT/156';
 pick(m,a=>a.kind==='ability');
 if(m.decision.prompt==='promote')m.dispatch(0);
 assert.ok(p.hand.includes('PAL/185'));assert.deepEqual(p.lostZone,['SVI/87','LOR/73']);
 assert.deepEqual(p.discard,['SVE/5','SVE/5','SIT/156']);assert.equal(p.active.stack.at(-1),'SVI/88');
});
test('Painful Spoons moves exactly two counters between distinct opposing Pokémon',()=>{
 const n=prepared({hand:['SVE/5'],bench:['SIT/59'],foeBench:['LOR/79']});const [p,op]=n.state.players;op.active.damage=40;
 pick(n,a=>a.kind==='attach'&&a.target===p.active);
 pick(n,a=>a.kind==='ability'&&a.card==='SIT/59');
 pick(n,a=>a.number===2);assert.equal(op.active.damage,20);assert.equal(op.bench[0].damage,20);
});
test('Calamitous Wasteland increases basic retreat cost on both sides only',()=>{
 const m=prepared({active:'SVI/87',bench:['SVI/88'],stadium:{id:'PAL/175',owner:0}});const [p,q]=m.state.players;
 assert.equal(retreatCost(p.active,m.state),2);assert.equal(retreatCost(p.bench[0],m.state),2);assert.equal(retreatCost(q.active,m.state),3);
});
test('60 full Banette games preserve card counts and use item lock and Poltergeist',()=>{
 const attacks={},reasons={};
 for(const foe of ['banette','gholdengo','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch(['banette',foe],{format:'standard',historical:true,random:seed(i+31),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[j];if(d.player===0&&a.kind==='attack')attacks[a.attack.name]=(attacks[a.attack.name]??0)+1;m.dispatch(j);}
  assert.ok(m.state.result,foe+' '+i);reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;
  for(const p of m.state.players){const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];const counts={};for(const id of list)counts[id]=(counts[id]??0)+1;assert.deepEqual(counts,HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);}
 }
 console.log({attacks,reasons});assert.ok(attacks['Everlasting Darkness']>=10);assert.ok(attacks.Poltergeist>=10);
});
