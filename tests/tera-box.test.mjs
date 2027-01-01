import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch, damageAmount} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {STANDARD_CARD_ROLES,STANDARD_GUIDES} from '../site/src/standard-tcg-library.js';
import {MINI_DECK_CARDS as c} from '../site/src/mini-tcg-catalog.js';
const unit=(id,energy=[],extra={})=>({stack:Array.isArray(id)?id:[id],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(30).fill('MEE/13'),prizes:Array(6).fill('MEE/13'),...extra});
const match=(p,q=player(unit('ASC/158')),turn=4,stadium=null)=>createMiniTcgMatch(['tera-box','dragapult-hammers'],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn,players:[p,q],...(stadium?{stadium}:{})}});
const pick=(g,fn)=>{const n=g.decision.options.findIndex(fn);assert.ok(n>=0,g.decision.prompt+' '+JSON.stringify(g.decision.options.map(a=>[a.kind,a.card])));g.dispatch(n);};
const act=(g,kind,card)=>pick(g,a=>a.kind===kind&&(!card||a.card===card));
const ai=g=>g.decision.options[chooseMiniTcgAction(g.state,g.decision,'pro')];
const trainers=['MEG/119','MEG/131','MEG/114','ASC/181','MEE/13','JTG/56','TWM/25',...Array(20).fill('MEE/13')];
test('Tera Box has sixty supported cards, counts, guide and every strategy role',()=>{
 const d=STANDARD_TCG_DECKS.find(d=>d.id==='tera-box'),counts=[0,0,0];assert.ok(STANDARD_GUIDES[d.id].matchups['dragapult-hammers']);
 for(const [id,n] of Object.entries(d.cards)){assert.ok(c[id],id);assert.ok(STANDARD_CARD_ROLES[d.id][id],id);counts[c[id].kind==='pokemon'?0:c[id].kind.includes('Energy')?2:1]+=n;}
 assert.deepEqual(counts,d.counts);assert.equal(counts.reduce((a,b)=>a+b),60);
});
test('Jewel Seeker only after hand evolution with Tera, finds two visible trainers',()=>{
 const p=player(unit('TWM/25'),{bench:[unit('SCR/114')],hand:['SCR/115'],deck:trainers});
 const g=match(p);act(g,'evolve','SCR/115');assert.equal(g.decision.prompt,'searchHand');
 assert.ok(g.decision.options.filter(a=>a.card).every(a=>['Item','Tool','Supporter','Stadium'].includes(c[a.card].kind)));
 pick(g,a=>a.card==='MEG/131');assert.deepEqual(g.decision.context.selected,['MEG/131']);
 pick(g,a=>a.card==='MEG/114');assert.equal(g.decision.prompt,'publicReveal');
 assert.deepEqual(g.decision.revealed,['MEG/131','MEG/114']);g.dispatch(0);
 assert.ok(g.state.players[0].hand.includes('MEG/131'));
 const h=match(player(unit('JTG/56'),{bench:[unit('SCR/114')],hand:['SCR/115'],deck:trainers}));act(h,'evolve','SCR/115');assert.equal(h.decision.prompt,'action');
 const k=match(p,undefined,4,{id:'DRI/180',owner:1});act(k,'evolve','SCR/115');assert.equal(k.decision.prompt,'action');
});
test('Fan Call first own turn only, once globally, searches eligible colourless cards',()=>{
 const p=player(unit('SCR/118'),{bench:[unit('SCR/118')],deck:['MEE/13','SCR/114','SCR/115','SCR/114','JTG/56','MEG/104',...Array(20).fill('MEE/13')]});
 const g=match(p,undefined,0);act(g,'ability','SCR/118');
 assert.ok(g.decision.options.filter(a=>a.card).every(a=>c[a.card].type==='Colorless'&&c[a.card].hp<=100));
 pick(g,a=>a.card==='SCR/114');pick(g,a=>a.card==='SCR/115');pick(g,a=>a.card==='SCR/114');assert.equal(g.decision.prompt,'publicReveal');g.dispatch(0);
 assert.ok(!g.decision.options.some(a=>a.kind==='ability'&&a.card==='SCR/118'));
 const h=match(p);assert.ok(!h.decision.options.some(a=>a.kind==='ability'&&a.card==='SCR/118'));
});
test('Gwynn discards only non-rule-box Pokémon and draws six for two',()=>{
 const g=match(player(unit('TWM/25'),{hand:['PBL/78','SCR/114','SCR/115','JTG/56']}));
 const n=g.state.players[0].hand.length;act(g,'play','PBL/78');
 assert.ok(!g.decision.options.some(a=>a.card==='JTG/56'));
 pick(g,a=>a.card==='SCR/114');pick(g,a=>a.card==='SCR/115');assert.equal(g.state.players[0].hand.length,n-3+6);
});
test('Lucky Helmet draws on lethal opponent attack damage before knockout',()=>{
 const g=match(player(unit('ASC/160',['MEE/13','MEE/10']),{bench:[unit('ASC/158')]}),player(unit('SCR/118',[],{tool:'TWM/158'}),{bench:[unit('TWM/25')]}));
 const before=g.state.players[1].hand.length;
 act(g,'attack','ASC/160');while(g.decision?.prompt==='spreadCounter')g.dispatch(0);
 assert.equal(g.state.players[1].hand.length,before+2);
});
test('Tera AI equips Genesect early, denying Stamp, and can take a decisive Clefairy KO',()=>{
 const g=match(player(unit('TWM/25'),{bench:[unit('SFA/40'),unit('JTG/56')],hand:['ASC/181','JTG/151']}));
 assert.equal(ai(g).kind,'tool');assert.equal(ai(g).target.stack.at(-1),'SFA/40');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(g.state.players[0].bench[0].tool,'ASC/181');
 const h=match(player(unit('JTG/56',['MEE/13','MEE/9']),{bench:[unit('TWM/25'),unit('SCR/115'),unit('SFA/40'),unit('SCR/114')],prizes:['MEE/13','MEE/13']}),player(unit(['ASC/158','ASC/159','ASC/160'],['MEE/13','MEE/10']),{bench:[unit('ASC/158'),unit('ASC/159'),unit('ASC/99')]}));
 assert.equal(damageAmount(h.state,h.state.players[0].active,h.state.players[1].active,160),320);
 assert.equal(ai(h).kind,'attack');
});

