import {HISTORICAL_LISTS} from './bst-par-decks.js';
// Verified identical prints; original deck references are never rewritten.
export const HISTORICAL_ALIASES=Object.freeze({'TEF/140':'PAR/159','TEF/149':'PAR/164','PAF/7':'MEW/4'});
export const POST_PAF_ONLY=Object.freeze([]);
const properties={
"LOR/79":{"stage":"basic","type":"psychic","hp":70,"retreat":1,"abilityKey":"flower-selecting"},
"LOR/50":{"stage":"basic","type":"water","hp":110,"retreat":1,"abilityKey":"lost-provisions","attacks":[{"name":"Spit Innocently","cost":["water","water","colorless"],"damage":110}]},
"LOR/70":{"stage":"basic","type":"psychic","hp":80,"retreat":1,"attacks":[{"name":"Lost Mine","cost":["psychic"],"effectKey":"lost-mine"}]},
"LOR/131":{"stage":"vstar","type":"dragon","hp":280,"evolvesFrom":"Giratina V","retreat":2,"attacks":[{"name":"Lost Impact","cost":["grass","psychic","colorless"],"damage":280,"effectKey":"lost-impact"},{"name":"Star Requiem","cost":["grass","psychic"],"effectKey":"star-requiem"}]},
"FST/114":{"stage":"vmax","type":"psychic","hp":310,"evolvesFrom":"Mew V","retreat":0,"attacks":[{"name":"Cross Fusion Strike","cost":["colorless","colorless"],"effectKey":"cross-fusion-strike"},{"name":"Max Miracle","cost":["psychic","psychic"],"damage":130,"effectKey":"ignore-defending-effects"}]},
"FST/185":{"stage":"basic","type":"metal","hp":190,"retreat":2,"abilityKey":"fusion-strike-system"},
"SVI/86":{"stage":"stage2","type":"psychic","hp":310,"evolvesFrom":"Kirlia","retreat":2,"abilityKey":"psychic-embrace","attacks":[{"name":"Miracle Force","cost":["psychic","psychic","colorless"],"damage":190,"effectKey":"clear-special-conditions"}]},
"OBF/125":{"stage":"stage2","type":"darkness","hp":330,"evolvesFrom":"Charmeleon","retreat":2,"abilityKey":"infernal-reign","attacks":[{"name":"Burning Darkness","cost":["fire","fire"],"effectKey":"burning-darkness"}]},
"OBF/164":{"stage":"stage2","type":"colorless","hp":280,"evolvesFrom":"Pidgeotto","retreat":0,"abilityKey":"quick-search"},
"SIT/68":{"stage":"stage1","type":"psychic","hp":80,"evolvesFrom":"Ralts","retreat":1,"abilityKey":"refinement"},
"LOR/155":{"subtype":"supporter","effectKey":"colress-experiment"},
"LOR/163":{"subtype":"item","effectKey":"mirage-gate"},
"FST/236":{"subtype":"item","effectKey":"power-tablet"},
"BRS/151":{"subtype":"special-energy","effectKey":"double-turbo"},
'PAR/159':{subtype:'tool',effectKey:'ancient-booster',hpBonus:60,preventsSpecialConditions:true},
'PAR/164':{subtype:'tool',effectKey:'future-booster',retreatCost:0,activeDamageBonus:20},
'MEW/4':{stage:'basic',type:'fire',hp:70,weakness:'water',retreat:1,attacks:[{name:'Blazing Destruction',cost:['fire'],effectKey:'discard-stadium'},{name:'Steady Firebreathing',cost:['fire','fire'],damage:30}]},
'PAF/8':{stage:'stage1',evolvesFrom:'Charmander',type:'fire',hp:90,weakness:'water',retreat:2,abilityKey:'flare-veil'},
'PAF/12':{stage:'stage1',evolvesFrom:'Numel',type:'fire',hp:130,weakness:'water',retreat:3},
'PAF/90':{subtype:'tool',effectKey:'crisis-punch'}
};
const map=new Map();
for(const deck of HISTORICAL_LISTS)for(const c of deck.cards){
 const previous=map.get(c.cardId);
 if(previous&&(previous.name!==c.name||previous.category!==c.category))throw Error('Conflicting historical print '+c.cardId);
 const rulesId=HISTORICAL_ALIASES[c.cardId]??c.cardId;
 map.set(c.cardId,Object.freeze({id:c.cardId,name:c.name,category:c.category,set:c.set,number:c.number,rulesId,formatStatus:POST_PAF_ONLY.includes(c.cardId)?'post-paf':rulesId!==c.cardId?'verified-reprint':c.set==='PAF'?'legal-set':'unverified',metadataStatus:properties[rulesId]?'partial':'unverified',...properties[rulesId],source:'https://limitlesstcg.com/cards/'+c.cardId}));
}
for(const [alias,id] of Object.entries(HISTORICAL_ALIASES))if(!map.has(id)){const c=map.get(alias);const [set,number]=id.split('/');map.set(id,Object.freeze({...c,id,set,number,rulesId:id,formatStatus:'verified-historical',source:'https://limitlesstcg.com/cards/'+id}));}
export const HISTORICAL_CARD_CATALOG=Object.freeze([...map.values()]);
export function historicalCard(id){return map.get(id)??null;}
export function historicalFormatIssues(deck){return deck.cards.filter(c=>c.set==='TEF'&&!Object.hasOwn(HISTORICAL_ALIASES,c.cardId)).map(c=>({cardId:c.cardId,name:c.name,count:c.count,reason:'No equivalent pre-PAF print verified'}));}
