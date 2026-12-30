import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,damageAmount,remainingHp} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {STANDARD_TCG_DECKS} from '../site/src/standard-tcg-decks.js';
import {STANDARD_CARD_ROLES,STANDARD_GUIDES} from '../site/src/standard-tcg-library.js';
import {MINI_DECK_CARDS as cards} from '../site/src/mini-tcg-catalog.js';
const F='MEE/14';
const unit=(stack,energy=[],extra={})=>({stack:Array.isArray(stack)?stack:[stack],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(25).fill(F),prizes:Array(6).fill(F),...extra});
const match=(p,q=player(unit('MEG/104')),foe='basic-box',stadium)=>createMiniTcgMatch(['mega-lucario',foe],{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn:4,players:[p,q],...(stadium?{stadium}:{})}});
const pick=(m,fn)=>{const i=m.decision.options.findIndex(fn);assert.ok(i>=0,m.decision.prompt+' '+JSON.stringify(m.decision.options.map(a=>[a.kind,a.card])));m.dispatch(i);};
const act=(m,kind,card)=>pick(m,a=>a.kind===kind&&(!card||a.card===card));
const ai=m=>m.decision.options[chooseMiniTcgAction(m.state,m.decision,'tempo')];
const luc=energy=>unit(['MEG/76','MEG/77'],energy);
test('Lucario/Hariyama exact user list and full card/matchup roles',()=>{
 const deck=STANDARD_TCG_DECKS.find(d=>d.id==='mega-lucario');
 assert.deepEqual(deck.counts,[17,32,11]);
 assert.deepEqual(deck.cards,{'MEG/76':3,'MEG/77':3,'MEG/72':2,'MEG/73':2,'MEG/75':2,'MEG/74':2,'SFA/40':1,'DRI/10':1,'POR/62':1,'MEG/119':4,'POR/76':2,'MEG/114':2,'MEG/132':1,'MEG/116':4,'POR/81':4,'MEG/131':4,'MEG/124':4,'MEG/130':1,'TWM/163':1,'ASC/181':3,'SSP/177':2,'MEE/14':11});
 for(const id of Object.keys(deck.cards)){assert.ok(cards[id]);assert.ok(STANDARD_CARD_ROLES[deck.id][id],id);}
 for(const d of STANDARD_TCG_DECKS.filter(d=>d.id!==deck.id))assert.ok(STANDARD_GUIDES[deck.id].matchups[d.id],d.id);
});
test('Hariyama evolves and gusts for a winning knockout without consuming a supporter',()=>{
 const m=match(player(luc([F,F]),{bench:[unit('MEG/72')],hand:['MEG/73','MEG/114'],prizes:[F,F,F]}),player(unit(['DRI/11','DRI/12']),{bench:[unit('MEG/104')]}),'crustle');
 assert.equal(ai(m).kind,'evolve');assert.equal(ai(m).card,'MEG/73');
 act(m,'evolve','MEG/73');assert.equal(m.decision.prompt,'gust');
 assert.equal(ai(m).target.stack.at(-1),'MEG/104');pick(m,a=>a.target?.stack.at(-1)==='MEG/104');
 assert.equal(m.state.players[1].active.stack.at(-1),'MEG/104');assert.ok(!m.state.supporter);
 assert.equal(ai(m).kind,'attack');assert.equal(ai(m).attackIndex,1);pick(m,a=>a.kind==='attack'&&a.attackIndex===1);while(m.decision?.prompt==='prize')m.dispatch(0);assert.equal(m.state.result.winner,0); 
});
test('Genesect with Air Balloon disables ACE SPEC play from opponent hand',()=>{
 const own=player(luc([F]),{bench:[unit('SFA/40')],hand:['ASC/181']});
 const opp=player(unit('DRI/11'),{hand:['TEF/152']});
 const m=match(own,opp,'crustle');
 const option=ai(m);assert.equal(option.kind,'tool');assert.equal(option.target.stack.at(-1),'SFA/40');
 pick(m,a=>a.kind==='tool'&&a.target.stack.at(-1)==='SFA/40');act(m,'end');
 assert.equal(m.decision.player,1);assert.ok(!m.decision.options.some(a=>a.card==='TEF/152'));
 const open=match(own,opp,'crustle');act(open,'end');assert.ok(open.decision.options.some(a=>a.card==='TEF/152'));
});
test('Shaymin prevents bench attack damage to non-rulebox but not counters or active damage',()=>{
 const m=match(player(luc([F]),{bench:[unit('DRI/10'),unit('MEG/76')]}),player(unit('TWM/130',['MEE/13','MEE/10'])),'dragapult-blaziken');
 const [p,q]=m.state.players;assert.equal(damageAmount(m.state,q.active,p.bench[1],60),0);
 assert.equal(damageAmount(m.state,q.active,p.active,200),200);
 act(m,'end');pick(m,a=>a.kind==='attack'&&a.card==='TWM/130'&&a.attackIndex===1);
 assert.equal(m.decision.prompt,'spreadCounter'); 
 // Counters are placed rather than attack damage; target the protected Riolu.
 pick(m,a=>a.target===p.bench[1]);assert.ok(p.bench[1].damage>0);
});
test('AI benches Shaymin for Kyurem, not for Phantom Dive alone',()=>{
 const p=player(luc([F,F]),{bench:[unit('MEG/76'),unit('MEG/75'),unit('MEG/74')],hand:['DRI/10']});
 const m=match(p,player(unit('SCR/58',['MEE/13',F])),'slowking');
 for(let i=0;i<10&&m.decision.prompt==='action'&&ai(m).kind!=='attack'&&!m.state.players[0].bench.some(u=>u?.stack.at(-1)==='DRI/10');i++)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'tempo'));
 assert.ok(m.state.players[0].bench.some(u=>u?.stack.at(-1)==='DRI/10'));
 const n=match(p,player(unit('TWM/130',['MEE/10','MEE/13'])),'dragapult-blaziken');
 assert.notEqual(ai(n).card,'DRI/10');
});
test('Secret Box pays three cards and selects all four trainer categories',()=>{
 const m=match(player(luc([F]),{hand:['TWM/163',F,F,F],deck:[F,'MEG/131','ASC/181','MEG/119','SSP/177',...Array(20).fill(F)]}));
 act(m,'play','TWM/163');for(let i=0;i<3;i++)pick(m,a=>a.card===F);
 for(const id of ['MEG/131','ASC/181','MEG/119','SSP/177'])pick(m,a=>a.card===id);
 assert.equal(m.decision.prompt,'publicReveal');
 assert.deepEqual([...m.decision.revealed].sort(),['MEG/131','ASC/181','MEG/119','SSP/177'].sort());m.dispatch(0);
 assert.equal(m.state.players[0].discard.filter(x=>x===F).length,3);
});
test('Wally heals and returns all attached energies',()=>{
 const u=luc([F,F]);u.damage=230;
 const m=match(player(u,{hand:['MEG/132']}));
 act(m,'play','MEG/132');if(m.decision.prompt==='heal')m.dispatch(0);
 assert.equal(m.state.players[0].active.damage,0);assert.deepEqual(m.state.players[0].active.energy,[]);assert.equal(m.state.players[0].hand.filter(x=>x===F).length,3);
});
test('Gravity Mountain and one Premium Power Pro give an exact Dragapult knockout',()=>{
 const m=match(player(luc([F,F]),{hand:['MEG/124','MEG/124','SSP/177'],prizes:[F,F]}),player(unit(['TWM/128','TWM/129','TWM/130'],['MEE/13','MEE/10'])),'dragapult-blaziken',{id:'SSP/177',owner:0});
 assert.equal(remainingHp(m.state,m.state.players[1].active),290);
 assert.equal(ai(m).card,'MEG/124');act(m,'play','MEG/124');
 assert.equal(ai(m).kind,'attack');assert.equal(ai(m).attackIndex,1);pick(m,a=>a.kind==='attack'&&a.attackIndex===1);
 while(m.decision?.prompt==='prize')m.dispatch(0);assert.equal(m.state.result.winner,0);
});
test('AI never spends Power Pro trying to damage Crustle with Lucario, charges Hariyama',()=>{
 const m=match(player(luc([F,F]),{bench:[unit(['MEG/72','MEG/73'],[F,F])],hand:['MEG/124'],discard:[F,F]}),player(unit(['DRI/11','DRI/12'],['POR/86','POR/86'])),'crustle');
 // The normal draw supplies a Fighting Energy: explicitly attach with the AI to the one-prize attacker.
 const option=ai(m);assert.equal(option.kind,'attach');assert.equal(option.target.stack.at(-1),'MEG/73');
 pick(m,a=>a.kind==='attach'&&a.target.stack.at(-1)==='MEG/73');
 assert.notEqual(ai(m).card,'MEG/124');
});
test('Aura Jab charges a benched Hariyama against Crustle with the required third Fighting Energy',()=>{
 const m=match(player(luc([F]),{bench:[unit(['MEG/72','MEG/73'],[F,F]),unit('MEG/76')],discard:[F,F,F]}),player(unit(['DRI/11','DRI/12'])),'crustle');
 pick(m,a=>a.kind==='attack'&&a.attackIndex===0);
 assert.equal(m.decision.prompt,'recoverEnergy');assert.equal(ai(m).card,F);m.dispatch(chooseMiniTcgAction(m.state,m.decision,'tempo'));
 assert.equal(m.decision.prompt,'accelerate');assert.equal(ai(m).target.stack.at(-1),'MEG/73');m.dispatch(chooseMiniTcgAction(m.state,m.decision,'tempo'));
 assert.equal(m.state.players[0].bench[0].energy.length,3);assert.equal(m.state.players[1].active.damage,0);
});
