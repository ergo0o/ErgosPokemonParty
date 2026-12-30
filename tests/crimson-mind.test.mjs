import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_LISTS,validateHistoricalList} from '../site/src/bst-par-decks.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
const P='SVE/5',F='SVE/2',TM='PAR/178';
const mon=(id,energy=[],extra={})=>({stack:[id],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(20).fill(P),prizes:Array(6).fill(P),lostZone:[],...extra});
function match(p,q=player(mon('BRS/22')),turn=4,stadium=null){
 const m=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn,stadium,players:[p,q]}});
 m.state.historical=true;m.state.players[0].deckId='crimson-mind';return m;
}
function pick(m,fn){const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt);m.dispatch(i);}
function ai(m){const d=m.decision,a=d.options[chooseMiniTcgAction(m.state,d,'pro')];assert.ok(a,d.prompt);m.dispatch(d.options.indexOf(a));return a;}
test('the hybrid is a separate 60-card BST–PAR original list, not a current-format deck',()=>{
 const d=HISTORICAL_LISTS.find(d=>d.id==='crimson-mind');
 assert.ok(validateHistoricalList(d));assert.deepEqual(d.counts,[20,28,12]);assert.equal(d.source.type,'original-deck');assert.equal(d.source.releaseRange,'BST-PAR');
 assert.ok(d.cards.every(c=>!['PAF','TEF','TWM','MEG'].includes(c.set)));assert.equal(HISTORICAL_TRAINING_DECKS.length,24);
 assert.equal(STANDARD_TCG_DECKS.some(d=>d.id==='crimson-mind'),false);
});
test('Evolution TM evolves two distinct benched Pokémon in the first going-second turn and is discarded',()=>{
 const m=match(player(mon('ASR/60',[P],{tool:TM}),{bench:[mon('ASR/60'),mon('MEW/4'),mon('ASR/60')],deck:['SIT/68','OBF/27','SIT/68',...Array(10).fill(P)]}),undefined,1);
 const p=m.state.players[0];
 for(const u of p.bench.filter(Boolean))u.putOnTurn=2;
 pick(m,a=>a.kind==='attack'&&a.card===TM);
 assert.equal(m.decision.prompt,'tmEvolutionTarget');
 assert.ok(m.decision.options.every(a=>a.target!==p.active));
 pick(m,a=>a.target===p.bench[0]);pick(m,a=>a.card==='SIT/68');
 assert.ok(m.decision.options.every(a=>a.target!==p.bench[0]));
 pick(m,a=>a.target===p.bench[1]);pick(m,a=>a.card==='OBF/27');
 assert.deepEqual(p.bench[0].stack,['ASR/60','SIT/68']);assert.deepEqual(p.bench[1].stack,['MEW/4','OBF/27']);assert.equal(p.bench[2].stack.length,1);
 assert.equal(p.active.tool,null);assert.ok(p.discard.includes(TM));assert.equal(m.decision.player,1);
});
test('Evolution from deck does not trigger Infernal Reign, and TM is illegal on first turn',()=>{
 const p=player(mon('ASR/60',[P],{tool:TM}),{bench:[mon('OBF/27')],deck:[P,'OBF/125',F,F,F,...Array(8).fill(P)]});
 const m=match(p);pick(m,a=>a.card===TM&&a.kind==='attack');
 pick(m,a=>a.target===m.state.players[0].bench[0]);pick(m,a=>a.card==='OBF/125');
 assert.equal(m.state.players[0].deck.filter(x=>x===F).length,3);
 assert.equal(m.state.players[0].bench[0].energy.length,0);assert.equal(m.decision.player,1);
 const first=match(p,undefined,0);assert.ok(!first.decision.options.some(a=>a.kind==='attack'&&a.card===TM));
});
test('new Charmander stadium attack and Charmeleon recoil resolve correctly',()=>{
 const m=match(player(mon('MEW/4',[F])),undefined,4,{id:'CRE/148',owner:1});
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);assert.equal(m.state.stadium,null);assert.ok(m.state.players[1].discard.includes('CRE/148'));
 const c=match(player(mon('OBF/27',[F,F])));pick(c,a=>a.kind==='attack');assert.equal(c.state.players[0].active.damage,20);assert.equal(c.state.players[1].active.damage,70);
});
test('hybrid AI evolves and prioritizes two Fire Energy on Charizard, then its backup',()=>{
 const m=match(player(mon('MEW/4'),{hand:['SVI/191','OBF/125'],bench:[mon('MEW/4'),mon('ASR/60')],deck:[P,F,F,F,...Array(10).fill(P)]}));
 const p=m.state.players[0];assert.equal(ai(m).card,'SVI/191');
 for(let i=0;i<15&&m.decision.prompt!=='action';i++)ai(m);
 assert.equal(p.active.stack.at(-1),'OBF/125');assert.deepEqual(p.active.energy,[F,F]);assert.deepEqual(p.bench[0].energy,[F]);assert.equal(p.bench[1].energy.length,0);
});
test('hybrid AI loads Psychic on an available attacker, never on Charizard',()=>{
 const m=match(player(mon('MEW/151'),{bench:[mon('SVI/86'),mon('OBF/125',[])],discard:[P,P,P],hand:[P,P,P]}),player(mon('BRS/123',[],{damage:120})));
 const p=m.state.players[0];const a=ai(m);assert.equal(a.card,'SVI/86');assert.equal(m.decision.prompt,'accelerate');
 const target=ai(m);assert.notEqual(target.target.stack.at(-1),'OBF/125');assert.equal(target.target,p.active);
 for(let i=0;i<12&&m.decision?.player===0&&m.decision.prompt!=='action';i++)ai(m);
 assert.deepEqual(p.active.energy,[P]);assert.equal(p.active.damage,20);
});
test('hybrid AI uses TM Evolution for the two lines instead of an unproductive attack',()=>{
 const m=match(player(mon('ASR/60',[P],{tool:TM}),{bench:[mon('ASR/60'),mon('MEW/4')],deck:[P,'SIT/68','OBF/27',...Array(10).fill(P)]}),undefined,1);
 assert.equal(ai(m).card,TM);
 for(let i=0;i<8&&m.decision?.player===0;i++)ai(m);
 assert.deepEqual(m.state.players[0].bench.slice(0,2).map(v=>v.stack.at(-1)),['SIT/68','OBF/27']);
});
test('hybrid policy breaks a Snorlax retreat lock with Boss before retreating to a ready Glurak',()=>{
 const m=match(player(mon('SIT/68',[P,P]),{bench:[mon('OBF/125',[F,F])],hand:['PAL/172'],prizes:[P,P]}),player(mon('PGO/55'),{bench:[mon('BRS/22',[],{damage:100})]}));
 m.state.players[1].deckId='pidgeot-control';
 assert.equal(ai(m).card,'PAL/172');
 if(m.decision.prompt==='gust')ai(m);
 assert.equal(m.state.players[1].active.stack.at(-1),'BRS/22');
 const move=ai(m);assert.equal(move.kind,'retreat');assert.equal(move.target.stack.at(-1),'OBF/125');
 assert.equal(ai(m).kind,'attack');
});
