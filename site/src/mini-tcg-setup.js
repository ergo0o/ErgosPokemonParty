import './mes-engine.js';
import { deckFitsFormat } from './multiplayer-formats.js';

const { cards } = globalThis.MESEngine;

export const MINI_TCG_SETUP = Object.freeze({
  openingHandSize: 4,
  prizeCount: 3,
  benchSlots: 3
});

function starterDeck(name, energyCardId, quantities) {
  const cardIds = quantities.flatMap(([cardId, copies]) => Array(copies).fill(cardId));
  cardIds.push(
    ...Array(10).fill(energyCardId),
    'Trank', 'Trank', 'Tausch', 'Tausch'
  );
  if (!deckFitsFormat('tcg', 'mini', cardIds)) throw new Error('Invalid Mini-TCG starter deck');
  return Object.freeze({ name, energyCardId, cardIds: Object.freeze(cardIds) });
}

export const MINI_TCG_TEST_DECKS = Object.freeze({
  glumanda: starterDeck('Glumanda', 'HS116', [
    ['Glumanda', 4], ['Glutexo', 3], ['Fukano', 3], ['Arkani', 2],
    ['Vulpix', 2], ['Vulnona', 1], ['Magmar', 1]
  ]),
  schiggy: starterDeck('Schiggy', 'HS117', [
    ['Schiggy', 4], ['Schillok', 3], ['Quapsel', 3], ['Quaputzi', 2],
    ['Karpador', 2], ['Garados', 1], ['Lapras', 1]
  ])
});

export function isBasicMiniPokemon(card) {
  const definition = cards[card.cardId];
  return definition?.kind === 'pokemon' && definition.from === null;
}

export function dealMiniTcgOpeningHand(deckId, random = Math.random) {
  if (typeof deckId !== 'string' || !Object.hasOwn(MINI_TCG_TEST_DECKS, deckId)) {
    throw new RangeError('Unknown Mini-TCG test deck');
  }
  const deck = MINI_TCG_TEST_DECKS[deckId].cardIds.map((cardId, id) => ({ id, cardId }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hand = deck.splice(0, MINI_TCG_SETUP.openingHandSize);
  const starterChoices = hand.filter(isBasicMiniPokemon).map(card => card.id);
  return { deckId, deck, hand, starterChoices };
}

export function chooseMiniTcgStarter(setup, instanceId) {
  if (!setup.starterChoices.includes(instanceId)) return null;
  const active = setup.hand.find(card => card.id === instanceId);
  return {
    deckId: setup.deckId,
    active,
    hand: setup.hand.filter(card => card.id !== instanceId),
    prizes: setup.deck.slice(0, MINI_TCG_SETUP.prizeCount),
    deck: setup.deck.slice(MINI_TCG_SETUP.prizeCount),
    bench: Array(MINI_TCG_SETUP.benchSlots).fill(null),
    discard: []
  };
}
