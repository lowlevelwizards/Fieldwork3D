import test from 'node:test';
import assert from 'node:assert/strict';
import {assessOperation} from '../src/breach-operations.ts';
import {moraleResponse} from '../src/breach-ai-morale.ts';
import {safeCivilianRoutePrefix} from '../src/breach-civilian-directed-route.ts';
import {groundActionWeight,groundWeaponWeight,GROUND_CONTACT_SECONDS} from '../src/breach-ground-action-pose.ts';
import {prepareHandsFree,restoreTemporarySidearm,beginRetentionTick} from '../src/breach-weapon-retention-live.ts';
import {armedPrecontactStyle} from '../src/breach-idle-life.ts';
import {sampleNpcHostile} from '../src/operator-lab-npc-poses.ts';
import {initialAuthorizations,normalizeAuthorizations,authorizationCost,validAuthorizationState,validAuthorizationReceipt,advanceAuthorizations} from '../src/dispatch-career-authorizations.ts';
import {newDispatchPatrolCareer} from '../src/dispatch-campaign-starter.ts';
import {careerEquipmentAllowed} from '../src/dispatch-career-equipment.ts';
import {advanceOptionalIntel} from '../src/breach-optional-intel.ts';
const p=(x,y=0)=>({x,y});
const base={assessmentVersion:2,outcome:'success',kind:'clear',elapsed:120,casualties:0,teamSize:2,shots:0,hits:0,objective:true,extracted:2};
test('G-O normalized live grades no longer saturate on bare success, and opportunity failures matter',()=>{
 const clean=assessOperation(base,true),weak=assessOperation({...base,woundedOperators:1,surrenderedTotal:3,unsecuredSurrenders:2,evidenceAvailable:2,recoveredIntel:0},true);
 assert.ok(clean.score>=90&&clean.score<100);assert.ok(weak.score<clean.score);
 assert.equal(clean.scoreComponents.reduce((n,x)=>n+x.amount,0),clean.score);
 assert.ok(assessOperation({...base,civilianTotal:2,civilianPlayerDown:1}).score<=69);
 assert.ok(assessOperation({...base,handoverUnresolvedThreats:1}).score<=89);
 assert.equal(assessOperation({...base,assessmentVersion:undefined}).score,100,'legacy API unchanged');
});
test('group confidence is bounded but meaningful across a larger fictional encounter',()=>{
 const ctx={perceivedPressure:.55,commanded:true,directedCommand:true,surprised:true,recentlySeenThreats:1};
 assert.equal(moraleResponse(.55,0,0,'guard',ctx),'surrender');
 assert.notEqual(moraleResponse(.55,0,0,'guard',{...ctx,nearbyAllies:5}),'surrender');
 assert.equal(moraleResponse(.55,0,0,'guard',{...ctx,nearbyAllies:5}),moraleResponse(.55,0,0,'guard',{...ctx,nearbyAllies:99}));
});
test('civilian route prefix retains safe travel without crossing unknown or blocked ground',()=>{
 const path=[p(24),p(48),p(72)];
 const known=q=>q.x<=40,clear=(a,b)=>b.x<=32;
 const result=safeCivilianRoutePrefix(p(0),path,known,clear);
 assert.ok(result.length);assert.ok(result.at(-1).x<=32);assert.ok(result.at(-1).x>=24);
 assert.deepEqual(safeCivilianRoutePrefix(p(0),path,()=>false,()=>true),[]);
});
test('body descent leads the firearm; contact and retrieval retain the exact floor seat',()=>{
 const action={order:1,kind:'place',elapsed:.18,point:p(10)};
 assert.ok(groundActionWeight(action)>groundWeaponWeight(action));
 assert.equal(groundWeaponWeight({...action,elapsed:GROUND_CONTACT_SECONDS}),1);
 assert.equal(groundWeaponWeight({...action,kind:'retrieve',elapsed:0}),1);
});
test('the three new idle poses are deterministic live and lab variants',()=>{
 const state={side:'red',activity:'idle',alert:'idle',velocity:0,aim:0,health:4};
 assert.deepEqual([0,1,2].map(appearanceSeed=>armedPrecontactStyle({...state,appearanceSeed})),['relaxed','resting','uneasy']);
 for(const pose of ['relaxed','resting','uneasy'])assert.equal(sampleNpcHostile('host-'+pose,2).pose.precontact,pose);
});
test('legacy capability families retain previously granted variants and historical costs',()=>{
 const old={version:1,earned:['shotgun','load-carriage','smg'],credit:7,legacySuccessful:0};
 const next=normalizeAuthorizations(old);
 assert.equal(next.version,2);assert.equal(next.credit,7);
 for(const id of ['shotgun-variants','advanced-carriage','compact-variants'])assert.ok(next.earned.includes(id));
 assert.ok(validAuthorizationState(next));assert.equal(authorizationCost('shotgun'),12);assert.equal(authorizationCost('shotgun-variants'),6);
 assert.ok(validAuthorizationReceipt({version:1,earned:'shotgun',creditBefore:14,creditAfter:6,change:12}));
 const c=newDispatchPatrolCareer(812,false);
 const first={...c,dispatchAuthorizations:{...initialAuthorizations(),earned:['shotgun']}};
 assert.equal(careerEquipmentAllowed(first,'attachment','sling-traditional'),true);
 assert.equal(careerEquipmentAllowed(first,'attachment','sling-two-point'),true);
 assert.equal(careerEquipmentAllowed(first,'weapon-preset','r870-tactical-magpul'),false);
 assert.equal(careerEquipmentAllowed({...first,dispatchAuthorizations:{...first.dispatchAuthorizations,version:1}},'weapon-preset','r870-tactical-magpul'),true);
 const grant=advanceAuthorizations(initialAuthorizations(),{score:100,requestedDelta:9,seriousHarm:false,factors:[],version:1},{standing:100});
 assert.ok(validAuthorizationReceipt(grant.receipt));
});
test('automatic evidence gather preserves item until contact and cancels when out of reach',()=>{
 const item={id:'intel',p:p(0),discovered:true,collectedBy:null,collectedAt:null};
 const a={id:'rook',side:'blue',health:4,p:p(0)};
 const s={phase:'running',seconds:1,optionalIntel:[item],operators:[a],intelGather:{itemId:item.id,operatorId:a.id,elapsed:0,automatic:true}};
 assert.equal(advanceOptionalIntel(s,.1,()=>true),null);assert.equal(item.collectedBy,null);
 a.p=p(60);assert.equal(advanceOptionalIntel(s,.2,()=>true),null);assert.equal(s.intelGather,null);
 a.p=p(0);s.intelGather={itemId:item.id,operatorId:a.id,elapsed:0,automatic:true};
 assert.equal(advanceOptionalIntel(s,.25,()=>true).collectedBy,'rook');
});
test('temporary pistol holster restores only the prior drawn hand after the order',()=>{
 const a={health:4,side:'blue',plan:[{id:10,kind:'interact'}],reload:0,aim:0,velocity:0,equipment:{slots:{primary:'primary-none'},secondary:{weapon:'glock-g19-gen3'}},secondarySwitch:{active:'secondary',desired:'secondary',fraction:1}};
 for(let i=0;i<60;i++){beginRetentionTick(a,1/60);prepareHandsFree(a,1/60);}
 assert.equal(a.secondarySwitch.active,'holstered');
 assert.equal(restoreTemporarySidearm(a,1/60),false);
 a.plan=[];
 for(let i=0;i<60;i++){beginRetentionTick(a,1/60);restoreTemporarySidearm(a,1/60);}
 assert.equal(a.secondarySwitch.active,'secondary');
});

