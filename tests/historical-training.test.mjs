import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORICAL_LISTS} from '../site/src/bst-par-decks.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
import {createMiniTcgMatch,field,historicalAbilityDisabled,damageAmount} from '../site/src/mini-tcg-match.js';
import {chooseMiniTcgAction} from '../site/src/mini-tcg-opponent.js';
import {acceptsFormat} from '../site/src/tcg-formats.js';
const id='giratina-lost-zone';
const decks=[id,id];
const newDecks=['lugia-colorless','lost-box-sablezard','arceus-armarouge','iron-valiant-entei'];
function seeded(n){return()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/2**32}
function counts(list){const out={};for(const c of list)out[c]=(out[c]??0)+1;return out;}
function owned(state,p){return [...p.hand,...p.deck,...p.prizes,...p.discard,...p.lostZone,...field(p).flatMap(u=>[...u.stack,...u.energy,...(u.tool?[u.tool]:[])]),...(state.stadium?.owner===p.index?[state.stadium.id]:[])];}
test('historical training uses exact 60-card lists and cannot enter online or modern format',()=>{
 assert.equal(HISTORICAL_LISTS.length,24);
 const list=HISTORICAL_LISTS.find(d=>d.id===id);
 const d=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(d.cards,Object.fromEntries(list.cards.map(c=>[c.cardId,c.count])));
 assert.throws(()=>createMiniTcgMatch(decks,{format:'standard'}));
 assert.throws(()=>createMiniTcgMatch(decks,{format:'standard',historical:true,online:true}));
 assert.equal(HISTORICAL_TRAINING_DECKS.length,24);
 for(const deck of HISTORICAL_TRAINING_DECKS){const original=HISTORICAL_LISTS.find(d=>d.id===deck.id);assert.deepEqual(deck.cards,Object.fromEntries(original.cards.map(c=>[c.cardId,c.count])));assert.equal(Object.values(deck.cards).reduce((a,b)=>a+b,0),60);}
 assert.throws(()=>createMiniTcgMatch(['giratina-lost-zone','not-a-deck'],{format:'standard',historical:true}));
 assert.ok(HISTORICAL_TRAINING_DECKS.some(x=>x.id==='mew-dte'));
 assert.equal(acceptsFormat('tcg','standard','BST-PAF'),false);
});
test('Giratina training AI completes 40 full seeded games with conserved cards and real prize counts',()=>{
 const tally={};
 for(let i=0;i<40;i++){
  const m=createMiniTcgMatch(decks,{format:'standard',historical:true,random:seeded(i+1),first:i%2});
  assert.equal(m.state.setup.prizeCount,6);
  let n=0;
  while(m.decision&&n++<1500){const d=m.decision;m.dispatch(chooseMiniTcgAction(m.state,d,'pro'));}
  assert.ok(m.state.result,'unfinished game '+i);assert.ok(n<1500);
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
  tally[m.state.result.reason]=(tally[m.state.result.reason]??0)+1;
 }
 assert.ok(tally.knockout>=10);
});
function prepared({active='LOR/130',hand=[],bench=['LOR/79'],energy=[],lost=0,stadium=null,discard=[],captureMotion=false}={}){
 const scenario={turn:4,stadium:stadium?{id:stadium,owner:1}:null,players:[
 {active:{stack:[active],energy},bench:bench.map(c=>({stack:[c]})),hand,discard,deck:['SVE/1','SVE/5','SVE/3','LOR/79','LOR/131','SVI/194','PAL/172','LOR/155'],prizes:Array(6).fill('SVE/1'),lostZone:Array(lost).fill('SVE/3')},
 {active:{stack:['LOR/130']},bench:[{stack:['LOR/79']}],hand:[],deck:Array(8).fill('SVE/5'),prizes:Array(6).fill('SVE/5')}]};
 return createMiniTcgMatch(['dragapult-hammers','dragapult-hammers'],{format:'standard',tutorialScenario:scenario,random:seeded(2),captureMotion});
}
function select(m,predicate){const n=m.decision.options.findIndex(predicate);assert.ok(n>=0,m.decision.prompt+' missing expected choice');m.dispatch(n);}
function drain(m,until='action'){for(let i=0;m.decision&&m.decision.prompt!==until&&i<50;i++)m.dispatch(0);}
test('Abyss Seeking moves exactly two of four to Lost Zone and two to hand',()=>{
 const m=prepared({energy:['SVE/1']});const p=m.state.players[0];const hand=p.hand.length,deck=p.deck.length;
 select(m,a=>a.kind==='attack'&&a.attackIndex===0);
 while(m.decision?.player===0&&m.decision.prompt==='searchHand')m.dispatch(0);
 assert.equal(p.lostZone.length,2);assert.equal(p.hand.length,hand+2);assert.equal(p.deck.length,deck-4);
});
test('Jet Energy switches the receiving benched Pokémon into Active once',()=>{
 const m=prepared({hand:['PAL/190']});const p=m.state.players[0],old=p.active,target=p.bench[0];
 select(m,a=>a.kind==='attach'&&a.card==='PAL/190'&&a.target===target);
 assert.equal(p.active,target);assert.equal(p.bench[0],old);assert.deepEqual(target.energy,['PAL/190']);assert.ok(!m.decision.options.some(a=>a.kind==='attach'));
});
test('Path to the Peak blocks Radiant Greninja but not Comfey',()=>{
 const m=prepared({active:'ASR/46',hand:['SVE/3'],stadium:'CRE/148'});assert.equal(historicalAbilityDisabled(m.state,m.state.players[0].active),true);
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='ASR/46'));
 const n=prepared({active:'LOR/79',stadium:'CRE/148'});assert.ok(n.decision.options.some(a=>a.kind==='ability'&&a.card==='LOR/79'));
});
test('Battle VIP Pass is only legal during the first personal turn; Mirage Gate needs seven Lost Zone cards',()=>{
 const m=prepared({hand:['FST/225','LOR/163'],lost:6});assert.ok(!m.decision.options.some(a=>a.kind==='play'&&['FST/225','LOR/163'].includes(a.card)));
 const n=prepared({hand:['LOR/163'],lost:7});assert.ok(n.decision.options.some(a=>a.kind==='play'&&a.card==='LOR/163'));
});

