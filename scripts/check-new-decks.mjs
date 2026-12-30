import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {seeded} from '../site/src/mini-tcg-replay-core.js';
const newDecks=['crustle','dragapult-blaziken'];
const results={};
for(const id of newDecks)for(const {id:foe} of STANDARD_TCG_DECKS){
  const key=id+' vs '+foe;const result=results[key]={wins:0,losses:0,draws:0,errors:0,actions:0};
  for(let i=0;i<2;i++){
    let m;
    try{
      m=createMiniTcgMatch([id,foe],{format:'standard',first:i,random:seeded([1234+i,5678,912,3456])});
      let n=0;
      for(;m.decision&&n<2500;n++){
        const d=m.decision;const choice=chooseMiniTcgAction(m.state,d,'tempo');
        m.dispatch(choice);
      }
      if(m.decision)throw Error('decision cap');
      result.actions+=n;
      const winner=m.state.result?.winner;
      if(winner===0)result.wins++;else if(winner===1)result.losses++;else result.draws++;
    }catch(e){result.errors++;console.error(key,i,m?.state.turn,m?.decision?.prompt,e.stack);}
  }
  console.log(key,JSON.stringify(result));
}
console.log('TOTAL',JSON.stringify(Object.values(results).reduce((a,b)=>{for(const k in b)a[k]=(a[k]??0)+b[k];return a;},{})));
