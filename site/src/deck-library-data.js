import { MINI_DECKS, MINI_DECK_CARDS, MINI_STAGE_TWO_BASICS } from './mini-tcg-catalog.js';

export const DECK_SECTIONS = [
  ['pokemon', 'Pokémon'],
  ['trainer', 'Trainer'],
  ['specialEnergy', 'Spezial-Energien'],
  ['basicEnergy', 'Basis-Energien'],
];

export const ENERGY_NAMES = {
  grass: 'Pflanzen-Energie', fire: 'Feuer-Energie', water: 'Wasser-Energie', lightning: 'Elektro-Energie',
  fighting: 'Kampf-Energie', psychic: 'Psycho-Energie', darkness: 'Unlicht-Energie', metal: 'Metall-Energie',
  colorless: 'beliebige Energie',
};

const byName = new Intl.Collator('de', { sensitivity: 'base' });
const byQuantity = (a, b) => a.quantity === b.quantity ? byName.compare(a.name, b.name) : b.quantity - a.quantity;

function pokemonLines(pokemon) {
  const parents = new Map(pokemon.map(card => [card.species, card.parent]));
  const groups = new Map();
  for (const card of pokemon) {
    let species = card.basicSpecies ?? card.species;
    while (parents.has(parents.get(species))) species = parents.get(species);
    if (!groups.has(species)) groups.set(species, []);
    groups.get(species).push(card);
  }
  return [...groups.values()]
    .map(cards => cards.sort((a, b) => a.stage - b.stage || byQuantity(a, b)))
    .sort((a, b) => b.length - a.length ||
      Math.max(...b.map(card => card.quantity)) - Math.max(...a.map(card => card.quantity)) ||
      b.reduce((total, card) => total + card.quantity, 0) - a.reduce((total, card) => total + card.quantity, 0) ||
      byName.compare(a[0].name, b[0].name));
}

function orderDeckCards(entries) {
  const counts = new Map();
  for (const { quantity = 1, startsAs, ...card } of entries) {
    const grouped = counts.get(card.id);
    if (grouped) {
      grouped.quantity += quantity;
      if (startsAs) grouped.startsAs = startsAs;
    } else counts.set(card.id, { ...card, quantity, startsAs });
  }
  const cards = [...counts.values()];
  return Object.fromEntries(DECK_SECTIONS.map(([id]) => {
    const group = cards.filter(card => card.category === id);
    return [id, id === 'pokemon' ? pokemonLines(group) : group.sort(byQuantity).map(card => [card])];
  }));
}

const catchParents = { Metang: 'Tanhel', Dummimisel: 'Dummisel' };

export function catchDeckLibrary(data) {
  const pokemon = data.pokemon.map(card => ({
    ...card, category: 'pokemon', species: card.name, parent: catchParents[card.name],
    stage: Number(Boolean(catchParents[card.name])),
  }));
  const energies = data.energies.map(card => ({
    ...card, name: ENERGY_NAMES[card.type], category: 'basicEnergy', quantity: Infinity,
  }));
  return [{ id: 'catch', name: 'Gemeinsamer Kartenpool', countLabel: pokemon.length + ' Pokémon · Energiequelle ∞',
    sections: orderDeckCards([...pokemon, ...energies]) }];
}

function mesEntry(card, startsAs) {
  return {
    id: card.kind + '/' + card.name,
    name: card.kind === 'energy' ? ENERGY_NAMES[card.type] : card.name,
    image: card.image, category: { pokemon: 'pokemon', item: 'trainer', energy: 'basicEnergy' }[card.kind],
    species: card.name, parent: card.from, stage: Number(Boolean(card.from)), startsAs,
  };
}

export function mesDeckLibrary(engine) {
  return Object.entries(engine.deckNames).map(([id, name]) => {
    const { deck, active, energy } = engine.deckContents(id);
    return {
      id, name,
      countLabel: deck.length + ' Karten im Deck · 1 aktives Pokémon und 1 Energie zum Start',
      sections: orderDeckCards([...deck.map(card => mesEntry(card)), mesEntry(active, 'active'), mesEntry(energy, 'energy')]),
    };
  });
}

export function miniDeckLibrary() {
  return MINI_DECKS.map(deck => {
    const entries = Object.entries(deck.cards).map(([id, quantity]) => {
      const { kind, name, image, species, evolvesFrom: parent, stage } = MINI_DECK_CARDS[id];
      const category = { pokemon: 'pokemon', 'Special Energy': 'specialEnergy', 'Basic Energy': 'basicEnergy' }[kind] ?? 'trainer';
      return { id, name, image, species, parent, stage, basicSpecies: MINI_STAGE_TWO_BASICS.get(species), category, quantity };
    });
    const total = entries.reduce((sum, card) => sum + card.quantity, 0);
    return { id: deck.id, name: deck.name + ' (' + deck.type + ')', countLabel: total + ' Karten',
      sections: orderDeckCards(entries) };
  });
}
