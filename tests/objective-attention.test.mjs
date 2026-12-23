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

import {rememberObjectiveWitness,observeObjectiveDeparture} from '../src/breach-ai-mission-response.ts';
import {newSession,enemies,team} from '../src/breach-game.ts';
import {createEnemyDecisionController} from '../src/breach-enemy-decision-controller.ts';

test('a witnessed contributor leaving the objective can update the existing local phase',()=>{
 const p={id:'blue-1',p:{x:10,y:10}};
 const secured=rememberObjectiveWitness(renewObjectivePressure(undefined,4,9,true),p);
 assert.equal(observeObjectiveDeparture(secured,5,{id:'blue-2',p:{x:100,y:10}}),secured);
 assert.equal(observeObjectiveDeparture(secured,5,{...p,p:{x:20,y:10}}),secured);
 const departing=observeObjectiveDeparture(secured,5,{...p,p:{x:100,y:10}});
 assert.equal(departing.phase,'objective-departing');
 assert.equal(objectiveInspectionDwell(1,5,departing.until,departing.phase),.65);
 assert.equal(renewObjectivePressure(departing,12,5,false),departing,'ordinary cue cannot renew witnessed departure');
 assert.equal(objectivePressurePhase(departing,departing.until),'routine');
 assert.equal(observeObjectiveDeparture(departing,departing.until,p),departing);
 assert.equal(objectivePressurePhase(renewObjectivePressure(departing,departing.until,5,false),departing.until),'objective-threatened');
});

test('decision owner observes actual milestone and departure only for a witness',()=>{
 const s=newSession();s.missionType='intel';s.seconds=10;
 const a=enemies(s)[0],b=team(s)[0];
 const post={...a.p};s.scenario.objective={...post};
 a.encounterRole='sentry';a.npcIdentity=undefined;
 b.p={x:post.x+10,y:post.y};b.priorP={...b.p};
 s.battleEvents=[{id:123,t:10,kind:'objective',text:'DOCUMENTS RECOVERED',p:{...post},
  meta:{action:'objective-secure',contributorId:b.id}}];
 let visible=true;
 const controller=createEnemyDecisionController({
  approach:()=>{},cachedEnemyRoute:()=>[],requestClearFireStep:()=>false,
  inSight:(_observer,subject)=>visible&&subject.id===b.id,
  enemies,hear(){},battleEvent(){}
 });
 controller.decide(s,a,1/60);
 assert.equal(a.objectivePressure?.phase,'objective-secured');
 assert.equal(a.objectivePressure?.witness?.contributorId,b.id);
 const witness=a.objectivePressure;
 // Moving the player marker and the actor while concealed grants no evidence.
 visible=false;s.seconds=11;b.p={x:post.x+220,y:post.y};
 s.scenario.objective={...b.p};
 controller.decide(s,a,1/60);
 assert.equal(a.objectivePressure,witness);
 visible=true;s.seconds=12;controller.decide(s,a,1/60);
 assert.equal(a.objectivePressure?.phase,'objective-departing');
 assert.equal(a.objectivePressure?.witness?.contributorId,b.id);
});

test('accepted local report raises suspected objective attention without revealing completion',()=>{
 const s=newSession();s.missionType='rescue';s.seconds=10;
 const a=enemies(s)[0];s.scenario.objective={...a.p};
 a.encounterRole='reserve';a.npcIdentity=undefined;
 a.pendingNpcReport={id:60,at:10,estimate:{x:a.p.x+25,y:a.p.y},uncertainty:35,role:'watch'};
 const controller=createEnemyDecisionController({
  approach:()=>{},cachedEnemyRoute:()=>[],requestClearFireStep:()=>false,
  inSight:()=>false,enemies,hear(){},battleEvent(){}
 });
 controller.decide(s,a,1/60);
 assert.equal(a.objectivePressure?.phase,'objective-threatened');
 assert.equal(a.objectivePressure?.witness,undefined);
 assert.equal(objectivePressurePhase(a.objectivePressure,16),'routine');
});
