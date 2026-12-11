import test from 'node:test';
import assert from 'node:assert/strict';
import {workloadPlan} from '../scripts/verification/core-benchmark-catalog.mjs';
test('CORE workload selection is stable and retains distinct existing probes',()=>{
 const quick=workloadPlan('quick'),full=workloadPlan('full');
 assert.equal(quick.length,4);assert.equal(full.length,9);
 assert.equal(new Set(full.map(w=>w.script)).size,full.length);
 assert.deepEqual(quick.find(w=>w.id==='round-lifetime').args,['--seconds=5']);
 assert.deepEqual(full.find(w=>w.id==='round-lifetime').args,['--seconds=180']);
 quick[0].args.push('mutated');
 assert.deepEqual(workloadPlan('quick')[0].args,[]);
 assert.throws(()=>workloadPlan('invalid'));
});
