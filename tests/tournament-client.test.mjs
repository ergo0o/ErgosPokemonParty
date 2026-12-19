import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/src/swiss-ui.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(request,{withMatch=false}={}){
 const events={},docEvents={},currentButton={},archiveButton={},matchButton={dataset:{tournamentGame:'m1'}},status={textContent:''},breakNode={textContent:''};
 const body={innerHTML:'',textContent:'',querySelector(){return null;},querySelectorAll(s){return s==='[data-tournament-game]'&&withMatch?[matchButton]:[];}};
 const host={isConnected:true,innerHTML:'',querySelector(s){return ({'[data-current]':currentButton,'[data-archive]':archiveButton,'[data-tournament-body]':body,'[role=status]':status,'[data-break]':breakNode})[s]||null}};
 let millis=1000,wall=1000,countdown,rendered=[],gameAction;
 class WallDate extends Date {static now(){return wall;}}
 const ctx=vm.createContext({escapeStat:s=>String(s),Intl,Date:WallDate,performance:{now:()=>millis},setTimeout(){return 1},clearTimeout(){},setInterval(fn){countdown=fn;return 1;},clearInterval(){},
 document:{hidden:false,addEventListener(n,f){docEvents[n]=f}},addEventListener(n,f){events[n]=f},
 TCGAccount:{online:true,testing:false,admin:false,name:'Player'},TCGTransport:{request},
 TCGMESOnline:{stop(){},status(){}},TCGOnline:{stop(){},status(){},render(a,m,fn){rendered.push(m.id);gameAction=fn;}}});
 ctx.window=ctx;vm.runInContext(source,ctx);
 return {ctx,host,body,status,breakNode,events,docEvents,currentButton,archiveButton,matchButton,rendered,setTime(m,w){millis=m;wall=w;},countdown:()=>countdown(),leave:()=>gameAction('leave'),action:()=>gameAction};
}
const tournament={id:'t1',name:'Test event',mode:'catch',variant:'short',status:'running',timed:false,createdAt:1000,round:1,rounds:2,members:3,ready:3,serverNow:10000,nextAt:40000,paused:false,flamingoPlays:false,
 viewer:{joined:true,withdrawn:false,canWatch:false},standings:[],matches:[{game:'m1',first:'Player',second:'Opponent',outcome:'pending',own:true}]};
test('online and visibility events preserve an intentionally opened tournament archive',async()=>{
 const calls=[];const x=fixture(async route=>{calls.push(route);return route.includes('/archive')?{archive:[],hasMore:false}:{tournament:null};});
 x.ctx.TCGTournament.open(x.host);await tick();
 x.archiveButton.onclick();await tick();
 assert.match(x.body.innerHTML,/Turnierarchiv/);
 x.events.online();x.docEvents.visibilitychange?.();await tick();
 assert.deepEqual(calls,['tournaments/current','tournaments/archive?page=0']);
 assert.match(x.body.innerHTML,/Turnierarchiv/);
 x.currentButton.onclick();await tick();
 assert.equal(calls.at(-1),'tournaments/current');assert.match(x.body.innerHTML,/kein Turnier offen/);
 x.ctx.TCGTournament.stop();
});
test('failed archive read retries the same archive after reconnect, not an unrelated current poll',async()=>{
 const calls=[];let failed=false;
 const x=fixture(async route=>{calls.push(route);if(route.includes('/archive')){if(!failed){failed=true;throw Object.assign(Error('Offline'),{status:0});}return {archive:[],hasMore:false};}return {tournament:null};});
 x.ctx.TCGTournament.open(x.host);await tick();x.archiveButton.onclick();await tick();
 assert.equal(x.status.textContent,'Offline');x.events.online();await tick();
 assert.deepEqual(calls,['tournaments/current','tournaments/archive?page=0','tournaments/archive?page=0']);
 assert.match(x.body.innerHTML,/Turnierarchiv/);x.ctx.TCGTournament.stop();
});
test('leaving a match while a poll is pending rejects the late response',async()=>{
 let polls=0,resolveLate;const calls=[];
 const x=fixture(async route=>{calls.push(route);if(route.includes('match/current')){polls++;if(polls===2)return new Promise(r=>resolveLate=r);return {match:{id:'m1',mode:'catch'}};}return {tournament};},{withMatch:true});
 x.ctx.TCGTournament.open(x.host);await tick();x.matchButton.onclick();await tick();
 assert.deepEqual(x.rendered,['m1']);x.events.online();await tick();assert.equal(polls,2);
 await x.leave();resolveLate({match:{id:'m1',mode:'catch'}});await tick();
 assert.deepEqual(x.rendered,['m1']);assert.equal(calls.at(-1),'tournaments/current');x.ctx.TCGTournament.stop();
});
test('intermission countdown uses monotonic elapsed time rather than wall-clock jumps',async()=>{
 const x=fixture(async()=>({tournament}));
 x.ctx.TCGTournament.open(x.host);await tick();assert.match(x.breakNode.textContent,/30 s/);
 x.setTime(2000,9000000);x.countdown();assert.match(x.breakNode.textContent,/29 s/);
 x.ctx.TCGTournament.stop();
});


test('an old tournament game callback cannot submit an action to a different pairing',async()=>{
 const calls=[];
 const x=fixture(async(route,options)=>{calls.push({route,body:options.body});if(route.includes('match/current'))return {match:{id:route.split('id=')[1],mode:'catch'}};return {tournament};},{withMatch:true});
 x.ctx.TCGTournament.open(x.host);await tick();x.matchButton.onclick();await tick();const old=x.action();
 await x.leave();x.matchButton.dataset.tournamentGame='m2';x.matchButton.onclick();await tick();
 assert.deepEqual(x.rendered,['m1','m2']);
 await old('forfeit',{revision:0});
 assert.equal(calls.filter(c=>c.route.endsWith('/forfeit')).length,0);
 x.ctx.TCGTournament.stop();
});
