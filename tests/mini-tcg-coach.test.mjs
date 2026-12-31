import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {coachAdvice,coachProjection} from '../site/src/mini-tcg-coach.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
import {MINI_DECKS} from '../site/src/mini-tcg-catalog.js';

const mon=(id,energy=[])=>({stack:[id],energy});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(24).fill('MEE/14'),prizes:Array(6).fill('MEE/14'),...extra});
let rngCalls=0;
const fixture=()=>createMiniTcgMatch(['mega-lucario','crustle'],{
 format:'standard',captureMotion:true,random:()=>{rngCalls++;return .2;},tutorialScenario:{turn:4,players:[
 player(mon('MEG/75',['MEE/14']),{bench:[mon('MEG/74'),mon('MEG/76')],hand:['MEE/14','MEG/77','MEG/116']}),
 player(mon('DRI/12'),{hand:['MEG/119','TEF/161']})
 ]}
});
function legal(g,advice){assert.ok(Number.isInteger(advice?.index),JSON.stringify(advice));assert.ok(g.decision.options[advice.index]);return g.decision.options[advice.index];}
test('coach chooses a real deck-specific legal ability and explains both recommendation and matchup without moving a card',()=>{
 const g=fixture(),d=g.decision,s=g.state;
 const before=JSON.stringify(s),rng=rngCalls;
 const advice=coachAdvice(s,d);
 assert.equal(legal(g,advice).card,'MEG/74');
 assert.equal(legal(g,advice).kind,'ability');
 assert.match(advice.title,/Lunarphase.*Lunastein/);
 assert.match(advice.reason,/Kampf-Energie.*drei Karten/);
 assert.match(advice.pair,/Castellith.*Hariyama/);
 assert.equal(JSON.stringify(s),before);
 assert.equal(g.decision,d);assert.equal(rngCalls,rng);
 g.dispatch(advice.index);
 const after=coachAdvice(g.state,g.decision);
 legal(g,after);
 assert.notEqual(after.title,advice.title);
});
test('coach does not read or depend on actual concealed deck, prize or opposing hand cards',()=>{
 const g=fixture(),d=g.decision,s=g.state;
 const reference=coachAdvice(s,d),projection=coachProjection(s,d);
 const hidden=a=>new Proxy(a,{get(target,key){if(typeof key==='string'&&/^\d+$/.test(key))throw new Error('Read hidden identity '+key);return Reflect.get(target,key);}});
 for(const p of s.players){p.deck=hidden(Array(p.deck.length).fill('MEG/72'));p.prizes=hidden(Array(p.prizes.length).fill('MEG/72'));}
 s.players[1].hand=hidden(Array(s.players[1].hand.length).fill('MEG/72'));
 s.players[1].knownTop=['MEG/72'];s.players[1].knownBottom=['MEG/73'];
 assert.deepEqual(coachAdvice(s,d),reference);
 const again=coachProjection(s,d);assert.deepEqual(again.state.players,projection.state.players);
 assert.equal(again.decision.options.find(a=>a.kind==='ability').target,again.state.players[0].bench[0]);
});
test('coach respects subset of legal actions and does not recommend hidden prizes or multiplayer moves',()=>{
 const g=fixture();const attach=g.decision.options.findIndex(a=>a.kind==='attach'&&a.target===g.state.players[0].bench[1]);
 const advice=coachAdvice(g.state,g.decision,[attach]);assert.equal(advice.index,attach);assert.match(advice.title,/Kampf-Energie.*Riolu/);
 assert.equal(coachAdvice(g.state,g.decision,[]).index,null);
 const prize=coachAdvice(g.state,{player:0,prompt:'prize',options:[{kind:'prize',index:0},{kind:'prize',index:1}]});
 assert.equal(prize.index,null);assert.match(prize.reason,/gleichwertig/);
 assert.equal(coachAdvice(g.state,{player:1,prompt:'action',options:[]}).index,null);
 assert.equal(coachAdvice({...g.state,online:true},g.decision),null);
});
test('during an actual open deck search, recommendations are restricted to the visible pool',()=>{
 const g=fixture();
 const play=g.decision.options.findIndex(a=>a.card==='MEG/116'&&a.kind==='play');
 g.dispatch(play);assert.equal(g.decision.prompt,'searchHand');
 assert.equal(g.decision.view.zone,'deck');
 const known=coachProjection(g.state,g.decision);
 assert.deepEqual(known.state.players[0].deck,g.decision.view.cards.slice().sort());
 const advice=coachAdvice(g.state,g.decision);
 assert.ok(legal(g,advice).card);
});
test('every included deck can receive a legal coach recommendation in its first action window',()=>{
 for(const [format,historical,pool] of [['mini',false,MINI_DECKS],['standard',false,STANDARD_TCG_DECKS],['standard',true,HISTORICAL_TRAINING_DECKS]]){
  for(let i=0;i<pool.length;i++){
   let seed=151+i;
   const g=createMiniTcgMatch([pool[i].id,pool[(i+1)%pool.length].id],{format,historical,first:0,captureMotion:true,random:()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296});
   let steps=0;
   while(g.decision&&!(g.decision.player===0&&g.decision.prompt==='action')&&steps++<180){g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));g.takeMotion();}
   assert.equal(g.decision?.prompt,'action',pool[i].id);
   assert.equal(g.decision.player,0,pool[i].id);
   const advice=coachAdvice(g.state,g.decision);
   assert.ok(Number.isInteger(advice?.index)&&g.decision.options[advice.index],pool[i].id+': '+JSON.stringify(advice));
   assert.ok(advice.reason.length>10&&advice.plan.length>10,pool[i].id);
  }
 }
});
test('Ghost Arsenal coach explains Pad before Gwynn to reach the discard threshold, without reading hidden cards',()=>{
 const g=createMiniTcgMatch(['ghost-arsenal','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
  player(mon('PBL/39',['MEE/13']),{discard:['PBL/33','PBL/34'],hand:['POR/81','PBL/78','PBL/5','MEE/13'],deck:['MEE/13','PBL/6','PBL/39',...Array(25).fill('MEE/13')]}),
  player(mon('ASC/160'))
 ]}});
 const before=JSON.stringify(g.state),advice=coachAdvice(g.state,g.decision);
 assert.equal(legal(g,advice).card,'POR/81');assert.match(advice.reason,/Gwynn.*Angriffsschwellen/);
 assert.equal(JSON.stringify(g.state),before);
});
