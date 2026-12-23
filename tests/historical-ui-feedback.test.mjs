import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
import {pendingStarter,visibleStarter,feedbackSnapshot,feedbackChanges,paintFeedback} from '../site/src/historical-ui-feedback.js';

test('selected first starter is available to the presentation before the engine places either active; no rules or opponent visibility change',()=>{
  let seed=14;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
  const game=createMiniTcgMatch(['giratina-lost-zone','mew-fusion-strike'],{historical:true,format:'standard',first:0,random});
  const d=game.decision,a=d.options[0];
  assert.equal(d.prompt,'starter');assert.equal(d.player,0);
  const preview=pendingStarter(game,d,a);
  assert.equal(preview.card,a.card);
  game.dispatch(0);
  assert.equal(game.decision.player,1);
  assert.equal(game.state.players[0].active,null);
  assert.equal(game.state.players[1].active,null);
  assert.equal(visibleStarter(game,preview).card,a.card);
  assert.equal(visibleStarter({...game},preview),null);
  assert.equal(pendingStarter(game,game.decision,game.decision.options[0]),null);
  game.dispatch(0);
  assert.equal(game.state.players[0].active.stack.at(-1),a.card);
  assert.equal(visibleStarter(game,preview),null);
});
test('presentation snapshots only identify public field changes, and never replay on identical states',()=>{
  const units=[{id:1,damage:30},{id:2,damage:0}];
  const state={historical:true,turn:2,players:[
    {index:0,active:units[0],bench:[units[1]],hand:['private'],discard:[],turnEffects:[]},
    {index:1,active:null,bench:[],hand:['secret'],discard:[]}
  ]};
  const before=feedbackSnapshot(state);
  assert.ok(!JSON.stringify(before).includes('private'));assert.ok(!JSON.stringify(before).includes('secret'));
  state.players[0].active=units[1];state.players[0].bench=[units[0]];
  units[0].damage=10;units[1].damage=40;
  state.players[0].vstarUsed=true;
  state.players[0].turnEffects=[{kind:'itemLock',turn:2}];state.players[0].hand.push('another');
  const after=feedbackSnapshot(state);
  assert.deepEqual(feedbackChanges(before,after).map(x=>x.kind),['lock','power','switch','damage','heal','move']);
  assert.deepEqual(feedbackChanges(after,after),[]);
  assert.deepEqual(feedbackChanges(null,after),[]);
  assert.equal(feedbackSnapshot({...state,historical:false}),null);
  assert.equal(feedbackSnapshot({...state,turn:0}),null);
  const noDom={querySelector(){throw Error('Disabled animations must not manipulate DOM');}};
  paintFeedback(noDom,feedbackChanges(before,after),false,false);
  paintFeedback(noDom,feedbackChanges(before,after),true,true);
});

test('evolution, newly applied conditions, damage and explicit knockouts coexist without mistaking returned units for knockouts',()=>{
 const a={id:1,damage:0,stack:['base']},b={id:2,damage:10,stack:['base']},c={id:3,damage:0,stack:['base']};
 const state={historical:true,turn:3,players:[{index:0,active:a,bench:[b,c],hand:[],discard:[]},{index:1,active:null,bench:[],hand:[],discard:[]}]};
 const before=feedbackSnapshot(state);
 a.stack.push('evolved');a.poison=true;a.burn=true;a.damage=20;
 state.players[0].bench=[];state.players[0].discard.push('one');
 const after=feedbackSnapshot(state);
 const motion=[{kind:'knockout',player:0,unit:2,card:'ignored'},{kind:'knockout',player:0,unit:2},{kind:'returnUnit',player:0,unit:3}];
 const changes=feedbackChanges(before,after,motion);
 assert.deepEqual(changes,[{kind:'knockout',seat:0,amount:1},{kind:'evolution',unit:1},{kind:'condition',unit:1,conditions:['poison','burn']},{kind:'damage',unit:1,amount:20}]);
 assert.deepEqual(feedbackChanges(after,after,motion),[]);
 assert.deepEqual(feedbackChanges(before,after,[]).filter(e=>e.kind==='knockout'),[]);
 assert.ok(!JSON.stringify(after).includes('evolved'));
});

test('standard-format animation differences expose only counts, skip old or missing online revisions',async()=>{
 const {onlineFeedbackChanges}=await import('../site/src/historical-ui-feedback.js');
 const before={format:'standard',turn:2,players:[{index:0,active:{id:7,energy:['hidden']},bench:[],hand:[],discard:[],prizes:['private','secret'],lostZone:[]}]};
 const after=structuredClone(before);after.players[0].active.energy.push('energy2');after.players[0].prizes.pop();after.players[0].lostZone.push('card');
 const motion=[{kind:'attach',player:0,unit:7,card:'energy2'},{kind:'prize',player:0,index:0}];
 const old={id:'a',game:{},sequence:7},next={...old,sequence:8};
 const effects=onlineFeedbackChanges(old,next,before,after,motion);
 assert.deepEqual(effects,[{kind:'prize',seat:0,amount:1},{kind:'lost',seat:0,amount:1},{kind:'energy',unit:7,amount:1}]);
 for(const other of [{...next,sequence:9},{...next,sequence:7},{...next,id:'b'}])assert.deepEqual(onlineFeedbackChanges(old,other,before,after,motion),[]);
 assert.deepEqual(onlineFeedbackChanges(null,next,before,after,motion),[]);
 assert.ok(!JSON.stringify(feedbackSnapshot(after)).includes('energy2'));
});
test('offline and online preference retain the old off value and survive inaccessible storage',async()=>{
 const {feedbackEnabled,setFeedbackEnabled}=await import('../site/src/historical-ui-feedback.js');
 let value='off';
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>value,setItem:(k,v)=>value=v}});
  assert.equal(feedbackEnabled(),false);setFeedbackEnabled(true);assert.equal(value,'on');assert.equal(feedbackEnabled(),true);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked')}});
  setFeedbackEnabled(false);assert.equal(feedbackEnabled(),false);
 }finally{delete globalThis.localStorage;setFeedbackEnabled(true);}
});

