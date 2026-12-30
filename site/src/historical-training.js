// Local computer training only. Original list entries are immutable.
import { HISTORICAL_LISTS, validateHistoricalList } from './bst-par-decks.js';
import { HISTORICAL_ENGINE_CARDS } from './bst-paf-engine-cards.js';
import { MINI_DECK_CARDS } from './mini-tcg-catalog.js';
const cards={...MINI_DECK_CARDS,...HISTORICAL_ENGINE_CARDS};
const released=new Set(['giratina-lost-zone','mew-dte','mew-fusion-strike','chien-pao-baxcalibur','charizard-pidgeot','miraidon-flaaffy','roaring-moon','gardevoir','lost-box-roaring-moon-kyogre','lost-box-heavy-kyogre','lost-box-paradox','lugia-colorless','lost-box-sablezard','arceus-armarouge','iron-valiant-entei','gholdengo','palkia-ice-rider','banette','klawf-electrode','regigigas','rapid-strike-urshifu-inteleon','zoroark-toolbox','pidgeot-control','crimson-mind']);
export const HISTORICAL_TRAINING_DECKS=Object.freeze(HISTORICAL_LISTS.filter(d=>released.has(d.id)).map(d=>{
  if(!validateHistoricalList(d)||d.cards.some(c=>!cards[c.cardId]))throw Error('Incomplete historical deck: '+d.id);
  return Object.freeze({id:d.id,name:d.name,preview:d.id==='crimson-mind'?'OBF/125':d.cards.find(c=>['LOR/131','FST/114','PAL/61','OBF/125','OBF/164','SVI/81','PAR/124','SVI/86','CEL/3','PR-SW/154','EVS/6','SIT/139','BRS/123','PAR/89','CRZ/20','PAR/139','ASR/40','SVI/88','PR-SW/294','ASR/130','FST/79','BST/88','EVS/103'].includes(c.cardId))?.cardId??d.cards[0].cardId,cards:Object.freeze(Object.fromEntries(d.cards.map(c=>[c.cardId,c.count])))});
}));
export const historicalTrainingAvailable=id=>HISTORICAL_TRAINING_DECKS.some(d=>d.id===id);
