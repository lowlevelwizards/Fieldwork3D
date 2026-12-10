import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {assignOperatorToSlot,removeDeploymentMember,hireRecruit,acceptContract,readCampaign} from '../src/campaign-state.ts';
import {careerAssignmentChoices,projectCareerTeam,projectOperatorCondition} from '../src/ui/campaign/team-summary.ts';
const start=()=>newDispatchPatrolCareer(812);
const critical=p=>({...p,injuries:1,recoveryDays:8,aftercare:{version:1,operationId:'cxr3',category:'critical-evacuation',initialDays:8,severeEpisodes:1,lasting:false,followUpUsed:false}});
test('CXR3 roster and deployment capacity are distinct, and choices use canonical assignment rules',()=>{
 const c=start(),p=projectCareerTeam(c),raw=JSON.stringify(c);
 assert.equal(p.active.length,2);assert.equal(p.capacity,2);assert.equal(p.ready,2);assert.equal(p.reserves.length,0);
 assert.ok(p.recruitBlock);
 const choices=careerAssignmentChoices(c,0);
 assert.equal(choices.find(x=>x.operator.id===c.squadIds[0]).enabled,false);
 assert.equal(choices.find(x=>x.operator.id===c.squadIds[1]).enabled,true);
 const reduced=removeDeploymentMember(c,c.squadIds[1]),r=projectCareerTeam(reduced);
 assert.equal(r.assigned.length,1);assert.equal(r.reserves.length,1);assert.equal(r.readyReserves,1);
 assert.deepEqual(reduced.operators,c.operators);
 assert.equal(careerAssignmentChoices(reduced,1).length,1);
 assert.deepEqual(assignOperatorToSlot(reduced,1,c.squadIds[1]).squadIds,c.squadIds);
 assert.equal(JSON.stringify(c),raw);
});
test('CXR3 injury clock differentiates deployability, recovery completion and lasting limitation',()=>{
 const p=critical(start().operators[0]);
 const condition=projectOperatorCondition(p);
 assert.equal(condition.duty,'unavailable');assert.equal(condition.deployableDays,7);assert.equal(condition.recoveryDays,8);assert.equal(condition.fullDutyDays,8);
 const limited=projectOperatorCondition({...p,recoveryDays:1,aftercare:{...p.aftercare,lasting:true,severeEpisodes:2}});
 assert.equal(limited.duty,'restricted');assert.equal(limited.deployableDays,0);assert.equal(limited.fullDutyDays,null);
 const missing=projectOperatorCondition({...p,status:'lost'});
 assert.equal(missing.deployableDays,null);assert.equal(missing.recoveryDays,null);assert.equal(missing.label,'Missing');
 const legacy=projectOperatorCondition({...p,aftercare:undefined});
 assert.equal(legacy.deployableDays,8);
});
test('CXR3 recovery coverage permits additional roster personnel without changing field capacity',()=>{
 const c=start(),injured={...c,funds:1000,operators:c.operators.map((o,i)=>i===0?critical(o):o)};
 const p=projectCareerTeam(injured);
 assert.equal(p.ready,1);assert.equal(p.capacity,2);assert.equal(p.rosterCapacity,3);assert.equal(p.recruitBlock,null);
 const recruited=hireRecruit(injured,0),r=projectCareerTeam(recruited);
 assert.equal(r.active.length,3);assert.equal(r.assigned.length,2);assert.equal(r.readyReserves,1);
 assert.equal(careerAssignmentChoices(recruited,0).find(x=>x.operator.id===recruited.squadIds[0]).enabled,false);
 assert.equal(careerAssignmentChoices(recruited,0).find(x=>x.operator.id===r.reserves[0].id).enabled,true);
 const ready=acceptContract(c,c.contracts[0].id);
 assert.equal(projectCareerTeam(ready).locked,true);assert.ok(careerAssignmentChoices(ready,0).every(x=>!x.enabled));
});
test('CXR3 projections do not rewrite serialized operator appearances',()=>{
 const c=start(),raw=JSON.stringify(c);
 projectCareerTeam(c);for(const o of c.operators)projectOperatorCondition(o);
 assert.equal(JSON.stringify(c),raw);assert.ok(readCampaign(raw));
});