test('stadium, tools, energy loss and cleared conditions are presentation-only in both formats',()=>{
 for(const historical of [false,true]){
  const unit={id:3,energy:['private0','private1'],tool:'publicTool',poison:true};
  const state={format:'standard',historical,turn:4,stadium:{id:'stadium1'},players:[{index:0,active:unit,bench:[],hand:[],discard:[]}]};
  const before=feedbackSnapshot(state);
  state.stadium={id:'stadium2'};unit.energy.pop();unit.tool=null;unit.poison=false;state.players[0].hand.push('privateDraw');
  const after=feedbackSnapshot(state),motion=[{kind:'discardAttached',unit:3,player:0,cards:['private1']},{kind:'draw',count:1,player:0}];
  assert.deepEqual(feedbackChanges(before,after,motion),[
   {kind:'stadium',placed:true},{kind:'energyLoss',unit:3,amount:1},{kind:'tool',unit:3,placed:false},{kind:'conditionClear',unit:3},{kind:'draw',seat:0,amount:1},{kind:'move',seat:0,zone:'hand'}
  ]);
  assert.ok(!JSON.stringify(after).includes('private'));
  assert.equal(feedbackChanges(before,after,[]).some(e=>e.kind==='energyLoss'||e.kind==='draw'),false);
  assert.deepEqual(feedbackChanges(after,after,motion),[]);
 }
});

test('5000 quick feedback renders use at most one timer and 24 non-interactive overlays per board; cleanup is immediate',async()=>{
 const {clearFeedback}=await import('../site/src/historical-ui-feedback.js');
 const timeouts=new Map(),oldSet=globalThis.setTimeout,oldClear=globalThis.clearTimeout;
 let id=0,peak=0;const elements=new Set();
 const document={hidden:false,createElement:()=>({setAttribute(k,v){assert.equal(k,'aria-hidden');assert.equal(v,'true');},addEventListener(){},remove(){elements.delete(this);}})};
 const target={ownerDocument:document,append(node){elements.add(node);}};
 const targets=new Map();
 const root={ownerDocument:document,querySelector:selector=>{if(!targets.has(selector))targets.set(selector,{...target});return targets.get(selector);}};
 try{
  globalThis.setTimeout=fn=>{timeouts.set(++id,fn);peak=Math.max(peak,timeouts.size);return id;};
  globalThis.clearTimeout=id=>timeouts.delete(id);
  for(let i=0;i<5000;i++){
   paintFeedback(root,Array.from({length:64},(_,unit)=>({kind:'damage',unit,amount:10})),true,false);
   assert.equal(elements.size,24);assert.equal(timeouts.size,1);
  }
  assert.equal(peak,1);
  paintFeedback(root,[],false,false);assert.equal(elements.size,0);assert.equal(timeouts.size,0);
  paintFeedback(root,[{kind:'damage',unit:1,amount:10}],true,false);
  clearFeedback(root);assert.equal(elements.size,0);assert.equal(timeouts.size,0);
  document.hidden=true;
  paintFeedback(root,[{kind:'damage',unit:1,amount:10}],true,false);
  assert.equal(elements.size,0);assert.equal(timeouts.size,0);
 }finally{clearFeedback(root);globalThis.setTimeout=oldSet;globalThis.clearTimeout=oldClear;}
});

test('quota errors do not revert an opt-out to a readable but stale storage preference',async()=>{
 const {feedbackEnabled,setFeedbackEnabled}=await import('../site/src/historical-ui-feedback.js');
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>'on',setItem(){throw Error('quota');}}});
  setFeedbackEnabled(false);assert.equal(feedbackEnabled(),false);
 }finally{delete globalThis.localStorage;setFeedbackEnabled(true);}
});

