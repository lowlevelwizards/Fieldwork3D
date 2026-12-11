import test from 'node:test';import assert from 'node:assert/strict';
import {graphicsBudget} from '../src/breach-graphics-budget.ts';
test('mobile presets constrain GPU pixel/shadow budgets',()=>{
 const low=graphicsBudget('performance',true);
 const medium=graphicsBudget(null,true);
 const high=graphicsBudget('quality',true);
 assert.equal(low.shadowSize,512);
 assert.ok(low.pixelRatio<medium.pixelRatio);
 assert.ok(medium.pixelRatio<=high.pixelRatio);
 assert.equal(medium.shadowSize,512);
 assert.equal(high.shadowSize,512);
 assert.equal(graphicsBudget(null,false).shadowSize,512);
 assert.equal(graphicsBudget('quality',false).shadowSize,512);
});

test('LEP recovery selects bounded quality without changing saved preset or normal defaults',()=>{
 const normal=graphicsBudget('quality',true),recover=graphicsBudget('quality',true,true);
 assert.equal(normal.mode,'quality');assert.equal(normal.antialias,true);assert.equal(normal.optionalEffects,true);
 assert.equal(recover.mode,'performance');assert.equal(recover.pixelRatio,1);
 assert.equal(recover.shadowSize,512);assert.equal(recover.antialias,false);assert.equal(recover.optionalEffects,false);
 assert.deepEqual(graphicsBudget('quality',true),normal);
});
