import {HISTORICAL_LISTS,HISTORICAL_GROUPS} from './bst-par-decks.js';
export {HISTORICAL_GROUPS};
export const TCG_FORMATS=Object.freeze({'TEF-DLR':Object.freeze({id:'TEF-DLR',label:'TEF–DLR',deckSize:60,prizes:6,playable:true}),'BST-PAF':Object.freeze({id:'BST-PAF',label:'BST–PAF',deckSize:60,prizes:6,playable:false})});
export const HISTORICAL_DECKS=Object.freeze(HISTORICAL_LISTS.map(d=>Object.freeze({id:d.id,name:d.name,groupId:d.groupId,variant:d.variant,format:d.format,status:'prepared'})));
export function tcgFormat(id){return typeof id==='string'&&Object.hasOwn(TCG_FORMATS,id)?TCG_FORMATS[id]:null;}
export function acceptsFormat(mode,variant,id){if(mode==='tcg'&&variant==='standard')return id===undefined||tcgFormat(id)?.playable===true;return id===undefined||id===null;}
export function formatFor(mode,variant){return mode==='tcg'&&variant==='standard'?'TEF-DLR':null;}

