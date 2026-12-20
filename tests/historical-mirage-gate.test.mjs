import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {trainers} from '../site/src/mini-tcg-match-effects.js';
const gate='LOR/163', grass='SVE/1', psychic='SVE/5';
function prepared(deck,{lost=12,fullBench=false,first=0,foe='LOR/130',captureMotion=true}={}){
 const mon=(id,energy=[])=>({stack:[id],energy});
 const p={active:mon('LOR/130'),bench:Array(fullBench?5:1).fill(mon('LOR/79')),hand:[gate],deck:['SVI/194',...deck],prizes:[grass],lostZone:Array(lost).fill('SVI/194')};
 const q={active:mon(foe,foe==='SVI/88'?[psychic]:[]),bench:[mon('LOR/79')],hand:[],deck:['SVI/194','SVI/194'],prizes:[psychic]};
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',tutorialScenario:{turn:4,players:[p,q]},first,captureMotion,random:()=>0.4});
}
function pick(m,pred){const i=m.decision.options.findIndex(pred);assert.ok(i>=0,m.decision.prompt+' does not offer expected action');m.dispatch(i);}
const playGate=m=>pick(m,a=>a.kind==='play'&&a.card===gate);
const pass=m=>pick(m,a=>a.kind==='pass');
test('Mirage Gate is legal with 12 Lost Zone cards and nonempty deck even when no basic Energy remains; search can fail',()=>{
 const m=prepared(['SVI/194','BRS/151','LOR/79']);
 assert.ok(m.decision.options.some(a=>a.kind==='play'&&a.card===gate));
 playGate(m);
 assert.equal(m.decision.prompt,'searchEnergyAttach');
 assert.deepEqual(m.decision.options.map(a=>a.kind),['pass']);
 assert.deepEqual(m.decision.view.cards,['SVI/194','BRS/151','LOR/79']);
 pass(m);
 const p=m.state.players[0];assert.equal(m.decision.prompt,'action');
 assert.deepEqual(p.discard,[gate]);assert.equal(p.deck.length,3);assert.equal(p.lostZone.length,12);assert.equal(p.active.energy.length,0);
});
test('Mirage Gate chooses one energy when only one type remains; full bench does not block it',()=>{
 const m=prepared([grass,grass,'SVI/194'],{fullBench:true});
 const p=m.state.players[0];playGate(m);pick(m,a=>a.card===grass);pick(m,a=>a.target===p.active);
 assert.equal(m.decision.prompt,'searchEnergyAttach');
 assert.ok(m.decision.options.every(a=>a.kind==='pass'));pass(m);
 assert.deepEqual(p.active.energy,[grass]);assert.equal(p.deck.filter(x=>x===grass).length,1);assert.deepEqual(p.discard,[gate]);
});
test('Mirage Gate may attach two distinct types to the same or different Pokémon without using manual attachment',()=>{
 for(const same of [true,false]){
  const m=prepared([grass,psychic,'SVI/194']),p=m.state.players[0];
  playGate(m);pick(m,a=>a.card===grass);pick(m,a=>a.target===p.active);
  pick(m,a=>a.card===psychic);pick(m,a=>a.target===(same?p.active:p.bench[0]));
  assert.deepEqual(p.active.energy,same?[grass,psychic]:[grass]);
  assert.deepEqual(p.bench[0].energy,same?[]:[psychic]);assert.deepEqual(p.deck,['SVI/194']);assert.equal(m.state.attached,false);
 }
});
test('Mirage Gate remains illegal below seven Lost Zone cards or when the deck is empty',()=>{
 assert.ok(!prepared([grass],{lost:6}).decision.options.some(a=>a.card===gate&&a.kind==='play'));
 assert.equal(trainers['Mirage Gate'].legal({p:{deck:[],lostZone:Array(12).fill('SVI/194')}}),false);
});
test('Mirage Gate remains blocked during an actual Banette ex Item lock',()=>{
 const m=prepared([grass,psychic,'SVI/194'],{first:1,foe:'SVI/88',captureMotion:false});
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(m.decision.player,0);assert.equal(m.decision.prompt,'action');
 assert.ok(!m.decision.options.some(a=>a.kind==='play'&&a.card===gate));
});
