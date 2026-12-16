export const TCG_FORMATS=Object.freeze({'TEF-DLR':Object.freeze({id:'TEF-DLR',label:'TEF–DLR',deckSize:60,prizes:6,playable:true}),'BST-PAR':Object.freeze({id:'BST-PAR',label:'BST–PAR',deckSize:60,prizes:6,playable:false})});
export const HISTORICAL_DECKS=Object.freeze([
  {
    "id": "charizard-pidgeot",
    "name": "Charizard / Pidgeot",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "gardevoir",
    "name": "Gardevoir",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "giratina-lost-zone",
    "name": "Giratina Lost Zone",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "miraidon-flaaffy",
    "name": "Miraidon / Flaaffy",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "chien-pao-baxcalibur",
    "name": "Chien-Pao / Baxcalibur",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "lugia-colorless",
    "name": "Lugia Colorless",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "lugia-single-strike",
    "name": "Lugia Single Strike",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "gholdengo",
    "name": "Gholdengo",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "roaring-moon",
    "name": "Roaring Moon",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "mew-dte",
    "name": "Mew DTE",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "mew-fusion-strike",
    "name": "Mew Fusion Strike",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "rapid-strike-urshifu-inteleon",
    "name": "Rapid Strike Urshifu / Inteleon",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "iron-valiant-entei",
    "name": "Iron Valiant / Entei",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "lost-box-sablezard",
    "name": "Lost Box Sablezard",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "lost-box-paradox",
    "name": "Lost Box Paradox",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "lost-box-heavy-kyogre",
    "name": "Lost Box Heavy Kyogre",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "arceus-giratina",
    "name": "Arceus / Giratina",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "snorlax-stall",
    "name": "Snorlax Stall",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "pidgeot-control",
    "name": "Pidgeot Control",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "klawf-electrode",
    "name": "Klawf / Electrode",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "palkia-bibarel",
    "name": "Palkia / Bibarel",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "zoroark-toolbox",
    "name": "Zoroark Toolbox",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "hisuian-goodra-lost-zone",
    "name": "Hisuian Goodra Lost Zone",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "dialga-magnezone",
    "name": "Dialga / Magnezone",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "regigigas",
    "name": "Regigigas",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "darkrai",
    "name": "Darkrai",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "arceus-duraludon-umbreon",
    "name": "Arceus / Duraludon / Umbreon",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "hisuian-zoroark-vstar",
    "name": "Hisuian Zoroark VSTAR",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "banette",
    "name": "Banette",
    "format": "BST-PAR",
    "status": "planned"
  },
  {
    "id": "wugtrio-mill",
    "name": "Wugtrio Mill",
    "format": "BST-PAR",
    "status": "planned"
  }
].map(Object.freeze));
export function tcgFormat(id){return typeof id==='string'&&Object.hasOwn(TCG_FORMATS,id)?TCG_FORMATS[id]:null;}
export function acceptsFormat(mode,variant,id){if(mode==='tcg'&&variant==='standard')return id===undefined||tcgFormat(id)?.playable===true;return id===undefined||id===null;}
export function formatFor(mode,variant){return mode==='tcg'&&variant==='standard'?'TEF-DLR':null;}
