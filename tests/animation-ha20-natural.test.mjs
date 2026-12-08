import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleCarryCadence,naturalCarryTorso,passiveCarryTurn,passiveChestTurn} from '../src/breach-natural-locomotion.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
const foot=(phase,progress)=>({phase,progress,position:{x:0,y:0},height:0,worldYaw:0,contact:phase!=='swinging'});
test('HA20 step transfer and rise are continuous at every phase boundary, even overlapping steps',()=>{
 const phases=['planted','unloading','swinging','landing','recovering','planted'];
 for(let i=0;i<phases.length-1;i++){
  const a=sampleCarryCadence([foot(phases[i],1),foot('swinging',.6)],78,0);
  const b=sampleCarryCadence([foot(phases[i+1],0),foot('swinging',.6)],78,0);
  assert.ok(Math.abs(a.transfer-b.transfer)<1e-9);
  assert.ok(Math.abs(a.rise-b.rise)<1e-9);
 }
 assert.equal(sampleCarryCadence([foot('planted',0),foot('planted',0)],0,0).transfer,0);
});
test('HA20 passive torso and gun turn do not wrap at 180 degrees or exceed anatomical bounds',()=>{
 for(const fn of [passiveCarryTurn,passiveChestTurn]){
  assert.ok(Math.abs(fn(Math.PI-1e-5)-fn(-Math.PI+1e-5))<.0001);
  for(let i=-360;i<=360;i++)assert.ok(Math.abs(fn(i*Math.PI/180))<.59);
 }
});
test('HA20 restores purposeful counter-rotation and does not reintroduce independent weapon sway',()=>{
 const m={torsoForward:0,torsoSide:0,torsoYaw:0,pelvisY:0,pelvisSide:0,chestLift:0};
 const a=naturalCarryTorso(m,78,0,false,1,{transfer:.8,rise:.4,gain:1},true);
 assert.ok(a.yaw<-.07&&a.side>.04&&a.chestLift>.4);
});
test('HA20 actual rig keeps shoe anchors and deterministic seeks across a full 180 turn',()=>{
 const a=createOperatorRig('ha20-pair','blue',true),b=createOperatorRig('ha20-pair','blue',true),film=new LabDistanceMotionCache('turn-180');
 const config=initialWeaponConfiguration('carbine'),equipment=initialEquipmentLoadout();
 try{
  for(const seconds of [.5,.9,1.3,1.8,2.3,3.1,.8]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:'move',equipment,weaponConfiguration:config,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   poseOperator(a,{...p,naturalCarryMotion:false},0);poseOperator(b,p,0);
   const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
   assert.equal(next.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
   poseOperator(b,p,-1);
   assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
   const shot={...p,aiming:true,firing:true,aimBlend:1,handlingIntent:'engage'};
   poseOperator(a,{...shot,naturalCarryMotion:false},0);poseOperator(b,shot,0);
   assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
 }finally{a.dispose();b.dispose();}
});
test('passive fallback without recorded feet bounds pivot yaw and preserves shot/foot authority',()=>{
 const a=createOperatorRig('ui4-fallback-a','blue',true),b=createOperatorRig('ui4-fallback-b','blue',true);
 const config=initialWeaponConfiguration('carbine');
 const core={x:0,z:0,heading:Math.PI/2,travelYaw:0,pelvisYaw:0,velocity:0,seconds:12,stride:0,
  posture:'stand',injury:0,weapon:'carbine',weaponConfiguration:config,reload:0,reloadDuration:1.8,
  lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,firing:false,turning:1.6,
  aimBlend:0,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,poseContactAudit:true,deterministic:true};
 try{
  poseOperator(a,{...core,naturalCarryMotion:false},0);poseOperator(b,core,0);
  const old=captureAnimationQuality(a,12),next=captureAnimationQuality(b,12);
  assert.equal(next.invalidSlots,0);
  assert.ok(next.gripWitness&&old.gripWitness);
  assert.ok(next.gripWitness.supportGap<=old.gripWitness.supportGap+1e-6,'passive pivot support gap must not grow');
  for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
  const shot={...core,aiming:true,firing:true,aimBlend:1,handlingIntent:'engage'};
  poseOperator(a,{...shot,naturalCarryMotion:false},0);poseOperator(b,shot,0);
  assert.equal(compareAnimationFrames(captureAnimationQuality(a,12),captureAnimationQuality(b,12)).frozenDrift,false);
 }finally{a.dispose();b.dispose();}
});

