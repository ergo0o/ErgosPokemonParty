import test from 'node:test';
import assert from 'node:assert/strict';
import {HISTORICAL_LISTS} from '../site/src/bst-par-decks.js';
import {HISTORICAL_TRAINING_DECKS} from '../site/src/historical-training.js';
import {HISTORICAL_GUIDES,historicalDeckContent} from '../site/src/historical-deck-library.js';
import {displayCards} from '../site/src/card-display-de.js';
test('every one of the 24 playable historical lists has a complete individual guide and visual 60-card list',()=>{
 assert.equal(HISTORICAL_LISTS.length,24);
 assert.equal(HISTORICAL_LISTS.filter(d=>d.source.type==='user-supplied').length,23);
 assert.deepEqual(Object.keys(HISTORICAL_GUIDES['crimson-mind'].roles).sort(),HISTORICAL_LISTS.find(d=>d.id==='crimson-mind').cards.map(c=>c.cardId).sort());
 assert.deepEqual(Object.keys(HISTORICAL_GUIDES).sort(),HISTORICAL_LISTS.map(d=>d.id).sort());
 for(const deck of HISTORICAL_LISTS){
  const g=HISTORICAL_GUIDES[deck.id];
  assert.ok(deck.cards.some(c=>c.cardId===g.lead),deck.id+' lead belongs to deck');
  for(const key of ['opening','plan','risk'])assert.ok(g[key].length>=50,deck.id+' '+key);
  assert.ok(Object.keys(g.matchups).length>=2,deck.id);
  for(const id of Object.keys(g.matchups))assert.ok(id!==deck.id&&HISTORICAL_LISTS.some(d=>d.id===id),deck.id+' matchup '+id);
  const html=historicalDeckContent(deck);
  const rows=[...html.matchAll(/data-historical-card="([^"]+)" data-quantity="(\d+)"/g)].map(([,id,n])=>[id,Number(n)]);
  assert.deepEqual(Object.fromEntries(rows),HISTORICAL_TRAINING_DECKS.find(d=>d.id===deck.id).cards,deck.id+' original print quantities');
  assert.equal(rows.reduce((n,[,qty])=>n+qty,0),60);
  assert.equal(rows.length,deck.cards.length);
  for(const [id] of rows){assert.ok(displayCards[id]?.image,deck.id+' '+id+' German artwork');assert.ok(html.includes(displayCards[id].image));}
  for(const key of ['Spielaufbau','Spielplan','Darauf achten','Gegnerische Decks','Pokémon ('+deck.counts[0]+')','Trainerkarten ('+deck.counts[1]+')','Energien ('+deck.counts[2]+')'])assert.ok(html.includes(key),deck.id+' '+key);
 }
});
