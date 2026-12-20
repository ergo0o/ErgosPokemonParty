import {createMiniTcgMatch, field} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS as decks} from '../site/src/historical-training.js';
import {writeFileSync} from 'node:fs';

const gamesPerPair=Number(process.argv[2]??2), output=process.argv[3];
if(!Number.isSafeInteger(gamesPerPair)||gamesPerPair<2||gamesPerPair%2)throw Error('Use an even positive number of games per pair');
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
const expected=Object.fromEntries(decks.map(d=>[d.id,d.cards]));
const counts=list=>{const c={};for(const id of list)c[id]=(c[id]??0)+1;return c;};
const equal=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
const tally=Object.fromEntries(decks.map(d=>[d.id,{games:0,wins:0,draws:0,deckOutLosses:0,attacks:0,turnEnds:0,gate:0,transforms:0,decisions:0}]));
const pairs=[],failures=[],reasons={};
for(let i=0;i<decks.length;i++)for(let j=i+1;j<decks.length;j++){
 const ids=[decks[i].id,decks[j].id], row={ids,wins:[0,0],draws:0,failures:0};
 for(let k=0;k<gamesPerPair;k++){
  const gameSeed=100000+i*10000+j*100+k/2|0;
  const first=k%2, m=createMiniTcgMatch(ids,{format:'standard',historical:true,random:seed(gameSeed),first});
  let n=0,last=[];
  try{
   while(m.decision&&n++<2500){
    const d=m.decision,idx=chooseMiniTcgAction(m.state,d,'pro'),a=d.options[idx],t=tally[ids[d.player]];
    if(!a)throw Error('Invalid AI choice '+idx+' '+d.prompt);
    t.decisions++;if(a.kind==='attack')t.attacks++;if(a.kind==='end')t.turnEnds++;if(a.kind==='play'&&a.card==='LOR/163')t.gate++;if(a.kind==='ability'&&a.card==='EVS/103')t.transforms++;
    last.push({turn:m.state.turn,player:d.player,prompt:d.prompt,action:a.kind,card:a.card??a.target?.stack.at(-1),active:m.state.players[d.player].active?.stack.at(-1)});if(last.length>16)last.shift();
    m.dispatch(idx);
   }
   if(!m.state.result)throw Error('Unfinished game at '+n+' decisions');
   for(const p of m.state.players){
    const list=[...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])];
    if(!equal(counts(list),expected[p.deckId]))throw Error('Card conservation failed for '+p.deckId+': '+JSON.stringify(counts(list)));
   }
   const {winner,reason}=m.state.result;reasons[reason]=(reasons[reason]??0)+1;
   for(const id of ids)tally[id].games++;
   if(winner===null){row.draws++;for(const id of ids)tally[id].draws++;}
   else{row.wins[winner]++;tally[ids[winner]].wins++;if(reason==='deck')tally[ids[1-winner]].deckOutLosses++;}
  }catch(err){row.failures++;failures.push({ids,first,seed:gameSeed,error:String(err),stack:err.stack,last});}
 }
 pairs.push(row);
}
const result={gamesPerPair,pairCount:pairs.length,totalGames:pairs.length*gamesPerPair,completed:pairs.reduce((s,r)=>s+r.wins[0]+r.wins[1]+r.draws,0),reasons,tally,pairs,failures};
if(output)writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({pairCount:result.pairCount,totalGames:result.totalGames,completed:result.completed,reasons,tally,failures:failures.slice(0,8)},null,2));
if(failures.length)process.exitCode=1;
