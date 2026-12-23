import {HISTORICAL_TRAINING_DECKS} from './historical-training.js';
import {STANDARD_TCG_DECKS} from './standard-tcg-decks.js';
import {MINI_DECKS,MINI_DECK_CARDS} from './mini-tcg-catalog.js';
import {HISTORICAL_ENGINE_CARDS} from './bst-paf-engine-cards.js';
export const LIMITLESS_ORIGIN='https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com';
const cards={...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
export const offlineDeckPools={historical:HISTORICAL_TRAINING_DECKS,standard:STANDARD_TCG_DECKS,mini:MINI_DECKS};
export function offlineImageURLs(format='all'){
 const decks=format==='all'?Object.values(offlineDeckPools).flat():offlineDeckPools[format];
 if(!decks)throw Error('Unbekanntes Trainingsformat');
 return [...new Set(decks.flatMap(d=>[...Object.keys(d.cards),...(d.preview?[d.preview]:[])].map(id=>{
  const img=cards[id]?.image;
  if(!img||!img.startsWith(LIMITLESS_ORIGIN+'/tpci/')||!/_R_DE_LG\.png$/.test(img))throw Error('Fehlendes deutsches Kartenbild: '+id);
  return img;
 })))];
}
