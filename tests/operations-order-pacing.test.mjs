import test from 'node:test';
import assert from 'node:assert/strict';
import {newOperationsCampaign,createContracts,readCampaign} from '../src/campaign-state.ts';
const open=c=>c.contracts.filter(k=>k.status==='available'&&k.deadline>=c.day);
test('new Operations campaigns start with two accessible low-risk orders across seeds and forces',()=>{
 for(const force of ['western','eastern'])for(let seed=1;seed<=80;seed++){
  const c=newOperationsCampaign(seed,force),orders=open(c);
  assert.equal(orders.length,2);
  assert.ok(orders.every(k=>k.risk===1&&k.scale==='standard'));
  assert.ok(orders.every(k=>k.assignment.environment.power==='supplied'));
  assert.deepEqual(readCampaign(JSON.stringify(c)),c);
 }
});
test('existing ordinary excess is closed without losing recovery orders or accepted deployments',()=>{
 const c=newOperationsCampaign(14,'western');
 const base=open(c)[0];
 const extras=Array.from({length:6},(_,i)=>({...base,id:'old-'+i,risk:i%2?2:1}));
 const recovery={...base,id:'rescue-extra',recoveryOperatorId:'missing-person',followUpOf:base.id};
 const accepted={...base,id:'committed',status:'accepted'};
 const records=createContracts(c.seed,c.day,[...c.contracts,...extras,recovery,accepted],{},false,c);
 const available=records.filter(k=>k.status==='available'&&k.deadline>=c.day);
 assert.equal(available.length,2);
 assert.ok(available.some(k=>k.id===recovery.id));
 assert.ok(records.some(k=>k.id===accepted.id&&k.status==='accepted'));
 assert.equal(new Set(records.map(k=>k.id)).size,records.length);
});
test('board grows after four successes and retains a low-risk option',()=>{
 const c=newOperationsCampaign(14,'western');
 const later={...c,operationsSuccessfulCount:4,day:7};
 const records=createContracts(c.seed,later.day,[],{},false,later);
 const available=records.filter(k=>k.status==='available');
 assert.equal(available.length,3);
 assert.ok(available.some(k=>k.risk===1));
});
