import test from 'node:test';
import assert from 'node:assert/strict';
import {createDistanceGait,advanceDistanceGait} from '../src/breach-distance-gait.ts';
import {createFootstepScheduler} from '../src/breach-footsteps.ts';
import {supportReach} from '../src/breach-support-zone.ts';
import {decideHybridStep} from '../src/breach-hybrid-step-planner.ts';
import {hybridLanding} from '../src/breach-hybrid-landing.ts';
import {footSwingClear,footAnchorClear} from '../src/breach-navigation.ts';
import {newSession} from '../src/breach-game.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
const pt=(x,y)=>({x,y});
const input={time:1,position:pt(100,100),rootYaw:-Math.PI/2,facingYaw:Math.PI/2,travelYaw:Math.PI/2,speed:27,turning:.8,posture:'stand',injury:0,down:false,gait:'walk'};
test('C3 moving orientation transition chooses the support with least nominal hip margin',()=>{
 for(const sign of [-1,1]){
  const s=createDistanceGait();s.pelvisYaw=0;s.lastStepAt=0;s.lastStepFoot=sign===1?0:1;
  s.mode='strafe-right';s.shuffleLead=sign===1?1:0;s.shuffleNext='lead';
  const endangered=sign===1?0:1;
  const p={...input,rootYaw:-sign*Math.PI/2,facingYaw:sign*Math.PI/2,travelYaw:sign*Math.PI/2};
  s.feet[0].plantedAt=pt(100,94);s.feet[1].plantedAt=pt(100,106);
  s.feet[endangered].plantedAt=pt(100,100-sign*13);
  const reach=supportReach(s.feet,p,s.pelvisYaw);
  assert.ok(reach[endangered].margin<reach[1-endangered].margin);
  const request=decideHybridStep(s,p,.45,.1);
  assert.equal(request.index,endangered);assert.equal(request.reason,'turn');
 }
});
test('C3 landing still rejects a candidate when the straight environmental sweep is blocked',()=>{
 const s=createFootstepScheduler(),p={...input,rootYaw:0,facingYaw:0,travelYaw:0,speed:12,footAllowed:()=>true};
 for(let i=0;i<2;i++){s.feet[i].plantedAt=pt(100,100+(i===0?-5.6:5.6));}
 const good=hybridLanding(p,0,s.feet[1],s.feet[0],'forward',0);
 assert.ok(good.valid);
 let sweeps=0;
 const denied=hybridLanding({...p,footSwingAllowed:()=>{sweeps++;return false;}},0,s.feet[1],s.feet[0],'forward',0);
 assert.ok(sweeps>0);assert.equal(denied.valid,false);
});
test('C3 session sweep rejects crossing a wall even when endpoints are individually clear',()=>{
 const site={seed:1807,name:'C3 WALL',layout:'corridor',training:true,rooms:[],roomCount:0,doors:[],cover:[],
 walls:[{a:pt(160,30),b:pt(160,250)}],entrance:pt(100,100),
 spawn:[pt(100,100),pt(100,150),pt(100,180),pt(100,210)],enemies:[],windows:[],objective:pt(320,100),extract:pt(320,100),
 bounds:{minX:0,minY:0,maxX:400,maxY:320}};
 const s=newSession(0,undefined,'full-view','standard','hold',site),world=sessionWorldGeometry(s);
 const a=pt(140,100),b=pt(180,100);
 assert.equal(footAnchorClear(a,[],world),true);assert.equal(footAnchorClear(b,[],world),true);
 assert.equal(footSwingClear(a,b,[],world),false);
 assert.equal(footSwingClear(a,pt(145,105),[],world),true);
});
test('C3 repeated unchanged rejection is throttled and changed clearance is retried',()=>{
 const s=createDistanceGait();let blocked=false;
 const observations=[];
 const pose=(time,rootYaw)=>({...input,time,rootYaw,facingYaw:-rootYaw,position:pt(100,100),speed:0,travelYaw:0,
 footAllowed:()=>!blocked,diagnostic:e=>observations.push(e)});
 advanceDistanceGait(s,pose(0,0));blocked=true;
 for(let i=1;i<=90;i++)advanceDistanceGait(s,pose(i/60,-Math.PI/2));
 assert.ok(observations.some(e=>e.kind==='decision'&&e.status==='retry-wait'));
 assert.ok(observations.some(e=>e.kind==='result'&&!e.valid));
 assert.equal(s.stepsTaken,0);
 const before=s.feet.map(f=>({...f.plantedAt}));
 blocked=false;
 for(let i=91;i<=180;i++)advanceDistanceGait(s,pose(i/60,-Math.PI/2));
 assert.ok(s.stepsTaken>0);assert.notDeepEqual(s.feet.map(f=>f.plantedAt),before);
 assert.ok(s.feet.filter(f=>!f.contact).length<=1);
});

