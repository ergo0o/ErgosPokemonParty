import test from 'node:test';
import assert from 'node:assert/strict';
import {toolboxPrizeValue,toolboxPreserveEnergy} from '../site/src/historical-opponent.js';
test('toolbox preserves attachment for a stronger available transformation',()=>{
 const p={isZoroark:true,transformationReady:true,attached:false,transformPower:1300,currentPower:100};
 assert.equal(toolboxPreserveEnergy(p),true);
 for(const change of [{transformationReady:false},{attached:true},{isZoroark:false},{currentPower:1300},{transformPower:0}])assert.equal(toolboxPreserveEnergy({...p,...change}),false);
});
test('toolbox prioritizes winning and multi-prize knockouts',()=>{
 assert.ok(toolboxPrizeValue(2,4)>toolboxPrizeValue(1,4));
 assert.ok(toolboxPrizeValue(1,1)>toolboxPrizeValue(3,4));
});
