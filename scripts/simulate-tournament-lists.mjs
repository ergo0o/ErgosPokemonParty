import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
const [deckId='tera-box', countArg='20', seedArg='20270101', filter='']=process.argv.slice(2);
const count=Number(countArg),base=Number(seedArg);
const expand=d=>Object.entries(d.cards).flatMap(([id,n])=>Array(n).fill(id));
const own=STANDARD_TCG_DECKS.find(d=>d.id===deckId);
if(!own||expand(own).length!==60)throw Error('Invalid deck');
for(const opp of STANDARD_TCG_DECKS.filter(d=>d.id!==deckId&&(!filter||filter.split(',').includes(d.id)))){
 const stats={deck:deckId,opponent:opp.id,seed:base,count,wins:0,losses:0,draws:0,timeouts:0,firstWins:0,secondWins:0,attacks:{},reasons:{}};
 for(let j=0;j<count;j++){
  let seed=(base+j*149)>>>0,seat=j%2;
  const g=createMiniTcgMatch(seat?[opp.id,own.id]:[own.id,opp.id],{format:'standard',deckLists:seat?[expand(opp),expand(own)]:[expand(own),expand(opp)],first:0,random:()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32});
  let steps=0;
  while(g.decision&&!g.state.result&&steps++<2500){
   const d=g.decision,i=chooseMiniTcgAction(g.state,d,'pro'),a=d.options[i];if(!a)throw Error('Invalid choice '+d.prompt);
   if(d.player===seat&&a.kind==='attack')stats.attacks[a.card]=(stats.attacks[a.card]??0)+1;
   g.dispatch(i);
  }
  const r=g.state.result,k=!r?'timeouts':r.winner===seat?'wins':r.winner===1-seat?'losses':'draws';stats[k]++;
  if(k==='wins')stats[seat?'secondWins':'firstWins']++;
  const reason=k+':'+(r?.reason??'timeout');stats.reasons[reason]=(stats.reasons[reason]??0)+1;
 }
 console.log(JSON.stringify(stats));
}
