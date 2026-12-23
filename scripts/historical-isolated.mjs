// Run from candidate checkout, with a separate immutable baseline checkout:
// node scripts/historical-isolated.mjs /path/to/baseline/site/src 20 output.json [baseline|candidate|both] [focus-id[,focus-id...]]
// Both versions use the current checkout's rules engine; only player 0's decision policy changes.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync,renameSync,rmSync} from 'node:fs';
import {createMiniTcgMatch,field} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction as candidate} from '../site/src/mini-tcg-opponent.js';
import {HISTORICAL_TRAINING_DECKS as decks} from '../site/src/historical-training.js';
const defaultFocus=['pidgeot-control','regigigas','zoroark-toolbox','banette'];
const [baseDir,n='20',output,mode='both',focusArg]=process.argv.slice(2);
const games=Number(n);
const focus=focusArg===undefined?defaultFocus:focusArg.split(',');
if(!baseDir||!Number.isSafeInteger(games)||games<2||games>200||games%2||!['baseline','candidate','both'].includes(mode)||!focus.length||new Set(focus).size!==focus.length||focus.some(id=>!defaultFocus.includes(id)))throw Error('Expected baseline src path, 2–200 even games per pair, output, optional mode and unique focus IDs');
// 100 seed slots per pair: reject larger batches instead of silently overlapping adjacent pairs.
const {chooseMiniTcgAction:baseline}=await import(pathToFileURL(resolve(baseDir,'mini-tcg-opponent.js')).href);
const {HISTORICAL_TRAINING_DECKS:baseDecks}=await import(pathToFileURL(resolve(baseDir,'historical-training.js')).href);
const canonical=ds=>JSON.stringify(ds.map(d=>[d.id,Object.entries(d.cards).sort()]).sort());
if(canonical(baseDecks)!==canonical(decks))throw Error('Historical deck lists differ between candidate and baseline');
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32;
const summary=u=>u?{id:u.stack.at(-1),damage:u.damage,energy:u.energy.slice()}:null;
const selectedSeeds=process.env.HISTORICAL_SEEDS?.split(',').map(Number);
const results={gamesPerOpponent:games,opponents:decks.length-1,focus,versions:{}};
for(const version of mode==='both'?['baseline','candidate']:[mode]){
 const v=results.versions[version]={completed:0,failures:[],tally:{},games:[],lossTraces:[]};
 for(const id of focus){
  const t=v.tally[id]={wins:0,losses:0,draws:0,deckOutLosses:0};
  for(const foe of decks.filter(d=>d.id!==id)){
   const ids=[id,foe.id],i=decks.findIndex(d=>d.id===id),j=decks.indexOf(foe);
   for(let k=0;k<games;k++){
    const first=k%2,gameSeed=200000+i*10000+j*100+Math.floor(k/2);
    if(selectedSeeds&&!selectedSeeds.includes(gameSeed))continue;
    let steps=0,trace=[];
    try{
     const m=createMiniTcgMatch(ids,{format:'standard',historical:true,random:seed(gameSeed),first});
     while(m.decision&&steps++<2500){
      const d=m.decision,chooser=version==='candidate'&&d.player===0?candidate:baseline,idx=chooser(m.state,d,'pro'),a=d.options[idx];
      if(!a)throw Error('Invalid action');
      if(d.player===0&&d.prompt==='action'){const [p,q]=m.state.players;trace.push({turn:m.state.turn,k:a.kind,card:a.card,attack:a.attack?.name,target:summary(a.target),active:summary(p.active),bench:field(p).slice(1).map(summary),foe:summary(q.active),deck:p.deck.length,foeDeck:q.deck.length,pr:p.prizes.length,qr:q.prizes.length,hand:p.hand.slice()});if(trace.length>40)trace.shift();}
      m.dispatch(idx);
     }
     if(!m.state.result)throw Error('Unfinished game');
     for(const p of m.state.players){
      const actual={};for(const c of [...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(m.state.stadium?.owner===p.index?[m.state.stadium.id]:[])])actual[c]=(actual[c]??0)+1;
      const expected=decks.find(d=>d.id===p.deckId).cards;
      if(Object.keys(actual).length!==Object.keys(expected).length||Object.keys(expected).some(c=>actual[c]!==expected[c]))throw Error('Card conservation failed for '+p.deckId);
     }
     const {winner,reason}=m.state.result;v.completed++;v.games.push({id,foe:foe.id,first,seed:gameSeed,winner,reason});
     if(selectedSeeds)console.log('seed replay',JSON.stringify({version,id,foe:foe.id,first,seed:gameSeed,winner,reason,trace}));
     if(winner===0)t.wins++;else if(winner===null)t.draws++;else{t.losses++;if(reason==='deck')t.deckOutLosses++;if(!v.lossTraces.some(x=>x.id===id&&x.foe===foe.id&&x.reason===reason))v.lossTraces.push({id,foe:foe.id,seed:gameSeed,first,reason,trace});}
    }catch(e){v.failures.push({id,foe:foe.id,first,seed:gameSeed,error:String(e),stack:e.stack,trace});}
   }
  }
  console.log(version,id,JSON.stringify(t));
 }
}
if(output){
 const partial=output+'.partial-'+process.pid;
 try{writeFileSync(partial,JSON.stringify(results,null,2)+'\n',{flag:'wx'});renameSync(partial,output);}
 finally{rmSync(partial,{force:true});}
}
if(Object.values(results.versions).some(v=>v.failures.length))process.exitCode=1;
