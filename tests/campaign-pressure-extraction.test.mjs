import test from 'node:test';
import assert from 'node:assert/strict';
import {extractionBounds,extractionCorners,pointInExtraction} from '../src/breach-extraction-zone.ts';
import {createExtractionArrivalTracker} from '../src/breach-extraction-arrivals.ts';
import {requestIndividualExtraction,commitIndividualExtractions,commitEscortedSuspectExtractions,canConcludeWithdrawal,deriveOperationOutcome} from '../src/breach-operation-outcomes.ts';
import {pairInExtraction} from '../src/breach-transport-gameplay.ts';
import {projectOperationCloseout} from '../src/campaign-operation-summary.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
const center={x:100,y:100};
const person=(id,x,y,side='blue')=>({id,name:id,side,health:4,p:{x,y},plan:[],path:[],nav:[],carryingId:null,carriedById:null,surrendered:false});
const scene=(operators=[])=>({scenario:{extract:center},started:false,phase:'planning',mission:'clear',operators,civilians:[],pendingExtractionIds:[],extractedOperators:[],withdrawalRequested:false});
test('rectangular exit uses the same corners for presentation and paired custody',()=>{
 const b=extractionBounds(center);
 assert.deepEqual(b,{minX:63,maxX:137,minY:63,maxY:137});
 for(const p of extractionCorners(center))assert.ok(pointInExtraction(p,center));
 assert.equal(pointInExtraction({x:137.01,y:100},center),false);
 assert.equal(pointInExtraction({x:100,y:62.99},center),false);
 assert.equal(pairInExtraction({x:137,y:137},{x:63,y:63},center,37),true);
 assert.equal(pairInExtraction(center,{x:138,y:100},center,37),false);
});
test('arrival prompts are per operator; initial presence, decline and reentry are handled',()=>{
 const a=person('rook',100,100),b=person('moss',0,0),c=person('ash',0,0);
 const s=scene([a,b,c]),tracker=createExtractionArrivalTracker();
 assert.deepEqual(tracker.observe(s),[]);
 s.started=true;s.phase='running';assert.deepEqual(tracker.observe(s),[]);
 b.p={x:137,y:137};c.p={x:63,y:63};
 assert.deepEqual(tracker.observe(s),['moss','ash']);
 tracker.dismiss('moss');assert.deepEqual(tracker.observe(s),['ash']);
 s.pendingExtractionIds=['ash'];assert.deepEqual(tracker.observe(s),[]);
 b.p={x:138,y:100};tracker.observe(s);
 b.p={x:137,y:100};assert.deepEqual(tracker.observe(s),['moss']);
 b.carryingId='patient';assert.deepEqual(tracker.observe(s),[]);
 b.carryingId=null;assert.deepEqual(tracker.observe(s),['moss']);
});
test('live confirmation queues actual extraction and fixed tick rechecks position',()=>{
 const a=person('rook',137,137),b=person('moss',0,0);
 const s=scene([a,b]);s.started=true;s.phase='running';
 assert.equal(requestIndividualExtraction(s,'rook'),false,'legacy command remains planning-only');
 assert.equal(requestIndividualExtraction(s,'rook',true),true);
 a.p.x=138;assert.deepEqual(commitIndividualExtractions(s),[]);
 a.p.x=137;assert.equal(requestIndividualExtraction(s,'rook',true),true);
 assert.deepEqual(commitIndividualExtractions(s).map(x=>x.id),['rook']);
 assert.deepEqual(s.operators.map(x=>x.id),['moss']);assert.equal(s.withdrawalRequested,false);
 assert.deepEqual(commitIndividualExtractions(s),[]);
});
test('withdrawal does not abandon a reciprocally carried living casualty just outside the box',()=>{
 const a=person('rook',137,137),b=person('moss',138,137);
 b.health=0;b.carriedById=a.id;a.carryingId=b.id;
 const s=scene([a,b]);s.started=true;s.phase='running';s.withdrawalRequested=true;
 assert.equal(canConcludeWithdrawal(s),false);
 b.p.x=137;assert.equal(canConcludeWithdrawal(s),true);
});
test('living ordinary suspect handoff requires restraint, escort and both people at the box',()=>{
 const a=person('rook',137,137),b=person('guard',138,137,'red');
 b.surrendered=true;b.restrained=true;b.escortLeaderId=a.id;
 const s=scene([a,b]);s.phase='running';s.started=true;s.missionType='clear';
 assert.deepEqual(commitEscortedSuspectExtractions(s),[]);
 b.p.x=137;b.restrained=false;assert.deepEqual(commitEscortedSuspectExtractions(s),[]);
 b.restrained=true;s.missionType='capture';s.captureTarget=b.id;
 assert.deepEqual(commitEscortedSuspectExtractions(s),[],'primary capture remains its own authority');
 s.missionType='clear';
 assert.deepEqual(commitEscortedSuspectExtractions(s).map(x=>x.patient.id),['guard']);
 assert.deepEqual(s.extractedSuspects.map(x=>x.id),['guard']);
 assert.equal(s.operators.includes(b),false);assert.deepEqual(commitEscortedSuspectExtractions(s),[]);
});
test('partial outcome and exact-once campaign settlement retain evidence without claiming success',()=>{
 const base=newDispatchPatrolCareer(812,false),job=calendarProjection(base).actionable[0];
 const c=acceptContract(base,job.id);
 assert.equal(c.activeContractId,job.id);
 const report={id:'pressure-b-partial',contractId:job.id,day:c.day,outcome:'failure',disposition:'withdrawn',grade:'D',elapsed:80,
  objective:true,objectiveSecured:true,participatingIds:c.squadIds,casualties:[],events:[],
  extractedIds:c.squadIds,evacuatedIds:[],leftBehindIds:[],intelRecovered:1,
  intelRecoveryBy:{[c.squadIds[0]]:1},recoveredEvidence:[{id:'pressure-b-note',kind:'documents'}]};
 const result=resolveOperation(c,report),last=result.history.at(-1);
 assert.equal(last.outcome,'failure');assert.equal(result.dispatchDepartment.successful,base.dispatchDepartment.successful);
 const summary=projectOperationCloseout(last);
 assert.equal(summary.partial,true);assert.equal(summary.completed,false);assert.equal(summary.secured,true);
 assert.equal(summary.extracted,c.squadIds.length);assert.equal(summary.recovered,1);
 assert.equal(summary.evacuated,0);assert.equal(summary.leftBehind,0);
 assert.equal(resolveOperation(result,report),result);
 const restored=readCampaign(JSON.stringify(result));assert.ok(restored);
 assert.deepEqual(projectOperationCloseout(restored.history.at(-1)),summary);
 const legacy=projectOperationCloseout({...report,objectiveSecured:undefined,extractedIds:undefined,evacuatedIds:undefined,leftBehindIds:undefined,recoveredEvidence:undefined,intelRecovered:undefined});
 assert.equal(legacy.extracted,null);assert.equal(legacy.evacuated,null);assert.equal(legacy.recovered,null);
});
