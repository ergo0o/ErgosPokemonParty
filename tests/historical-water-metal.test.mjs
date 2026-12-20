import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,field} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
function seeded(n){return()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32}
function select(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt+' missing expected action');m.dispatch(i);}
function match(active,energy=[],hand=[],discard=[],bench=[]){
 const unit=id=>({stack:[id]});
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',random:seeded(12),tutorialScenario:{turn:4,players:[
 {active:{stack:[active],energy},bench:bench.map(unit),hand,discard,deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3')},
 {active:unit('LOR/130'),bench:[unit('LOR/79'),unit('LOR/79')],hand:[],deck:Array(10).fill('SVE/3'),prizes:Array(6).fill('SVE/3')}
 ]}});
}
test('Coin Bonus active draws two, benched draws one and each is once per turn',()=>{
 const m=match('PAR/139',[],[],[],['PAR/139']),p=m.state.players[0];const before=p.hand.length;
 select(m,a=>a.kind==='ability'&&a.target===p.active);
 assert.equal(p.hand.length,before+2);
 select(m,a=>a.kind==='ability'&&a.target===p.bench[0]);
 assert.equal(p.hand.length,before+3);assert.ok(!m.decision.options.some(a=>a.kind==='ability'));
});
test('Make It Rain discards only chosen basic energies and can stop early',()=>{
 const m=match('PAR/139',['SVE/8'],['SVE/3','SVE/8','BRS/151','SVE/5']);const [p,q]=m.state.players;
 select(m,a=>a.kind==='attack');assert.ok(!m.decision.options.some(a=>a.card==='BRS/151'));
 select(m,a=>a.card==='SVE/3');select(m,a=>a.card==='SVE/8');select(m,a=>a.kind==='pass');
 assert.equal(q.active.damage,100);assert.deepEqual(p.discard,['SVE/3','SVE/8']);assert.ok(p.hand.includes('BRS/151'));
});
test('Star Portal shares one VSTAR use and distributes at most three basic Water energies',()=>{
 const m=match('ASR/40',[],[],['SVE/3','SVE/3','SVE/3','SVE/3','SVE/8'],['EVS/31','PAR/139']),p=m.state.players[0];
 select(m,a=>a.kind==='ability'&&a.card==='ASR/40');assert.ok(!m.decision.options.some(a=>a.target===p.bench[1]));
 select(m,a=>a.target===p.active);select(m,a=>a.target===p.bench[0]);select(m,a=>a.target===p.active);
 assert.equal(p.vstarUsed,true);assert.deepEqual(p.active.energy,['SVE/3','SVE/3']);assert.deepEqual(p.bench[0].energy,['SVE/3']);assert.deepEqual(p.discard,['SVE/3','SVE/8']);
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='ASR/40'));
});
test('Subspace Swell counts both benches; Max Lance may discard just one energy',()=>{
 let m=match('ASR/40',['SVE/3','SVE/3'],[],[],['SIT/36']);let q=m.state.players[1];select(m,a=>a.kind==='attack');assert.equal(q.active.damage,120);
 m=match('CRE/46',['SVE/3','SVE/3']);const p=m.state.players[0];q=m.state.players[1];select(m,a=>a.kind==='attack'&&a.attackIndex===1);select(m,a=>a.card==='SVE/3');select(m,a=>a.kind==='pass');
 assert.equal(q.active.damage,130);assert.equal(p.active.energy.length,1);
});
test('Melony attaches to a Pokémon V then draws three, not to a Pokémon ex',()=>{
 const m=match('ASR/40',[],['CRE/146'],['SVE/3'],['PAR/139']),p=m.state.players[0];const n=p.hand.length;
 select(m,a=>a.kind==='play'&&a.card==='CRE/146');
 assert.deepEqual(p.active.energy,['SVE/3']);assert.equal(p.hand.length,n+2);assert.equal(p.bench[0].energy.length,0);
});
function counts(list){const out={};for(const c of list)out[c]=(out[c]??0)+1;return out;}
function owned(s,p){return [...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(s.stadium?.owner===p.index?[s.stadium.id]:[])];}
test('120 complete new-deck matchups conserve every original card and execute signature attacks',()=>{
 const attacks={},reasons={};
 for(const id of ['gholdengo','palkia-ice-rider'])for(const foe of [id,'giratina-lost-zone','charizard-pidgeot'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe],{format:'standard',historical:true,random:seeded(100+i),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,index=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[index];if(a.kind==='attack'&&d.player===0)attacks[a.card]=(attacks[a.card]??0)+1;m.dispatch(index);}
  assert.ok(m.state.result,id+' vs '+foe+' seed '+i);
  reasons[m.state.result.reason]=(reasons[m.state.result.reason]??0)+1;
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 console.log({attacks,reasons});assert.ok(attacks['PAR/139']>=20);assert.ok(attacks['ASR/40']>=20);assert.ok(reasons.knockout>=60);
});
