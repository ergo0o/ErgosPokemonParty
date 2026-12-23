import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORICAL_ENGINE_CARDS} from '../site/src/bst-paf-engine-cards.js';
import {HISTORICAL_LISTS} from '../site/src/bst-par-decks.js';
import {displayCards,displayCardOf,displayActionAttack,displayTerm,displayDeckName,historicalGermanLabels} from '../site/src/card-display-de.js';
test('all historical card IDs have independent German labels and unchanged rule mechanics',()=>{
 assert.equal(Object.keys(historicalGermanLabels).length,220);
 assert.deepEqual(Object.keys(historicalGermanLabels).sort(),Object.keys(HISTORICAL_ENGINE_CARDS).sort());
 for(const [id,original] of Object.entries(HISTORICAL_ENGINE_CARDS)){
  const translated=displayCards[id];
  assert.ok(translated.name);assert.notEqual(translated,original);
  assert.equal(translated.rule,original.rule);assert.equal(translated.image,original.image);
  assert.equal(translated.attacks?.length,original.attacks?.length);
  for(const [i,attack] of (original.attacks??[]).entries()){
   assert.ok(translated.attacks[i].name,id);
   assert.deepEqual({...translated.attacks[i],name:attack.name},attack);
  }
  if(original.ability)assert.ok(translated.ability,id);
  assert.equal(translated.species,original.species);
 }
 for(const deck of HISTORICAL_LISTS){assert.ok(displayDeckName(deck));for(const c of deck.cards)assert.ok(displayCards[c.cardId]?.name,c.cardId);}
});
test('German names and copied attack labels do not mutate engine decision objects',()=>{
 const fang=HISTORICAL_ENGINE_CARDS['ASR/50'];
 assert.equal(fang.name,'Luxray V');assert.equal(fang.attacks[0].name,'Fang Snipe');
 assert.equal(displayCardOf({stack:['ASR/50']}).name,'Luxtra V');
 const action={card:'FST/114',copyCard:'ASR/50',attack:fang.attacks[0]};
 assert.equal(displayActionAttack(action),'Rasanter Reißzahn');
 assert.equal(action.attack.name,'Fang Snipe');
 assert.equal(displayCards['PAL/60'].ability,'Unfassbare Kälte');
 assert.equal(displayCards['SIT/156'].ability,'Sternenalchemie');
 assert.equal(displayCards['LOR/164'].name,'Banditenschwestern');
 assert.equal(displayCards['LOR/162'].name,'Nirgendwo-Sauger');
 assert.equal(displayTerm('Phantom Transformation'),'Phantom-Transformation');
 assert.equal(displayCards['PAL/189'].rule,'Superior Energy Retrieval');
});
