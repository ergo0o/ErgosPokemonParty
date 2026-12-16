import { MINI_DECKS } from './mini-tcg-catalog.js';

export const miniDifficulties = [
  { id: 'easy', label: 'Einfach', description: 'Der Computer baut vor allem sein aktives Pokémon auf.' },
  { id: 'normal', label: 'Normal', description: 'Der Computer plant auch mit seiner Bank und nutzt Karteneffekte.' },
  { id: 'pro', label: 'Profi', description: 'Der Computer plant die Energie, schätzt gegnerische Angriffe ab und nutzt die Strategie seines Decks.' },
];

export function resolveMiniDecks(selections, random = Math.random) {
  return selections.map(selection => selection === 'random'
    ? MINI_DECKS[Math.floor(random() * MINI_DECKS.length)].id : selection);
}