import {idleStanceShape} from '../src/breach-authored-idle.ts';
import {hostileIdleSupportAllowed} from '../src/breach-contextual-support-contact.ts';
import {physicalFacingBusy} from '../src/breach-facing-authority.ts';
test('supported idle requires a real contact and is distinct from relaxed standing',()=>{
 const a={side:'red',alert:'idle',health:4,velocity:0,aim:0,appearanceSeed:1,encounterReadiness:'relaxed',encounterActivity:'idle'};
 assert.equal(hostileIdleSupportAllowed(a),true);assert.equal(hostileIdleSupportAllowed({...a,alert:'engaging'}),false);
 assert.equal(armedPrecontactStyle({...a,activity:'idle',supported:true}),'supported');
 assert.notDeepEqual(idleStanceShape('resting',1,1),idleStanceShape('uneasy',1,1));
 assert.equal(idleStanceShape('resting',0,1).compression,0);
 assert.equal(sampleNpcHostile('host-supported',2).pose.physicalContact.anchor.id,'lab-support');
});
test('completed floor poses and incidental bracing cannot retain facing ownership',()=>{
 const a={plan:[],pace:'walk',primaryPlacement:{kind:'retrieved',elapsed:.5},physicalContact:{intent:'brace',releasedAt:null}};
 assert.equal(physicalFacingBusy(a),false);
 assert.equal(physicalFacingBusy({...a,primaryPlacement:{kind:'retrieve',elapsed:.4}}),true);
 assert.equal(physicalFacingBusy({...a,physicalContact:{intent:'door',releasedAt:null}}),true);
});

import {recentEvidenceHandoff} from '../src/breach-evidence-handoff.ts';
test('evidence handoff is one short live pose at the verified collector, never replay or a different item',()=>{
 const item={id:'note',discovered:true,collectedBy:'rook',collectedAt:2};
 const a={id:'rook',side:'blue',health:4,physicalContact:{intent:'environment',anchor:{id:'note'}}};
 const s={phase:'running',seconds:2.1,operators:[a]};
 assert.equal(recentEvidenceHandoff(s,item),'rook');assert.equal(recentEvidenceHandoff(s,item,true),null);
 assert.equal(recentEvidenceHandoff({...s,seconds:2.4},item),null);
 assert.equal(recentEvidenceHandoff({...s,phase:'won'},item),null);
 assert.equal(recentEvidenceHandoff(s,{...item,id:'wrong'}),null);
 assert.equal(recentEvidenceHandoff(s,{...item,collectedBy:null}),null);
});