test('Screenshot Tera Box is exact and has reliable turn-one Rotom access',()=>{
 const list=STANDARD_TCG_DECKS.find(x=>x.id==='tera-box').cards;
 assert.deepEqual(list,{'SCR/114':4,'SCR/115':4,'TWM/64':2,'TWM/25':2,'SCR/118':2,'MEG/104':1,'TWM/141':1,'SCR/128':1,'ASC/142':1,'JTG/56':1,'TEF/25':1,'POR/62':1,'SSP/56':1,'SSP/57':1,'SSP/76':1,'SCR/133':3,'MEG/114':2,'MEG/119':1,'JTG/146':1,'SSP/170':1,'MEG/131':4,'POR/81':4,'MEG/115':2,'ASC/196':2,'POR/72':1,'MEG/130':1,'CRI/82':1,'SCR/142':1,'SCR/131':3,'MEE/9':4,'MEE/13':2,'MEE/12':1,'MEE/11':1,'MEE/16':1});
 const g=match(player(unit('SCR/114'),{hand:['POR/81','MEE/13'],deck:['MEE/13','SCR/118','SCR/115','SFA/40',...Array(20).fill('MEE/13')]}),undefined,0);
 assert.equal(ai(g).card,'POR/81');act(g,'play','POR/81');assert.equal(ai(g).card,'SCR/118');
});

test('Fiaro requires a colourless Mega ex; AI benches it and arbitrary search stays hidden',()=>{
 const absent=match(player(unit('TWM/25'),{hand:['DLR/88']}));
 assert.ok(!absent.decision.options.some(a=>a.kind==='bench'&&a.card==='DLR/88'));
 const g=match(player(unit('MEG/104'),{hand:['DLR/88']}));
 if(ai(g).kind==='ability')g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 assert.equal(ai(g).card,'DLR/88');assert.equal(ai(g).kind,'bench');
 act(g,'bench','DLR/88');assert.ok(g.state.players[0].bench.some(v=>v?.stack.at(-1)==='DLR/88'));
 const h=match(player(unit('DLR/88',['MEE/9','MEE/11']),{bench:[unit('MEG/104')],deck:['MEE/13','MEG/114','SCR/115',...Array(20).fill('MEE/13')]}),player(unit('ASC/160'),{bench:[unit('ASC/158')]}));
 act(h,'attack','DLR/88');assert.equal(h.decision.prompt,'searchHand');
 pick(h,a=>a.card==='MEG/114');pick(h,a=>a.card==='SCR/115');
 assert.notEqual(h.decision.prompt,'publicReveal');assert.ok(h.state.players[0].hand.includes('SCR/115'));assert.ok(h.state.players[0].hand.includes('MEG/114'));
});

test('Tera AI pays to retreat a stranded Noctowl instead of wasting an attack turn',()=>{
 const g=match(player(unit(['SCR/114','SCR/115']),{bench:[unit('JTG/56',['MEE/13','MEE/9'])],hand:['MEE/9']}),player(unit('ASC/160'),{bench:[unit('ASC/158'),unit('ASC/159')]}));
 assert.equal(ai(g).kind,'attach');assert.equal(ai(g).target,g.state.players[0].active);
 g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));assert.equal(ai(g).kind,'retreat');
});
