import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';

const mon=(id,energy=[])=>({stack:[id],energy});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(30).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[],...extra});
const match=(p,q)=>createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[p,q]}});
function pick(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
test('repeated Fang Snipe keeps each legal trainer selectable, including the final one',()=>{
 const m=match(player(mon('ASR/50',['BRS/151'])),player(mon('LOR/130'),{hand:Array(8).fill('SVI/171')}));
 const q=m.state.players[1];
 for(let n=8;n>=1;n--){
  pick(m,a=>a.kind==='attack'&&a.attack.name==='Fang Snipe');
  assert.equal(m.decision.prompt,'publicReveal');m.dispatch(0);
  assert.equal(m.decision.prompt,'foeHand');assert.equal(m.decision.options.length,n);
  const choice=m.decision.options.at(-1);assert.equal(choice.card,'SVI/171');m.dispatch(n-1);
  assert.equal(q.discard.filter(id=>id==='SVI/171').length,9-n);
  assert.equal(m.decision.player,1);pick(m,a=>a.kind==='end');
 }
 pick(m,a=>a.kind==='attack'&&a.attack.name==='Fang Snipe');
 assert.equal(m.decision.prompt,'publicReveal');m.dispatch(0);
 assert.notEqual(m.decision?.prompt,'foeHand');
});
test('Miss Fortune Sisters reveals all cards even when no Item can be selected',()=>{
 const m=match(player(mon('LOR/130'),{hand:['LOR/164']}),player(mon('LOR/130'),{deck:Array(20).fill('SVE/5')}));
 pick(m,a=>a.kind==='play'&&a.card==='LOR/164');
 assert.equal(m.decision.prompt,'publicReveal');assert.equal(m.decision.label,'fortune');
 assert.deepEqual(m.decision.revealed,Array(5).fill('SVE/5'));m.dispatch(0);
 assert.equal(m.state.players[1].deck.length,20);assert.equal(m.state.players[1].discard.length,0);
});
test('Arven exposes ordered category context and Baxcalibur exposes the final local water energy',()=>{
 const m=match(player(mon('PAL/60'),{bench:[mon('PAL/61')],hand:['OBF/186','SVE/3'],deck:['SVE/5','SVI/171','PAL/173',...Array(20).fill('SVE/5')]}),player(mon('LOR/130')));
 pick(m,a=>a.kind==='play'&&a.card==='OBF/186');
 assert.equal(m.decision.context.batchStep,0);pick(m,a=>a.card==='SVI/171');
 assert.equal(m.decision.context.batchStep,1);pick(m,a=>a.card==='PAL/173');m.dispatch(0);
 pick(m,a=>a.kind==='ability'&&a.card==='PAL/60');
 assert.equal(m.decision.prompt,'searchEnergyAttach');assert.equal(m.decision.options.length,1);m.dispatch(0);
 assert.equal(m.decision.prompt,'accelerate');pick(m,a=>a.target===m.state.players[0].bench[0]);
 assert.deepEqual(m.state.players[0].bench[0].energy,['SVE/3']);
});
