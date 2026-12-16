// Source: https://limitlesstcg.com/tournaments/393/decklists
// San Antonio, 2023-12-16, Jesus Barreto, 103rd.
// Print IDs are not exposed by the accessible source excerpt: never substitute guessed IDs.
export const HISTORICAL_LISTS=Object.freeze([{id:'giratina-lost-zone',player:'Jesus Barreto',placement:103,source:'https://limitlesstcg.com/tournaments/393/decklists',format:'BST-PAR',playable:false,printIdsVerified:false,cards:[
[4,'Comfey'],[3,'Giratina V'],[3,'Giratina VSTAR'],[2,'Sableye'],[1,'Cramorant'],[1,'Radiant Greninja'],
[4,"Colress's Experiment"],[2,"Boss's Orders"],[2,'Roxanne'],[1,'Iono'],[4,'Mirage Gate'],[4,'Battle VIP Pass'],[3,'Switch Cart'],[3,'Nest Ball'],[2,'Super Rod'],[1,'Hisuian Heavy Ball'],[1,'Counter Catcher'],[1,'Switch'],[1,'Cleansing Gloves'],[3,'Path to the Peak'],
[4,'Jet Energy'],[4,'Psychic Energy'],[3,'Water Energy'],[3,'Grass Energy']].map(([count,name])=>Object.freeze({count,name,cardId:null}))}].map(Object.freeze));
export function validateHistoricalList(list){return list?.format==='BST-PAR'&&Array.isArray(list.cards)&&list.cards.every(c=>Number.isInteger(c.count)&&c.count>0&&(c.count<=4||['Psychic Energy','Water Energy','Grass Energy','Fire Energy'].includes(c.name)))&&list.cards.reduce((n,c)=>n+c.count,0)===60&&new Set(list.cards.map(c=>c.name)).size===list.cards.length;}
export function canLoadHistoricalList(list){return validateHistoricalList(list)&&list.playable===true&&list.printIdsVerified===true&&list.cards.every(c=>typeof c.cardId==='string'&&c.cardId.length>0);}
