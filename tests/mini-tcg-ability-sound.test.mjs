import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {miniAbilityReady} from '../site/src/mini-tcg-board.js';
import {miniSoundCue} from '../site/src/mini-tcg-sound.js';

const mon=(id,extra={})=>({stack:[id],energy:[],...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(20).fill('MEE/14'),prizes:Array(6).fill('MEE/14'),...extra});
const game=(p,q=player(mon('MEG/75')))=>createMiniTcgMatch(['crustle','dragapult-blaziken'],{
  format:'standard',captureMotion:true,random:()=>.2,tutorialScenario:{turn:4,players:[p,q]}
});
const pick=(m,predicate)=>{const i=m.decision.options.findIndex(predicate);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);};
test('ability highlight follows actual legal actions, not printed or already used abilities',()=>{
  const g=game(player(mon('TWM/25'),{bench:[mon('TWM/25'),mon('MEG/74'),mon('MEG/75')],hand:['MEE/9','MEE/9','MEE/9','MEE/14']}),player(mon('TWM/25'),{hand:['MEE/9']}));
  const p=g.state.players[0],q=g.state.players[1];
  assert.deepEqual([p.active,...p.bench.slice(0,3),q.active].map(u=>miniAbilityReady(g.decision,u)),[true,true,true,false,false]);
  g.takeMotion();
  pick(g,a=>a.kind==='ability'&&a.target===p.active);
  assert.equal(miniAbilityReady(g.decision,p.active),false);
  pick(g,a=>a.card==='MEE/9');
  assert.equal(g.decision.prompt,'action');
  assert.equal(miniAbilityReady(g.decision,p.active),false);
  assert.equal(miniAbilityReady(g.decision,p.bench[0]),true);
  assert.ok(p.hand.includes('MEE/9'),'unused Ogerpon still has eligible energy');
  assert.deepEqual(g.takeMotion().map(miniSoundCue).filter(Boolean),['place','draw']);
  pick(g,a=>a.kind==='ability'&&a.target===p.bench[0]);pick(g,a=>a.card==='MEE/9');
  assert.equal(miniAbilityReady(g.decision,p.bench[0]),false);
});
test('an ability with unmet requirements is not highlighted; an opponent decision is not ours',()=>{
  const g=game(player(mon('TWM/25'),{bench:[mon('MEG/74')],hand:['MEE/14']}));
  const p=g.state.players[0];
  assert.equal(miniAbilityReady(g.decision,p.active),false);
  assert.equal(miniAbilityReady(g.decision,p.bench[0]),false);
  assert.equal(miniAbilityReady({player:1,prompt:'action',options:[{kind:'ability',target:p.active}]},p.active),false);
  assert.equal(miniAbilityReady({player:0,prompt:'searchHand',options:[{kind:'ability',target:p.active}]},p.active),false);
});
test('confirmed search and bench placement emit anonymous sound events without revealing card identities',()=>{
  const g=game(player(mon('MEG/75'),{hand:['SVI/181','MEG/72'],deck:['MEG/72','MEG/72',...Array(18).fill('MEE/14')]}));
  g.takeMotion();
  pick(g,a=>a.kind==='play'&&a.card==='SVI/181');
  const played=g.takeMotion();
  assert.ok(played.some(e=>e.kind==='cardPlaced'));
  pick(g,a=>a.card==='MEG/72');
  while(g.decision.prompt==='publicReveal')pick(g,a=>a.kind==='confirm');
  const motion=g.takeMotion();
  assert.ok(motion.some(e=>e.kind==='cardPlaced'));
  assert.deepEqual(motion.filter(e=>e.kind==='shuffleDeck'),[{kind:'shuffleDeck',player:0}]);
  assert.deepEqual([...played,...motion].map(miniSoundCue).filter(Boolean),['place','place','shuffle']);
});
test('sound cues distinguish real shuffles, draws and placements from other motion events',()=>{
  for(const [kind,cue] of [['shuffleDeck','shuffle'],['shuffleHand','shuffle'],['draw','draw'],['prize','draw'],['cardPlaced','place'],['attach','place'],['energyAttach','place'],['evolve','place'],['coin',null],['abilityUsed',null],['conditionDamage',null]])assert.equal(miniSoundCue({kind,count:2}),cue,kind);
  assert.equal(miniSoundCue({kind:'draw',count:0}),null);
});