test('Mew VMAX Double Turbo exact list, 60 full mirror and Giratina matchups',()=>{
 const mew=HISTORICAL_TRAINING_DECKS.find(d=>d.id==='mew-dte');
 assert.deepEqual(mew.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===mew.id).cards.map(c=>[c.cardId,c.count])));
 for(const foe of ['mew-dte','giratina-lost-zone'])for(let i=0;i<30;i++){
  const m=createMiniTcgMatch([mew.id,foe],{format:'standard',historical:true,random:seeded(i+1),first:i%2});
  let n=0;while(m.decision&&n++<1500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result,'unfinished match '+foe+' '+i);
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
});
test('Forest Seal Stone usable despite Path to the Peak, consumes shared VSTAR Power',()=>{
 const m=prepared({active:'FST/113',hand:['SIT/156'],stadium:'CRE/148'}), p=m.state.players[0];
 select(m,a=>a.kind==='tool'&&a.card==='SIT/156'&&a.target===p.active);
 select(m,a=>a.kind==='ability'&&a.card==='SIT/156');
 drain(m);assert.equal(p.vstarUsed,true);
 assert.ok(!m.decision.options.some(a=>a.card==='SIT/156'&&a.kind==='ability'));
});
test('Fusion Strike Energy cannot be manually attached to a non-Fusion Pokémon',()=>{
 const m=prepared({active:'LOR/79',bench:['FST/113'],hand:['FST/244']});
 assert.ok(m.decision.options.some(a=>a.kind==='attach'&&a.card==='FST/244'&&a.target===m.state.players[0].bench[0]));
 assert.ok(!m.decision.options.some(a=>a.kind==='attach'&&a.card==='FST/244'&&a.target===m.state.players[0].active));
});
test('Choice Belt boosts attacks against Pokémon V and Double Turbo reduces attack damage',()=>{
 const m=prepared({active:'FST/113',energy:['FST/244','BRS/151'],hand:['PAL/176']});
 const p=m.state.players[0],q=m.state.players[1];select(m,a=>a.kind==='tool'&&a.card==='PAL/176'&&a.target===p.active);
 select(m,a=>a.kind==='attack'&&a.attackIndex===1);if(m.decision.prompt==='returnUnit')select(m,a=>a.kind==='pass');
 assert.equal(q.active.damage,80);
});
test('Lost Vacuum puts the payment and targeted stadium in the respective owners Lost Zones',()=>{
 const m=prepared({active:'FST/113',hand:['LOR/162','SVE/3'],stadium:'CRE/148'});
 select(m,a=>a.kind==='play'&&a.card==='LOR/162');select(m,a=>a.card==='SVE/3');select(m,a=>a.card==='CRE/148');
 assert.equal(m.state.stadium,null);assert.ok(m.state.players[0].lostZone.includes('SVE/3'));assert.ok(m.state.players[1].lostZone.includes('CRE/148'));
});