test('confirmed attack and retreat locks are announced once even when their effective turn changes; both formats and no source identities',()=>{
 for(const historical of [true,false]){
  const unit={id:7,turnEffects:[],energy:[],stack:['public']},state={format:'standard',historical,turn:3,players:[{index:0,active:unit,bench:[],hand:[],discard:[],turnEffects:[]}]};
  const before=feedbackSnapshot(state);
  unit.turnEffects.push({kind:'attackLock',turn:5,attackIndex:0,source:'secretSource'},{kind:'retreatLock',turn:4});
  state.players[0].turnEffects.push({kind:'evolutionLock',turn:4});
  const after=feedbackSnapshot(state);
  assert.deepEqual(feedbackChanges(before,after),[{kind:'evolutionLock',seat:0},{kind:'attackLock',unit:7},{kind:'retreatLock',unit:7}]);
  state.turn=4;assert.deepEqual(feedbackChanges(after,feedbackSnapshot(state)),[]);
  state.turn=6;assert.deepEqual(feedbackChanges(after,feedbackSnapshot(state)),[]);
  assert.ok(!JSON.stringify(after).includes('secretSource'));
 }
});
test('confirmed public returns and bench reductions are not mistaken for knockouts and repeated motion is deduplicated',()=>{
 const state={format:'standard',turn:4,players:[{index:0,active:{id:1},bench:[{id:2},{id:3},{id:4}],hand:[],discard:[]}]},before=feedbackSnapshot(state);
 state.players[0].bench=[];state.players[0].discard.push('private-card');const after=feedbackSnapshot(state);
 const motion=[{kind:'returnUnit',player:0,unit:2,zone:'deck',cards:['private-1']},{kind:'returnUnit',player:0,unit:2,zone:'deck'},{kind:'benchDiscard',player:0,unit:3,card:'private-2'},{kind:'knockout',player:0,unit:4}];
 assert.deepEqual(feedbackChanges(before,after,motion),[{kind:'knockout',seat:0,amount:1},{kind:'returnUnit',seat:0,zone:'deck'},{kind:'benchDiscard',seat:0}]);
 assert.deepEqual(feedbackChanges(after,after,motion),[]);
});
test('compact planner groups duplicate and simultaneous visual effects into four bounded non-overlapping channels',async()=>{
 const {planFeedback}=await import('../site/src/historical-ui-feedback.js');
 const items=planFeedback([
  {kind:'damage',unit:4,amount:30},{kind:'damage',unit:4,amount:30},{kind:'heal',unit:4,amount:10},
  {kind:'condition',unit:4,conditions:['poison']},{kind:'attackLock',unit:4},{kind:'retreatLock',unit:4},{kind:'evolutionLock',unit:4},
  {kind:'energy',unit:4,amount:2},{kind:'tool',unit:4,placed:true},{kind:'evolution',unit:4}
 ]);
 assert.deepEqual(items.map(e=>e.lane),['impact','status','resource','frame']);
 assert.deepEqual(items[0].labels,['−30','+10']);assert.equal(items[1].labels.length,3);assert.equal(items[1].overflow,1);
 assert.deepEqual(items[2].labels,['+2 ⚡','◇']);
 assert.equal(planFeedback(Array.from({length:1000},(_,unit)=>({kind:'damage',unit,amount:10}))).length,24);
 assert.deepEqual(planFeedback([{kind:'attackLock',unit:'1"] malicious'},{kind:'unknown'}]),[]);
});
test('presentation continuity requires consecutive online revisions of the same player perspective',async()=>{
 const {consecutiveOnlineMotion}=await import('../site/src/historical-ui-feedback.js');
 const earlier={id:'one',game:{},you:0,spectator:false,sequence:15};
 assert.equal(consecutiveOnlineMotion(earlier,{...earlier,sequence:16}),true);
 for(const later of [{...earlier,sequence:17},{...earlier,sequence:14},{...earlier,sequence:16,you:1},{...earlier,sequence:16,spectator:true},{...earlier,sequence:16,id:'two'}])assert.equal(consecutiveOnlineMotion(earlier,later),false);
});
test('confirmed ability use and poison, burn and stadium damage have distinct public effects in both formats',()=>{
 for(const historical of [true,false]){
  const a={id:1,damage:0},b={id:2,damage:0};
  const state={historical,format:'standard',turn:3,players:[{index:0,active:a,bench:[b],hand:[],discard:[]}]};
  const before=feedbackSnapshot(state);
  a.usedTurn=3;a.damage=40;b.damage=20;
  const after=feedbackSnapshot(state),motion=[{kind:'conditionDamage',unit:1,condition:'poison',damage:10},{kind:'conditionDamage',unit:1,condition:'burn',damage:20},{kind:'conditionDamage',unit:2,condition:'stadium',damage:20}];
  assert.deepEqual(feedbackChanges(before,after,motion),[{kind:'ability',unit:1},{kind:'conditionDamage',unit:1,condition:'poison',amount:10},{kind:'conditionDamage',unit:1,condition:'burn',amount:20},{kind:'damage',unit:1,amount:10},{kind:'conditionDamage',unit:2,condition:'stadium',amount:20}]);
  assert.deepEqual(feedbackChanges(after,after,motion),[]);
  assert.deepEqual(feedbackChanges(before,after,[{kind:'conditionDamage',unit:1,condition:'poison',damage:50}]).filter(e=>e.unit===1),[{kind:'ability',unit:1},{kind:'damage',unit:1,amount:40}]);
 }
});
test('18 affected Pokémon all receive feedback before additional channels use the 24 overlay budget',async()=>{
 const {planFeedback}=await import('../site/src/historical-ui-feedback.js');
 const events=Array.from({length:18},(_,unit)=>[{kind:'damage',unit,amount:10},{kind:'attackLock',unit},{kind:'energy',unit,amount:1},{kind:'ability',unit}]).flat();
 const items=planFeedback(events);
 assert.equal(items.length,24);assert.equal(new Set(items.map(e=>e.selector)).size,18);
 assert.equal(items.filter(e=>e.lane==='impact').length,18);
});
test('same physical card and fallback prize row never receive two same-lane overlays',async()=>{
 const {clearFeedback}=await import('../site/src/historical-ui-feedback.js');
 const nodes=new Set(),doc={createElement:()=>({setAttribute(){},addEventListener(){},remove(){nodes.delete(this);}})};
 const card={ownerDocument:doc,append(n){nodes.add(n);}};
 const root={querySelector:s=>s.includes('Active')||s.includes('data-unit')?card:null};
 try{
  paintFeedback(root,[{kind:'switch',seat:0},{kind:'ability',unit:4},{kind:'evolution',unit:4},{kind:'damage',unit:4,amount:20}],true,false);
  assert.equal(nodes.size,2);
  assert.equal([...nodes].filter(n=>n.className.includes('lane-frame')).length,1);
  assert.ok([...nodes].every(n=>n.className.includes('historicalFeedback-mixed')));
 }finally{clearFeedback(root);}
 assert.equal(nodes.size,0);
});