import {BOOT_MAX_STEP_YAW,BOOT_CORRECTIVE_MAX_STEP_YAW,angleDifference} from '../src/breach-foot-yaw.ts';
test('C3 pending route handoff does not spend transfer on a stationary settle',()=>{
 const s=createDistanceGait();s.lastStepAt=.5;s.lastStepFoot=0;s.pelvisYaw=0;
 s.mode='settle';s.feet[0].plantedAt=pt(100,94);s.feet[1].plantedAt=pt(90,106);
 const pause={...input,rootYaw:0,facingYaw:0,travelYaw:0,speed:0,turning:0};
 assert.equal(decideHybridStep(s,pause,0,0)?.reason,'settle');
 assert.equal(decideHybridStep(s,{...pause,travelPending:true},0,0),null);
});
test('C3 wider corrective yaw is candidate-validated and recorded exactly, normal locomotion cap remains',()=>{
 const s=createFootstepScheduler();
 s.feet[0].plantedAt=pt(100,94);s.feet[1].plantedAt=pt(100,106);
 const stationary={...input,speed:0,rootYaw:-Math.PI/2,turning:1,footAllowed:()=>true};
 const pivot=hybridLanding(stationary,0,s.feet[1],s.feet[0],'pivot',0);
 assert.ok(pivot.valid);
 const delta=Math.abs(angleDifference(s.feet[0].worldYaw,pivot.targetYaw));
 assert.ok(delta<=BOOT_CORRECTIVE_MAX_STEP_YAW+1e-9);
 const moving=hybridLanding({...stationary,speed:27},0,s.feet[1],s.feet[0],'forward',0);
 assert.ok(Math.abs(angleDifference(s.feet[0].worldYaw,moving.targetYaw))<=BOOT_MAX_STEP_YAW+1e-9);
 const gait=createDistanceGait();
 const base={...stationary,rootYaw:0,facingYaw:0,turning:0,time:0};
 advanceDistanceGait(gait,base);
 advanceDistanceGait(gait,{...stationary,time:1/60});
 assert.ok(gait.stepsTaken>0);
 const step=gait.feet[gait.lastStepFoot];
 const expected=hybridLanding({...stationary,time:1/60},gait.lastStepFoot,gait.feet[1-gait.lastStepFoot],{...step,worldYaw:step.fromYaw},'pivot',0);
 assert.ok(expected.valid);
 assert.equal(step.targetYaw,expected.targetYaw);
});

import {hybridPhaseDurations} from '../src/breach-hybrid-contact.ts';
import {supportedBootBearing,supportedPivotYaw} from '../src/breach-directional-gait.ts';
test('C3 supported bearing follows the circular midpoint instead of the opposite seam',()=>{
 assert.ok(Math.abs(Math.abs(supportedBootBearing(0,Math.PI-.03,-Math.PI+.03))-Math.PI)<1e-8);
 const a=supportedPivotYaw(0,Math.PI,0,0,true,1);
 const b=supportedPivotYaw(0,Math.PI,0,0,true,-1);
 assert.ok(a>0&&b<0);assert.ok(Math.abs(a+b)<1e-9);
});
test('C3 corrective transfer remains within existing running bounds; careful motion unaffected',()=>{
 const ordinary={...input,speed:53};
 const quick=hybridPhaseDurations({...ordinary,correctiveTransfer:true});
 const walk=hybridPhaseDurations(ordinary),run=hybridPhaseDurations({...ordinary,gait:'run'});
 assert.ok(quick.unload+quick.swing<walk.unload+walk.swing);
 assert.ok(quick.unload>=run.unload&&quick.swing>=run.swing);
 for(const restricted of [{gait:'squeeze'},{gait:'pie'},{posture:'crouch'},{injury:2}]){
  const p={...ordinary,...restricted};
  assert.deepEqual(hybridPhaseDurations({...p,correctiveTransfer:true}),hybridPhaseDurations(p));
 }
});
test('C3 toe projection and changing yaw are checked beyond the ankle-radius sweep',()=>{
 const site={seed:1807,name:'C3 BOOT WALL',layout:'corridor',training:true,rooms:[],roomCount:0,doors:[],cover:[],
 walls:[{a:pt(160,30),b:pt(160,250)}],entrance:pt(100,100),
 spawn:[pt(100,100),pt(100,150),pt(100,180),pt(100,210)],enemies:[],windows:[],objective:pt(320,100),extract:pt(320,100),
 bounds:{minX:0,minY:0,maxX:400,maxY:320}};
 const s=newSession(0,undefined,'full-view','standard','hold',site),world=sessionWorldGeometry(s);
 const a=pt(154,100),b=pt(155,100);
 assert.equal(footSwingClear(a,b,[],world),true,'ankle alone fits');
 assert.equal(footSwingClear(a,b,[],world,Math.PI,0),false,'rotated toe intersects wall');
 assert.equal(footSwingClear(a,b,[],world,Math.PI,Math.PI),true,'same route with clearance');
});
test('C3 changed session geometry invalidates a suppressed retry immediately',()=>{
 const s=createDistanceGait();let blocked=false,revision=0;
 const trace=[];
 const pose=(time,yaw)=>({...input,time,rootYaw:yaw,facingYaw:-yaw,position:pt(100,100),speed:0,travelYaw:0,
  clearanceRevision:revision,footAllowed:()=>!blocked,diagnostic:e=>trace.push(e)});
 advanceDistanceGait(s,pose(0,0));blocked=true;
 let tick=1;
 for(;tick<90;tick++){
  trace.length=0;advanceDistanceGait(s,pose(tick/60,-Math.PI/2));
  if(trace.some(e=>e.kind==='decision'&&e.status==='retry-wait'))break;
 }
 assert.ok(tick<90);assert.equal(s.stepsTaken,0);
 blocked=false;revision++;
 advanceDistanceGait(s,pose((tick+1)/60,-Math.PI/2));
 assert.ok(s.stepsTaken>0);
});

