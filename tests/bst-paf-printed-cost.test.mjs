import test from 'node:test';import assert from 'node:assert/strict';import {cardOf,missingEnergy,createMiniTcgMatch} from '../site/src/mini-tcg-match.js';
test('Cramorant printed attack requires two Water and one Colorless',()=>{const u={stack:['LOR/50'],energy:[]};assert.equal(cardOf(u).attacks[0].cost,'WWC');assert.equal(missingEnergy(u,'WWC'),3)});