test('energy transfers identify both public endpoints and distinguish recovered, deck and hand energy',()=>{
 for(const historical of [true,false]){
  const a={id:1,energy:['hidden-energy','hidden-energy2']},b={id:2,energy:[]},c={id:3,energy:[]},d={id:4,energy:[]};
  const state={format:'standard',historical,turn:4,players:[{index:0,active:a,bench:[b,c,d],hand:[],discard:[]}]};
  const before=feedbackSnapshot(state);
  a.energy.pop();b.energy.push('hidden-energy2');c.energy.push('secret1','secret2');d.energy.push('secret3');
  const motion=[{kind:'attach',player:0,unit:2,source:1,card:'hidden-energy2'},{kind:'attach',player:0,unit:3,source:'discard',card:'secret1'},{kind:'attach',player:0,unit:3,source:'deck',card:'secret2'},{kind:'energyAttach',player:0,unit:4}];
  const changes=feedbackChanges(before,feedbackSnapshot(state),motion);
  assert.deepEqual(changes,[{kind:'energyTransferOut',unit:1,amount:1},{kind:'energyTransfer',unit:2,amount:1},{kind:'energyRecover',unit:3,amount:1},{kind:'energyDeck',unit:3,amount:1},{kind:'energy',unit:4,amount:1}]);
  assert.doesNotMatch(JSON.stringify(changes),/hidden|secret/);
 }
});

test('repeatable confirmed abilities and counter placement are distinct from normal damage, without duplicate markers',()=>{
 const a={id:1,damage:0,usedTurn:3},b={id:2,damage:0};
 const state={format:'standard',turn:4,players:[{index:0,active:a,bench:[b],hand:[],discard:[]}]};
 const before=feedbackSnapshot(state);a.usedTurn=4;b.damage=50;
 const motion=[{kind:'abilityUsed',player:0,unit:1},{kind:'abilityUsed',player:0,unit:1},{kind:'damageCounters',player:0,unit:2,damage:30}];
 const after=feedbackSnapshot(state);
 assert.deepEqual(feedbackChanges(before,after,motion),[{kind:'ability',unit:1},{kind:'damageCounters',unit:2,amount:30},{kind:'damage',unit:2,amount:20}]);
 assert.deepEqual(feedbackChanges(after,after,motion),[]);
 const repeat=feedbackSnapshot(state);
 assert.deepEqual(feedbackChanges(after,repeat,[{kind:'abilityUsed',player:0,unit:1}]),[{kind:'ability',unit:1}]);
 assert.deepEqual(feedbackChanges(after,repeat,[{kind:'abilityUsed',player:1,unit:1}]),[]);
});

test('arena palette follows own selected deck and only visible opposing active card, not hidden deck identities',async()=>{
 const {arenaTheme,planFeedback}=await import('../site/src/historical-ui-feedback.js');
 const cards={a:{kind:'pokemon',type:'Water'},b:{kind:'pokemon',type:'Fire'},c:{kind:'pokemon',type:'Psychic'}};
 const decks=[{id:'mine',cards:{a:4,c:1}},{id:'theirs',cards:{b:8}}];
 const state={turn:0,players:[{deckId:'mine',active:{stack:['a']}},{deckId:'theirs',active:{stack:['b']}}]};
 const setup=arenaTheme(state,decks,cards);
 assert.equal(setup.own,'#76b9ed');assert.equal(setup.foe,'#93a7c0');
 state.players[1].deckId='unknown';assert.deepEqual(arenaTheme(state,decks,cards),setup);
 state.turn=1;assert.equal(arenaTheme(state,decks,cards).foe,'#f5a36b');
 state.players[1].active={stack:['c']};assert.equal(arenaTheme(state,decks,cards).foe,'#c9a2ef');
 state.turn=0;assert.equal(arenaTheme(state,decks,cards,{spectator:true}).own,'#91c3b8');
 assert.equal(planFeedback([{kind:'draw',seat:1,amount:2}])[0].selector,'.miniFoeHandCards');
});

