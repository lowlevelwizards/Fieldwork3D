import test from 'node:test';
import assert from 'node:assert/strict';
import {operationGrade,gradedOperation,GRADE_CONSEQUENCES} from '../src/breach-operation-grade.ts';
import {assessCareerFunding,validFundingReceipt} from '../src/dispatch-career-economy.ts';
import {careerStandingDelta,advanceAuthorizations,initialAuthorizations} from '../src/dispatch-career-authorizations.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {acceptContract,resolveOperation,readCampaign} from '../src/campaign-state.ts';
import {calendarProjection} from '../src/dispatch-response-calendar.ts';
const scores=[100,93,85,75,62,42],grades=['S','A','B','C','D','F'];
const conduct={version:1,score:100,requestedDelta:9,seriousHarm:false,factors:[]};
const evidence={version:1,civilians:0,civilianInjured:0,civilianDown:0,civilianProtected:0,otherSideInjured:0,otherSideDown:0,suspectsRestrained:0,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:0,recoveredEvidence:0};
test('grade ladder uses one policy for funding, standing and merit even if diagnostic conduct scores disagree',()=>{
 const c=newDispatchPatrolCareer(812,false),k=calendarProjection(c).actionable[0];
 let last=Infinity;
 for(let i=0;i<scores.length;i++){
  const grade=grades[i],score=scores[i],p=gradedOperation({grade,operationScore:score}),policy=GRADE_CONSEQUENCES[grade];
  assert.equal(operationGrade(score),grade);assert.ok(p);
  const r=assessCareerFunding(c,k,conduct,p);
  assert.ok(validFundingReceipt(r));assert.equal(r.version,2);assert.equal(r.conductSupport,policy.bonus);assert.ok(r.net<last);last=r.net;
  assert.equal(careerStandingDelta(conduct,p),policy.standing);
  const a=advanceAuthorizations({...initialAuthorizations(),credit:20},conduct,{standing:80},0,p);
  assert.equal(a.receipt.change,policy.merit);
 }
 assert.equal(gradedOperation({grade:'A',operationScore:62}),null);
 const legacy=assessCareerFunding(c,k,conduct);assert.equal(legacy.version,1);assert.ok(validFundingReceipt(legacy));
 const serious={...conduct,seriousHarm:true,requestedDelta:-8},f={grade:'F',score:42};
 assert.equal(assessCareerFunding(c,k,serious,f).conductSupport,0);assert.equal(careerStandingDelta(serious,f),-16);
 assert.equal(advanceAuthorizations(initialAuthorizations(),serious,{standing:80},0,f).receipt.change,-12);
});
test('actual accepted operation settles the displayed grade exactly once and survives save reload',()=>{
 for(let i=0;i<scores.length;i++){
  const c=newDispatchPatrolCareer(812,false),k=calendarProjection(c).actionable[0],active=acceptContract(c,k.id);
  const grade=grades[i],score=scores[i],r={id:'grade-'+grade,contractId:k.id,day:c.day,outcome:'success',objective:true,grade,operationScore:score,elapsed:120,participatingIds:c.squadIds,casualties:[],events:[],dispatchConductEvidence:evidence};
  assert.equal(resolveOperation(active,{...r,grade:grade==='S'?'A':'S'}),active);
  const done=resolveOperation(active,r),last=done.history.at(-1),policy=GRADE_CONSEQUENCES[grade];
  assert.notEqual(done,active);assert.equal(last.operationScore,score);assert.equal(last.grade,grade);assert.equal(last.dispatchFunding.version,2);
  assert.equal(last.dispatchFunding.conductSupport,policy.bonus);assert.equal(last.dispatchCareer.standingDelta,policy.standing);
  assert.equal(done.funds-active.funds,last.dispatchFunding.net);assert.equal(resolveOperation(done,r),done);
  assert.ok(readCampaign(JSON.stringify(done)));
  const tampered=structuredClone(done);tampered.history.at(-1).operationScore=grade==='S'?62:100;assert.equal(readCampaign(JSON.stringify(tampered)),null);
 }
});