import {MissionRecorder} from '../src/breach-replay.ts';
import {team,planMove,stepSession,toggling} from '../src/breach-game.ts';
import {withTemporarySiteGeometry} from '../src/breach-core.ts';
import {stage1Snapshot,stage1DoorSite,stage1ContactSite} from './fixtures/breach-stage1-contract-runner.mjs';
import {bootOutlineClearance} from '../src/breach-gait-geometry.ts';
test('C3 signed 45/90/135/180-degree pivots keep a supported foot and immutable contact anchors',()=>{
 for(const sign of [-1,1])for(const angle of [Math.PI/4,Math.PI/2,Math.PI*3/4,Math.PI]){
  const gait=createDistanceGait();let prior;
  for(let tick=0;tick<=240;tick++){
   const time=tick/60,heading=sign*Math.min(angle,time*7.5);
   const feet=advanceDistanceGait(gait,{...input,time,rootYaw:-heading,facingYaw:heading,position:pt(100,100),
    travelYaw:0,speed:0,turning:Math.max(0,angle-Math.abs(heading)),turnSide:-sign,footAllowed:()=>true});
   assert.ok(feet.some(f=>f.contact));
   assert.ok(feet.every(f=>Number.isFinite(f.position.x)&&Number.isFinite(f.worldYaw)));
   if(feet.every(f=>f.contact))assert.ok(bootOutlineClearance(...feet)>=-.03);
   if(prior)for(let i=0;i<2;i++)if(feet[i].contact&&prior[i].contact)
    assert.deepEqual(feet[i].position,prior[i].position);
   prior=feet;
  }
  assert.ok(gait.stepsTaken>0&&gait.stepsTaken<20);
  assert.ok(Math.abs(angleDifference(gait.pelvisYaw,-sign*angle))<.15,'stationary pivot never coherently settles');
 }
});
test('C3 real generated, threshold and hostile sessions keep immutable sampled support and identical gameplay',()=>{
 const fixtures=[
  {seed:7},{seed:19},{site:stage1DoorSite(),door:true},{site:stage1ContactSite(),hostile:true}
 ];
 for(const fixture of fixtures){
  const run=record=>withTemporarySiteGeometry(null,()=>{
   const s=newSession(0,fixture.site?undefined:fixture.seed,'full-view','small','hold',
      fixture.site?structuredClone(fixture.site):undefined);
   const actors=team(s);
   if(fixture.door)assert.ok(planMove(s,actors[0].id,pt(310,350)));
   else if(!fixture.hostile)planMove(s,actors[0].id,s.site.entrance);
   const r=record?new MissionRecorder():null;
   r?.capture(s,true);toggling(s);const previous=new Map();let contacts=0;
   for(let tick=0;tick<240&&s.phase==='running';tick++){
    stepSession(s,1/60);if(!r)continue;r.capture(s);
    for(const a of s.operators){
     const e=r.motion.contactEvidence(a.id,s.seconds,a.p);
     assert.ok(e&&e.length===2);
     assert.ok(e.some(f=>f.target.contact));
     for(const f of e){
      assert.ok(Number.isFinite(f.target.position.x)&&Number.isFinite(f.target.position.y)&&Number.isFinite(f.target.worldYaw));
      const key=a.id+':'+f.foot,old=previous.get(key);
      if(f.supportIndex!==null&&old?.supportIndex===f.supportIndex)
       assert.deepEqual(f.target.position,old.target.position,'same recorded support slid');
      previous.set(key,f);contacts++;
     }
    }
   }
   if(r){assert.ok(contacts>0);const archive=r.motion.toArchive(),ids=s.operators.map(a=>a.id);
    const a=r.presentation(s.seconds*.5,ids);
    r.presentation(s.seconds,ids);r.presentation(0,ids);
    assert.deepEqual(r.presentation(s.seconds*.5,ids),a);assert.deepEqual(r.motion.toArchive(),archive);
   }
   return stage1Snapshot(s);
  });
  assert.deepEqual(run(true),run(false),'presentation gait altered authoritative engine outcomes');
 }
});