test('real energy-switch action emits exact source and destination while only transferring one energy',()=>{
 const mon=(id,energy=[])=>({stack:[id],energy});
 const game=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
  {active:mon('LOR/130',['SVE/5']),bench:[mon('LOR/79')],hand:['MEG/115'],discard:[],deck:['SVE/5','SVE/5'],prizes:Array(6).fill('SVE/5'),lostZone:[]},
  {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:['SVE/5','SVE/5'],prizes:Array(6).fill('SVE/5'),lostZone:[]}
 ]}});
 game.takeMotion();const p=game.state.players[0],from=p.active,to=p.bench[0];
 game.dispatch(game.decision.options.findIndex(a=>a.kind==='play'&&a.card==='MEG/115'));
 const motion=game.takeMotion();
 for(let i=0;i<5&&game.decision?.prompt!=='action';i++){
  game.dispatch(game.decision.options.findIndex(a=>a.kind!=='pass'));motion.push(...game.takeMotion());
 }
 assert.deepEqual(from.energy,[]);assert.deepEqual(to.energy,['SVE/5']);
 assert.deepEqual(motion.filter(e=>e.kind==='attach'),[{kind:'attach',player:0,unit:to.id,card:'SVE/5',source:from.id}]);
});

test('real repeatable ability can be used twice and real attack counter placement is traced after the rules accept it',()=>{
 const mon=(id,energy=[])=>({stack:[id],energy});
 function mk(active,bench=[]){
  const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
    {active,bench,hand:[],discard:[],deck:['SVE/5','SVE/5'],prizes:Array(6).fill('SVE/5'),lostZone:[]},
    {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:['SVE/5','SVE/5'],prizes:Array(6).fill('SVE/5'),lostZone:[]}
  ]}});g.takeMotion();return g;
 }
 const g=mk(mon('LOR/130'),[mon('SVI/41',['SVE/2','SVE/2'])]);
 for(let n=0;n<2;n++){
  const selected=g.decision.options.findIndex(a=>a.kind==='ability'&&a.card==='SVI/41');assert.ok(selected>=0);
  g.dispatch(selected);const trace=g.takeMotion();
  for(let i=0;i<6&&g.decision?.prompt!=='action';i++){g.dispatch(g.decision.options.findIndex(a=>a.kind!=='pass'));trace.push(...g.takeMotion());}
  assert.equal(trace.filter(e=>e.kind==='abilityUsed').length,1);
  assert.equal(g.state.players[0].active.energy.length,n+1);
 }
 const m=mk(mon('PAL/97',['SVE/5','SVE/5']));const target=m.state.players[1].active;
 const attack=m.decision.options.findIndex(a=>a.kind==='attack');assert.ok(attack>=0);
 m.dispatch(attack);const trace=m.takeMotion();
 assert.equal(target.damage,70);
 assert.deepEqual(trace.filter(e=>e.kind==='damageCounters'),[{kind:'damageCounters',unit:target.id,player:1,damage:70}]);
});

test('arena graphics preferences are validated, independently persisted and survive storage failures',async()=>{
 const {arenaPreferences,setArenaPreference,arenaPreferenceKey,feedbackEnabled,setFeedbackEnabled,feedbackKey}=await import('../site/src/historical-ui-feedback.js');
 const original=globalThis.localStorage,store=new Map();
 let blocked=false;
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(blocked)throw Error('quota');store.set(k,v);}};
 try{
  assert.deepEqual(arenaPreferences(),{colour:'brand',motion:'full'});
  setFeedbackEnabled(false);assert.equal(setArenaPreference('colour','neutral'),true);
  assert.equal(setArenaPreference('motion','calm'),true);
  assert.equal(setArenaPreference('colour','invalid'),false);
  assert.equal(setArenaPreference('__proto__','invalid'),false);
  assert.deepEqual(JSON.parse(store.get(arenaPreferenceKey)),{colour:'neutral',motion:'calm'});
  assert.equal(feedbackEnabled(),false);assert.equal(store.get(feedbackKey),'off');
  store.set(arenaPreferenceKey,JSON.stringify({colour:'deck',motion:'wrong'}));
  assert.deepEqual(arenaPreferences(),{colour:'deck',motion:'full'});
  store.set(arenaPreferenceKey,'{');assert.deepEqual(arenaPreferences(),{colour:'deck',motion:'full'});
  blocked=true;setArenaPreference('motion','calm');assert.equal(arenaPreferences().motion,'calm');
  blocked=false;setArenaPreference('colour','matchup');setArenaPreference('motion','full');
  setFeedbackEnabled(true);
 }finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;}
});