test('Mew Fusion Strike exact list and 60 full historical matchup games',()=>{
 const d=HISTORICAL_TRAINING_DECKS.find(d=>d.id==='mew-fusion-strike');
 assert.deepEqual(d.cards,Object.fromEntries(HISTORICAL_LISTS.find(l=>l.id===d.id).cards.map(c=>[c.cardId,c.count])));
 for(const foe of ['mew-fusion-strike','giratina-lost-zone','mew-dte'])for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([d.id,foe],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result,'unfinished '+foe+' '+i);
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
});
test('Hisuian Heavy Ball swaps a Basic Pokémon prize without changing prize count',()=>{
 const m=prepared({hand:['ASR/146']});const p=m.state.players[0];p.prizes[2]='FST/113';
 select(m,a=>a.kind==='play'&&a.card==='ASR/146');
 select(m,a=>a.card==='FST/113');
 assert.equal(p.prizes.length,6);assert.ok(p.prizes.includes('ASR/146'));assert.ok(p.hand.includes('FST/113'));assert.ok(!p.discard.includes('ASR/146'));
});
test('Technical Machine Devolution returns top evolution and discards tool after the turn',()=>{
 const m=prepared({active:'FST/113',energy:['FST/244'],hand:['PAR/177']});const p=m.state.players[0],q=m.state.players[1];
 q.active.stack.push('LOR/131');
 select(m,a=>a.kind==='tool'&&a.card==='PAR/177'&&a.target===p.active);
 select(m,a=>a.kind==='attack'&&a.card==='PAR/177');
 assert.deepEqual(q.active.stack,['LOR/130']);assert.ok(q.hand.includes('LOR/131'));assert.equal(p.active.tool,null);assert.ok(p.discard.includes('PAR/177'));
});

test('Double Turbo Energy reduces copied Block Slider damage even on the bench',()=>{
 const m=prepared({active:'FST/114',energy:['BRS/151']});const p=m.state.players[0],q=m.state.players[1];
 assert.equal(damageAmount(m.state,p.active,q.bench[0],120),100);
});
test('Lost City sends knocked-out evolution stacks to Lost Zone, not attached energy',()=>{
 const m=prepared({active:'LOR/131',energy:['SVE/1','SVE/5','SVE/3'],stadium:'LOR/161'});const q=m.state.players[1];
 q.active.stack.push('LOR/131');q.active.energy.push('SVE/5');
 select(m,a=>a.kind==='attack'&&a.attackIndex===0);
 while(m.decision&&m.decision.prompt==='discardAttached')m.dispatch(0);
 drain(m);
 assert.ok(q.lostZone.includes('LOR/130'));assert.ok(q.lostZone.includes('LOR/131'));assert.ok(q.discard.includes('SVE/5'));
});
test('Box of Disaster retaliates only when a full-HP Pokémon V is knocked out by attack damage',()=>{
 const m=prepared({active:'LOR/131',energy:['SVE/1','SVE/5','SVE/3']});const p=m.state.players[0],q=m.state.players[1];q.active.tool='LOR/154';
 select(m,a=>a.kind==='attack'&&a.attackIndex===0);
 while(m.decision&&m.decision.prompt==='discardAttached')m.dispatch(0);
 drain(m);
 assert.equal(p.active.damage,80);
});

