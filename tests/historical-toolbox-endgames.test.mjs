import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';

const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function fixture(active,extra={},foe={}){
 const m=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:()=>.1,tutorialScenario:{turn:4,players:[
  {active,bench:[],hand:[],discard:[],deck:Array(10).fill('SVI/194'),prizes:['SVE/5'],lostZone:[],...extra},
  {active:mon('BRS/22',[],{damage:220}),bench:[mon('LOR/79')],hand:[],discard:[],deck:Array(10).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[],...foe}
 ]}});
 // The existing tutorial engine supplies the state; use the real historical policy.
 m.state.historical=true;m.state.players[0].deckId='zoroark-toolbox';
 return m;
}
function finish(m){
 const trace=[];
 for(let i=0;m.decision&&!m.state.result&&i<25;i++){
  const d=m.decision;assert.equal(d.player,0,'Must win before handing the turn to the opponent');
  const index=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[index];
  assert.ok(a,'AI must select a legal action');
  trace.push({kind:a.kind,card:a.card,target:a.target?.stack?.at(-1)});
  m.dispatch(index);
 }
 assert.equal(m.state.result?.winner,0);
 assert.equal(m.state.result?.reason,'knockout');
 assert.equal(m.state.players[0].prizes.length,0);
 return trace;
}
test('Toolbox executes transformation, attaches energy, attacks and claims the final prize',()=>{
 const m=fixture(mon('EVS/103'),{discard:['EVS/120'],hand:['PAL/190']});
 const t=finish(m);
 assert.deepEqual(t.map(a=>a.kind),['ability','attach','attack','prize']);
 assert.equal(t[0].card,'EVS/103');
 assert.equal(t[1].target,'EVS/120');
 assert.equal(t[2].card,'EVS/120');
});
test('Toolbox retreats to a transformable bench attacker and wins in the same turn',()=>{
 const m=fixture(mon('BRS/41',['BRS/151']),{bench:[mon('EVS/103')],discard:['EVS/120'],hand:['PAL/190']});
 const t=finish(m);
 assert.deepEqual(t.map(a=>a.kind),['retreat','ability','attach','attack','prize']);
 assert.equal(t[0].target,'EVS/103');
 assert.equal(t[2].target,'EVS/120');
 assert.equal(t[3].card,'EVS/120');
});
test('Toolbox chooses a gust target, transforms, uses reversal energy and takes two winning prizes',()=>{
 const m=fixture(mon('EVS/103'),{discard:['ASR/85'],hand:['PAL/192','PAR/160'],prizes:['SVE/5','SVE/5']},
  {active:mon('LOR/130'),bench:[mon('SVI/81'),mon('ASR/46')],prizes:['SVE/5']});
 const t=finish(m);
 assert.deepEqual(t.map(a=>a.kind),['play','target','ability','attach','attack','prize','prize']);
 assert.equal(t[1].target,'SVI/81');
 assert.equal(t[3].card,'PAL/192');
 assert.equal(t[3].target,'ASR/85');
 assert.equal(t[4].target,'SVI/81');
});
