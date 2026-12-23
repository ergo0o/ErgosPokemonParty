import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalDeckReserveScore as score} from '../site/src/historical-opponent.js';
for(const deckId of ['banette','zoroark-toolbox'])test(deckId+' avoids voluntary deck depletion',()=>{
 const p=(n,h=2,pr=4)=>({deckId,deck:Array(n).fill('SVE/5'),hand:Array(h).fill('SVE/5'),prizes:Array(pr).fill('SVE/5')});
 const a=(kind,card)=>({kind,card});
 for(const n of [1,3,5])assert.equal(score(p(n),a('useStadium','PGO/68'),'action'),-1000);
 assert.equal(score(p(6),a('useStadium','PGO/68'),'action'),null);
 assert.equal(score(p(4),a('ability','SIT/68'),'action'),-1000);
 assert.equal(score(p(2,0),a('ability','MEW/151'),'action'),-1000);
 assert.equal(score(p(3,1),a('play','PAL/185'),'action'),-1000);
 assert.equal(score(p(1,7),a('play','PAL/185'),'action'),null);
 assert.equal(score(p(1),a('attack','SVI/88'),'action'),null);
 assert.equal(score({...p(1),deckId:'regigigas'},a('useStadium','PGO/68'),'action'),null);
});
