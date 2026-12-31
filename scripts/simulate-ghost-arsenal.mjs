// Reproducible isolated Ghost Arsenal matchups. Variants change only the Ghost list.
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
const ghost=STANDARD_TCG_DECKS.find(d=>d.id==='ghost-arsenal');
const variants={gear:{'PFL/85':-1,'DRI/10':-1,'SVI/186':2},gearHeavy:{'PFL/85':-1,'DRI/10':-1,'PBL/35':-1,'SVI/186':2,'TEF/147':1},budew:{'PFL/85':-1,'DRI/10':-1,'ASC/16':2},budewdraw:{'PFL/85':-1,'DRI/10':-1,'ASC/16':1,'TEF/147':1},energy:{'PFL/85':-1,'DRI/10':-1,'MEE/13':1,'TEF/147':1},engine:{'PFL/85':-1,'DRI/10':-1,'PBL/35':-1,'TEF/147':2,'MEG/119':1},box:{'TEF/152':-1,'TWM/163':1},boxdraw:{'TEF/152':-1,'TWM/163':1,'PFL/85':-1,'TEF/147':1},gust:{'PFL/85':-1,'DRI/10':-1,'MEG/114':1,'TEF/147':1},spread:{'PFL/85':-1,'DRI/10':-1,'TEF/147':2},base:{},draw:{'TEF/147':1,'MEG/119':1,'PFL/85':-1,'PBL/35':-1},recovery:{'ASC/196':1,'MEG/130':1,'CRI/80':-1,'PBL/35':-1},tempo:{'TEF/147':1,'ASC/196':1,'PFL/85':-1,'TWM/158':-1},noCage:{'PFL/85':-1,'TEF/147':1}};
const variant=process.argv[5]||'base';if(!variants[variant])throw new Error('Unknown variant');
for(const [id,n] of Object.entries(variants[variant])){ghost.cards[id]=(ghost.cards[id]||0)+n;if(!ghost.cards[id])delete ghost.cards[id];}
const {createMiniTcgMatch}=await import('../site/src/mini-tcg-match.js');
const {chooseMiniTcgAction}=await import('../site/src/mini-tcg-opponent.js');
const count=Number(process.argv[2]||50),base=Number(process.argv[3]||371207),opponents=(process.argv[4]||STANDARD_TCG_DECKS.filter(d=>d.id!==ghost.id).map(d=>d.id).join(',')).split(',');
const expand=d=>Object.entries(d.cards).flatMap(([id,n])=>Array(n).fill(id)),list=expand(ghost);
if(list.length!==60)throw Error('Ghost list size '+list.length);
for(const opponent of opponents){
 const opp=STANDARD_TCG_DECKS.find(d=>d.id===opponent);if(!opp)throw Error(opponent);
 const stats={variant,opponent,count,base,wins:0,losses:0,draws:0,timeouts:0,firstWins:0,secondWins:0,turns:0,attacks:{},reasons:{},stampUsed:0,early170:0,firstAttackTurn:0,firstAttackCount:0};
 for(let j=0;j<count;j++){
  let seed=(base+j*149)>>>0,own=j%2,firstAttack=false,early170=false;
  const ids=own?[opp.id,ghost.id]:[ghost.id,opp.id],deckLists=own?[expand(opp),list]:[list,expand(opp)];
  const g=createMiniTcgMatch(ids,{format:'standard',deckLists,first:0,random:()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32});
  let steps=0;
  while(g.decision&&!g.state.result&&steps++<2500){
   const d=g.decision,i=chooseMiniTcgAction(g.state,d,'pro'),a=d.options[i];if(!a)throw Error('Invalid choice '+d.prompt);
   if(d.player===own&&a.kind==='attack'){
    stats.attacks[a.card]=(stats.attacks[a.card]??0)+1;
    if(a.card==='PBL/39'&&g.state.players[own].turns<=2&&g.state.players[own].discard.filter(x=>['PBL/5','PBL/6','PBL/33','PBL/34'].includes(x)).length>=4&&!early170){early170=true;stats.early170++;}
    if(!firstAttack){firstAttack=true;stats.firstAttackTurn+=g.state.players[own].turns;stats.firstAttackCount++;}
   }
   if(process.env.TRACE&&j===0&&d.player===own&&d.prompt==='action')console.log('T',g.state.turn,'discard',g.state.players[own].discard.filter(x=>['PBL/5','PBL/6','PBL/33','PBL/34'].includes(x)).length,'active',g.state.players[own].active?.stack.at(-1),g.state.players[own].active?.energy,'enemy',g.state.players[1-own].active?.stack.at(-1),'bench',g.state.players[own].bench.filter(Boolean).map(v=>[v.stack.at(-1),v.energy]),'hand',g.state.players[own].hand.join(','),a.kind,a.card,a.target?.stack?.at(-1));
   g.dispatch(i);
  }
  const r=g.state.result,k=!r?'timeouts':r.winner===own?'wins':r.winner===1-own?'losses':'draws';stats[k]++;
  if(k==='wins')stats[own?'secondWins':'firstWins']++;
  stats.turns+=g.state.turn;
  if(g.state.players[1-own].discard.includes('TWM/165'))stats.stampUsed++;
  const reason=r?.reason??'timeout';stats.reasons[k+':'+reason]=(stats.reasons[k+':'+reason]??0)+1;
  if(process.env.DETAIL)console.log(JSON.stringify({j,k,turn:g.state.turn,prizes:g.state.players.map(p=>p.prizes.length),reason}));
 }
 console.log(JSON.stringify(stats));
}
