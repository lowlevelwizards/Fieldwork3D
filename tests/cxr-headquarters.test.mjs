import test from 'node:test';
import assert from 'node:assert/strict';
import {newDispatchPatrolCareer,newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {deferResponse,responseIsDeferred,responseIsActionable} from '../src/dispatch-response-calendar.ts';
import {projectHeadquarters} from '../src/ui/campaign/headquarters-summary.ts';
const start=()=>newDispatchPatrolCareer(812);
const injury=(c,all=false)=>({...c,operators:c.operators.map((o,i)=>i===0||all?{...o,recoveryDays:8,injuries:1,aftercare:undefined}:o)});
const settle=c=>{
 const k=c.contracts.find(k=>responseIsActionable(k,c.day));
 return resolveOperation(acceptContract(c,k.id),{id:'cxr-one',contractId:k.id,day:c.day,outcome:'success',grade:'B',elapsed:70,objective:true,participatingIds:c.squadIds,casualties:[],events:[]});
};
test('CXR2 one decision uses canonical duty, preserves campaign state and legacy boundary',()=>{
 const c=start(),raw=JSON.stringify(c),p=projectHeadquarters(c);
 assert.equal(p.action,'assignment');assert.equal(p.operations.ready,2);
 assert.ok(responseIsActionable(p.lead,c.day));assert.equal(p.chapterValue,0);assert.equal(p.chapterSpan,3);
 assert.equal(JSON.stringify(c),raw);assert.equal(projectHeadquarters(newDispatchPilotCampaign(812)),null);
 const accepted=acceptContract(c,p.lead.id);
 assert.equal(projectHeadquarters(injury(accepted,true)).action,'resume');
});
test('CXR2 distinguishes restricted duty, personnel blockers, recruitment and recovery',()=>{
 const c=start(),one=projectHeadquarters(injury(c)),none=projectHeadquarters(injury(c,true));
 assert.equal(one.action,'prepare');assert.equal(one.blockers.length,1);assert.equal(one.continuity.canReduceTeam,true);
 assert.equal(none.action,'prepare');assert.equal(none.operations.ready,0);assert.equal(none.continuity.canRecoveryBreak,true);
 const restricted={...c,operators:c.operators.map((o,i)=>i===0?{...o,recoveryDays:1,injuries:1,aftercare:{version:1,operationId:'restricted-test',category:'injured',initialDays:2,severeEpisodes:0,lasting:false,followUpUsed:false}}:o)};
 const p=projectHeadquarters(restricted);assert.equal(p.action,'assignment');assert.equal(p.restricted.length,1);assert.equal(p.blockers.length,0);
 assert.equal(projectHeadquarters({...c,squadIds:[]}).action,'prepare');
 const supplies=projectHeadquarters({...c,supplies:{...c.supplies,ammo:0,medical:0}});
 assert.equal(supplies.action,'assignment');assert.deepEqual(supplies.supplyAlerts.map(x=>x.id),['ammo','medical']);
});
test('CXR2 calendar and standby decisions never present a deferred incident as actionable',()=>{
 const c=start();
 const deferred={...c,contracts:c.contracts.map(k=>({...k,responseTiming:'planned',deadline:c.day+2,deferredUntil:c.day+1}))};
 assert.ok(deferred.contracts.every(k=>responseIsDeferred(k,c.day)));
 const p=projectHeadquarters(deferred);
 assert.equal(p.action,'calendar');assert.equal(p.lead,null);assert.equal(p.calendar.deferred.length,deferred.contracts.length);
 assert.equal(projectHeadquarters({...c,contracts:[]}).action,'standby');
});
test('CXR2 chapter progress and real settlement receipt do not duplicate grants',()=>{
 const c=settle(start()),p=projectHeadquarters(c),raw=JSON.stringify(c);
 assert.equal(p.progress.successful,1);assert.equal(p.chapterValue,1);assert.equal(p.chapterSpan,3);
 assert.equal(p.progress.upcoming.successful,2);
 assert.equal(p.returned.reportId,c.history.at(-1).id);
 assert.deepEqual(p.returned.newMilestones.map(x=>x.id),c.history.at(-1).dispatchProgression.milestones);
 assert.deepEqual(p.returned.deliveredGrants,c.history.at(-1).dispatchGrants??null);
 assert.equal(JSON.stringify(c),raw);
 const final=projectHeadquarters({...c,dispatchDepartment:{...c.dispatchDepartment,successful:25}});
 assert.equal(final.chapterSpan,null);assert.equal(final.progress.upcoming,null);
});