test('both formats use public-only type patterns with independent neutral and deck-only modes',async()=>{
 const {arenaAppearance,applyArenaAppearance}=await import('../site/src/historical-ui-feedback.js');
 const cards={a:{kind:'pokemon',type:'Water'},b:{kind:'pokemon',type:'Fire'},c:{kind:'pokemon',type:'Psychic'}};
 const decks=[{id:'mine',cards:{a:4}},{id:'theirs',cards:{b:8}}];
 for(const historical of [true,false]){
  const state={historical,format:'standard',turn:0,players:[{deckId:'mine',active:{stack:['a']}},{deckId:'theirs',active:{stack:['b']}}]};
  const appearance=(colour,motion='full')=>arenaAppearance(state,decks,cards,{}, {colour,motion});
  assert.deepEqual(appearance('brand'),{own:'#e52d3b',foe:'#ddb55e',ownPattern:'fire',foePattern:'metal',motion:'full'});
  assert.equal(appearance('matchup').ownPattern,'water');assert.equal(appearance('matchup').foePattern,'neutral');
  state.turn=1;assert.equal(appearance('matchup').foePattern,'fire');
  state.players[1].active.stack=['c'];assert.equal(appearance('matchup').foePattern,'psychic');
  assert.equal(appearance('deck').foePattern,'neutral');assert.equal(appearance('deck').ownPattern,'water');
  const neutral=appearance('neutral','calm');assert.equal(neutral.ownPattern,'neutral');assert.equal(neutral.foePattern,'neutral');
  const props=new Map(),root={style:{setProperty:(k,v)=>props.set(k,v)},dataset:{}};
  applyArenaAppearance(root,neutral);assert.equal(root.dataset.arenaMotion,'calm');assert.equal(props.get('--arena-own'),'#91c3b8');
 }
});

test('own archetype accents respect neutral mode and never expose hidden opponent archetypes',async()=>{
 const {arenaAppearance}=await import('../site/src/historical-ui-feedback.js');
 const cards={a:{kind:'pokemon',type:'Psychic'}};
 const profiles={'charizard-pidgeot':'#ff9859','giratina-lost-zone':'#d5b46e','dragapult-hammers':'#a6b7f5','mew-fusion-strike':'#f0a7d7','banette':'#b39bdb'};
 const decks=Object.keys(profiles).map(id=>({id,cards:{a:4}}));
 for(const historical of [true,false])for(const [id,colour] of Object.entries(profiles)){
  const state={historical,format:'standard',turn:0,players:[{deckId:id},{deckId:'mew-fusion-strike'}]};
  const appearance=(mode,options={})=>arenaAppearance(state,decks,cards,options,{colour:mode,motion:'full'});
  assert.equal(appearance('matchup').own,colour);
  assert.equal(appearance('matchup').foe,'#93a7c0');
  assert.equal(appearance('neutral').own,'#91c3b8');
  assert.equal(appearance('matchup',{spectator:true}).own,'#91c3b8');
  state.players[1].deckId='charizard-pidgeot';assert.equal(appearance('matchup').foe,'#93a7c0');
 }
});


