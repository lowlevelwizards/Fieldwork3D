/** Exercise actual conduct receipts and authorization engine across 60 responses.
 * These are deterministic synthetic report profiles, not playthrough telemetry. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {assessDispatchConduct,validConductReceipt} from '../src/dispatch-operational-assessment.ts';
import {assessOperation} from '../src/breach-operations.ts';
import {initialAuthorizations,advanceAuthorizations,authorizationReceiptIds,validAuthorizationReceipt,validAuthorizationState,careerStandingDelta} from '../src/dispatch-career-authorizations.ts';
const evidence={version:1,civilians:3,civilianInjured:0,civilianDown:0,civilianProtected:3,otherSideInjured:0,otherSideDown:0,suspectsRestrained:2,suspectsExtracted:0,unsecuredSurrenders:0,personsStabilized:0,discoveredEvidence:2,recoveredEvidence:2};
const contract={responseTiming:'routine'};
function report(profile,op){
 const mixed=profile==='mixed'&&op%4===0;
 const serious=profile==='struggling'&&op%5===0;
 const missed=profile==='struggling'&&op%3===0;
 const wounded=mixed||missed;
 const e={...evidence,civilianProtected:mixed?1:3,unsecuredSurrenders:mixed?2:0,suspectsRestrained:mixed?0:2,recoveredEvidence:mixed?0:2,civilianDown:serious?1:0,restrainedSuspectImpacts:serious?1:0};
 return {outcome:missed?'failure':'success',objective:!missed,disposition:missed?'withdrawn':'completed',participatingIds:['a','b'],casualties:[],performance:[{id:'a',newInjuryStage:wounded?1:0}],dispatchConductEvidence:e,dispatchForce:{blueCivilianInjured:0,blueCivilianDown:serious?1:0,blueCivilianNearMisses:mixed?2:0}};
}
function simulate(profile){
 let a=initialAuthorizations(),standing=45;const grants=[],earnedAt={},grades={};let run=0,longest=0;
 for(let op=1;op<=60;op++){
  const r=report(profile,op),e=r.dispatchConductEvidence,c=assessDispatchConduct(r,contract);
  assert.ok(validConductReceipt(c));
  const assessment=assessOperation({assessmentVersion:2,kind:'clear',outcome:r.outcome,objective:r.objective,disposition:r.disposition,elapsed:150,teamSize:2,casualties:0,shots:0,hits:0,extracted:2,woundedOperators:r.performance[0].newInjuryStage,civilianTotal:e.civilians,civilianProtected:e.civilianProtected,civilianPlayerDown:e.civilianDown,civilianNearMisses:r.dispatchForce.blueCivilianNearMisses,surrenderedTotal:e.suspectsRestrained+e.unsecuredSurrenders,unsecuredSurrenders:e.unsecuredSurrenders,evidenceAvailable:e.discoveredEvidence,recoveredIntel:e.recoveredEvidence,restrainedSuspectImpacts:e.restrainedSuspectImpacts});
  const grade=assessment.grade,performance={grade,score:assessment.score};
  standing=Math.max(0,Math.min(100,standing+careerStandingDelta(c,performance)));
  const next=advanceAuthorizations(a,c,{standing},0,performance);
  assert.ok(validAuthorizationState(next.state));assert.ok(validAuthorizationReceipt(next.receipt));
  const ids=authorizationReceiptIds(next.receipt);
  for(const id of ids)earnedAt[id]=op;
  if(c.seriousHarm)assert.equal(ids.length,0);
  if(ids.length){run=0;grants.push(op);}else if(next.state.earned.length<35){run++;longest=Math.max(longest,run);}
  a=next.state;
  grades[grade]=(grades[grade]??0)+1;
 }
 return {earned:a.earned.length,standing,earnedAt,longest,grants,grades};
}
test('60-response conduct profiles yield distinct advancement and real receipt integrity',()=>{
 const clean=simulate('clean'),mixed=simulate('mixed'),struggling=simulate('struggling');
 console.log('G-O campaign model '+JSON.stringify({clean,mixed,struggling}));
 assert.equal(clean.earned,35);assert.ok(clean.earnedAt.shotgun<=4);assert.ok(clean.longest<=2);
 assert.ok(mixed.earnedAt.shotgun>=clean.earnedAt.shotgun);
 assert.ok(mixed.earnedAt.night>clean.earnedAt.night||mixed.earnedAt.night===undefined);
 assert.ok((mixed.earnedAt['ir-laser']??61)>clean.earnedAt['ir-laser']);
 assert.ok(struggling.earned<mixed.earned);
 assert.ok(Object.keys(mixed.grades).length>=2);assert.ok(Object.keys(struggling.grades).length>=2);
});
