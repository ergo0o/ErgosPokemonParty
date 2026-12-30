import test from 'node:test';import assert from 'node:assert/strict';
import {HISTORICAL_LISTS,HISTORICAL_GROUPS,validateHistoricalList,canLoadHistoricalList,historicalVariant,historicalPrintsRequiringReview} from '../site/src/bst-par-decks.js';import {resolveLostSelection,lostThreshold,burningDarkness,canPsychicEmbrace} from '../site/src/bst-par-mechanics.js';
test('23 supplied lists and one original, 19 groups, all 60 cards and locked',()=>{
assert.equal(HISTORICAL_LISTS.length,24);assert.equal(HISTORICAL_GROUPS.length,19);
assert.equal(HISTORICAL_LISTS.filter(d=>d.source.type==='user-supplied').length,23);assert.equal(HISTORICAL_LISTS.filter(d=>d.source.type==='original-deck').length,1);
assert.equal(new Set(HISTORICAL_LISTS.map(d=>d.id)).size,24);
for(const d of HISTORICAL_LISTS){assert.ok(validateHistoricalList(d),d.id);assert.equal(canLoadHistoricalList(d),false);assert.equal(d.cards.reduce((n,c)=>n+c.count,0),60);assert.equal(Object.hasOwn(d,'player'),false);assert.ok(d.cards.every(c=>c.cardId===c.set+'/'+c.number));}
assert.equal(HISTORICAL_LISTS.reduce((n,d)=>n+d.cards.reduce((s,c)=>s+c.count,0),0),1440);
});
test('Lost Box and Mew variants are independent and cannot resolve across groups',()=>{
assert.deepEqual(HISTORICAL_GROUPS.find(g=>g.id==='lost-box').variants.map(d=>d.id),['giratina-lost-zone','lost-box-roaring-moon-kyogre','lost-box-heavy-kyogre','lost-box-sablezard','lost-box-paradox']);
assert.deepEqual(HISTORICAL_GROUPS.find(g=>g.id==='mew-vmax').variants.map(d=>d.id),['mew-fusion-strike','mew-dte']);
assert.equal(historicalVariant('lost-box','mew-dte'),null);assert.equal(historicalVariant('__proto__','giratina-lost-zone'),null);assert.equal(historicalVariant('lost-box','lost-box-paradox').variant,'Paradox Toolbox');});
test('split print IDs retained and wrong totals or duplicate prints rejected',()=>{
const d=historicalVariant('charizard','charizard-pidgeot');assert.deepEqual(d.cards.filter(c=>c.name==='Charmander').map(c=>[c.count,c.cardId]),[[2,'PAF/7'],[1,'OBF/26'],[1,'PR-SV/47']]);assert.equal(validateHistoricalList({...d,cards:[]}),false);
assert.equal(validateHistoricalList({...d,cards:[...d.cards,{...d.cards[0]}]}),false);
assert.equal(validateHistoricalList({...d,counts:[17,36,7]}),false);
assert.equal(validateHistoricalList({...d,cards:d.cards.map((c,i)=>i===0?{...c,cardId:'WRONG'}:c)}),false);
assert.equal(HISTORICAL_LISTS.filter(d=>historicalPrintsRequiringReview(d).length).length,0);
});
test('lost selection preserves card conservation and rejects duplicates',()=>{assert.deepEqual(resolveLostSelection(['a','b','c','d','e','f'],[0,2,4],5,3),{hand:['a','c','e'],lost:['b','d'],deck:['f']});assert.throws(()=>resolveLostSelection(['a','b'],[0,0],2,2));assert.deepEqual(resolveLostSelection(['a'],[0],2,1),{hand:['a'],lost:[],deck:[]})});
test('historical threshold boundaries',()=>{for(const [effect,n] of [['cramorant',4],['mirageGate',7],['sableye',10],['starRequiem',10]]){assert.equal(lostThreshold(n-1,effect),false);assert.equal(lostThreshold(n,effect),true)}assert.equal(lostThreshold(99,'unknown'),false)});
test('Charizard scaling and Psychic Embrace cannot cause knockout',()=>{assert.equal(burningDarkness(0),180);assert.equal(burningDarkness(5),330);assert.equal(canPsychicEmbrace({type:'psychic',hp:100,damage:70}),true);assert.equal(canPsychicEmbrace({type:'psychic',hp:100,damage:80}),false);assert.equal(canPsychicEmbrace({type:'fire',hp:100,damage:0}),false)});


import {ancientBooster,futureBooster,crisisPunchAvailable,powerTabletBonus,doubleTurboDamage} from '../site/src/bst-par-mechanics.js';
test('historical booster tools only affect matching Pokemon and respect disabled tools',()=>{assert.deepEqual(ancientBooster({ancient:true}),{hpBonus:60,preventsSpecialConditions:true});assert.equal(ancientBooster({ancient:true,toolDisabled:true}).hpBonus,0);assert.equal(ancientBooster({}).preventsSpecialConditions,false);assert.deepEqual(futureBooster({future:true,targetActive:true,retreatCost:3}),{retreatCost:0,damageBonus:20});assert.equal(futureBooster({future:true,targetActive:false}).damageBonus,0);assert.equal(futureBooster({future:true,toolDisabled:true,retreatCost:3}).retreatCost,3)});
test('Crisis Punch requires exactly one remaining opponent prize',()=>{for(let n=0;n<=6;n++)assert.equal(crisisPunchAvailable(n),n===1)});
test('Power Tablet stacks and Double Turbo reduces attack damage without going negative',()=>{assert.equal(powerTabletBonus(4,true,true),120);assert.equal(powerTabletBonus(2,false,true),0);assert.equal(powerTabletBonus(2,true,false),0);assert.equal(doubleTurboDamage(210,2),170);assert.equal(doubleTurboDamage(10,1),0)});

