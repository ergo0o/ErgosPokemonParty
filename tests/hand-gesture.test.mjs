import test from 'node:test';
import assert from 'node:assert/strict';
import '../site/src/hand-gesture.js';
const {begin,move}=globalThis.TCGHandGesture;
test('short tap stays undecided',()=>{const g=begin(100,100);assert.equal(move(g,103,102),null)});
for(const [label,x,y] of [['left',60,98],['right',140,103],['up',101,80],['down',102,120],['diagonal',120,120]])test(label+' drag plays without scrolling',()=>{const s={scrollLeft:20};const g=begin(100,100,s);assert.equal(move(g,x,y),'play');assert.equal(move(g,100,100),'play');assert.equal(s.scrollLeft,20)});
