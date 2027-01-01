import test from 'node:test';
import assert from 'node:assert/strict';
import {createMiniTcgMatch,missingEnergy,damageAmount} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {attacks} from '../site/src/mini-tcg-match-effects.js';
import {applyMiniTurnEffect} from '../site/src/mini-tcg-turn-effects.js';
const unit=(id,energy=[],extra={})=>({stack:Array.isArray(id)?id:[id],energy,...extra});
const player=(active,extra={})=>({active,bench:[],hand:[],discard:[],deck:Array(30).fill('MEE/13'),prizes:Array(6).fill('MEE/13'),...extra});
const match=(p,q,turn=4,stadium=null,ids=['tera-box','dragapult-hammers'])=>createMiniTcgMatch(ids,{format:'standard',captureMotion:true,random:()=>.1,tutorialScenario:{turn,players:[p,q],...(stadium?{stadium}:{})}});
const pick=(g,fn)=>{const i=g.decision.options.findIndex(fn);assert.ok(i>=0,g.decision.prompt);g.dispatch(i);};
const act=(g,kind,card,index)=>pick(g,a=>a.kind===kind&&a.card===card&&(index===undefined||a.attackIndex===index));
const ai=g=>g.decision.options[chooseMiniTcgAction(g.state,g.decision,'pro')];
const settle=g=>{for(let i=0;i<30&&g.decision&&g.decision.prompt!=='action';i++)g.dispatch(0);};
test('Crystal can pay any one missing typed energy only on a Tera and not under Jamming Tower',()=>{
 const g=match(player(unit('SSP/57',['MEE/12','MEE/16'],{tool:'SCR/142'})),player(unit('MEG/104')));
 const u=g.state.players[0].active;assert.equal(missingEnergy(u,'GLM',g.state),0);
 assert.equal(missingEnergy({...u,stack:['JTG/56']},'GLM',g.state),1);
 g.state.stadium={id:'TWM/153',owner:1};assert.equal(missingEnergy(u,'GLM',g.state),1);
});
test('AI attaches Crystal to unlock Pikachu and discards only three available energy cards',()=>{
 const g=match(player(unit('SSP/57',['MEE/12','MEE/16']),{hand:['SCR/142']}),player(unit('MEG/104'),{bench:[unit('SCR/114')]}));
 assert.equal(ai(g).card,'SCR/142');act(g,'tool','SCR/142');act(g,'attack','SSP/57');
 settle(g);assert.equal(g.state.players[0].active.energy.length,0);assert.equal(g.state.players[0].prizes.length,3);
});
test('Pikachu full HP survives direct lethal damage, but not at 10 HP or under ability suppression',()=>{
 const g=match(player(unit('TWM/141')),player(unit('SSP/57')));const [p,q]=g.state.players;
 assert.equal(damageAmount(g.state,p.active,q.active,240),190);
 q.active.damage=190;assert.equal(damageAmount(g.state,p.active,q.active,240),240);
 q.active.damage=0;q.active.cologneTurn=g.state.turn;assert.equal(damageAmount(g.state,p.active,q.active,240),240);
});
test('Ursaluna cost reduction follows opponent prizes and Watchtower',()=>{
 const g=match(player(unit('TWM/141',['MEE/13'])),player(unit('MEG/104'),{prizes:['MEE/13','MEE/13']}));
 const u=g.state.players[0].active;assert.equal(missingEnergy(u,'CCCCC',g.state),0);
 g.state.stadium={id:'DRI/180',owner:1};assert.equal(missingEnergy(u,'CCCCC',g.state),4);
});
test('Terapagos scales with bench and Crown Opal only blocks damage from non-colorless Basic Pokémon',()=>{
 const g=match(player(unit('SCR/128',['MEE/9','MEE/11','MEE/12']),{bench:[unit('SCR/114'),unit('TWM/25')]}),player(unit('MEG/104')));
 const [p,q]=g.state.players;act(g,'attack','SCR/128',0);assert.equal(q.active.damage,60);
 applyMiniTurnEffect(p.active,'crownOpal',g.state.turn);
 assert.equal(damageAmount(g.state,{...q.active,stack:['TWM/25']},p.active,300),0);
 assert.equal(damageAmount(g.state,q.active,p.active,200),200);
 assert.equal(damageAmount(g.state,{...q.active,stack:['ASC/160']},p.active,200),200);
});
test('Legacy Energy reduces an attack-damage knockout only once and does not prevent the knockout',()=>{
 const g=match(player(unit('TWM/141',['MEE/13']),{prizes:['MEE/13','MEE/13','MEE/13','MEE/13','MEE/13']}),player(unit('PBL/39',['TWM/167']),{prizes:['MEE/13'],bench:[unit('PBL/33')]}));
 assert.equal(missingEnergy(g.state.players[1].active,'P',g.state),0);
 act(g,'attack','TWM/141');settle(g);
 assert.equal(g.state.players[0].prizes.length,5);assert.ok(g.state.players[1].discard.includes('TWM/167'));assert.ok(g.state.players[1].legacyEnergyUsed);
});
test('AI benches Clefairy to enable 340 Moruda damage against Dragapult',()=>{
 const g=match(player(unit('PBL/39',['MEE/13']),{hand:['JTG/56'],discard:['PBL/5','PBL/5','PBL/33','PBL/34']}),player(unit(['ASC/158','ASC/159','ASC/160'])),4,null,['ghost-arsenal','dragapult-hammers']);
 assert.equal(ai(g).card,'JTG/56');act(g,'bench','JTG/56');assert.equal(damageAmount(g.state,g.state.players[0].active,g.state.players[1].active,170),340);assert.equal(ai(g).kind,'attack');
});
test('Terapagos cannot use its first attack on the first turn when going second',()=>{
 const g=match(player(unit('SCR/128',['MEE/9','MEE/11'])),player(unit('SCR/114')),1);
 assert.ok(!g.decision.options.some(a=>a.kind==='attack'&&a.card==='SCR/128'&&a.attackIndex===0));
});
test('Legacy Energy does not reduce prizes for knockout by placed damage counters',()=>{
 const g=match(player(unit(['PBL/5','PBL/6'],['MEE/13']),{discard:['PBL/5','PBL/5','PBL/33','PBL/33','PBL/34','PBL/34']}),player(unit('PBL/39',['TWM/167'],{damage:100}),{bench:[unit('PBL/33')]}));
 act(g,'attack','PBL/6');settle(g);
 assert.equal(g.state.players[0].prizes.length,5);assert.ok(!g.state.players[1].legacyEnergyUsed);
});

