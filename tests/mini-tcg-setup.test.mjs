import assert from 'node:assert/strict';
import test from 'node:test';
import { deckFitsFormat, isPlayableFormat } from '../lib/multiplayer-formats.js';
import {
  MINI_TCG_SETUP, MINI_TCG_TEST_DECKS, dealMiniTcgOpeningHand, chooseMiniTcgStarter
} from '../lib/mini-tcg-setup.js';

test('both trial decks contain 30 cards with the same composition', () => {
  const { cards } = globalThis.MESEngine;
  assert.deepEqual(Object.keys(MINI_TCG_TEST_DECKS), ['glumanda','schiggy']);
  assert.equal(isPlayableFormat('tcg','mini'), true);
  for (const { cardIds, energyCardId } of Object.values(MINI_TCG_TEST_DECKS)) {
    const pokemon = cardIds.filter(id => cards[id]?.kind === 'pokemon');
    const basic = pokemon.filter(id => cards[id].from === null);
    assert.equal(deckFitsFormat('tcg','mini',cardIds), true);
    assert.equal(pokemon.length, 16);
    assert.equal(basic.length, 10);
    assert.equal(cardIds.filter(id => id === energyCardId).length, 10);
    assert.equal(cardIds.filter(id => cards[id]?.kind === 'item').length, 4);
    assert(pokemon.every(id => !cards[id].from || pokemon.includes(cards[id].from)));
  }
});

test('deals four cards and lets the player choose any eligible basic Pokémon', () => {
  for (const id of Object.keys(MINI_TCG_TEST_DECKS)) {
    let swaps = 0;
    const opening = dealMiniTcgOpeningHand(id, () => swaps++ === 25 ? 0.7 : 0.999);
    assert.equal(opening.hand.length, MINI_TCG_SETUP.openingHandSize);
    assert.equal(opening.deck.length, 26);
    assert.equal(opening.starterChoices.length, 3);
    const [first, second] = opening.starterChoices;
    assert.equal(opening.hand.find(card => card.id === first).cardId,
      opening.hand.find(card => card.id === second).cardId);
    const evolution = opening.hand.find(card => !opening.starterChoices.includes(card.id));
    assert.equal(chooseMiniTcgStarter(opening,evolution.id),null);
    const result = chooseMiniTcgStarter(opening,second);
    assert.equal(result.active.id,second);
    assert.equal(result.hand.length,3);
    assert.equal(result.deck.length,23);
    assert.equal(result.prizes.length,3);
    assert.deepEqual(result.bench,[null,null,null]);
    assert.deepEqual(result.discard,[]);
    const allCards = [result.active,...result.hand,...result.deck,...result.prizes];
    assert.equal(new Set(allCards.map(card => card.id)).size,30);
    assert.equal(opening.hand.length,4);
    assert.equal(opening.deck.length,26);
  }
});

test('an opening hand with no basic Pokémon must be dealt again', () => {
  // A fixed seed keeps the no-basic hand reproducible.
  let seed = 17;
  const random = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  let needsRedraw = null;
  for (let i=0; i<200 && !needsRedraw; i++) {
    const hand=dealMiniTcgOpeningHand('schiggy',random);
    if (!hand.starterChoices.length) needsRedraw = hand;
  }
  assert(needsRedraw);
  assert.equal(chooseMiniTcgStarter(needsRedraw,needsRedraw.hand[0].id),null);
  assert(dealMiniTcgOpeningHand(needsRedraw.deckId,() => 0.999).starterChoices.length > 0);
  assert.throws(() => dealMiniTcgOpeningHand('missing'),RangeError);
});
