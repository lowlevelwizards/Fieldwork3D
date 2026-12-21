/** OC1/2/6: physical withdrawal and partial settlement must remain truthful. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {requestWithdrawal,canConcludeWithdrawal,operationExitAuthorized,canHandOverScene,deriveOperationOutcome,requestSceneHandover}
 from '../src/breach-operation-outcomes.ts';
import {assessOperation} from '../src/breach-operations.ts';
import {newCampaign,acceptContract,resolveOperation,campaignIntelBalance,
 campaignSquadPresent,restoreDispatchReadiness,readCampaign,hireRecruit,campaignRecruitCost,assignOperatorToSlot,standDownCampaignDay,treatOperator}
 from '../src/campaign-state.ts';

const person=(id,x,health=4)=>({id,side:'blue',health,p:{x,y:0}});
const state=()=>({
 started:true,phase:'running',mission:'clear',
 scenario:{extract:{x:100,y:0}},operators:[
  person('rook',0),person('moss',99),person('ash',140,0)],
 withdrawalRequested:false
});

test('OC2 withdrawal request is reversible intent, never instant extraction',()=>{
 const s=state();
 assert.equal(requestWithdrawal(s),true);
 assert.equal(s.phase,'running');
 assert.equal(canConcludeWithdrawal(s),false);
 assert.equal(requestWithdrawal(s),false,'cannot double-author same decision');
 s.operators[0].p.x=100;
 assert.equal(canConcludeWithdrawal(s),true,
  'all mobile operators physically at extraction; downed person may remain');
 assert.equal(s.operators[2].p.x,140,'no casualty teleport');
 const training={...state(),site:{training:true}};
 assert.equal(requestWithdrawal(training),false);
 const beforeGo={...state(),started:false};
 assert.equal(requestWithdrawal(beforeGo),false);
});

test('OC1 classifies withdrawal, secured objectives and unrecovered personnel separately',()=>{
 const s=state();
 s.withdrawalRequested=true;
 s.withdrawalCompleted=true;
 s.phase='lost';
 s.mission='extract';
 s.operators[0].p.x=100;
 const o=deriveOperationOutcome(s);
 assert.equal(o.disposition,'withdrawn');
 assert.equal(o.objectiveSecured,true);
 assert.deepEqual(o.extractedOperatorIds,['rook','moss']);
 assert.deepEqual(o.evacuatedCasualtyIds,[]);
 assert.deepEqual(o.leftBehindOperatorIds,['ash']);
 s.operators[2].p.x=100;
 assert.deepEqual(deriveOperationOutcome(s).evacuatedCasualtyIds,['ash']);
 assert.deepEqual(deriveOperationOutcome({...s,phase:'won'}).leftBehindOperatorIds,[]);
 assert.equal(deriveOperationOutcome({...s,phase:'won'}).disposition,'completed');
 assert.equal(deriveOperationOutcome({...s,withdrawalCompleted:false}).disposition,
  'failed','a requested withdrawal is not a completed evacuation');
});

test('OC1 score rewards actual casualty evacuation and nonbinary withdrawal grade',()=>{
 const data={outcome:'failure',disposition:'withdrawn',kind:'clear',
  elapsed:85,casualties:1,teamSize:3,shots:10,hits:5,objective:false,extracted:2};
 const base=assessOperation(data,true);
 const rescued=assessOperation({...data,evacuatedCasualties:1},true);
 assert.equal(base.grade,'D');
 assert.ok(rescued.score>base.score);
 assert.ok(rescued.scoreComponents.some(c=>c.label==='CASUALTIES EVACUATED'));
 assert.equal(assessOperation({...data,disposition:'failed'}).grade,'F');
});

test('OC4 unrecovered casualty becomes MIA, not healed or declared dead',()=>{
 const original=newCampaign(8829),job=original.contracts[0];
 const c=acceptContract(original,job.id);
 const report={id:'mia-'+job.id,contractId:job.id,day:c.day,
  outcome:'failure',disposition:'withdrawn',grade:'D',elapsed:121,
  participatingIds:['rook','moss'],casualties:['moss'],
  stabilizedIds:[],evacuatedIds:[],extractedIds:['rook'],
  leftBehindIds:['moss'],objective:false,events:[]};
 const result=resolveOperation(c,report);
 const moss=result.operators.find(o=>o.id==='moss');
 assert.equal(moss.status,'lost','missing cannot deploy or self-heal');
 assert.equal(campaignSquadPresent(c),true);
 assert.equal(campaignSquadPresent(result),false,
  'deployment must block an assigned missing veteran');
 assert.equal(moss.missingSinceOperationId,report.id,'fate remains explicit');
 assert.equal(result.journal.filter(e=>e.kind==='withdrawal'&&
  e.operatorId==='moss').length,0,'missing casualty did not withdraw');
 assert.ok(result.journal.some(e=>e.kind==='operator-missing'&&
  e.operatorId==='moss'&&e.detail.includes('unconfirmed')));
 assert.equal(result.operators.find(o=>o.id==='rook').status,'available');
 assert.deepEqual(resolveOperation(result,report),result);
});

test('OC6 withdrawn operations keep verified partial intel, but never double reward',()=>{
 const base=newCampaign(9021),job=base.contracts[0];
 const c=acceptContract(base,job.id),before=campaignIntelBalance(c);
 const report={id:'operation-'+job.id,contractId:job.id,day:c.day,
  outcome:'failure',disposition:'withdrawn',grade:'D',elapsed:80,
  participatingIds:['rook','moss'],casualties:['moss'],
  stabilizedIds:['moss'],evacuatedIds:['moss'],extractedIds:['rook'],
  leftBehindIds:[],objective:false,objectiveSecured:false,
  intelRecovered:2,intelRecoveryBy:{rook:2},events:[]};
 const next=resolveOperation(c,report);
 assert.equal(campaignIntelBalance(next),Math.min(9,before+2));
 assert.equal(next.history.at(-1).disposition,'withdrawn');
 assert.equal(next.history.at(-1).intelRecovered,2);
 assert.ok(next.journal.some(e=>e.kind==='casualty-evacuated'));
 assert.equal(next.journal.filter(e=>e.kind==='intel-recovered'&&
  e.operatorId==='rook').length,1,'one evidence recovery career credit');
 const followup=next.contracts.find(k=>k.followUpOf===job.id);
 assert.ok(followup,'two real recovered intel pieces generate an actionable follow-up');
 assert.equal(followup.objectiveIntel,'approximate',
  'follow-up is more informed, not omniscient');
 assert.ok(followup.description.includes('physically recovered intelligence'));
 assert.deepEqual(resolveOperation(next,report),next,'one operation id, one reward');
 assert.deepEqual(c,acceptContract(base,job.id),'pure settlement');
 const withoutEvidence=resolveOperation(c,{...report,id:'no-evidence-'+job.id,
  intelRecovered:0});
 assert.equal(withoutEvidence.contracts.some(k=>k.followUpOf===job.id),false,
  'failure with no recovered evidence must not invent a new lead');
});

test('OL1 Dispatch physical withdrawal requires deliberate request and all mobile operators at exit',()=>{
 const s={...state(),manualCloseout:true,mission:'extract'};
 assert.equal(operationExitAuthorized(s),false,'one operator at exit must not finish');
 s.operators[0].p.x=100;
 assert.equal(operationExitAuthorized(s),false,'even the full team cannot auto-finish');
 s.operators[0].p.x=0;
 assert.equal(requestWithdrawal(s),true);
 assert.equal(operationExitAuthorized(s),false,'closeout intent is not physical extraction');
 s.operators[0].p.x=100;
 assert.equal(operationExitAuthorized(s),true);
 s.withdrawalRequested=false;
 assert.equal(operationExitAuthorized(s),false,'cancelled closeout keeps the mission open');
 assert.equal(operationExitAuthorized({...s,manualCloseout:false}),true,'legacy Quick Play unchanged');
 assert.equal(s.phase,'running','the gate itself never settles the mission');
});

import {createCampaignRules} from '../src/campaign-rules.ts';
import {optionalIntelRecovered} from '../src/breach-optional-intel.ts';

test('Dispatch handover is deliberate, requires a secured scene, and does not require physical exit',()=>{
 const s={...state(),manualCloseout:true,handoverRequested:true,mission:'extract',missionType:'clear',civilians:[]};
 assert.equal(canHandOverScene(s),true);
 assert.equal(canHandOverScene({...s,handoverRequested:false}),false);
 assert.equal(canHandOverScene({...s,phase:'planning'}),false);
 assert.equal(canHandOverScene({...s,mission:'secure'}),false);
 assert.equal(canHandOverScene({...s,manualCloseout:false}),false);
 assert.equal(canHandOverScene({...s,missingRecoveryTargetId:'missing'}),false);
 assert.equal(canHandOverScene({...s,operators:[...s.operators,{side:'red',health:4,surrendered:false}]}),false);
 assert.equal(canHandOverScene({...s,operators:[...s.operators,{side:'red',health:4,surrendered:true}]}),true);
 const settled=deriveOperationOutcome({...s,phase:'won',mission:'done',handoverCompleted:true});
 assert.deepEqual(settled.extractedOperatorIds,[],'no fictitious extraction even when someone is at exit');
 assert.deepEqual(settled.leftBehindOperatorIds,[],'secured scene is not abandonment');
 assert.deepEqual(settled.evacuatedCasualtyIds,[]);
});

test('Dispatch handover credits collected evidence, never merely discovered objects',()=>{
 const s={...state(),optionalIntel:[{id:'seen',discovered:true,collectedBy:null},{id:'hidden',discovered:false,collectedBy:null},{id:'collected',discovered:true,collectedBy:'rook',collectedAt:1}]};
 assert.deepEqual(optionalIntelRecovered(s),[]);
 assert.deepEqual(optionalIntelRecovered({...s,handoverCompleted:true}).map(i=>i.id),['collected']);
});

test('Dispatch readiness is department-funded and preserves loadout and recovery',()=>{
 const base=newCampaign(42731,createCampaignRules('dispatch'));
 const depleted={...base,supplies:{...base.supplies,ammo:0,medical:0,flash:0,wedges:0},operators:base.operators.map(o=>({...o,magazine:0,reserve:0,magazines:o.magazines.map(m=>({...m,rounds:0})),recoveryDays:3,armorCondition:{torso:0,head:0}}))};
 const ready=restoreDispatchReadiness(depleted);
 assert.equal(ready.funds,depleted.funds);
 assert.ok(ready.operators.every(o=>o.magazine>0&&o.recoveryDays===3));
 assert.ok(ready.supplies.flash>0);
 assert.deepEqual(ready.operators.map(o=>o.weaponConfiguration),depleted.operators.map(o=>o.weaponConfiguration));
 assert.equal(restoreDispatchReadiness({...depleted,activeContractId:'locked'}).activeContractId,'locked');
 const other={...depleted,rules:createCampaignRules('wasteland')};
 assert.equal(restoreDispatchReadiness(other),other);
});

test('Dispatch speed remains meaningful and bounded without extraction or cleanup bonus',()=>{
 const data={outcome:'success',kind:'rescue',dispatch:true,handover:true,elapsed:60,casualties:0,teamSize:4,shots:0,hits:0,objective:true,extracted:0};
 const fast=assessOperation(data,true);
 const slow=assessOperation({...data,elapsed:1800},true);
 assert.equal(fast.score,100);
 assert.equal(slow.score,94);
 assert.ok(slow.scoreComponents.some(c=>c.label==='RESPONSE EFFICIENCY'));
 assert.ok(!fast.scoreComponents.some(c=>c.label==='RESCUE EXTRACTION'));
});

import {casualtyCondition} from '../src/breach-casualty-status.ts';
import {newMedicalCondition,registerWound,stabilizeWound} from '../src/breach-medical-wounds.ts';
import {advanceDownedVitals} from '../src/breach-capture-vitals.ts';
import {newSession,debrief,team,completeSceneHandover} from '../src/breach-game.ts';
import {projectCareerReturn} from '../src/ui/campaign/career-return-summary.ts';

test('Step 2 persistent Dispatch identities are distinct and stable on round trip',()=>{
 const a=newCampaign(77328,createCampaignRules('dispatch'));
 const b=newCampaign(77328,createCampaignRules('dispatch'));
 assert.equal(new Set(a.operators.map(o=>o.callsign)).size,4);
 assert.equal(new Set(a.operators.map(o=>o.serviceName)).size,4);
 assert.ok(a.operators.every(o=>o.wardrobe.skinTone&&o.wardrobe.hairStyle&&o.wardrobe.hairTone));
 assert.deepEqual(a.operators.map(o=>[o.serviceName,o.callsign,o.wardrobe]),b.operators.map(o=>[o.serviceName,o.callsign,o.wardrobe]));
 const restored=readCampaign(JSON.stringify(a));assert.ok(restored);
 assert.deepEqual(restored.operators.map(o=>[o.serviceName,o.callsign,o.appearanceSeed]),a.operators.map(o=>[o.serviceName,o.callsign,o.appearanceSeed]));
 const old={...a,operators:a.operators.map(o=>({...o,serviceName:undefined,callsign:o.id.toUpperCase()}))};
 const migrated=readCampaign(JSON.stringify(old));assert.ok(migrated);
 assert.deepEqual(migrated.operators.map(o=>o.callsign),old.operators.map(o=>o.callsign));
});

test('Step 2 confirmed deaths are permanent; unverified downed personnel remain recoverable',()=>{
 const base=newCampaign(88119,createCampaignRules('dispatch'));
 const job=base.contracts[0],active=acceptContract(base,job.id);
 const report={id:'step2-death-'+job.id,contractId:job.id,day:active.day,outcome:'failure',grade:'F',elapsed:80,
  participatingIds:['rook','moss','ash','vale'],casualties:['rook','moss','ash'],deceasedIds:['rook'],
  leftBehindIds:['rook','moss'],stabilizedIds:['ash'],criticalIds:['moss'],evacuatedIds:['ash'],objective:false,events:[]};
 const settled=resolveOperation(active,report),dead=settled.operators.find(o=>o.id==='rook');
 assert.equal(dead.status,'lost');assert.equal(dead.confirmedDeathOperationId,report.id);
 assert.equal(dead.missingSinceOperationId,undefined);
 assert.equal(settled.operators.find(o=>o.id==='moss').missingSinceOperationId,report.id);
 assert.ok(!settled.contracts.some(k=>k.recoveryOperatorId==='rook'));
 assert.ok(settled.contracts.some(k=>k.recoveryOperatorId==='moss'));
 assert.ok(settled.journal.some(e=>e.kind==='operator-deceased'&&e.operatorId==='rook'));
 assert.equal(projectCareerReturn(settled).deceased[0].id,'rook');
 assert.equal(projectCareerReturn(settled).missing[0].id,'moss');
 assert.equal(treatOperator(settled,'rook'),settled);
 assert.equal(assignOperatorToSlot(settled,0,'rook'),settled);
 assert.deepEqual(settled.squadIds,['vale'],'deceased, missing and nondeployable Recovery leave no phantom assignment');
 assert.equal(campaignSquadPresent(settled),true,'the remaining ready operator can take an assignment');
 assert.equal(resolveOperation(settled,report),settled);
 const roundtrip=readCampaign(JSON.stringify(settled));assert.ok(roundtrip);
 assert.equal(roundtrip.operators.find(o=>o.id==='rook').confirmedDeathOperationId,report.id);
 assert.deepEqual(roundtrip.squadIds,settled.squadIds);
 assert.equal(campaignRecruitCost(settled),0);
 const recruit=hireRecruit(settled);assert.equal(recruit.funds,settled.funds);
 assert.equal(recruit.operators.length,settled.operators.length+1);
});

test('Step 2 a recovery day advances only living patients and real calendar time',()=>{
 const base=newCampaign(3277,createCampaignRules('dispatch'));
 const wounded={...base,operators:base.operators.map((o,i)=>i===0?{...o,recoveryDays:2,injuries:1}:o),contracts:base.contracts.map((k,i)=>i===0?{...k,deadline:base.day}:k)};
 const next=standDownCampaignDay(wounded);assert.equal(next.day,base.day+1);
 assert.equal(next.operators[0].recoveryDays,1);assert.equal(next.funds,wounded.funds);
 assert.equal(next.history.length,wounded.history.length);
 assert.equal(next.contracts.find(k=>k.id===wounded.contracts[0].id)?.status,'expired');
 assert.equal(treatOperator(wounded,'rook'),wounded,'cannot purchase instant medical clearance in Dispatch');
 assert.equal(standDownCampaignDay({...wounded,activeContractId:'locked'}).day,wounded.day);
});

test('Step 2 stabilization stops critical bleeding even at high accumulated loss; confirmed death never heals',()=>{
 const s=newSession(),actor=team(s)[0];actor.health=0;actor.injuryStage=3;actor.downedAt=0;
 registerWound(actor.medical,981,'leg',2,0);actor.medical.bloodLoss=3.2;
 assert.equal(casualtyCondition(actor.health,actor.injuryStage,actor.medical),'critical');
 stabilizeWound(actor.medical,981);
 assert.equal(casualtyCondition(actor.health,actor.injuryStage,actor.medical),'stabilized');
 assert.equal(advanceDownedVitals(actor,1/60,1,3),false);
 assert.equal(actor.health,0);
 const fatal=newMedicalCondition();registerWound(fatal,982,'leg',2,0);fatal.bloodLoss=3.99999;
 actor.medical=fatal;assert.equal(advanceDownedVitals(actor,1/60,2,3),true);
 assert.equal(casualtyCondition(actor.health,actor.injuryStage,actor.medical,actor.deathAt),'deceased');
 assert.deepEqual(debrief(s).deceasedCasualties,[actor.id]);
 assert.deepEqual(debrief(s).criticalCasualties,[]);
 assert.equal(advanceDownedVitals(actor,1/60,3,3),false);
 assert.equal(actor.deathAt,2);
});


test('IR0 handover confirmation queues intent in either live or paused phase',()=>{
 const base={...state(),manualCloseout:true,mission:'extract',missionType:'clear',civilians:[]};
 for(const phase of ['planning','running']){
  const s={...base,phase};
  assert.equal(requestSceneHandover(s),true);
  assert.equal(s.phase,phase,'confirmation never directly changes phase');
  assert.equal(requestSceneHandover(s),false,'duplicate confirmation rejected');
  assert.equal(canHandOverScene(s),phase==='running','fixed-tick authority remains intact');
 }
 for(const blocked of [{phase:'won'},{phase:'lost'},{started:false},{withdrawalRequested:true},{missingRecoveryTargetId:'missing'},{mission:'clear'},{manualCloseout:false},{site:{training:true}}]){
  const s={...base,...blocked};
  assert.equal(requestSceneHandover(s),false);
  assert.notEqual(s.handoverRequested,true);
 }
 const contested={...base,operators:[...base.operators,{side:'red',health:4,surrendered:false}]};
 assert.equal(requestSceneHandover(contested),true);
 assert.equal(canHandOverScene(contested),false,'confirmation never bypasses scene security');
});

test('Confirmed Dispatch handover completes immediately in planning or running without a GO tick',()=>{
 for(const phase of ['planning','running']){
  const s={...state(),phase,manualCloseout:true,mission:'extract',missionType:'clear',civilians:[],
   scenario:{extract:{x:100,y:0},objective:{x:20,y:0}},seconds:25,events:[],battleEvents:[],
   nextBattleId:1,semanticAudioEvents:[],nextSemanticAudioId:1};
  assert.equal(requestSceneHandover(s),true);
  assert.equal(completeSceneHandover(s,true),true);
  assert.equal(s.phase,'won');
  assert.equal(s.mission,'done');
  assert.equal(s.seconds,25);
  assert.equal(s.handoverRequested,false);
  assert.equal(s.handoverCompleted,true);
  assert.equal(s.battleEvents.length,1);
  assert.equal(completeSceneHandover(s,true),false);
  assert.equal(s.battleEvents.length,1);
  assert.deepEqual(deriveOperationOutcome(s).leftBehindOperatorIds,[]);
 }
});
test('Immediate confirmed handover cannot bypass scene safety',()=>{
 const s={...state(),phase:'planning',manualCloseout:true,mission:'extract',missionType:'clear',
  civilians:[],operators:[...state().operators,{id:'suspect',side:'red',health:4,surrendered:false}],
  seconds:10,events:[],battleEvents:[],nextBattleId:1,semanticAudioEvents:[],nextSemanticAudioId:1};
 assert.equal(requestSceneHandover(s),true);
 assert.equal(completeSceneHandover(s,true),false);
 assert.equal(s.phase,'planning');
 assert.equal(s.mission,'extract');
 assert.equal(s.handoverRequested,false);
 assert.notEqual(s.handoverCompleted,true);
 assert.equal(s.battleEvents.length,0);
});

import {missionText} from '../src/breach-mission-reporting.ts';
test('UI3 mission status separates handover, withdrawal objective and actual friendly extraction',()=>{
 const s={...state(),withdrawalRequested:true,extractedOperators:[person('vale',100),person('evacuated',100,0)]};
 assert.equal(missionText(s),'WITHDRAWAL · 1/2 MOBILE AT EXIT · 1 EXTRACTED · 1 CASUALTY EVACUATED');
 assert.equal(missionText({...s,phase:'lost',withdrawalCompleted:true,mission:'clear'}),'SQUAD WITHDRAWN · OBJECTIVE INCOMPLETE');
 assert.equal(missionText({...s,phase:'lost',withdrawalCompleted:true,mission:'extract'}),'SQUAD WITHDRAWN · OBJECTIVE SECURED');
 assert.equal(missionText({...s,phase:'won',handoverCompleted:true}),'COMPLETE — SCENE HANDED OVER');
 assert.equal(missionText({...s,phase:'planning',handoverRequested:true}),'HANDOVER REQUESTED · AWAITING CONFIRMATION');
 assert.equal(missionText({...s,operators:[...s.operators,{id:'hidden',side:'red',health:4,p:{x:0,y:0}}]}),missionText(s),'status must not disclose undiscovered hostile state');
});

test('UI3 linked custody reports lagging objective person without awarding extraction',()=>{
 const s={...state(),mission:'extract',missionType:'rescue',civilians:[{id:'person',rescueTarget:true,following:'rook',p:{x:54,y:0}}],rescue:{following:'rook',p:{x:54,y:0}}};
 s.operators[0].p.x=100;
 const before=JSON.stringify(s);
 assert.equal(missionText(s),'ESCORT AT EXIT · PERSON STILL OUTSIDE EXIT');
 assert.equal(JSON.stringify(s),before,'projection must be read only');
 s.civilians[0].p.x=64;
 assert.equal(missionText(s),'PERSON AND ESCORT AT EXIT · COMPLETE EXTRACTION');
 s.civilians[0].following=null;
 const unlinked=missionText(s);
 assert.equal(unlinked,'PERSON FOUND · ASSIGN ESCORT OR TRANSPORT');
 s.civilians[0].p.x=1000;
 assert.equal(missionText(s),unlinked,'unlinked position is not a live intel feed');
 assert.equal(s.phase,'running');
});
test('UI3 captured person position only reported while friendly custody is linked',()=>{
 const s={...state(),mission:'extract',missionType:'capture',captureTarget:'target'};
 s.operators[0].p.x=100;
 const target={id:'target',side:'red',health:4,restrained:true,escortLeaderId:'rook',p:{x:54,y:0}};
 s.operators.push(target);
 assert.equal(missionText(s),'ESCORT AT EXIT · CAPTIVE STILL OUTSIDE EXIT');
 target.p.x=64;
 assert.equal(missionText(s),'CAPTIVE AND ESCORT AT EXIT · VERIFY EXTRACTION');
 target.escortLeaderId=null;
 const unlinked=missionText(s);
 target.p.x=1000;
 assert.equal(missionText(s),unlinked);
 assert.equal(unlinked,'LIVING CAPTIVE REQUIRED · TREAT IF BLEEDING · ESCORT/DRAG/CARRY');
 assert.equal(s.phase,'running');
});
test('UI3 distinguishes courier at exit from physically archived intel courier',()=>{
 const s={...state(),mission:'extract',missionType:'intel',intelCarrierId:'rook'};
 assert.equal(missionText(s),'INTEL CARRIER MUST REACH EXIT · DOCUMENTS RECOVERED');
 s.operators[0].p.x=100;
 assert.equal(missionText(s),'INTEL CARRIER AT EXIT · COMPLETE EXTRACTION');
 s.extractedOperators=[s.operators.shift()];
 assert.equal(missionText(s),'INTEL EXTRACTED · ACCOUNT FOR REMAINING SQUAD');
 assert.equal(s.phase,'running');
});

test('Verified Dispatch custody overrides contradictory abandoned casualty IDs',()=>{
 const base=newCampaign(88119,createCampaignRules('dispatch'));
 const job=base.contracts[0],active=acceptContract(base,job.id);
 const report={id:'custody-'+job.id,contractId:job.id,day:active.day,outcome:'success',grade:'B',elapsed:90,
  participatingIds:['rook','moss','ash','vale'],casualties:['rook','moss','ash'],
  deceasedIds:['ash'],leftBehindIds:['rook','moss','ash'],handedOverIds:['rook','ash'],
  evacuatedIds:['moss'],stabilizedIds:['rook','moss'],criticalIds:[],objective:true,events:[]};
 const settled=resolveOperation(active,report);
 for(const id of ['rook','moss']){
  const o=settled.operators.find(o=>o.id===id);
  assert.notEqual(o.status,'lost');assert.ok(o.recoveryDays>0);
  assert.ok(!settled.contracts.some(k=>k.recoveryOperatorId===id));
 }
 const dead=settled.operators.find(o=>o.id==='ash');
 assert.equal(dead.confirmedDeathOperationId,report.id);
 assert.ok(!settled.squadIds.includes('ash'));
 const old={...settled,operators:settled.operators.map(o=>o.id==='rook'?{...o,status:'lost',missingSinceOperationId:report.id,recoveryDays:7}:o)};
 const repaired=readCampaign(JSON.stringify(old));assert.ok(repaired);
 assert.equal(repaired.operators.find(o=>o.id==='rook').status,'reserve');
 assert.equal(repaired.operators.find(o=>o.id==='rook').missingSinceOperationId,undefined);
 assert.equal(repaired.operators.find(o=>o.id==='ash').status,'lost');
 assert.equal(repaired.funds,old.funds);
 assert.deepEqual(repaired.appliedResults,old.appliedResults);
 const again=readCampaign(JSON.stringify(repaired));assert.ok(again);
 assert.deepEqual(again.journal,repaired.journal);
});

test('Dispatch may persist an empty team after every member is genuinely missing',()=>{
 const base=newCampaign(88120,createCampaignRules('dispatch'));
 const job=base.contracts[0],active=acceptContract(base,job.id);
 const report={id:'all-missing-'+job.id,contractId:job.id,day:active.day,outcome:'failure',grade:'F',elapsed:90,
  participatingIds:[...active.squadIds],casualties:[...active.squadIds],leftBehindIds:[...active.squadIds],
  stabilizedIds:[],criticalIds:[],evacuatedIds:[],objective:false,events:[]};
 const settled=resolveOperation(active,report);assert.deepEqual(settled.squadIds,[]);
 assert.ok(settled.operators.every(o=>o.status==='lost'));
 const saved=readCampaign(JSON.stringify(settled));assert.ok(saved);assert.deepEqual(saved.squadIds,[]);
 assert.equal(campaignSquadPresent(saved),false);
});