test('Chien-Pao: 80 complete games across the four released decks conserve all cards',()=>{
 const id='chien-pao-baxcalibur',list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(list.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===id).cards.map(c=>[c.cardId,c.count])));
 let knockouts=0,energyAttacks=0;
 for(const foe of HISTORICAL_TRAINING_DECKS.filter(d=>!newDecks.includes(d.id)&&!d.id.startsWith('lost-box-')&&!['charizard-pidgeot','miraidon-flaaffy','roaring-moon','gardevoir'].includes(d.id)))for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe.id],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro');if(d.options[j]?.card==='PAL/61'&&d.options[j]?.kind==='attack')energyAttacks++;m.dispatch(j);}
  assert.ok(m.state.result,'unfinished '+foe.id+' '+i);
  knockouts+=Number(m.state.result.reason==='knockout');
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 assert.ok(knockouts>=20);assert.ok(energyAttacks>=40);
});
test('Super Cold repeatedly attaches Water without consuming the manual attachment',()=>{
 const m=prepared({active:'PAL/61',bench:['PAL/60'],hand:['SVE/3','SVE/3','SVE/5']});const p=m.state.players[0];
 for(let i=0;i<2;i++){select(m,a=>a.kind==='ability'&&a.card==='PAL/60');if(m.decision.prompt==='searchEnergyAttach')select(m,a=>a.card==='SVE/3');select(m,a=>a.target===p.active);}
 assert.deepEqual(p.active.energy,['SVE/3','SVE/3']);assert.equal(m.state.attached,false);
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='PAL/60'));
 select(m,a=>a.kind==='attach'&&a.card==='SVE/5'&&a.target===p.active);assert.equal(m.state.attached,true);
});
test('Hail Blade can discard Water from multiple Pokémon for 60 damage each',()=>{
 const m=prepared({active:'PAL/61',energy:['SVE/3','SVE/3'],bench:['PAL/60']});const [p,q]=m.state.players;p.bench[0].energy.push('SVE/3');
 select(m,a=>a.kind==='attack');select(m,a=>a.target===p.bench[0]);select(m,a=>a.target===p.active);
 if(m.decision.prompt==='discardAttached')m.dispatch(0);
 select(m,a=>a.kind==='pass');assert.equal(q.active.damage,120);assert.equal(p.discard.filter(x=>x==='SVE/3').length,2);
});
test('Superior Energy Retrieval cannot recover energy discarded to pay its own cost',()=>{
 const m=prepared({hand:['PAL/189','SVE/3','SVE/5'],discard:['SVE/1','SVE/1']});const p=m.state.players[0],prior=p.hand.filter(x=>x==='SVE/1').length;
 select(m,a=>a.kind==='play'&&a.card==='PAL/189');
 while(m.decision?.prompt==='discard')m.dispatch(0);
 while(m.decision?.prompt==='recover'){assert.ok(m.decision.options.every(a=>a.kind==='pass'||a.card==='SVE/1'));m.dispatch(0);}
 assert.equal(p.hand.filter(x=>x==='SVE/1').length,prior+2);assert.ok(p.discard.includes('SVE/3'));assert.ok(p.discard.includes('SVE/5'));
});
test('Cross Switcher consumes exactly two copies and switches both active Pokémon',()=>{
 const m=prepared({hand:['FST/230','FST/230']});const [p,q]=m.state.players,old=p.active,op=q.active;
 select(m,a=>a.kind==='play'&&a.card==='FST/230');
 drain(m);assert.notEqual(p.active,old);assert.notEqual(q.active,op);assert.equal(p.discard.filter(x=>x==='FST/230').length,2);
 const n=prepared({hand:['FST/230']});assert.ok(!n.decision.options.some(a=>a.kind==='play'&&a.card==='FST/230'));
});
test('PokéStop moves only items to hand and discards all other revealed cards',()=>{
 const m=prepared({stadium:'PGO/68'});const p=m.state.players[0];p.deck.splice(0,3,'SVI/191','SVE/3','PAL/61');
 select(m,a=>a.kind==='useStadium');drain(m);
 assert.ok(p.hand.includes('SVI/191'));assert.ok(p.discard.includes('SVE/3'));assert.ok(p.discard.includes('PAL/61'));
 assert.ok(!m.decision.options.some(a=>a.kind==='useStadium'));
});
test('Glurak / Tauboss exact list: 100 complete games against all five released decks',()=>{
 const id='charizard-pidgeot',list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(list.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===id).cards.map(c=>[c.cardId,c.count])));
 let attacks=0,knockouts=0;
 for(const foe of HISTORICAL_TRAINING_DECKS.filter(d=>!newDecks.includes(d.id)&&!d.id.startsWith('lost-box-')&&!['miraidon-flaaffy','roaring-moon','gardevoir'].includes(d.id)))for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe.id],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro');if(d.options[j]?.card==='OBF/125'&&d.options[j]?.kind==='attack')attacks++;m.dispatch(j);}
  assert.ok(m.state.result,'unfinished '+foe.id+' '+i);
  knockouts+=Number(m.state.result.reason==='knockout');
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 assert.ok(knockouts>=20);assert.ok(attacks>=40);
});
test('Quick Search is shared between both Pidgeot ex for the same turn',()=>{
 const m=prepared({active:'OBF/164',bench:['OBF/164']});const p=m.state.players[0];
 select(m,a=>a.kind==='ability'&&a.target===p.active);drain(m);
 assert.ok(!m.decision.options.some(a=>a.kind==='ability'&&a.card==='OBF/164'));
});
test('Burning Darkness scales with taken prizes',()=>{
 const m=prepared({active:'OBF/125',energy:['SVE/2','SVE/2']});const q=m.state.players[1];q.active.stack.push('LOR/131');q.prizes.splice(0,3);
 select(m,a=>a.kind==='attack');assert.equal(q.active.damage,270);
});
test('Instant Charge ends the turn after drawing three cards',()=>{
 const m=prepared({active:'LOR/58'});const p=m.state.players[0],len=p.hand.length;
 select(m,a=>a.kind==='ability'&&a.card==='LOR/58');assert.equal(p.hand.length,len+3);assert.equal(m.state.current,1);
});
test('Rare Candy evolves Charmander to Charizard ex and Infernal Reign accelerates up to three Fire Energy',()=>{
 const m=prepared({active:'PAF/7',hand:['SVI/191','OBF/125'],bench:['MEW/16']});const p=m.state.players[0];
 p.deck.splice(0,3,'SVE/2','SVE/2','SVE/2');
 select(m,a=>a.kind==='play'&&a.card==='SVI/191');if(m.decision.prompt!=='searchEnergyAttach')select(m,a=>a.card==='OBF/125');
 let n=0;while(m.decision?.prompt==='searchEnergyAttach'&&n++<3){select(m,a=>a.card==='SVE/2');select(m,a=>a.target===p.active);}
 assert.equal(p.active.stack.at(-1),'OBF/125');assert.deepEqual(p.active.energy,['SVE/2','SVE/2','SVE/2']);assert.equal(m.state.attached,false);
});
test('Manaphy protects the Bench until Canceling Cologne disables the active Manaphy',()=>{
 const m=prepared({active:'PAL/61',hand:['ASR/136']});const [p,q]=m.state.players;
 q.active.stack=['BRS/41'];assert.equal(damageAmount(m.state,p.active,q.bench[0],90),0);
 select(m,a=>a.kind==='play'&&a.card==='ASR/136');assert.equal(damageAmount(m.state,p.active,q.bench[0],90),90);
});
test('Miraidon: 120 complete games with all six historical decks',()=>{
 const id='miraidon-flaaffy',list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(list.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===id).cards.map(c=>[c.cardId,c.count])));
 let attacks=0,knockouts=0;
 for(const foe of HISTORICAL_TRAINING_DECKS.filter(d=>!newDecks.includes(d.id)&&!d.id.startsWith('lost-box-')&&!['roaring-moon','gardevoir'].includes(d.id)))for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe.id],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro');if(d.options[j]?.card==='SVI/81'&&d.options[j]?.kind==='attack')attacks++;m.dispatch(j);}
  assert.ok(m.state.result,'unfinished '+foe.id+' '+i);
  knockouts+=Number(m.state.result.reason==='knockout');
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 assert.ok(knockouts>=30);assert.ok(attacks>=40);
});
test('Electric Generator only attaches Lightning Energy to benched Lightning Pokémon',()=>{
 const m=prepared({active:'SVI/81',hand:['SVI/170'],bench:['BRS/48','LOR/79']});const p=m.state.players[0];p.deck.splice(0,5,'SVE/4','SVE/4','SVE/3','PAL/172','SVE/5');
 select(m,a=>a.kind==='play'&&a.card==='SVI/170');
 for(let i=0;i<2;i++){select(m,a=>a.card==='SVE/4');if(m.decision.prompt==='accelerate'){assert.ok(m.decision.options.every(a=>a.target===p.bench[0]));m.dispatch(0);}}
 assert.deepEqual(p.bench[0].energy,['SVE/4','SVE/4']);assert.equal(p.active.energy.length,0);
});
test('Iron Hands takes an additional prize only on attack-damage knockout',()=>{
 const m=prepared({active:'PAR/70',energy:['SVE/4','SVE/4','SVE/4','SVE/4']});const [p,q]=m.state.players;q.active.damage=180;
 select(m,a=>a.kind==='attack'&&a.attackIndex===1);drain(m);assert.equal(p.prizes.length,3);
});
test('Roaring Moon: 140 complete games across all seven released decks',()=>{
 const id='roaring-moon',list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(list.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===id).cards.map(c=>[c.cardId,c.count])));
 let attacks=0,knockouts=0;
 for(const foe of HISTORICAL_TRAINING_DECKS.filter(d=>!newDecks.includes(d.id)&&!d.id.startsWith('lost-box-')&&d.id!=='gardevoir'))for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe.id],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro');if(d.options[j]?.card==='PAR/124'&&d.options[j]?.kind==='attack')attacks++;m.dispatch(j);}
  assert.ok(m.state.result,'unfinished '+foe.id+' '+i);
  knockouts+=Number(m.state.result.reason==='knockout');
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 assert.ok(knockouts>=35);assert.ok(attacks>=40);
});
test('Frenzied Gouging knocks out the target and applies 200 recoil; capsule adds 60 HP',()=>{
 const m=prepared({active:'PAR/124',energy:['SVE/7','SVE/7','SVE/7'],hand:['TEF/140']});const [p,q]=m.state.players,old=q.active;
 select(m,a=>a.kind==='tool'&&a.target===p.active);select(m,a=>a.kind==='attack'&&a.attackIndex===0);drain(m);
 assert.equal(p.active.damage,200);assert.notEqual(q.active,old);assert.equal(p.prizes.length,4);
});
test('Sada attaches energy from discard to two different Ancient Pokémon and draws three',()=>{
 const m=prepared({active:'PAR/124',bench:['PAR/124'],hand:['PAR/170'],discard:['SVE/7','SVE/7']});const p=m.state.players[0],hand=p.hand.length;
 select(m,a=>a.kind==='play'&&a.card==='PAR/170');select(m,a=>a.target===p.active);select(m,a=>a.target===p.bench[0]);drain(m);
 assert.deepEqual(p.active.energy,['SVE/7']);assert.deepEqual(p.bench[0].energy,['SVE/7']);assert.equal(p.hand.length,hand+2);
});
test('Gardevoir: 160 complete games across all eight released historical decks',()=>{
 const id='gardevoir',list=HISTORICAL_TRAINING_DECKS.find(d=>d.id===id);
 assert.deepEqual(list.cards,Object.fromEntries(HISTORICAL_LISTS.find(d=>d.id===id).cards.map(c=>[c.cardId,c.count])));
 let attacks=0,knockouts=0,embraces=0;
 for(const foe of HISTORICAL_TRAINING_DECKS.filter(d=>!newDecks.includes(d.id)&&!d.id.startsWith('lost-box-')))for(let i=0;i<20;i++){
  const m=createMiniTcgMatch([id,foe.id],{format:'standard',historical:true,random:seeded(i+1),first:i%2});let n=0;
  while(m.decision&&n++<1500){const d=m.decision,j=chooseMiniTcgAction(m.state,d,'pro');if(d.options[j]?.kind==='attack'&&['SVI/86','CRE/61','CEL/16','PAR/86'].includes(d.options[j].card))attacks++;if(d.options[j]?.card==='SVI/86'&&d.options[j]?.kind==='ability')embraces++;m.dispatch(j);}
  assert.ok(m.state.result,'unfinished '+foe.id+' '+i);
  knockouts+=Number(m.state.result.reason==='knockout');
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
 assert.ok(knockouts>=40);assert.ok(attacks>=50);assert.ok(embraces>=30);
});
test('Psychic Embrace repeats but never knocks out its own target and adds 20 damage',()=>{
 const m=prepared({active:'SVI/86',bench:['ASR/60'],discard:['SVE/5','SVE/5','SVE/5','SVE/5']});const p=m.state.players[0],b=p.bench[0];
 for(let i=0;i<3;i++){select(m,a=>a.kind==='ability'&&a.card==='SVI/86');select(m,a=>a.target===b);drain(m);}
 assert.equal(b.damage,60);assert.equal(b.energy.length,3);
 select(m,a=>a.kind==='ability'&&a.card==='SVI/86');assert.ok(p.active.energy.includes('SVE/5'));assert.equal(b.damage,60);
});
test('Flower Selecting and Colress emit exact animated deck-to-hand and Lost Zone routes',()=>{
 const m=prepared({active:'LOR/79',hand:['LOR/155'],captureMotion:true});m.takeMotion();
 select(m,a=>a.kind==='ability'&&a.card==='LOR/79');const first=m.takeMotion();
 assert.deepEqual(first.filter(e=>e.kind==='lostPeek').map(e=>e.count),[2]);
 const chosen=m.decision.options[0].card;m.dispatch(0);
 const routes=m.takeMotion().filter(e=>e.kind==='lostRoute');assert.deepEqual(routes.map(e=>e.destination),['hand','lostZone']);
 assert.deepEqual(routes[0].cards,[chosen]);assert.equal(routes[1].cards.length,1);
 select(m,a=>a.kind==='play'&&a.card==='LOR/155');const events=m.takeMotion();
 assert.deepEqual(events.filter(e=>e.kind==='lostPeek').map(e=>e.count),[5]);
 for(let i=0;i<3;i++){assert.equal(m.decision.prompt,'searchHand');m.dispatch(0);events.push(...m.takeMotion());}
 assert.equal(events.filter(e=>e.kind==='lostRoute'&&e.destination==='hand').flatMap(e=>e.cards).length,3);
 assert.equal(events.filter(e=>e.kind==='lostRoute'&&e.destination==='lostZone').flatMap(e=>e.cards).length,2);
});

test('Aqua Storm discards five cards and damages two distinct opposing benches, not the active',()=>{
 const m=prepared({active:'CEL/3',energy:['SVE/3','SVE/3','SVE/5']});const [p,q]=m.state.players;
 const original=q.active;const second={...q.bench[0],id:999,stack:['LOR/130'],energy:[]};q.bench[1]=second;q.bench[0].stack=['LOR/130'];
 p.deck.splice(0,5,'SVE/3','SVE/5','LOR/79','LOR/155','LOR/130');const before=p.deck.length;
 select(m,a=>a.kind==='attack'&&a.attackIndex===0);select(m,a=>a.target===q.bench[0]);select(m,a=>a.target===second);
 assert.equal(original.damage,0);assert.equal(q.bench[0].damage,100);assert.equal(second.damage,100);assert.equal(p.deck.length,before-5);
});
test('Dragon Gale deals 250 and damages its own bench even with Manaphy',()=>{
 const m=prepared({active:'PR-SW/154',energy:['SVE/3','SVE/3','SVE/4'],bench:['BRS/41','LOR/79']});const [p,q]=m.state.players;const old=q.active;
 select(m,a=>a.kind==='attack'&&a.attackIndex===1);assert.equal(old.damage,250);assert.equal(p.bench[0].damage,20);assert.equal(p.bench[1].damage,20);
});
test('Raihan is unavailable before a knockout; after a knockout it attaches and searches',()=>{
 const m=prepared({hand:['EVS/152'],discard:['SVE/5']});
 assert.ok(!m.decision.options.some(a=>a.card==='EVS/152'));
 // Recalculate legal actions by attaching a different card in a fresh scenario.
 const z=prepared({hand:['EVS/152','SVE/3'],discard:['SVE/5']});const u=z.state.players[0];u.lastOpponentTurnKnockout=z.state.turn-1;
 select(z,a=>a.kind==='attach'&&a.target===u.active);select(z,a=>a.kind==='play'&&a.card==='EVS/152');select(z,a=>a.target===u.active);select(z,a=>a.card==='LOR/79');assert.ok(u.active.energy.includes('SVE/5'));assert.ok(u.hand.includes('LOR/79'));
});
test('Three new Lost Box decks complete 120 seeded matches with exact card conservation',()=>{
 const variants=['lost-box-roaring-moon-kyogre','lost-box-heavy-kyogre','lost-box-paradox'];
 for(const id of variants)for(const foe of [...variants,'mew-dte'])for(let i=0;i<10;i++){
  const m=createMiniTcgMatch([id,foe],{format:'standard',historical:true,random:seeded(i+1),first:i%2});
  let n=0;while(m.decision&&n++<1500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result, id+' / '+foe+' unfinished '+i);
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
});

test('Lugia Summoning Star puts two Archeops directly onto the bench and consumes VSTAR Power',()=>{
 const m=prepared({active:'SIT/139',discard:['SIT/147','SIT/147','SIT/138']});const p=m.state.players[0];
 select(m,a=>a.kind==='ability'&&a.card==='SIT/139');
 select(m,a=>a.card==='SIT/147');select(m,a=>a.card==='SIT/147');
 assert.equal(p.vstarUsed,true);assert.equal(field(p).filter(v=>v.stack[0]==='SIT/147').length,2);
 assert.ok(p.discard.includes('SIT/138'));assert.ok(!m.decision.options.some(a=>a.card==='SIT/139'&&a.kind==='ability'));
});
test('Primal Turbo attaches two special energies to the chosen single target without switching',()=>{
 const m=prepared({active:'SIT/139',bench:['SIT/147','PAR/70'],hand:['SVE/3']});const p=m.state.players[0];const target=p.bench[1];p.deck.push('PAL/190','BRS/151');
 select(m,a=>a.kind==='attach'&&a.target===p.active);
 select(m,a=>a.card==='SIT/147'&&a.kind==='ability');select(m,a=>a.target===target);select(m,a=>a.card==='PAL/190');select(m,a=>a.card==='BRS/151');
 assert.deepEqual(target.energy,['PAL/190','BRS/151']);assert.equal(p.active.stack.at(-1),'SIT/139');
 assert.ok(!m.decision.options.some(a=>a.card==='SIT/147'&&a.kind==='ability'));
});
test('Iron Valiant Tachyon Bits triggers from bench movement once per turn and places two counters',()=>{
 const m=prepared({active:'BRS/22',bench:['PAR/89'],hand:['SVI/194','SVI/194','SVI/194']});const [p,q]=m.state.players;
 select(m,a=>a.kind==='play'&&a.card==='SVI/194');assert.equal(m.decision.prompt,'tachyon');select(m,a=>a.target===q.active);assert.equal(q.active.damage,20);
 select(m,a=>a.kind==='play'&&a.card==='SVI/194');select(m,a=>a.kind==='play'&&a.card==='SVI/194');
 assert.equal(m.decision.prompt,'action');assert.equal(q.active.damage,20);
});
test('Armarouge transfers Fire from bench to active repeatedly without consuming manual attachment',()=>{
 const m=prepared({active:'BRS/123',bench:['SVI/41','BRS/122'],hand:['SVE/2']});const p=m.state.players[0];p.bench[1].energy.push('SVE/2','SVE/2');
 select(m,a=>a.kind==='attach'&&a.target===p.active);
 select(m,a=>a.kind==='ability'&&a.card==='SVI/41');m.dispatch(0);select(m,a=>a.kind==='ability'&&a.card==='SVI/41');
 assert.equal(p.active.energy.length,3);assert.equal(p.bench[1].energy.length,0);
});
test('Crisis Punch is available only for one remaining opponent prize and correctly discards tool',()=>{
 const m=prepared({active:'LOR/79',energy:['SVE/5','BRS/151'],hand:['PAF/90']});const [p,q]=m.state.players;
 q.prizes.splice(1);select(m,a=>a.kind==='tool');assert.ok(m.decision.options.some(a=>a.card==='PAF/90'&&a.kind==='attack'));
 select(m,a=>a.card==='PAF/90'&&a.kind==='attack');drain(m);assert.ok(p.discard.includes('PAF/90'));
});
test('Four new historical decks complete 160 seeded matches with exact card conservation',()=>{
 for(const id of newDecks)for(const foe of newDecks)for(let i=0;i<10;i++){
  const m=createMiniTcgMatch([id,foe],{format:'standard',historical:true,random:seeded(i+1),first:i%2});
  let n=0;while(m.decision&&n++<1500)m.dispatch(chooseMiniTcgAction(m.state,m.decision,'pro'));
  assert.ok(m.state.result, id+' / '+foe+' unfinished '+i);
  for(const p of m.state.players)assert.deepEqual(counts(owned(m.state,p)),HISTORICAL_TRAINING_DECKS.find(d=>d.id===p.deckId).cards);
 }
});

