import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';

const repeats=Number(process.argv[2]||10),opponents=HISTORICAL_TRAINING_DECKS.filter(d=>d.id!=='crimson-mind');
for(const [i,foe] of opponents.entries()){
 const tally={baseline:{wins:0,losses:0,draws:0,timeouts:0},custom:{wins:0,losses:0,draws:0,timeouts:0}};
 for(let j=0;j<repeats*2;j++)for(const variant of ['baseline','custom']){
  let seed=(9321+i*1001+j*13)>>>0;
  const own=j%2,ids=own?[foe.id,'crimson-mind']:['crimson-mind',foe.id];
  const g=createMiniTcgMatch(ids,{format:'standard',historical:true,first:0,random:()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32});
  let steps=0;
  while(g.decision&&!g.state.result&&steps++<2500){
   const d=g.decision;
   // Disable the new policy for only the hybrid in baseline games, preserving both decks and opponent policy.
   const s=variant==='baseline'&&d.player===own?{...g.state,players:g.state.players.map((p,i)=>i===own?{...p,deckId:'crimson-mind-baseline'}:p)}:g.state;
   const choice=chooseMiniTcgAction(s,d,'pro');
   if(!d.options[choice])throw Error('Invalid choice: '+d.prompt);
   g.dispatch(choice);
  }
  const r=g.state.result;const bucket=!r?'timeouts':r.winner===own?'wins':r.winner===1-own?'losses':'draws';
  tally[variant][bucket]++;
 }
 console.log(JSON.stringify({opponent:foe.id,...tally}));
}
