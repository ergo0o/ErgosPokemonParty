import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,hideSneakCount,hideSneakProtected,maxHp} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {STANDARD_CARD_ROLES,STANDARD_GUIDES} from '../site/src/standard-tcg-library.js';
import {MINI_DECK_CARDS as c} from '../site/src/mini-tcg-catalog.js';
const unit=(id,energy=[],extra={})=>({stack:Array.isArray(id)?id:[id],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(30).fill('MEE/13'),prizes:Array(6).fill('MEE/13'),...extra});
const match=(p,q=player(unit('MEG/104')),turn=4,stadium)=>createMiniTcgMatch(['ghost-arsenal','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn,players:[p,q],...(stadium?{stadium}:{})}});
const pick=(g,fn)=>{const d=g.decision,n=d.options.findIndex(fn);assert.ok(n>=0,d.prompt+' '+JSON.stringify(d.options.map(a=>[a.kind,a.card,a.target?.stack])));g.dispatch(n);};
const act=(g,kind,card)=>pick(g,a=>a.kind===kind&&(!card||a.card===card));
const ai=g=>g.decision.options[chooseMiniTcgAction(g.state,g.decision,'pro')];
const ghosts=n=>Array.from({length:n},(_,i)=>['PBL/33','PBL/34','PBL/5','PBL/6'][Math.floor(i/4)]);
test('Hide & Sneak tournament list has 60 supported cards and every role',()=>{
 const d=STANDARD_TCG_DECKS.find(d=>d.id==='ghost-arsenal'),counts=[0,0,0];
 for(const [id,n] of Object.entries(d.cards)){assert.ok(c[id],id);assert.ok(STANDARD_CARD_ROLES[d.id][id],id);counts[c[id].kind==='pokemon'?0:c[id].kind.includes('Energy')?2:1]+=n;}
 assert.deepEqual(counts,[25,28,7]);assert.deepEqual(d.cards,{'PBL/5':4,'PBL/6':2,'PBL/39':4,'PBL/33':3,'PBL/34':3,'JTG/120':2,'TEF/129':2,'JTG/121':1,'JTG/56':2,'SSP/76':1,'TWM/141':1,'MEG/119':4,'MEG/114':3,'TEF/147':3,'PBL/78':3,'POR/81':4,'MEG/131':4,'ASC/196':3,'SVI/186':1,'CRI/80':3,'POR/88':4,'MEE/13':2,'TWM/167':1});assert.deepEqual(counts,d.counts);assert.equal(counts.reduce((a,b)=>a+b),60);
 for(const d2 of STANDARD_TCG_DECKS.filter(x=>x.id!==d.id))assert.ok(STANDARD_GUIDES[d.id].matchups[d2.id],d2.id);
});
test('Moruda 30/170 threshold counts only Hide n Sneak cards in discard',()=>{
 for(const [n,expected] of [[3,30],[4,170]]){
  const g=match(player(unit('PBL/39',['MEE/13']),{discard:[...ghosts(n),'PBL/35','MEE/13'],bench:[unit('PBL/33')]}));
  assert.equal(hideSneakCount(g.state.players[0]),n);act(g,'attack','PBL/39');assert.equal(g.state.players[1].active.damage,expected);
 }
});
test('Dragapult damage still hits the active, while counters cannot land on Hide n Sneak',()=>{
 const g=match(player(unit('ASC/160',['MEE/13','MEE/10'])),player(unit('PBL/34'),{bench:[unit('PBL/33'),unit('PBL/5'),unit('PBL/6'),unit('PBL/39')]}));
 const q=g.state.players[1],protectedUnits=q.bench.slice(0,3),other=q.bench[3];
 pick(g,a=>a.kind==='attack'&&a.card==='ASC/160'&&a.attackIndex===1);while(g.decision?.prompt==='spreadCounter'){pick(g,a=>a.target===protectedUnits[0]);}
 assert.equal(other.damage,0);for(const u of protectedUnits)assert.equal(u.damage,0);assert.ok(q.discard.includes('PBL/34'));
});
test('Munkidori cannot move damage onto Hide n Sneak; ordinary targets still work',()=>{
 for(const target of ['PBL/33','PBL/39']){
  const g=match(player(unit('MEG/104',[],{damage:40}),{bench:[unit('TWM/95',['MEE/15'])]}),player(unit(target),{bench:[unit('PBL/39')]}));
  const donor=g.state.players[0].active,receiver=g.state.players[1].active;
  act(g,'ability','TWM/95');
  if(g.decision.prompt==='moveCountersFrom')pick(g,a=>a.target===donor);
  if(g.decision.prompt==='moveCountersTo')pick(g,a=>a.target===receiver);
  if(g.decision.prompt==='moveCounterCount')pick(g,a=>a.number===3);
  assert.equal(receiver.damage,target==='PBL/33'?0:30);assert.equal(donor.damage,target==='PBL/33'?40:10);
 }
});
test('Trainer Boss still selects Hide n Sneak Pokémon',()=>{
 const g=match(player(unit('MEG/104'),{hand:['MEG/114']}),player(unit('PBL/39'),{bench:[unit('PBL/33')]}));
 act(g,'play','MEG/114');if(g.decision.prompt==='gust')g.dispatch(0);assert.equal(g.state.players[1].active.stack.at(-1),'PBL/33');
});
test('Fatalitcha spread requires six ghosts, respects Cage and Hide n Sneak',()=>{
 for(const [n,cage] of [[5,false],[6,false],[6,true]]){
  const g=match(player(unit(['PBL/5','PBL/6'],['MEE/13']),{discard:ghosts(n)}),player(unit('MEG/104'),{bench:[unit('PBL/39'),unit('PBL/34')]}),4,cage?{id:'PFL/85',owner:1}:undefined);
  act(g,'attack','PBL/6');const q=g.state.players[1];assert.equal(q.active.damage,n===6?40:0);assert.equal(q.bench[0].damage,n===6&&!cage?40:0);assert.equal(q.bench[1].damage,0);
 }
});
test('Kryppuk requires thirteen and quadruples two distinct targets',()=>{
 for(const n of [12,13]){
  const g=match(player(unit('PBL/35',['MEE/13']),{discard:ghosts(n)}),player(unit('MEG/104',[],{damage:50}),{bench:[unit('PBL/39',[],{damage:20}),unit('PBL/34',[],{damage:10})]}));
  const q=g.state.players[1],a=q.active,b=q.bench[0];act(g,'attack','PBL/35');
  if(n===13){assert.equal(g.decision.prompt,'spreadCounter');pick(g,x=>x.target===a);assert.ok(!g.decision.options.some(x=>x.target===a));pick(g,x=>x.target===b);}
  assert.equal(a.damage,n===13?200:50);assert.equal(b.damage,n===13?80:20);assert.equal(q.bench[1].damage,10);
 }
});
test('Banette searches arbitrary card privately, optional',()=>{
 const g=match(player(unit(['PBL/33','PBL/34'],['MEE/13']),{deck:['MEE/13','MEG/114','PBL/39',...Array(25).fill('MEE/13')]}));
 act(g,'attack','PBL/34');assert.equal(g.decision.prompt,'searchHand');assert.ok(g.decision.options.some(a=>a.kind==='pass'));pick(g,a=>a.card==='MEG/114');assert.notEqual(g.decision.prompt,'publicReveal');assert.ok(g.state.players[0].hand.includes('MEG/114'));assert.equal(g.state.players[1].active.damage,80);
});
test('Explorer keeps two from top six privately, discards exactly the four others and does not shuffle',()=>{
 const top=['PBL/39','PBL/33','MEE/13','PBL/34','PBL/5','PBL/6'];
 const g=match(player(unit('PBL/39'),{hand:['TEF/147'],deck:['MEE/13',...top,'MEG/114',...Array(20).fill('MEE/13')]}));
 const p=g.state.players[0];act(g,'play','TEF/147');assert.equal(g.decision.prompt,'searchHand');assert.deepEqual(g.decision.view.cards,top);pick(g,a=>a.card==='PBL/39');pick(g,a=>a.card==='MEE/13');
 if(g.decision.prompt==='publicReveal'){assert.deepEqual(g.decision.revealed,top.filter(x=>!['PBL/39','MEE/13'].includes(x)));g.dispatch(0);}
 assert.equal(hideSneakCount(p),4);assert.equal(p.deck[0],'MEG/114');assert.ok(p.hand.includes('PBL/39'));
});
test('Genesect tool denies Unfair Stamp; cape adds 100 HP, AI prioritizes lock',()=>{
 const g=match(player(unit('PBL/39'),{hand:['ASC/181','TEF/152','MEE/13'],bench:[unit('SFA/40')]}));
 const opt=ai(g);assert.equal(opt.kind,'tool');assert.equal(opt.target.stack.at(-1),'SFA/40');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 pick(g,a=>a.kind==='tool'&&a.card==='TEF/152'&&a.target===g.state.players[0].active);
 assert.equal(maxHp(g.state,g.state.players[0].active),240);
 const h=match(player(unit('MEG/104'),{hand:['TWM/165'],lastOpponentTurnKnockout:3}),player(unit('PBL/39'),{bench:[unit('SFA/40',[],{tool:'ASC/181'})]}));
 assert.ok(!h.decision.options.some(a=>a.card==='TWM/165'&&a.kind==='play'));
});
test('AI prefers discarding ghosts for thresholds, preserving energy and main attacker',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{hand:['PBL/78','PBL/33','PBL/5','PBL/39','MEE/13']}));
 act(g,'play','PBL/78');assert.ok(['PBL/33','PBL/5'].includes(ai(g).card));g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));assert.ok(['PBL/33','PBL/5'].includes(ai(g).card));
});
test('Telepathic Psychic Energy searches only Psychic Basics when attached to Psychic',()=>{
 const deck=['MEE/13','PBL/33','PBL/39','PBL/5','PBL/34','SFA/40',...Array(25).fill('MEE/13')];
 const g=match(player(unit('PBL/39'),{hand:['POR/88'],deck}));
 act(g,'attach','POR/88');assert.equal(g.decision.prompt,'searchBench');
 assert.ok(g.decision.options.filter(a=>a.card).every(a=>c[a.card].stage===0&&c[a.card].type==='Psychic'));
 pick(g,a=>a.card==='PBL/33');pick(g,a=>a.card==='PBL/39');assert.equal(g.state.players[0].bench.filter(Boolean).length,2);
 const h=match(player(unit('PBL/5'),{hand:['POR/88'],deck}));act(h,'attach','POR/88');assert.equal(h.decision.prompt,'action');assert.equal(h.state.players[0].bench.filter(Boolean).length,0);
});
test('The Hammer trainer may discard energy from Hide n Sneak Pokémon',()=>{
 const id=Object.keys(c).find(x=>c[x].rule==='Crushing Hammer'&&x.startsWith('SVI/'))||Object.keys(c).find(x=>c[x].rule==='Crushing Hammer');
 const g=match(player(unit('MEG/104'),{hand:[id]}),player(unit('PBL/34',['MEE/13'])));
 act(g,'play',id);while(['discardEnergyTarget','discardAttached'].includes(g.decision?.prompt))g.dispatch(0);
 assert.equal(g.state.players[1].active.energy.length,0);
});
test('AI uses its single prize spread attack rather than a zero-effect attack when six ghosts are available',()=>{
 const g=match(player(unit(['PBL/5','PBL/6'],['MEE/13']),{discard:ghosts(6)}),player(unit('MEG/104'),{bench:[unit('ASC/158',[],{damage:30}),unit('ASC/159',[],{damage:60}),unit('ASC/158',[],{damage:30})]}));
 assert.equal(ai(g).kind,'attack');assert.equal(ai(g).card,'PBL/6');
});
test('After Hammer strands an active Shuppet, the AI attaches for retreat into its already loaded Moruda',()=>{
 const g=match(player(unit('PBL/33'),{discard:ghosts(4),hand:['MEE/13'],bench:[unit('PBL/39',['MEE/13']),unit('PBL/39')]}),player(unit('ASC/16'),{bench:[unit('ASC/159')]}));
 const choice=ai(g);assert.equal(choice.kind,'attach');assert.equal(choice.target,g.state.players[0].active);g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(ai(g).kind,'retreat');assert.equal(ai(g).target.stack.at(-1),'PBL/39');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(ai(g).kind,'attack');
});
test('AI searches disposable ghosts before Gwynn to unlock Moruda this turn',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{discard:ghosts(2),hand:['POR/81','PBL/78','PBL/33','MEE/13'],deck:['MEE/13','PBL/6','PBL/39',...Array(28).fill('MEE/13')]}));
 assert.equal(ai(g).card,'POR/81');act(g,'play','POR/81');
 assert.ok(['PBL/5','PBL/6','PBL/33','PBL/34'].includes(ai(g).card));
 g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));if(g.decision?.prompt==='publicReveal')g.dispatch(0);
 assert.equal(ai(g).card,'PBL/78');act(g,'play','PBL/78');
 g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(hideSneakCount(g.state.players[0]),4);
 act(g,'attack','PBL/39');assert.equal(g.state.players[1].active.damage,170);
});
test('A missing main attacker still takes priority over searching for Gwynn fodder',()=>{
 const g=match(player(unit('PBL/33'),{hand:['POR/81','PBL/78'],deck:['MEE/13','PBL/6','PBL/39',...Array(28).fill('MEE/13')]}));
 act(g,'play','POR/81');assert.equal(ai(g).card,'PBL/39');
});
test('A two-card hand after Stamp searches Gwynn fodder even after unlocking the 170-damage threshold',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{discard:ghosts(6),hand:['POR/81','PBL/78'],deck:['MEE/13','PBL/6','PBL/39',...Array(28).fill('MEE/13')]}));
 assert.equal(ai(g).card,'POR/81');act(g,'play','POR/81');
 assert.equal(ai(g).card,'PBL/6');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));if(g.decision?.prompt==='publicReveal')g.dispatch(0);
 assert.equal(ai(g).card,'PBL/78');act(g,'play','PBL/78');
 if(g.decision?.prompt==='discard')g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 if(g.decision?.prompt==='discard')g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(hideSneakCount(g.state.players[0]),7);
 assert.ok(g.state.players[0].hand.length>=3);
});
test('Against Phantom Dive the AI does not bench its third exposed Moruda without a reason',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{discard:ghosts(4),hand:['PBL/39'],bench:[unit('PBL/39')]}),player(unit('ASC/160',['MEE/13','MEE/10'])));
 assert.notEqual(ai(g).kind,'bench');
 if(ai(g).kind==='attach'){assert.equal(ai(g).target,g.state.players[0].bench[0]);g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));}
 assert.equal(ai(g).kind,'attack');
});
test('Gwynn cannot be evaluated using duplicate trainers as discardable Pokémon',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{discard:ghosts(4),hand:['PBL/78','PBL/39','ASC/181','ASC/181','MEG/114','MEG/114']}));
 const choice=ai(g);assert.notEqual(choice.card,'PBL/78');
});
