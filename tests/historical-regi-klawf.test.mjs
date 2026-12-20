import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field,maxHp} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
function select(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
function match(active,bench=[],hand=[],discard=[],foe=mon('ASR/40')){
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:seed(12),tutorialScenario:{turn:4,players:[
 {active,bench,hand,discard,deck:Array(10).fill('SVI/194'),prizes:Array(6).fill('SVE/3')},
 {active:foe,bench:[mon('LOR/79'),mon('LOR/79')],hand:[],deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3')}]}})
}
test('Toxic Powder, capsule immunity and Poison Peak apply the correct checkup damage',()=>{
 const m=match(mon('PAR/105',['BRS/151']),[mon('PAR/123',[],{tool:'PAR/159'}),mon('LOR/123')]);const [p,q]=m.state.players;
 assert.equal(maxHp(m.state,p.bench[0]),180);
 select(m,a=>a.kind==='ability'&&a.card==='PAR/123');assert.ok(p.active.poison&&q.active.poison);
 select(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(p.active.damage,10);assert.equal(q.active.damage,200); // 190-20 + 30 poison
});
test('Curry burns even at full HP; free Tantrum Blast counts both special conditions',()=>{
 const m=match(mon('PR-SW/294'),[mon('PAR/123',[],{tool:'PAR/159'})],['ASR/151']);const [p,q]=m.state.players;
 select(m,a=>a.kind==='play'&&a.card==='ASR/151');select(m,a=>a.kind==='ability'&&a.card==='PAR/123');
 assert.ok(p.active.burn&&p.active.poison);select(m,a=>a.kind==='attack');assert.equal(q.active.damage,210);
});
test('Ancient Wisdom requires all six distinct Regis and attaches up to three energy cards to one target',()=>{
 const bench=['ASR/118','ASR/75','ASR/108','ASR/37','EVS/60'].map(x=>mon(x));
 const m=match(mon('ASR/130'),bench,[],['SVE/1','SVE/2','PAL/191','SVE/6']);const p=m.state.players[0];
 select(m,a=>a.kind==='ability'&&a.card==='ASR/130');select(m,a=>a.target===p.bench[0]);
 for(const id of ['SVE/1','SVE/2','PAL/191'])select(m,a=>a.card===id);
 assert.deepEqual(p.bench[0].energy,['SVE/1','SVE/2','PAL/191']);assert.deepEqual(p.discard,['SVE/6']);
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='ASR/130'));
 const n=match(mon('ASR/130'),bench.slice(0,4),[],['SVE/1']);assert.ok(!n.decision.options.some(a=>a.kind==='ability'&&a.card==='ASR/130'));
});
test('120 full seeded Klawf and Regis matches conserve their immutable lists and use signature mechanics',()=>{
 const attacks={},abilities={},reasons={};
 for(const id of ['klawf-electrode','regigigas'])for(const foe of [id,'giratina-lost-zone','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe],{format:'standard',historical:true,random:seed(i+30),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[j];if(d.player===0&&a.kind==='attack')attacks[a.attack.name]=(attacks[a.attack.name]??0)+1;if(d.player===0&&a.kind==='ability')abilities[a.card]=(abilities[a.card]??0)+1;m.dispatch(j);}
  assert.ok(m.state.result,id+' vs '+foe+' '+i);reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;
  for(const p of m.state.players){const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];const counts={};for(const id of list)counts[id]=(counts[id]??0)+1;assert.deepEqual(counts,HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);}
 }
 console.log({attacks,abilities,reasons});assert.ok(attacks['Tantrum Blast']>=20);assert.ok(attacks['Unhinged Scissors']>=20);assert.ok(abilities['ASR/130']>=20);
});
