import test from 'node:test';
import assert from 'node:assert/strict';
import {createCivilian} from '../src/breach-civilian-types.ts';
import {commitCivilianExtractions,sceneHandoverBlocker} from '../src/breach-operation-outcomes.ts';
import {suspectHandoverCare} from '../src/dispatch-handover-care.ts';
import {campaignIntelBalance,reconContract,researchContractThreat} from '../src/campaign-state.ts';
import {knownCivilianInFireLane} from '../src/breach-civilian-fire-safety.ts';
const p=(x,y=0)=>({x,y});
const person=(id,x,y=0,rescueTarget=false)=>{
 const c=createCivilian({id,role:'resident',persona:'steady',activity:'idle',position:p(x,y),heading:0,roomId:'room',appearanceSeed:1,isRescueTarget:rescueTarget});
 c.state='escorted';c.following='rook';return c;
};
test('CC0 physical civilian arrival archives only eligible people once, without removing escort',()=>{
 const reached=person('civ:arrived',110),remote=person('civ:remote',50);
 const operator={id:'rook',side:'blue',health:4,p:p(55)};
 const s={phase:'running',mission:'extract',scenario:{extract:p(100)},civilians:[reached,remote],operators:[operator]};
 assert.deepEqual(commitCivilianExtractions(s).map(c=>c.id),[reached.id]);
 assert.deepEqual(s.civilians,[remote]);assert.deepEqual(s.operators,[operator]);
 assert.equal(reached.following,null);assert.equal(s.extractedCivilians.length,1);
 assert.deepEqual(commitCivilianExtractions(s),[]);
});
test('CC0 a real extracted rescue target permits scene handover; missing-person recovery does not',()=>{
 const rescue=person('civ:rescue',100,0,true);
 const s={started:true,phase:'running',mission:'secure',missionType:'rescue',manualCloseout:true,scenario:{extract:p(100)},civilians:[rescue],operators:[{id:'rook',side:'blue',health:4,p:p(100)}]};
 assert.deepEqual(commitCivilianExtractions(s),[]);
 s.mission='extract';s.missingRecoveryTargetId='missing';
 assert.deepEqual(commitCivilianExtractions(s),[]);
 delete s.missingRecoveryTargetId;
 assert.equal(commitCivilianExtractions(s).length,1);
 assert.equal(sceneHandoverBlocker(s),null);
});
test('CC1 restraint and medical state are independent; stabilization prevents a modeled fatality',()=>{
 const a={id:'suspect',side:'red',health:0,injuryStage:3,downedAt:3,restrained:true,medical:{bloodLoss:3.5,wounds:[{bleeding:3,stabilized:false}]}};
 const unsafe=suspectHandoverCare([a])[0];
 assert.equal(unsafe.condition,'critical');assert.equal(unsafe.custody,'restrained');
 assert.equal(unsafe.outcome,'died-before-care');
 a.medical.wounds[0].stabilized=true;
 assert.equal(suspectHandoverCare([a])[0].outcome,'emergency-care');
});
test('CC4 caution extends only known-person safety, never physical hit volume',()=>{
 const c=person('civ:near',50,12);
 assert.equal(knownCivilianInFireLane(p(0),26,p(100),26,[c]),null);
 assert.equal(knownCivilianInFireLane(p(0),26,p(100),26,[c],true),c);
 assert.equal(knownCivilianInFireLane(p(0),26,p(100),26,[],true),null);
});
test('CC5 Dispatch evidence is scoped and analysis preserves receipts',()=>{
 const source={id:'source',status:'completed'},linked={id:'linked',followUpOf:'source',status:'available',objectiveIntel:'unknown'},other={id:'other',status:'available',objectiveIntel:'unknown'};
 const c={rules:{template:'dispatch'},contracts:[source,linked,other],activeContractId:null,intelligence:9,
 investigationEvidence:[{sourceCaseId:'source',scopeId:'source',receipt:{id:'phone',kind:'communications'}}]};
 assert.equal(campaignIntelBalance(c),1);
 assert.equal(campaignIntelBalance(c,'other'),0);
 assert.equal(reconContract(c,'other'),c);
 assert.equal(researchContractThreat(c,'other'),c);
 const next=reconContract(c,'linked');
 assert.equal(next.contracts[1].objectiveIntel,'approximate');
 assert.equal(next.investigationEvidence[0].analyzedFor,'linked');
 assert.equal(next.investigationEvidence[0].receipt.id,'phone');
 assert.equal(campaignIntelBalance(next),0);
});

import {civilianCommandEligible,civilianInteraction} from '../src/breach-civilian-context-selection.ts';
import {civilianNearMiss} from '../src/breach-civilian-fire-safety.ts';
import {civilianHandoverCare} from '../src/dispatch-handover-care.ts';
import {nvgPresentationGain} from '../src/equipment-night-vision.ts';
test('CC2 directed commands are distinct, state-gated and stoppable',()=>{
 const c=person('civ:orders',80);
 assert.equal(civilianCommandEligible(c,'evacuate','extract'),true);
 c.restrained=true;assert.equal(civilianCommandEligible(c,'evacuate','extract'),false);
 assert.equal(civilianCommandEligible(c,'unrestrain','extract'),true);
 c.restrained=false;c.following=null;c.directedMovement={kind:'evacuate',destination:p(100)};
 assert.equal(civilianCommandEligible(c,'stop-following','extract'),true);
 assert.equal(civilianCommandEligible(c,'evacuate','extract'),false);
 assert.equal(civilianInteraction('approach'),'approach-civilian');
 c.fear=.6;assert.equal(civilianCommandEligible(c,'reassure','extract'),true);
});
test('CC4 actual near misses exclude blocked paths, actual hit and remote civilians',()=>{
 const c=person('civ:near-miss',50,16);
 assert.equal(civilianNearMiss(p(0),p(100),26,26,[c]),true);
 assert.equal(civilianNearMiss(p(0),p(100),26,26,[c],c.id),false);
 assert.equal(civilianNearMiss(p(0),p(100),26,26,[c],undefined,()=>false),false);
 assert.equal(civilianNearMiss(p(0),p(30),26,26,[c]),false);
});
test('CC1 neutral support care retains clinical facts and never creates arrest',()=>{
 const c=person('civ:medical',80);
 assert.equal(civilianHandoverCare([c])[0].outcome,'released-to-support');
 c.health=0;c.downedAt=1;c.medical={bloodLoss:3.8,wounds:[{bleeding:3,stabilized:false}]};
 assert.equal(civilianHandoverCare([c])[0].outcome,'died-before-care');
 c.medical.wounds[0].stabilized=true;
 assert.equal(civilianHandoverCare([c])[0].outcome,'emergency-care');
});
test('NV2 optic gain increases in darkness and remains bounded',()=>{
 const dark=nvgPresentationGain(0,'night'),lit=nvgPresentationGain(1,'night');
 assert.ok(dark.brightness>lit.brightness);
 assert.ok(dark.noise>lit.noise);
 assert.ok(nvgPresentationGain(0,'night',true).brightness>dark.brightness);
 assert.ok(Number.isFinite(nvgPresentationGain(undefined,'night').brightness));
});
