import { historicalTrainingAvailable } from './historical-training.js';
import {HISTORICAL_GROUPS,HISTORICAL_LISTS,HISTORICAL_CATEGORIES,historicalVariant,historicalPrintsRequiringReview} from './bst-par-decks.js';
import {displayCards,displayDeckName} from './card-display-de.js';
const labels={pokemon:'Pokémon',trainer:'Trainer',energy:'Energie'};
function element(doc,tag,text){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function selectField(doc,label){const field=element(doc,'label',label);const select=element(doc,'select');field.append(select);return {field,select};}
function option(doc,value,label){const el=element(doc,'option',label);el.value=value;return el;}
export function mountHistoricalDeckLibrary(mount){
  const doc=mount.ownerDocument;
  mount.replaceChildren();
  mount.append(element(doc,'h2','Historische Deckbibliothek · '+HISTORICAL_LISTS.length+' Decks'));
  const group=selectField(doc,'Deck auswählen'),variant=selectField(doc,'Variante auswählen');
  group.select.append(option(doc,'','Deck wählen …'));
  for(const g of [...HISTORICAL_GROUPS].sort((a,b)=>a.name.localeCompare(b.name)))group.select.append(option(doc,g.id,displayDeckName(g.variants[0]).split(' / ')[0]));
  const details=element(doc,'section');
  mount.append(group.field,variant.field,details);
  function render(){
    details.replaceChildren();
    const deck=historicalVariant(group.select.value,variant.select.value);
    if(!deck)return;
    details.append(element(doc,'h3',displayDeckName(deck)));
    details.append(element(doc,'p',historicalTrainingAvailable(deck.id)?'60 Karten · Computertraining verfügbar':'60 Karten · in Vorbereitung'));
    if(historicalPrintsRequiringReview(deck).length)details.append(element(doc,'p','Einzelne Druckversionen liegen nach PAF und müssen noch geprüft werden.'));
    HISTORICAL_CATEGORIES.forEach((category,i)=>{
      const section=element(doc,'details');
      section.append(element(doc,'summary',labels[category]+' ('+deck.counts[i]+')'));
      const list=element(doc,'ul');
      for(const c of deck.cards.filter(c=>c.category===category))list.append(element(doc,'li',c.count+' × '+(displayCards[c.cardId]?.name??c.name)+' · '+c.set+' '+c.number));
      section.append(list);details.append(section);
    });
  }
  function update(){
    variant.select.replaceChildren(option(doc,'','Variante wählen …'));
    const g=HISTORICAL_GROUPS.find(g=>g.id===group.select.value);
    variant.field.hidden=!g||g.variants.length===1;
    variant.select.disabled=!g;
    if(g){for(const d of g.variants)variant.select.append(option(doc,d.id,displayDeckName(d).split(' / ').slice(1).join(' / ')));if(g.variants.length===1)variant.select.value=g.variants[0].id;}
    render();
  }
  group.select.addEventListener('change',update);variant.select.addEventListener('change',render);update();
}


