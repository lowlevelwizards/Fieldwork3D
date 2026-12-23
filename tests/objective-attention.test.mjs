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

import {personallyWitnessedObjectiveNotice,receiveObjectiveNotice,objectiveInspectionDeadline} from '../src/breach-ai-mission-response.ts';
import {newAwareness} from '../src/breach-awareness.ts';

test('local objective notices carry phase and expiry, never hidden position or contributor',()=>{
 const witness=rememberObjectiveWitness(renewObjectivePressure(undefined,4,9,true),
  {id:'blue-1',p:{x:10,y:20}});
 const departing=observeObjectiveDeparture(witness,5,{id:'blue-1',p:{x:100,y:20}});
 assert.equal(personallyWitnessedObjectiveNotice(departing,5,'blue-2'),undefined);
 const notice=personallyWitnessedObjectiveNotice(departing,5,'blue-1');
 assert.deepEqual(notice,{phase:'objective-departing',until:14});
 const received=receiveObjectiveNotice(undefined,6,notice);
 assert.deepEqual(received,{phase:'objective-departing',until:14,reported:true});
 assert.equal(personallyWitnessedObjectiveNotice(received,6,'blue-1'),undefined,'hearsay is not a witness');
 assert.equal(renewObjectivePressure(received,12,5,false),received);
 assert.equal(receiveObjectiveNotice(undefined,14,notice),undefined);
 assert.equal(receiveObjectiveNotice(witness,6,notice),witness,'personal evidence outranks hearsay');
 const laterWitness=rememberObjectiveWitness(renewObjectivePressure(received,7,9,true),
  {id:'blue-2',p:{x:20,y:20}});
 assert.equal(laterWitness.phase,'objective-secured');
 assert.equal(laterWitness.witness.contributorId,'blue-2');
});

test('a newly escalated inspection can conclude its pause earlier, never restart it',()=>{
 assert.equal(objectiveInspectionDeadline(0,2,10,undefined),12);
 const near={phase:'objective-threatened',until:20};
 assert.equal(objectiveInspectionDeadline(0,2,10,near),11.6);
 const departure={phase:'objective-departing',until:20};
 const earlier=objectiveInspectionDeadline(11.6,2,10.1,departure);
 assert.equal(earlier,11.4);
 assert.equal(objectiveInspectionDeadline(earlier,2,10.2,departure),earlier);
 assert.equal(objectiveInspectionDeadline(earlier,2,20,departure),earlier);
});

test('existing spoken report delivers mission context only to audible group listeners',()=>{
 const s=newSession(),sender=enemies(s)[0];s.seconds=10;s.missionType='intel';
 sender.encounterGroupId='objective-group';
 const make=(id,offset,group=sender.encounterGroupId)=>({...sender,id,
  p:{x:sender.p.x+offset,y:sender.p.y},encounterGroupId:group,
  awareness:newAwareness(),suspicion:structuredClone(sender.suspicion),
  objectivePressure:undefined,intent:null,alert:'idle',surrendered:false,
  pendingNpcReport:undefined,nav:[],coordinationRole:null,coordinationUntil:0});
 const near=make('near',8),far=make('far',10000),other=make('other',12,'other-group');
 const roster=[sender,near,far,other];
 const controller=createEnemyDecisionController({
  approach:()=>{},cachedEnemyRoute:()=>[],requestClearFireStep:()=>false,
  inSight:()=>false,enemies:()=>roster,hear(){},battleEvent(){}
 });
 const report={id:901,senderId:sender.id,at:10,origin:{...sender.p},
  estimate:{x:sender.p.x+25,y:sender.p.y},uncertainty:35,deliveredTo:[],
  objectiveNotice:{phase:'objective-departing',until:16}};
 s.reports=[report];controller.distributeReports(s);
 assert.deepEqual(report.deliveredTo,[near.id]);
 assert.deepEqual(near.objectivePressure,{phase:'objective-departing',until:16,reported:true});
 assert.equal(far.objectivePressure,undefined);
 assert.equal(other.objectivePressure,undefined);
 assert.equal(near.awareness.observations.length,1,'the notice is not an extra observation');
 assert.equal(near.objectivePressure.witness,undefined);
 assert.equal(near.intent,null,'delivery does not overwrite the live job');
 controller.decide(s,near,1/60);
 assert.equal(near.coordinationRole,'investigate');
 assert.equal(near.objectivePressure.phase,'objective-departing');
});

import {rememberObjectiveProximity} from '../src/breach-ai-mission-response.ts';
test('observed departure from objective vicinity without a witnessed handoff stays suspected',()=>{
 const subject={id:'blue-1',p:{x:10,y:10}};
 const nearby=rememberObjectiveProximity(renewObjectivePressure(undefined,4,5,false),subject);
 assert.equal(nearby.phase,'objective-threatened');
 const departed=observeObjectiveDeparture(nearby,5,{...subject,p:{x:80,y:10}});
 assert.equal(departed.phase,'objective-departure-suspected');
 assert.equal(personallyWitnessedObjectiveNotice(departed,5,subject.id),undefined);
 assert.equal(observeObjectiveDeparture(departed,6,{id:'blue-2',p:{x:200,y:0}}),departed);
 const actual=rememberObjectiveWitness(renewObjectivePressure(departed,6,9,true),subject);
 assert.equal(actual.phase,'objective-secured');
 assert.equal(actual.witness.proximityOnly,undefined);
 assert.equal(personallyWitnessedObjectiveNotice(actual,6,subject.id).phase,'objective-secured');
});

test('moving toward the assigned objective is not departure and firsthand-context reports can improve suspicion',()=>{
 const objective={x:0,y:0},subject={id:'blue-1',p:{x:80,y:0}};
 const near=rememberObjectiveProximity(renewObjectivePressure(undefined,4,5,false),subject,objective);
 assert.equal(observeObjectiveDeparture(near,5,{...subject,p:{x:15,y:0}}),near);
 assert.equal(observeObjectiveDeparture(near,5,{...subject,p:{x:100,y:0}}),near);
 assert.equal(observeObjectiveDeparture(near,5,{...subject,p:{x:140,y:0}}).phase,'objective-departure-suspected');
 const reported=receiveObjectiveNotice(near,5,{phase:'objective-departing',until:10});
 assert.equal(reported.phase,'objective-departing');
 assert.equal(reported.witness,undefined);
 assert.equal(reported.reported,true);
});
