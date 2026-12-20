import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {historicalDecisionScore} from '../site/src/historical-opponent.js';
import {HISTORICAL_TRAINING_DECKS as decks} from '../site/src/historical-training.js';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function fixture(deckId,active,extra={},foe={}){
 const m=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:()=>.1,tutorialScenario:{turn:4,players:[
 {active,bench:[],hand:[],discard:[],deck:Array(10).fill('SVI/194'),prizes:Array(6).fill('SVE/5'),lostZone:[],...extra},
 {active:mon('LOR/130'),bench:[],hand:[],deck:Array(10).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[],...foe}
 ]}});
 // Tutorial fixture only: activate the same historical decision scorer as a real local game.
 m.state.historical=true;m.state.players[0].deckId=deckId;return m;
}
const ai=m=>m.decision.options[chooseMiniTcgAction(m.state,m.decision,'pro')];
const play=(m,fn)=>{const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);};
test('Arceus optional acceleration pass cannot crash when the selected attack permits zero targets',()=>{
 for(const [ids,first,n] of [[['palkia-ice-rider','arceus-armarouge'],0,251800],[['arceus-armarouge','pidgeot-control'],1,281900]]){
  const m=createMiniTcgMatch(ids,{format:'standard',historical:true,random:seed(n),first});let turns=0;
  while(m.decision&&turns++<2500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result,ids.join(' / '));
  for(const p of m.state.players){const c={};for(const id of [...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])])c[id]=(c[id]??0)+1;assert.deepEqual(c,decks.find(d=>d.id===p.deckId).cards);}
 }
});
test('Mirage Gate prefers a missing attack energy and fails search instead of wasting it',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1','SVE/5']),{lostZone:Array(12).fill('SVI/194'),hand:['LOR/163'],deck:['SVI/194','SVE/3','SVE/1','SVI/194'],bench:[mon('LOR/79')]});
 play(m,a=>a.kind==='play'&&a.card==='LOR/163');
 const p=m.state.players[0];assert.equal(ai(m).kind,'card');m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).target,p.active);m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).kind,'pass');
});
test('Lost Mine does not repeatedly select a Jirachi-protected benched target',()=>{
 const m=fixture('lost-box-sablezard',mon('LOR/70',['SVE/5']),{lostZone:Array(10).fill('SVI/194')},{active:mon('LOR/130'),bench:[mon('PAR/126'),mon('LOR/79',[],{damage:60})]});
 play(m,a=>a.kind==='attack');const target=m.state.players[1].active;
 for(let i=0;i<12&&m.decision?.prompt==='spreadCounter';i++){assert.equal(ai(m).target,target);m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));}
 assert.equal(target.damage,120);
});
test('Giratina chooses Star Requiem over lost impact against a damage-immune final prize',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1','SVE/5','SVE/3']),{lostZone:Array(10).fill('SVI/194'),prizes:['SVE/5']},{active:mon('PAL/97')});
 assert.equal(ai(m).attack?.name,'Star Requiem');
});
test('Toolbox does not replace an energized Zoroark after attachment with an attacker that cannot attack',()=>{
 const m=fixture('zoroark-toolbox',mon('EVS/103',['BRS/151']),{discard:['PGO/20'],hand:['PAL/192'],prizes:['SVE/5','SVE/5']},{active:mon('LOR/130'),prizes:['SVE/5']});m.state.attached=true;
 assert.notEqual(ai(m).kind,'ability');assert.equal(ai(m).kind,'attack');
});
test('Control recognizes Lost Mine as a threat instead of gusting a charged Sableye',()=>{
 const m=fixture('pidgeot-control',mon('PGO/55'),{hand:['PAL/172']},{active:mon('LOR/130'),bench:[mon('LOR/70',['SVE/5']),mon('LOR/79')],lostZone:Array(10).fill('SVI/194')});
 const [p,q]=m.state.players;const d={prompt:'gust',player:0};
 assert.ok(historicalDecisionScore(m.state,d,{kind:'target',target:q.bench[1]})>historicalDecisionScore(m.state,d,{kind:'target',target:q.bench[0]}));
});

test('Mirage Gate may take the final deck card if it enables an immediate winning attack',()=>{
 const m=fixture('giratina-lost-zone',mon('LOR/131',['SVE/1']),{lostZone:Array(10).fill('SVI/194'),hand:['LOR/163'],deck:['SVI/194','SVE/5'],prizes:['SVE/5']},{active:mon('PAL/97')});
 assert.equal(ai(m).card,'LOR/163');play(m,a=>a.card==='LOR/163'&&a.kind==='play');
 assert.equal(ai(m).card,'SVE/5');m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 while(m.decision?.prompt!=='action')m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
 assert.equal(ai(m).attack?.name,'Star Requiem');
});
