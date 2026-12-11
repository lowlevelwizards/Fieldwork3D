import test from 'node:test';
import assert from 'node:assert/strict';
import {workloadPlan,compareManifests} from '../scripts/verification/core-benchmark-catalog.mjs';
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

test('CORE comparison rejects changed scripts, workload args, failed execution and environment',()=>{
 const a={commit:'a',profile:'quick',environment:{node:'22'},workloads:[{id:'x',hash:'same',args:[],status:0,error:null}]};
 const b=structuredClone(a);b.commit='b';
 assert.deepEqual(compareManifests(a,b).matchedWorkloads,['x']);
 for(const [key,value] of [['hash','changed'],['args',['--other']],['status',1]]){const c=structuredClone(b);c.workloads[0][key]=value;assert.throws(()=>compareManifests(a,c));}
 const c=structuredClone(b);c.environment.node='24';assert.throws(()=>compareManifests(a,c));
});