import {needsBriskCorrectiveTransfer} from '../src/breach-hybrid-contact.ts';
test('C3 brisk corner onset uses bounded transfer before substantial pelvis lag; steady strafing and careful motion do not',()=>{
 for(const sign of [-1,1]){
  const p={...input,speed:50,rootYaw:-sign*.1166667,facingYaw:sign*.1166667,travelYaw:sign*1.481382};
  const mode=sign>0?'strafe-right':'strafe-left';
  assert.equal(needsBriskCorrectiveTransfer(p,mode,0,.1166667),true);
  assert.equal(needsBriskCorrectiveTransfer(p,mode,0,0),false);
  assert.equal(needsBriskCorrectiveTransfer(p,'forward',0,.1166667),false);
  for(const restricted of [{gait:'pie'},{gait:'squeeze'},{gait:'run'},{posture:'crouch'},{injury:2},{speed:30},{down:true}]){
   assert.equal(needsBriskCorrectiveTransfer({...p,...restricted},mode,0,.1166667),false);
  }
  const ordinary=hybridPhaseDurations(p),quick=hybridPhaseDurations({...p,correctiveTransfer:true});
  assert.ok(quick.unload+quick.swing<ordinary.unload+ordinary.swing);
 }
});

test('C3 emergency cadence releases only actually overextended support after the other foot lands',()=>{
 for(const sign of [-1,1]){
  const s=createDistanceGait();s.pelvisYaw=0;s.lastStepAt=.85;s.lastStepFoot=sign>0?1:0;
  s.mode='forward';s.accumulated=0;
  const p={...input,speed:50,rootYaw:-sign*Math.PI/2,facingYaw:sign*Math.PI/2,travelYaw:sign*Math.PI/2,correctiveTransfer:true};
  const endangered=sign>0?0:1,other=1-endangered;
  s.feet[0].plantedAt=pt(100,94);s.feet[1].plantedAt=pt(100,106);
  s.feet[other].phase='landing';
  s.feet[endangered].plantedAt=pt(100,100-sign*13);
  assert.equal(decideHybridStep(s,p,.83,.1),null,'forecast alone does not release cadence');
  s.feet[endangered].plantedAt=pt(100,100-sign*20);
  assert.equal(decideHybridStep(s,{...p,time:.99},.83,.1),null);
  assert.equal(decideHybridStep(s,{...p,correctiveTransfer:false},.83,.1),null);
  const req=decideHybridStep(s,p,.83,.1);
  assert.equal(req?.index,endangered);assert.equal(req?.reason,'turn');
  s.feet[other].phase='swinging';s.feet[other].contact=false;
  assert.equal(decideHybridStep(s,p,.83,.1),null);
 }
});

test('landing forecast respects an imminent planned stop',()=>{
 const s=createFootstepScheduler();
 s.feet[0].plantedAt=pt(100,94);s.feet[1].plantedAt=pt(100,106);
 const p={...input,rootYaw:0,facingYaw:0,travelYaw:0,speed:27,footAllowed:()=>true};
 const normal=hybridLanding(p,0,s.feet[1],s.feet[0],'forward',0);
 const stopping=hybridLanding({...p,remainingTravel:2},0,s.feet[1],s.feet[0],'forward',0);
 assert.ok(normal.valid&&stopping.valid);
 assert.ok(normal.futurePelvis.x>102&&normal.position.x>stopping.position.x);
 assert.equal(stopping.futurePelvis.x,102);
});
