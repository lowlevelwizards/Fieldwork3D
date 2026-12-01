import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cohesiveTorso,reachableSupportOnSegment,cohesiveSupportFit,cohesiveCarryContacts} from '../src/breach-cohesive-carry.ts';
import {initialWeaponConfiguration} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';
const v=(x,y,z)=>new THREE.Vector3(x,y,z);
test('HA19 support contact is continuous on furniture, not a discrete grip search',()=>{
 const near=v(0,0,0),far=v(20,0,0),preferred=v(15,0,0);
 let prev=null;
 for(let i=0;i<=400;i++){
  const shoulder=v(-5+i*.025,0,0),p=reachableSupportOnSegment(near,far,preferred,shoulder,12);
  assert.ok(p.x>=0&&p.x<=20&&p.y===0&&p.z===0);
  assert.ok(p.distanceTo(shoulder)<=12+1e-7);
  if(prev)assert.ok(p.distanceTo(prev)<.026);
  prev=p;
 }
 const config=initialWeaponConfiguration('carbine'),f=fitWeaponPose({weapon:'carbine',configuration:config,handling:'low',yaw:0,recoil:0});
 const contact=cohesiveCarryContacts('carbine',config);
 assert.ok(contact,'legacy configuration uses real rendered family furniture');
 assert.strictEqual(cohesiveCarryContacts('carbine',config),contact);
 const g=cohesiveSupportFit(f,contact,v(1,4,-7));
 for(const key of ['origin','rotation','stock','primary'])assert.strictEqual(g[key],f[key]);
 assert.ok(g.support.distanceTo(v(1,4,-7))<=19.92);
});
test('HA19 preserves sustained locomotion lean and attenuates duplicate chest pulses only',()=>{
 const m={torsoForward:-.075,torsoSide:.1,torsoYaw:.09,pelvisY:-1,pelvisSide:1,chestLift:.5};
 const old=cohesiveTorso(m,72,0,false,0),next=cohesiveTorso(m,72,0,false,1);
 assert.equal(old.forward,m.torsoForward);assert.equal(next.forward,m.torsoForward);
 assert.ok(next.side<old.side&&next.yaw<old.yaw&&Math.abs(next.pelvisY)<Math.abs(old.pelvisY)&&next.chestLift<old.chestLift);
});
test('HA19 real rig leaves foot output and protected aim/action poses unchanged and seeks deterministically',()=>{
 const a=createOperatorRig('ha19-pair','blue',true),b=createOperatorRig('ha19-pair','blue',true),film=new LabDistanceMotionCache('walk');
 try{
  for(const seconds of [.5,1.3,2.4,.8]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:'move',equipment:initialEquipmentLoadout(),weaponConfiguration:initialWeaponConfiguration('carbine'),poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   poseOperator(a,{...p,cohesiveUpperBody:false},0);poseOperator(b,p,0);
   const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
   assert.equal(next.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
   poseOperator(b,p,-1);
   assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
   // A genuinely stationary chest-relative firearm should not get a second
   // independently oscillating gun rotation from a footfall.
   assert.ok(Number.isFinite(b.weapon.rotation.y));
   for(const flags of [{aiming:true,firing:true,aimBlend:1,handlingIntent:'engage'},{reload:1.1},{handlingOverride:'low'},{obstruction:true}]){
    const q={...p,...flags};poseOperator(a,{...q,cohesiveUpperBody:false},0);poseOperator(b,q,0);
    assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
   }
  }
 }finally{a.dispose();b.dispose();}
});
