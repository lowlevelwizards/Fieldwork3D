import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {steadyCarryBends,trySteadyCarryArm} from '../src/breach-unified-upper-body.ts';
import {poseClearanceEnvelope} from '../src/breach-pose-clearance-envelope.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';
import {initialWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
const configuration=initialWeaponConfiguration('carbine');
const equipment=initialEquipmentLoadout();
test('HA18 stable arm reference is immutable, cached and keeps exact anatomy and grip',()=>{
 const owner={},shoulders=[new THREE.Vector3(1,4,-7),new THREE.Vector3(1,4,7)];
 const envelope=poseClearanceEnvelope('none','none','combat');
 const p={weapon:'carbine',configuration,handling:'low',envelope,shoulders,armorPush:0,visual:true};
 const a=steadyCarryBends(owner,p);
 assert.strictEqual(a,steadyCarryBends(owner,p));
 const before=a.map(v=>v?.toArray());
 let valid=0;
 for(let n=-20;n<=20;n++){
  const f=fitWeaponPose({...p,yaw:n*.001,recoil:0,aimBlend:0});
  for(let i=0;i<2;i++)if(a[i]){
   const target=i?f.primary:f.support;
   const s=trySteadyCarryArm(shoulders[i],target,a[i],i?1:-1,envelope,true);
   if(!s)continue;
   valid++;
   assert.ok(s.effector.distanceTo(target)<1e-4);
   assert.ok(Math.abs(s.joint.distanceTo(shoulders[i])-10)<1e-6);
   assert.ok(Math.abs(s.joint.distanceTo(s.effector)-10)<1e-6);
  }
 }
 assert.ok(valid>0,'at least one neutral reference must be viable');
 assert.deepEqual(a.map(v=>v?.toArray()),before);
});
test('HA18 actual rig preserves foot output, exact replay seek and active firing',()=>{
 const a=createOperatorRig('ha18-pair','blue',true),b=createOperatorRig('ha18-pair','blue',true),film=new LabDistanceMotionCache('run');
 try{
  for(const seconds of [.5,.8,1.3,2.4,.8]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,
    velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',
    reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,
    aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,
    gait:'run',handlingIntent:'run',equipment,weaponConfiguration:configuration,
    poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   poseOperator(a,{...p,steadyUpperBody:false},0);poseOperator(b,p,0);
   const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
   assert.equal(next.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
   poseOperator(b,p,-1);
   assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
   const shot={...p,handlingIntent:'engage',aiming:true,firing:true,aimBlend:1};
   poseOperator(a,{...shot,steadyUpperBody:false},0);poseOperator(b,shot,0);
   assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
 }finally{a.dispose();b.dispose();}
});
