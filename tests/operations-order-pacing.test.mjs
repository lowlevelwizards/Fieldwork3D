import test from 'node:test';
import assert from 'node:assert/strict';
import {selectCampaignAssignment} from '../src/campaign-assignment-selection.ts';
import {orderPlanningMap,summarizeCareerCase} from '../src/ui/campaign/cases-summary.ts';
import {newOperationsCampaign,createContracts,readCampaign} from '../src/campaign-state.ts';
const open=c=>c.contracts.filter(k=>k.status==='available'&&k.deadline>=c.day);
test('new Operations campaigns start with two accessible low-risk orders across seeds and forces',()=>{
 for(const force of ['western','eastern'])for(let seed=1;seed<=80;seed++){
  const c=newOperationsCampaign(seed,force),orders=open(c);
  assert.equal(orders.length,2);
  assert.ok(orders.every(k=>k.risk===1&&['small','medium'].includes(k.scale)));
  assert.ok(orders.every(k=>k.assignment.environment.power==='supplied'));
  assert.notEqual(orders[0].kind,orders[1].kind);
  assert.notEqual(orders[0].assignment.archetype,orders[1].assignment.archetype);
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

test('replacement offer contrasts a retained independent order without altering it',()=>{
 const c=newOperationsCampaign(14,'western');
 const retained=open(c)[1];
 const offers=createContracts(c.seed,c.day,[retained],{},false,c);
 const replacement=offers.find(k=>k.status==='available'&&k.id!==retained.id);
 assert.equal(offers.find(k=>k.id===retained.id),retained);
 assert.notEqual(replacement.kind,retained.kind);
 assert.notEqual(replacement.assignment.archetype,retained.assignment.archetype);
 assert.deepEqual(createContracts(c.seed,c.day,[retained],{},false,c),offers);
});
test('site contrast falls back when the preferred authored mission has only the same compatible site',()=>{
 const only={id:'same-office',missions:['intel'],buildings:['office'],weight:1};
 assert.deepEqual(selectCampaignAssignment({id:'offer',seed:12,kind:'intel'},[only],[],'office'),{definition:only,archetype:'office'});
});
test('the card reveals public map availability and the authored site, not objective recon or generated facts',()=>{
 const c=newOperationsCampaign(14,'western'),k=open(c)[0];
 assert.equal(orderPlanningMap(c,{...k,intel:'unknown',objectiveIntel:'confirmed'}),'No floor plan');
 assert.equal(orderPlanningMap(c,{...k,intel:'scouted',objectiveIntel:'unknown'}),'Exterior layout only');
 assert.equal(orderPlanningMap(c,{...k,intel:'floor-plan',objectiveIntel:'unknown'}),'Floor plan available');
 assert.equal(orderPlanningMap({...c,rules:{...c.rules,mission:{...c.rules.mission,intel:'true-blind'}}},k),'No floor plan');
 assert.equal(summarizeCareerCase(c,k).site,k.assignment.archetype.replace(/-/g,' '));
});
