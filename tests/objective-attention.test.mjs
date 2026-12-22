import test from 'node:test';
import assert from 'node:assert/strict';
import {captureTargetMayWithdraw,objectiveAttentionSeconds,objectiveInspectionDwell,witnessedObjectiveCompletion,renewObjectivePressure,objectivePressurePhase} from '../src/breach-ai-mission-response.ts';

const local={mission:'intel',role:'sentry',distanceToPost:50,distanceOfEvidenceToPost:70,credibleEvidence:true};
test('objective urgency has a finite local lease, including witnessed completion',()=>{
 assert.equal(objectiveAttentionSeconds(local),5);
 for(const mission of ['intel','rescue','capture'])
  assert.equal(objectiveAttentionSeconds({...local,mission,witnessedCompletion:true}),9);
 for(const diff of [{credibleEvidence:false,witnessedCompletion:true},
  {distanceToPost:141},{distanceOfEvidenceToPost:141},{role:'occupant'},
  {role:'target'},{mission:'clear'},{mission:'hold'}])
  assert.equal(objectiveAttentionSeconds({...local,...diff}),0);
});
test('urgency only changes the next generic inspection dwell while lease is current',()=>{
 assert.equal(objectiveInspectionDwell(1,5,8),.8);
 assert.equal(objectiveInspectionDwell(1,8,8),1);
 assert.equal(objectiveInspectionDwell(1,8),1);
});
test('designated capture target has a short player-friendly reaction grace',()=>{
 const f={mission:'capture',role:'target',confirmedSight:false,heardAlarm:true,
  hasEstimate:true,isAlreadyWithdrawing:false,secondsSinceAttempt:99};
 assert.equal(captureTargetMayWithdraw({...f,alertedFor:2.49}),false);
 assert.equal(captureTargetMayWithdraw({...f,alertedFor:2.5}),true);
 assert.equal(captureTargetMayWithdraw({...f,alertedFor:3,heardAlarm:false}),false);
 assert.equal(captureTargetMayWithdraw({...f,alertedFor:3,isAlreadyWithdrawing:true}),false);
});

test('completion can be recognized only from the same recent, nearby visible contributor',()=>{
 const event={id:1,t:2,kind:'objective',text:'DOCUMENTS RECOVERED',p:{x:100,y:100},
  meta:{action:'objective-secure',contributorId:'blue-1'}};
 const visible={id:'blue-1',p:{x:105,y:105}};
 assert.equal(witnessedObjectiveCompletion([event],2.1,visible),true);
 assert.equal(witnessedObjectiveCompletion([event],2.4,visible),false);
 assert.equal(witnessedObjectiveCompletion([event],1.9,visible),false);
 assert.equal(witnessedObjectiveCompletion([event],2.1,{...visible,id:'blue-2'}),false);
 assert.equal(witnessedObjectiveCompletion([event],2.1,{...visible,p:{x:200,y:200}}),false);
 assert.equal(witnessedObjectiveCompletion([],2.1,visible),false);
});

test('mission milestone lease remains local, finite, and preserves a witnessed phase',()=>{
 assert.equal(renewObjectivePressure(undefined,1,0,true),undefined);
 const threatened=renewObjectivePressure(undefined,10,5,false,'protect-assignment');
 assert.deepEqual(threatened,{phase:'objective-threatened',until:15});
 const secured=renewObjectivePressure(threatened,11,9,true,'protect-assignment');
 assert.deepEqual(secured,{phase:'objective-secured',until:20});
 assert.equal(renewObjectivePressure(secured,12,5,false),secured);
 assert.equal(objectivePressurePhase(secured,20),'routine');
 assert.equal(renewObjectivePressure(secured,21,5,false).phase,'objective-threatened');
 assert.equal(renewObjectivePressure(undefined,10,5,false,'survive').until,13.75);
});
