// Reproducible paired comparisons, with identical current decklists and a fixed
// opponent policy. Save the pre-change opponent module next to its imports:
// git show <baseline>:site/src/mini-tcg-opponent.js > site/src/.lucario-baseline-opponent.js
// node scripts/check-lucario-list.mjs 8 20
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction as newer} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {seeded} from '../site/src/mini-tcg-replay-core.js';
import {chooseMiniTcgAction as older} from '../site/src/.lucario-baseline-opponent.js';
const number=Number(process.argv[2]||8),offset=Number(process.argv[3]||0);
if(!Number.isInteger(number)||number<2||!Number.isInteger(offset)||offset<0)throw new Error('Use a positive game count and nonnegative seed offset');
const total=[{wins:0,losses:0,errors:0,actions:0},{wins:0,losses:0,errors:0,actions:0}];
for(const {id:foe} of STANDARD_TCG_DECKS){
 const counts=[{wins:0,losses:0,errors:0,actions:0},{wins:0,losses:0,errors:0,actions:0}];
 for(let i=offset;i<offset+number;i++)for(let version=0;version<2;version++){
  let m,n=0;
  try{
   m=createMiniTcgMatch(['mega-lucario',foe],{format:'standard',first:i%2,random:seeded([251+19*i,1342,912,3746])});
   for(;m.decision&&n<2500;n++){
    const d=m.decision;const fn=version&&d.player===0?newer:older;
    m.dispatch(fn(m.state,d,'tempo'));
   }
   if(m.decision||!m.state.result)throw Error('decision cap or missing result');
   counts[version][m.state.result.winner===0?'wins':'losses']++;
   counts[version].actions+=n;
  }catch(e){counts[version].errors++;console.error(foe,i,version,m?.state.turn,m?.decision?.prompt,e.stack);}
 }
 for(let v=0;v<2;v++)for(const key of Object.keys(total[v]))total[v][key]+=counts[v][key];
 console.log(foe,JSON.stringify(counts));
}
console.log('TOTAL',JSON.stringify(total));
if(total.some(x=>x.errors))process.exitCode=1;