test('every released arena has a non-neutral own accent without exposing opponent decks',async()=>{
 const {arenaAppearance}=await import('../site/src/historical-ui-feedback.js');
 const {STANDARD_TCG_DECKS}=await import('../site/src/standard-tcg-decks.js');
 const {HISTORICAL_TRAINING_DECKS}=await import('../site/src/historical-training.js');
 for(const [historical,decks] of [[true,HISTORICAL_TRAINING_DECKS],[false,STANDARD_TCG_DECKS]])for(const deck of decks){
  const state={historical,format:'standard',turn:0,players:[{deckId:deck.id},{deckId:decks[0].id}]};
  const prefs={colour:'matchup',motion:'full'};
  const first=arenaAppearance(state,decks,{}, {},prefs);
  assert.notEqual(first.own,'#91c3b8',deck.id);
  assert.equal(first.foe,'#93a7c0');
  for(const opponent of decks){state.players[1].deckId=opponent.id;assert.deepEqual(arenaAppearance(state,decks,{}, {},prefs),first);}
  assert.equal(arenaAppearance(state,decks,{}, {},{...prefs,colour:'neutral'}).own,'#91c3b8');
 }
});

 test('10000 repeated public feedback plans remain bounded and deterministic',async()=>{
 const {planFeedback}=await import('../site/src/historical-ui-feedback.js');
 const events=Array.from({length:300},(_,i)=>({kind:i%2?'damageCounters':'energyTransfer',unit:i%18,amount:30}));
 const expected=planFeedback(events);assert.ok(expected.length>0&&expected.length<=24);
 for(let i=0;i<10000;i++)assert.deepEqual(planFeedback(events),expected);
 });

 test('signature feedback accepts only allowlisted effects on confirmed public units',async()=>{
 const {planFeedback}=await import('../site/src/historical-ui-feedback.js');
 const before=[{seat:0,units:[{id:1,conditions:[]}],hand:0,discard:0,prizes:0,lost:0}];
 const after=structuredClone(before);
 for(const effect of ['bossOrders','phantomDive','lostMine','starRequiem','itchyPollen']){
 const event={kind:'specialEffect',effect,player:0,unit:1};
 assert.deepEqual(feedbackChanges(before,after,[event]),[{kind:effect,unit:1}]);
 assert.equal(planFeedback(feedbackChanges(before,after,[event]))[0].kind,effect);
 assert.deepEqual(feedbackChanges(before,after,[{...event,unit:99},{...event,player:1},{...event,effect:'secret'}]),[]);
 assert.deepEqual(feedbackChanges(before,after,[]),[]);
 }
 });

 test('signature animation survives ordinary frame and impact feedback',async()=>{
 const {planFeedback}=await import('../site/src/historical-ui-feedback.js');
 for(const kind of ['bossOrders','phantomDive','lostMine','starRequiem','itchyPollen']){
 const plan=planFeedback([{kind:'ability',unit:1},{kind,unit:1},{kind:'damageCounters',unit:1,amount:30}]);
 assert.ok(plan.some(e=>e.kind===kind));assert.ok(plan.some(e=>e.kind==='damageCounters'));
 }
 });

 test('real signature actions emit exactly one public event after dispatch',()=>{
 const mon=(id,energy=[])=>({stack:[id],energy});
 for(const [effect,id,index,energy,historical] of [
 ['bossOrders','LOR/130',null,[],false],['itchyPollen','ASC/16',0,[],false],['phantomDive','ASC/160',1,['SVE/2','SVE/5'],false],['lostMine','LOR/70',0,['SVE/5'],true],['starRequiem','LOR/131',1,['SVE/1','SVE/5'],true]]){
 const decks=['dragapult-hammers','dragapult-hammers'];
 const g=createMiniTcgMatch(decks,{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon(id,energy),bench:[],hand:effect==='bossOrders'?['MEG/114']:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:Array(10).fill('SVE/5')},
 {active:mon('LOR/130'),bench:[mon('LOR/130')],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 g.takeMotion();const choice=g.decision.options.findIndex(a=>index===null?a.kind==='play'&&a.card==='MEG/114':a.kind==='attack'&&a.attackIndex===index);assert.ok(choice>=0,effect);
 g.dispatch(choice);const trace=g.takeMotion();
 for(let i=0;i<30&&g.decision&&g.decision.prompt!=='action';i++){g.dispatch(0);trace.push(...g.takeMotion());}
 assert.equal(trace.filter(e=>e.kind==='specialEffect'&&e.effect===effect).length,1,effect);
 }
 });

test('counter allocation decisions expose exact remaining budget for both attacks',()=>{
 for(const [id,attackIndex,energy,limit,kind] of [['ASC/160',1,['SVE/2','SVE/5'],6,'phantomDive'],['LOR/70',0,['SVE/5'],12,'lostMine']]){
  const mon=(id,energy=[])=>({stack:[id],energy});
  const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
   {active:mon(id,energy),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:Array(10).fill('SVE/5')},
   {active:mon('LOR/130'),bench:[mon('LOR/130'),mon('LOR/130')],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
  const attack=g.decision.options.findIndex(a=>a.kind==='attack'&&a.attackIndex===attackIndex);assert.ok(attack>=0);
  g.dispatch(attack);
  for(let i=0;i<limit;i++){
   assert.equal(g.decision.prompt,'spreadCounter');assert.equal(g.decision.context.batchKind,kind);
   assert.equal(g.decision.context.batchStep,i);assert.equal(g.decision.context.batchLimit,limit);
   g.dispatch(i%2);
  }
  assert.notEqual(g.decision?.prompt,'spreadCounter');
 }
});

test('Irida and Secret Box preserve ordered optional search categories',()=>{
 const mon=id=>({stack:[id],energy:[]});
 for(const [id,kind,limit] of [['ASR/147','irida',2],['TWM/163','secretBox',4]]){
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('LOR/130'),bench:[],hand:[id,'SVE/5','SVE/5','SVE/5'],discard:[],deck:['PAL/60','TWM/163','ASR/147',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const play=g.decision.options.findIndex(a=>a.kind==='play'&&a.card===id);assert.ok(play>=0);g.dispatch(play);
 for(let i=0;i<3&&g.decision.prompt==='discard';i++)g.dispatch(0);
 for(let i=0;i<limit;i++){
  assert.equal(g.decision.prompt,'searchHand');assert.equal(g.decision.context.batchKind,kind);assert.equal(g.decision.context.batchStep,i);
  const pass=g.decision.options.findIndex(a=>a.kind==='pass');assert.ok(pass>=0);g.dispatch(pass);
 }
 assert.notEqual(g.decision?.prompt,'searchHand');
 }
});
test('Baxcalibur repeatable ability attaches multiple water energies through legal choices',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('PAL/60'),bench:[mon('PAL/60'),mon('PAL/61')],hand:['SVE/3','SVE/3','SVE/5'],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0];
 for(const target of [p.active,p.bench[1]]){
 const a=g.decision.options.findIndex(a=>a.kind==='ability'&&a.card==='PAL/60'&&a.target.id===p.active.id);assert.ok(a>=0);g.dispatch(a);
 if(g.decision.prompt==='searchEnergyAttach'){assert.ok(g.decision.options.every(a=>a.card==='SVE/3'));g.dispatch(0);}
 const i=g.decision.options.findIndex(a=>a.kind==='target'&&a.target.id===target.id);assert.ok(i>=0);g.dispatch(i);
 assert.deepEqual(target.energy,['SVE/3']);
 }
 assert.ok(p.hand.includes('SVE/5'));
});

test('Mirage Gate attaches different basic energy types to independent targets',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('LOR/130'),bench:[mon('LOR/130')],hand:['LOR/163'],discard:[],deck:['SVE/3','SVE/3',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:Array(7).fill('SVE/5')},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0],play=g.decision.options.findIndex(a=>a.kind==='play'&&a.card==='LOR/163');assert.ok(play>=0);g.dispatch(play);
 for(const [step,card,target] of [[0,'SVE/3',p.active],[1,'SVE/5',p.bench[0]]]){
 assert.equal(g.decision.prompt,'searchEnergyAttach');assert.equal(g.decision.context.batchStep,step);
 if(step)assert.ok(!g.decision.options.some(a=>a.card==='SVE/3'));
 const i=g.decision.options.findIndex(a=>a.card===card);assert.ok(i>=0);g.dispatch(i);
 assert.equal(g.decision.prompt,'accelerate');assert.equal(g.decision.context.batchStep,step);
 const j=g.decision.options.findIndex(a=>a.target?.id===target.id);assert.ok(j>=0);g.dispatch(j);
 assert.deepEqual(target.energy,[card]);
 }
 assert.notEqual(g.decision?.prompt,'searchEnergyAttach');
});

