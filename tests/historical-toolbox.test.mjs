import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field,missingEnergy} from '../site/src/mini-tcg-match.js';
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
test('Phantom Transformation discards the old evolution stack, attachments and damage',()=>{
 const m=match({stack:['EVS/102','EVS/103'],energy:['BRS/151'],tool:'PAL/176',damage:40},{discard:['ASR/85','EVS/103']});const p=m.state.players[0];
 pick(m,a=>a.kind==='ability'&&a.card==='EVS/103');if(m.decision.prompt==='recover')pick(m,a=>a.card==='ASR/85');
 assert.deepEqual(p.active.stack,['ASR/85']);assert.deepEqual(p.active.energy,[]);assert.equal(p.active.damage,0);assert.ok(!p.active.tool);
 assert.deepEqual(p.discard.sort(),['BRS/151','EVS/102','EVS/103','EVS/103','PAL/176'].sort());
});
test('Twilight Inspiration requires the opponent to have one prize left',()=>{
 const m=match(mon('PGO/20',['BRS/151']));assert.ok(!m.decision.options.some(a=>a.kind==='attack'&&a.attackIndex===1));
 const n=match(mon('PGO/20',['BRS/151']),{prizes:['SVE/3','SVE/3']},{prizes:['SVE/3']});pick(n,a=>a.kind==='attack'&&a.attackIndex===1);
 while(n.decision?.prompt==='prize')n.dispatch(0);
 assert.equal(n.state.players[0].prizes.length,0);assert.equal(n.state.result?.winner,0);
});
test('Wugtrio mills nine cards on three heads',()=>{
 const m=match(mon('SVI/57',['PAL/192']),{prizes:Array(6).fill('SVE/3')},{prizes:['SVE/3']});
 pick(m,a=>a.kind==='attack'&&a.attackIndex===1);assert.equal(m.state.players[1].discard.length,9);
});
test('Mightyena attacks for free against VMAX, not against ex',()=>{
 const m=match(mon('ASR/96'));assert.equal(missingEnergy(m.state.players[0].active,'CCC',m.state),0);
 const n=match(mon('ASR/96'),{},{active:mon('OBF/125')});assert.equal(missingEnergy(n.state.players[0].active,'CCC',n.state),3);
});
test('Thorton swaps basic Pokémon while preserving damage and attached energy',()=>{
 const m=match(mon('EVS/102',['BRS/151'],{damage:20}),{hand:['LOR/167'],discard:['ASR/60']});
 pick(m,a=>a.kind==='play'&&a.card==='LOR/167');if(m.decision.prompt==='recover')pick(m,a=>a.card==='ASR/60');if(m.decision.prompt==='thortonTarget')pick(m,a=>a.target===m.state.players[0].active);
 const p=m.state.players[0];assert.deepEqual(p.active.stack,['ASR/60']);assert.deepEqual(p.active.energy,['BRS/151']);assert.equal(p.active.damage,20);assert.ok(p.discard.includes('EVS/102'));
});
test('60 complete Zoroark Toolbox matches conserve every card and use Phantom Transformation',()=>{
 const attacks={},abilities={},reasons={};
 for(const foe of ['zoroark-toolbox','rapid-strike-urshifu-inteleon','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch(['zoroark-toolbox',foe],{format:'standard',historical:true,random:seed(i+40),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[j];if(d.player===0&&a.kind==='attack')attacks[a.attack.name]=(attacks[a.attack.name]??0)+1;if(d.player===0&&a.kind==='ability')abilities[a.card]=(abilities[a.card]??0)+1;m.dispatch(j);}
  assert.ok(m.state.result,foe+' '+i);reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;
  for(const p of m.state.players){const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];const counts={};for(const id of list)counts[id]=(counts[id]??0)+1;assert.deepEqual(counts,HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);}
 }
 console.log({attacks,abilities,reasons});assert.ok(abilities['EVS/103']>=10);
});
