/** Validate and summarize existing isolated comparison logs, without running a match. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const required=['pidgeot-control','regigigas','zoroark-toolbox','banette'];
const modes=['baseline','candidate'];
const fail=msg=>{throw Error(msg);};
const key=g=>JSON.stringify([g.id,g.foe,g.seed,g.first]);
export function summarize(reports){
 if(!reports.length)fail('No comparison reports');
 const {gamesPerOpponent:games,opponents}=reports[0];
 if(!Number.isSafeInteger(games)||games<2||games%2||games>200||!Number.isSafeInteger(opponents)||opponents<1)fail('Invalid comparison dimensions');
 const grouped=new Map();
 for(const r of reports){
  if(r.gamesPerOpponent!==games||r.opponents!==opponents||!Array.isArray(r.focus)||!r.focus.length||new Set(r.focus).size!==r.focus.length||r.focus.some(x=>!required.includes(x)))fail('Incompatible comparison shard');
  if(!r.versions||!Object.keys(r.versions).length)fail('Missing comparison versions');
  for(const [mode,v] of Object.entries(r.versions)){
   if(!modes.includes(mode)||!Array.isArray(v.games)||!Array.isArray(v.failures)||v.failures.length||v.completed!==v.games.length||v.completed!==r.focus.length*opponents*games)fail('Incomplete or failed comparison shard');
   for(const focus of r.focus){
    const name=mode+':'+focus;if(grouped.has(name))fail('Duplicate shard: '+name);
    const rows=v.games.filter(g=>g.id===focus),pairs=new Map(),keys=new Set();
    if(rows.length!==opponents*games)fail('Incomplete coverage: '+name);
    const tally={wins:0,losses:0,draws:0,deckOutLosses:0};
    for(const g of rows){
     if(typeof g.foe!=='string'||!g.foe||g.foe===focus||!Number.isSafeInteger(g.seed)||![0,1].includes(g.first)||![null,0,1].includes(g.winner)||typeof g.reason!=='string'||!g.reason||keys.has(key(g)))fail('Invalid or duplicate game: '+name);
     keys.add(key(g));
     if(!pairs.has(g.foe))pairs.set(g.foe,new Map());
     const seeds=pairs.get(g.foe);if(!seeds.has(g.seed))seeds.set(g.seed,new Set());seeds.get(g.seed).add(g.first);
     if(g.winner===0)tally.wins++;else if(g.winner===null)tally.draws++;else{tally.losses++;if(g.reason==='deck')tally.deckOutLosses++;}
    }
    if(pairs.size!==opponents||[...pairs.values()].some(seeds=>seeds.size!==games/2||[...seeds.values()].some(firsts=>firsts.size!==2)))fail('Unbalanced seed coverage: '+name);
    if(Object.keys(tally).some(k=>tally[k]!==v.tally?.[focus]?.[k]))fail('Reported tally differs: '+name);
    grouped.set(name,{keys,tally});
   }
  }
 }
 const rows=required.map(focus=>{
  const a=grouped.get('baseline:'+focus),b=grouped.get('candidate:'+focus);
  if(!a||!b||a.keys.size!==b.keys.size||[...a.keys].some(k=>!b.keys.has(k)))fail('Missing or unmatched comparisons: '+focus);
  return {focus,baseline:a.tally,candidate:b.tally};
 });
 return {gamesPerOpponent:games,opponents,completed:required.length*2*opponents*games,failures:0,rows};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const result=summarize(process.argv.slice(2).map(path=>JSON.parse(readFileSync(path,'utf8'))));console.log(JSON.stringify(result,null,2));}
 catch(err){console.error(err.message);process.exitCode=1;}
}
