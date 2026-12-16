import assert from 'node:assert/strict';
import { STANDARD_TCG_DECKS } from '../site/src/standard-tcg-decks.js';
import { createMiniTcgMatch, field, missingEnergy } from '../site/src/mini-tcg-match.js';
import { MINI_DECK_CARDS as cards } from '../site/src/mini-tcg-catalog.js';
import { chooseMiniTcgAction } from '../site/src/mini-tcg-opponent.js';
import { standardPrefersFirst } from '../site/src/standard-tcg-start.js';

const focal='slowking';
const perPair=Number(process.argv[2]??200);
if(!Number.isSafeInteger(perPair)||perPair<2||perPair%2)throw new Error('Use a positive even game count');
const pairFilter=process.argv[3];

const decks=STANDARD_TCG_DECKS;
const expected=Object.fromEntries(decks.map(d=>[d.id,Object.entries(d.cards).flatMap(([id,n])=>Array(n).fill(id)).sort()]));
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function verify(state){
 for(const p of state.players){
  const actual=[...p.deck,...p.hand,...p.discard,...p.prizes,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])])];
  if(state.stadium?.owner===p.index)actual.push(state.stadium.id);
  assert.deepEqual(actual.sort(),expected[p.deckId],'Inventory mismatch '+p.deckId+' turn '+state.turn);
  assert.ok([5,8].includes(p.bench.length));
 }
}
const rows=[];
for(let i=0;i<decks.length;i++)for(let j=i+1;j<decks.length;j++){
 const ids=[decks[i].id,decks[j].id],pair=i+'-'+j;
 if(!ids.includes(focal)||(pairFilter&&pair!==pairFilter))continue;
 const row={pair,decks:ids,preferredFirst:ids.map((id,k)=>standardPrefersFirst(id,ids[1-k])),games:[],wins:[0,0],ties:0,byFirst:[{wins:[0,0],ties:0},{wins:[0,0],ties:0}],reasons:{},coverage:[{},{}],diagnostics:{}};
 for(let n=0;n<perPair;n++){
  const first=n%2,seed=(0x71c4ab39+Math.imul(i*8+j+1,0x9e3779b1)+Math.imul(Math.floor(n/2)+1,0x85ebca6b))>>>0;
  const m=createMiniTcgMatch(ids,{format:'standard',first,random:random(seed)});
  let steps=0;const recent=[],trace=[];const diag={},turns=new Map();let pendingCopy=null;const bump=(key,n=1)=>{diag[key]=(diag[key]??0)+n;};
  const slow=ids.indexOf(focal);
  const snapshot=()=>{const p=m.state.players[slow],q=m.state.players[1-slow];const unit=u=>u?{stack:[...u.stack],energy:[...u.energy],damage:u.damage}:null;return {turn:m.state.turn,active:unit(p.active),bench:p.bench.filter(Boolean).map(unit),hand:[...p.hand],knownTop:[...(p.knownTop??[])],deckSize:p.deck.length,prizes:p.prizes.length,enemyActive:unit(q.active),enemyBench:q.bench.filter(Boolean).map(unit),enemyHandSize:q.hand.length,enemyPrizes:q.prizes.length,stadium:m.state.stadium?.id};};
  while(m.decision){
   if(++steps>4000)throw Error('Decision limit '+JSON.stringify({ids,first,seed,recent}));
   const d=m.decision,index=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[index];
   assert.ok(Number.isInteger(index)&&a,'Invalid decision');
   if(d.player===slow&&n<10)trace.push({before:snapshot(),prompt:d.prompt,chosen:index,options:d.options.map(o=>({kind:o.kind,card:o.card,attackIndex:o.attackIndex,target:o.target?.stack?.at(-1),targetId:o.target?.id,index:o.index}))});
   recent.push([m.state.turn,d.player,d.prompt,a.kind,a.card]);if(recent.length>12)recent.shift();
   if(d.prompt==='action'){
    const key=[a.kind,a.card??'',a.attackIndex??''].join('/');
    const cov=row.coverage[d.player];cov[key]=(cov[key]??0)+1;
   }
   if(d.player===slow){
    const p=m.state.players[slow],q=m.state.players[1-slow],turn=m.state.turn;
    if(d.prompt==='action'){
      if(!turns.has(turn))turns.set(turn,{attack:false,turn});
      const t=turns.get(turn);
      if(a.kind==='attack'){
        t.attack=true;bump('attack:'+a.card+':'+a.attackIndex);
        if((a.card==='SCR/58'||a.copyCard==='SCR/58')&&a.attackIndex===0){const actual=p.deck[0];pendingCopy={turn,prizes:p.prizes.length,id:actual??'empty'};bump('copyAttempt');if(!p.knownTop?.length)bump('unknownTop');bump('actualTop:'+String(actual));if(!actual||cards[actual]?.kind!=='pokemon'||cards[actual]?.ruleBox||(cards[actual]?.prizeValue??1)>1)bump('failedCopy');}
      }
      if(a.kind==='end'&&turn!==1){
        const u=p.active;
        const reason=!u?'noActive':u.stack.at(-1)!=='SCR/58'?'otherActive':u.asleep||u.paralyzed?'status':missingEnergy(u,'PC',m.state)>0?'energyGap':!p.knownTop?.length?'unknownTop':'other';
        bump('end:'+reason);
        if(d.options.some(o=>o.kind==='attack'))bump('endWithLegalAttack');
      }
    }
    if(d.prompt==='copyAttack'){
      const id=a.card??a.id??d.context?.card??'unknown';
      bump('copy:'+id+':'+(a.attackIndex??'unknown'));
      if(pendingCopy)pendingCopy.id=id;
    }
   }
   try{
     m.dispatch(index);
     if(pendingCopy&&(!m.decision||m.decision.prompt==='action'||m.state.turn!==pendingCopy.turn)){
       const gain=Math.max(0,pendingCopy.prizes-m.state.players[slow].prizes.length);
       const id=pendingCopy.id??'unresolved';
       bump('copyResolved:'+id);bump('copyPrizes:'+id,gain);
       bump('copyPrizeCount:'+id+':'+gain);
       pendingCopy=null;
     }
     if(!m.decision||m.decision.prompt==='action')verify(m.state);
   }
   catch(e){throw Error(JSON.stringify({ids,first,seed,recent}),{cause:e});}
  }
  for(const t of turns.values()){if(t.turn===1)continue;bump('actionTurns');if(!t.attack)bump('noAttackTurns');}
  for(const [key,n] of Object.entries(diag))row.diagnostics[key]=(row.diagnostics[key]??0)+n;
  assert.ok(m.state.result,'Missing terminal result');
  const {winner,reason}=m.state.result;
  if(winner===null){row.ties++;row.byFirst[first].ties++;}
  else {assert.ok(winner===0||winner===1);row.wins[winner]++;row.byFirst[first].wins[winner]++;}
  row.reasons[reason]=(row.reasons[reason]??0)+1;
  row.games.push({seed,first,winner,reason,turns:m.state.turn,steps,diagnostics:diag,prizes:m.state.players.map(p=>p.prizes.length),...(n<10?{trace}: {})});
 }
 rows.push(row);
}
assert.ok(rows.length,'No matching deck pair');
console.log(JSON.stringify({perPair,focal,profile:'pro',total:rows.length*perPair,rows},null,2));
