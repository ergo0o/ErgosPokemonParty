import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
// Run: node scripts/simulate-tera-box.mjs 100 930197
// Alternating seats with unchanged opponent list and policy; seed range
// identical to the independent validation of the committed Tera Box.
const count=Number(process.argv[2]||100),base=Number(process.argv[3]||930197);
const deck=STANDARD_TCG_DECKS.find(x=>x.id==='tera-box'),opp=STANDARD_TCG_DECKS.find(x=>x.id==='dragapult-hammers');
const expand=o=>Object.entries(o).flatMap(([id,n])=>Array(n).fill(id)),list=expand(deck.cards);
if(list.length!==60)throw Error('list '+list.length);
const stats={wins:0,losses:0,draws:0,timeouts:0,first:{wins:0,losses:0},second:{wins:0,losses:0},reasons:{},stampPlayed:0,geneToolAtEnd:0,turns:0};
for(let j=0;j<count;j++){
 let seed=(base+j*149)>>>0,own=j%2;
 const ids=own?[opp.id,deck.id]:[deck.id,opp.id],deckLists=own?[expand(opp.cards),list]:[list,expand(opp.cards)];
 const g=createMiniTcgMatch(ids,{format:'standard',deckLists,first:0,random:()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32});
 let steps=0;
 while(g.decision&&!g.state.result&&steps++<2500){
  const d=g.decision,choice=chooseMiniTcgAction(g.state,d,'pro');
  if(!d.options[choice])throw Error('Invalid choice '+d.prompt);
  if(process.env.TRACE&&j===0&&d.player===own&&d.prompt==='action')console.log('t',g.state.turn,'hand',g.state.players[own].hand.join(','),'action',JSON.stringify(d.options[choice]));
  g.dispatch(choice);
 }
 const r=g.state.result,k=!r?'timeouts':r.winner===own?'wins':r.winner===1-own?'losses':'draws';stats[k]++;
 if(k==='wins'||k==='losses')stats[own?'second':'first'][k]++;
 const p=g.state.players[own],q=g.state.players[1-own];stats.turns+=g.state.turn;
 if(q.discard.includes('TWM/165'))stats.stampPlayed++;
 if([p.active,...p.bench].some(v=>v?.stack.at(-1)==='SFA/40'&&v.tool))stats.geneToolAtEnd++;
 const reason=r?.reason??'timeout';stats.reasons[k+':'+reason]=(stats.reasons[k+':'+reason]??0)+1;
 if(process.env.DETAIL)console.log(JSON.stringify({j,k,turn:g.state.turn,prizes:[p.prizes.length,q.prizes.length],reason,own:p.active?.stack,foe:q.active?.stack}));
}
console.log(JSON.stringify({variant:deck.id,opponent:opp.id,count,base,...stats}));