test('Superior Energy Retrieval excludes newly discarded energies and exposes exact recovery budget',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('LOR/130'),bench:[],hand:['PAL/189','SVE/2','SVE/2'],discard:['SVE/3','SVE/5','SVE/3','SVE/5'],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0];const play=g.decision.options.findIndex(a=>a.kind==='play'&&a.card==='PAL/189');assert.ok(play>=0);g.dispatch(play);
 while(g.decision.prompt==='discard')g.dispatch(0);
 for(let i=0;i<4&&g.decision.prompt==='recover';i++){assert.equal(g.decision.prompt,'recover');assert.equal(g.decision.context.selectionLimit,4);assert.equal(g.decision.context.selectionStep,i);assert.ok(!g.decision.options.some(a=>a.card==='SVE/2'));g.dispatch(0);}
 while(g.decision?.prompt==='publicReveal')g.dispatch(0);
 assert.deepEqual(p.hand.filter(id=>id==='SVE/3'||id==='SVE/5').sort(),['SVE/3','SVE/3','SVE/5','SVE/5','SVE/5']);assert.equal(p.discard.filter(id=>id==='SVE/2').length,2);
});
test('Archeops selects two special energies for one fixed recipient',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('SIT/147'),bench:[mon('LOR/130')],hand:[],discard:[],deck:['SVE/5','BRS/151','BRS/151','SVE/5',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0],target=p.bench[0];const a=g.decision.options.findIndex(a=>a.kind==='ability'&&a.card==='SIT/147');assert.ok(a>=0);g.dispatch(a);
 g.dispatch(g.decision.options.findIndex(a=>a.target?.id===target.id));
 for(let i=0;i<2;i++){assert.equal(g.decision.prompt,'searchEnergyAttach');assert.equal(g.decision.context.selectionStep,i);assert.equal(g.decision.context.target.id,target.id);assert.ok(!g.decision.options.some(a=>a.card==='SVE/5'));g.dispatch(g.decision.options.findIndex(a=>a.card==='BRS/151'));}
 assert.deepEqual(target.energy,['BRS/151','BRS/151']);assert.deepEqual(p.active.energy,[]);
});

test('Superior Energy Retrieval excludes newly discarded energy and exposes recovery budget',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('LOR/130'),bench:[],hand:['PAL/189','SVE/2','SVE/2'],discard:['SVE/3','SVE/5'],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0],i=g.decision.options.findIndex(a=>a.kind==='play'&&a.card==='PAL/189');assert.ok(i>=0);g.dispatch(i);
 while(g.decision.prompt==='discard')g.dispatch(0);
 assert.equal(g.decision.prompt,'recover');assert.equal(g.decision.context.selectionLimit,2);
 assert.ok(!g.decision.options.some(a=>a.card==='SVE/2'));
 g.dispatch(g.decision.options.findIndex(a=>a.card==='SVE/3'));
 if(g.decision.prompt==='recover')g.dispatch(g.decision.options.findIndex(a=>a.card==='SVE/5'));
 while(g.decision?.prompt==='publicReveal')g.dispatch(0);
 assert.ok(p.hand.includes('SVE/3')&&p.hand.includes('SVE/5'));assert.equal(p.discard.filter(id=>id==='SVE/2').length,2);
});
test('Archeops selects two special energies for the same recipient',()=>{
 const mon=id=>({stack:[id],energy:[]});
 const g=createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[
 {active:mon('SIT/147'),bench:[mon('LOR/130')],hand:[],discard:[],deck:['SVE/5','BRS/151','BRS/151',...Array(20).fill('SVE/5')],prizes:Array(6).fill('SVE/5'),lostZone:[]},
 {active:mon('LOR/130'),bench:[],hand:[],discard:[],deck:Array(20).fill('SVE/5'),prizes:Array(6).fill('SVE/5'),lostZone:[]}]}});
 const p=g.state.players[0],i=g.decision.options.findIndex(a=>a.kind==='ability'&&a.card==='SIT/147');assert.ok(i>=0);g.dispatch(i);
 g.dispatch(g.decision.options.findIndex(a=>a.target?.id===p.bench[0].id));
 for(let step=0;step<2;step++){assert.equal(g.decision.prompt,'searchEnergyAttach');assert.equal(g.decision.context.selectionStep,step);assert.ok(!g.decision.options.some(a=>a.card==='SVE/5'));g.dispatch(g.decision.options.findIndex(a=>a.card==='BRS/151'));}
 assert.deepEqual(p.bench[0].energy,['BRS/151','BRS/151']);assert.deepEqual(p.active.energy,[]);
});
