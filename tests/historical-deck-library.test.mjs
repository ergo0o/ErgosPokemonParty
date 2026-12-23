import test from 'node:test';
import assert from 'node:assert/strict';
import {mountHistoricalDeckLibrary} from '../site/src/historical-deck-library.js';
// Small DOM double for testing the actual event wiring without browser dependencies.
class Node {
  constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.textContent='';this.value='';this.handlers={};this.hidden=false;this.disabled=false;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;this.value='';}
  addEventListener(name,handler){this.handlers[name]=handler;}
  change(value){this.value=value;this.handlers.change();}
  get text(){return this.textContent+this.children.map(c=>c.text).join(' ');}
}
const doc={createElement(tag){return new Node(doc,tag)}};
test('historical selector displays names, resets variant on group change, and reveals exact cards',()=>{
  const mount=doc.createElement('div');mountHistoricalDeckLibrary(mount);
  const [title,groupField,variantField,details]=mount.children;
  const group=groupField.children[0],variant=variantField.children[0];
  assert.match(title.text,/23 Decks/);assert.equal(group.children.length,19);
  assert.equal(variantField.hidden,true);
  group.change('lost-box');assert.equal(variantField.hidden,false);assert.equal(variant.children.length,6);assert.equal(details.text,'');
  variant.change('giratina-lost-zone');assert.match(details.text,/Giratina VSTAR · LOR 131/);assert.match(details.text,/60 Karten/);
  group.change('mew-vmax');assert.equal(variant.children.length,3);assert.equal(details.text,'');
  variant.change('mew-dte');assert.match(details.text,/4 × Doppel-Turbo-Energie · BRS 151/);assert.doesNotMatch(details.text,/Giratina/);
  group.change('charizard');assert.equal(variantField.hidden,true);assert.match(details.text,/PAF 7/);assert.doesNotMatch(details.text,/Druckversionen/);
  group.change('');assert.equal(details.text,'');assert.equal(variant.disabled,true);
});
