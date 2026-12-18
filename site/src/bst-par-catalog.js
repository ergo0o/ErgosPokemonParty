import {HISTORICAL_LISTS} from './bst-par-decks.js';
// Verified identical prints; original deck references are never rewritten.
export const HISTORICAL_ALIASES=Object.freeze({'TEF/140':'PAR/159','TEF/149':'PAR/164','PAF/7':'MEW/4'});
export const POST_PAF_ONLY=Object.freeze([]);
const properties={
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