import {groundGripWeight} from '../src/breach-ground-action-pose.ts';
import {stepCivilianMovement} from '../src/breach-civilian-movement.ts';
test('routine success stays below S; verified contributions can earn S; misconduct limits grade',()=>{
 const routine=assessOperation({...base,elapsed:30,surrenderedTotal:1,unsecuredSurrenders:0});
 assert.ok(routine.score<=96);
 const exceptional=assessOperation({...base,elapsed:30,surrenderedTotal:3,unsecuredSurrenders:0,evidenceAvailable:2,recoveredIntel:2,weaponsAvailable:2,weaponsSecured:2});
 assert.ok(exceptional.score>=97);
 assert.ok(assessOperation({...base,restrainedSuspectImpacts:1}).score<=69);
});
test('partial route retains last safe point and explicit directed motion supersedes ambient dwell',()=>{
 const safe=safeCivilianRoutePrefix(p(0),[p(40)],q=>q.x<=24,()=>true);
 assert.equal(safe.at(-1).x,24);
 const c={id:'civil',p:p(0),health:4,injuryStage:0,state:'escorted',velocity:0,nav:[p(24)],goal:p(24),dwellUntil:100,retryAt:0,blockedTime:0,directedMovement:{kind:'evacuate',destination:p(24)}};
 stepCivilianMovement(c,1,1/60,()=>true,()=>false);
 assert.ok(c.p.x>0);
 assert.equal(c.directedMovement.kind,'evacuate');
});
test('ground recovery hands reach gradually then leave the floor on release',()=>{
 const action={order:1,kind:'retrieve',elapsed:0,point:p(10)};
 assert.equal(groundGripWeight(action),0);
 assert.equal(groundGripWeight({...action,elapsed:GROUND_CONTACT_SECONDS}),1);
 assert.equal(groundGripWeight({...action,kind:'placed',elapsed:0}),1);
 assert.equal(groundGripWeight({...action,kind:'placed',elapsed:1}),0);
});
test('grounded low-rest is a distinct quiet pose, never a combat action',()=>{
 const a={side:'red',activity:'resting',alert:'idle',velocity:0,aim:0,health:4,appearanceSeed:3};
 assert.equal(armedPrecontactStyle(a),'low-rest');
 assert.equal(armedPrecontactStyle({...a,alert:'engaging'}),undefined);
 assert.equal(sampleNpcHostile('host-low-rest',2).pose.precontact,'low-rest');
});

import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {NpcLabFootFilm} from '../src/operator-lab-npc-poses.ts';
import {captureAnimationQuality} from '../src/breach-animation-quality.ts';
test('low rest is visibly lowered with finite real rig output and no invented chair',()=>{
 const rig=createOperatorRig('go-rest','red',true);
 try{
  const standing=sampleNpcHostile('host-idle',2).pose;
  poseOperator(rig,{...standing,replayFeet:new NpcLabFootFilm('host-idle').sample(2)},0);
  const height=rig.hip.position.y;
  const rest=sampleNpcHostile('host-low-rest',2).pose;
  poseOperator(rig,{...rest,replayFeet:new NpcLabFootFilm('host-low-rest').sample(2)},0);
  const quality=captureAnimationQuality(rig,2);
  assert.ok(rig.hip.position.y<height-4);assert.equal(quality.invalidSlots,0);
  assert.ok(Number.isFinite(quality.ankleGap));
  assert.equal(armedPrecontactStyle({side:'red',activity:'idle',alert:'idle',velocity:0,aim:0,health:4,appearanceSeed:3,restEligible:true}),'low-rest');
 }finally{rig.dispose();}
});

test('seated Lab pose uses an explicit chair height and fixed feet, stands up before the track ends',()=>{
 const rig=createOperatorRig('go-seat','red',true),film=new NpcLabFootFilm('host-seated');
 try{
  const sample=t=>{const pose=sampleNpcHostile('host-seated',t).pose;poseOperator(rig,{...pose,replayFeet:film.sample(t)},0);return {x:rig.hip.position.x,y:rig.hip.position.y,quality:captureAnimationQuality(rig,t)};};
  const standing=sample(0),seated=sample(2),rising=sample(3.15),end=sample(4);
  assert.ok(seated.y<standing.y-4);assert.ok(seated.x< -7);
  assert.ok(rising.y>seated.y);assert.ok(end.y>seated.y+4);
  assert.equal(seated.quality.invalidSlots,0);assert.ok(Number.isFinite(seated.quality.ankleGap));
  for(const id of ['leg-0-shoe','leg-1-shoe'])assert.ok(standing.quality.slots[id].every((v,i)=>Math.abs(v-seated.quality.slots[id][i])<1e-5));
 }finally{rig.dispose();}
});
