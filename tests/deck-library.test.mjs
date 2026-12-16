import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import '../site/src/mes-engine.js';
import { catchDeckLibrary, DECK_SECTIONS, mesDeckLibrary, miniDeckLibrary } from '../site/src/deck-library-data.js';
import { MINI_DECKS } from '../site/src/mini-tcg-catalog.js';
import { MES_TIPS, MINI_TIPS } from '../site/src/deck-library-tips.js';

const flatten = view => Object.values(view.sections).flat(2);
const names = line => line.map(card => card.name);

test('Catch shows exactly the cards in the shared pool and its unlimited Energy source', () => {
  const browser = { window: {} };
  runInNewContext(readFileSync(new URL('../site/src/cards.js', import.meta.url), 'utf8'), browser);
  const data = browser.window.CARD_DATA;
  const [view] = catchDeckLibrary(data);
  assert.equal(view.sections.pokemon.flat().length, data.pokemon.length);
  assert.ok(view.sections.pokemon.flat().every(card => card.quantity === 1));
  assert.deepEqual(view.sections.pokemon[0].map(card => card.name), ['Dummisel', 'Dummimisel']);
  assert.equal(view.sections.trainer.length, 0);
  assert.equal(view.sections.basicEnergy.flat().length, data.energies.length);
  assert.ok(view.sections.basicEnergy.flat().every(card => card.quantity === Infinity));
});

test('Mein erstes Spiel uses the same cards as the engine, including one fixed Pokémon and Energy', () => {
  const engine = globalThis.MESEngine;
  const expectedTotals = [];
  for (const deck of mesDeckLibrary(engine)) {
    const { deck: pile, active, energy } = engine.deckContents(deck.id);
    const game = engine.create([deck.id, deck.id], 0, () => 0.5).state.players[0];
    const actual = [...game.deck, ...game.hand, ...game.active.cards, ...game.energy];
    assert.equal(pile.length, 15);
    assert.deepEqual(actual.map(c => c.name).sort(), [...pile, active, energy].map(c => c.name).sort());
    const cards = flatten(deck);
    expectedTotals.push(cards.reduce((sum, card) => sum + card.quantity, 0));
    assert.equal(cards.find(card => card.startsAs === 'active').quantity, 2);
    assert.equal(cards.find(card => card.startsAs === 'energy').quantity, 4);
    assert.ok(deck.sections.pokemon.slice(0, 3).every(line => line.length === 2));
    assert.equal(deck.sections.pokemon[0][0].name, deck.name);
    assert.ok(MES_TIPS[deck.id].tips.length >= 2);
  }
  assert.deepEqual(expectedTotals, [17, 17, 17, 17]);
});

test('all Mini-TCG copies count once per print and Pokémon stay in their sorted evolution lines', () => {
  const views = miniDeckLibrary();
  assert.equal(views.length, 8);
  for (const view of views) {
    const cards = flatten(view);
    assert.deepEqual(Object.fromEntries(cards.map(card => [card.id, card.quantity])),
      MINI_DECKS.find(deck => deck.id === view.id).cards);
    assert.deepEqual(Object.keys(view.sections), DECK_SECTIONS.map(([id]) => id));
    for (const key of ['trainer', 'specialEnergy', 'basicEnergy']) {
      const counts = view.sections[key].flat().map(card => card.quantity);
      assert.deepEqual(counts, counts.slice().sort((a, b) => b - a));
    }
    assert.ok(MINI_TIPS[view.id].tips.length >= 2);
  }
  const fire = views.find(view => view.id === 'fire');
  assert.deepEqual(names(fire.sections.pokemon[0]), ['Panflam', 'Panpyro', 'Panferno']);
  const lucario = views.find(view => view.id === 'lucario');
  assert.ok(lucario.sections.pokemon.some(line => names(line).join(' / ') === 'Milza / Maxax'));
  const bug = views.find(view => view.id === 'bug-out');
  assert.ok(bug.sections.trainer.flat().some(card => card.name === 'Zauberasche'));
});