function pumpSetup(energies,tool='SCR/142',stadium=null,extra={}){
 return match(player(unit('TWM/64',energies,{tool}),extra),player(unit('MEG/104'),{bench:[unit('MEG/104'),unit('SCR/114')]}),4,stadium);
}
function pumpAttack(g,{bench,confirm=true}={}){
 act(g,'attack','TWM/64',1);
 assert.equal(g.decision.prompt,'pumpBonus');
 pick(g,a=>a.kind===(confirm?'confirm':'pass'));
 if(!confirm)return;
 for(let i=0;i<5&&g.decision?.prompt==='returnEnergy';i++)g.dispatch(0);
 if(g.decision?.prompt==='snipe')pick(g,a=>a.target===bench);
}
test('Torrential Pump with Sparkling Crystal and two basic Energy deals 100 + 120 and shuffles both back',()=>{
 const g=pumpSetup(['MEE/11','MEE/9']),[p,q]=g.state.players,attacker=p.active,bench=q.bench[0],size=p.deck.length;
 pumpAttack(g,{bench});
 assert.equal(q.active.damage,100);assert.equal(bench.damage,120);
 assert.deepEqual(attacker.energy,[]);assert.equal(p.deck.length,size+2);
 assert.ok(p.deck.includes('MEE/11'));assert.ok(p.deck.includes('MEE/9'));assert.equal(attacker.tool,'SCR/142');
});
test('Torrential Pump remains optional, and does not unlock two-Energy attacks without an active Crystal',()=>{
 const g=pumpSetup(['MEE/11','MEE/9']),[p,q]=g.state.players,bench=q.bench[0];
 pumpAttack(g,{confirm:false});
 assert.equal(q.active.damage,100);assert.equal(bench.damage,0);assert.deepEqual(p.active.energy,['MEE/11','MEE/9']);
 for(const h of [pumpSetup(['MEE/11','MEE/9'],null),pumpSetup(['MEE/11','MEE/9'],'SCR/142',{id:'TWM/153',owner:1})])
  assert.ok(!h.decision.options.some(a=>a.kind==='attack'&&a.card==='TWM/64'&&a.attackIndex===1));
});
test('Torrential Pump without Crystal shuffles exactly three of four basic Energy',()=>{
 const g=pumpSetup(['MEE/11','MEE/9','MEE/13','MEE/16'],null),[p,q]=g.state.players,size=p.deck.length,bench=q.bench[0];
 pumpAttack(g,{bench});assert.equal(q.active.damage,100);assert.equal(bench.damage,120);
 assert.equal(p.active.energy.length,1);assert.equal(p.deck.length,size+3);
});
test('Official Stellar Crown FAQ: Crystal plus one DTE deals 80 + 100 and shuffles back one card',()=>{
 const g=pumpSetup(['BRS/151']),[p,q]=g.state.players,size=p.deck.length,bench=q.bench[0];
 pumpAttack(g,{bench});assert.equal(q.active.damage,80);assert.equal(bench.damage,100);
 assert.deepEqual(p.active.energy,[]);assert.equal(p.deck.length,size+1);assert.ok(p.deck.includes('BRS/151'));
});
test('A doubled Energy plus one basic counts as three Energy for Torrential Pump',()=>{
 const g=pumpSetup(['BRS/151','MEE/11','MEE/9'],null),[p,q]=g.state.players,size=p.deck.length,bench=q.bench[0];
 pumpAttack(g,{bench});assert.equal(q.active.damage,80);assert.equal(bench.damage,100);
 assert.equal(p.active.energy.length,1);assert.equal(p.deck.length,size+2);assert.ok(p.deck.includes('BRS/151'));
});
test('Tera Box AI chooses the winning two-Energy Torrential Pump and unprotected bench target',()=>{
 const g=match(player(unit('TWM/64',['MEE/11','MEE/9'],{tool:'SCR/142'}),{prizes:['MEE/13']}),player(unit('MEG/104'),{bench:[unit('SSP/57'),unit('SCR/114')]}));
 const a=ai(g);assert.equal(a.kind,'attack');assert.equal(a.attackIndex,1);g.dispatch(g.decision.options.indexOf(a));
 assert.equal(ai(g).kind,'confirm');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 while(g.decision?.prompt==='returnEnergy')g.dispatch(0);
 assert.equal(g.decision.prompt,'snipe');assert.equal(ai(g).target.stack.at(-1),'SCR/114');g.dispatch(chooseMiniTcgAction(g.state,g.decision,'pro'));
 settle(g);assert.equal(g.state.result?.winner,0);
});

test('A copied Torrential Pump with no attached Energy cannot trigger the extra damage',()=>{
 const hits=[],r={deal:(a,t,n)=>hits.push(n),energyCount:()=>0,choose:()=>assert.fail('No bonus with zero Energy')};
 const it=attacks['TWM/64'][1](r,unit('TWM/64'),unit('MEG/104'),100);
 assert.equal(it.next().done,true);assert.deepEqual(hits,[100]);
});
