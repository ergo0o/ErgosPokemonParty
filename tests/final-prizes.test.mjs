import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,automaticFinalPrizeIndex} from '../site/src/mini-tcg-match.js';
const mon=(id,energy=[],damage=0)=>({stack:[id],energy,damage});
const prizeIds=['SVE/3','SVE/5','SVE/1'];
function fixture(count,foe='SVI/81',first=0){
 const players=[
  {active:mon('SVI/81',['SVE/4','SVE/4','SVE/4']),bench:[],hand:[],discard:[],deck:Array(10).fill('SVE/5'),prizes:prizeIds.slice(0,count)},
  {active:mon(foe),bench:[mon('LOR/79')],hand:[],discard:[],deck:Array(10).fill('SVE/5'),prizes:prizeIds}
 ];
 if(first)players.reverse();
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',first,captureMotion:true,tutorialScenario:{turn:4,players}});
}
for(const [count,foe,first] of [[1,'LOR/79',0],[2,'SVI/81',0],[1,'SVI/81',0],[2,'SVI/81',1]])test('final award automatically claims '+count+' prizes (seat '+first+', '+foe+')',()=>{
 const game=fixture(count,foe,first),player=game.state.players[first];
 const original=player.prizes.slice();game.takeMotion();
 const attack=game.decision.options.findIndex(a=>a.kind==='attack');assert.ok(attack>=0);
 game.dispatch(attack);
 const trace=[];while(automaticFinalPrizeIndex(game.decision)>=0){trace.push(automaticFinalPrizeIndex(game.decision));game.dispatch(trace.at(-1));}
 assert.deepEqual(trace,original.map((_,i)=>original.length-1-i));
 assert.equal(player.prizes.length,0);assert.deepEqual(player.hand.slice(-count),original.reverse());assert.equal(game.state.result?.winner,first);
 assert.equal(game.takeMotion().filter(x=>x.kind==='prize').length,count);
});
test('a non-final two-prize award still permits both manual choices',()=>{
 const game=fixture(3);game.dispatch(game.decision.options.findIndex(a=>a.kind==='attack'));
 assert.equal(game.decision.prompt,'prize');assert.equal(automaticFinalPrizeIndex(game.decision),-1);
 game.dispatch(1);assert.equal(game.decision.prompt,'prize');assert.equal(automaticFinalPrizeIndex(game.decision),-1);game.dispatch(0);
 assert.equal(game.state.players[0].prizes.length,1);assert.equal(game.state.result,null);
});
test('other prize-related effects never auto-select',()=>{
 for(const prompt of ['peoniaPrize','heavyBall','prize'])assert.equal(automaticFinalPrizeIndex({prompt,context:{finalPrize:prompt!=='prize'},options:[{kind:'prize'}]}),-1);
});
test('server awards all final prizes atomically and replays every automatic choice',async()=>{
 const Mini=await import('../lib/mini-tcg-online.js');
 const {restoreMiniLog}=await import('../site/src/mini-tcg-replay-core.js');
 const {chooseMiniTcgAction}=await import('../site/src/mini-tcg-opponent.js');
 const s=Mini.create(['dragapult-hammers','dragapult-hammers'],0,[1,2,3,4],'standard',false);
 Mini.coin(s,'heads',0);
 assert.ok(Mini.chooseFirst(s,s.turn,0,4000));
 let finalAutomatic=0;
 for(let i=0;i<600&&s.phase==='play';i++){
  const game=restoreMiniLog(s.replay),d=game.decision,n=s.replay.events.length,now=9000+i;
  assert.equal(automaticFinalPrizeIndex(d),-1,'server must never expose an automatic prize prompt');
  const index=chooseMiniTcgAction(game.state,d,'pro');
  assert.ok(d.options[index]);
  if(['mulliganReveal','publicReveal'].includes(d.prompt)){
   assert.ok(Mini.play(s,0,index,now));assert.ok(Mini.play(s,1,index,now));
  }else assert.ok(Mini.play(s,d.player,index,now));
  const automatic=s.replay.events.slice(n).filter(e=>e[2]).length;
  if(automatic){
   finalAutomatic+=automatic;
   assert.equal(s.motion.filter(e=>e.kind==='prize').length,automatic);
   assert.equal(s.phase,'finished');
   assert.equal(Mini.publicState(s,0).decision,null);
   assert.equal(Mini.publicState(s,1).decision,null);
  }
 }
 assert.equal(s.phase,'finished');assert.equal(s.score[s.winner],6);assert.ok(finalAutomatic>=2);
 const restored=restoreMiniLog(s.replay);assert.equal(restored.state.result.winner,s.winner);assert.equal(restored.state.players[s.winner].prizes.length,0);
});
