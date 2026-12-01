import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {settledPassiveFit} from '../src/breach-unified-upper-body.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
test('HA22 settled passive fit is reused and invalidates on handling/build change',()=>{
 const r={},configuration=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1'),p={weapon:'carbine',handling:'ready',armorPush:0,configuration};
 const a=settledPassiveFit(r,p);assert.strictEqual(a,settledPassiveFit(r,{...p}));
 assert.notStrictEqual(a,settledPassiveFit(r,{...p,handling:'low'}));
});
test('HA22 single passive owner is deterministic, preserves HA21 shoes and leaves firing to prior authority',()=>{
 const a=createOperatorRig('ha22-pair','blue',true),b=createOperatorRig('ha22-pair','blue',true),film=new LabDistanceMotionCache('walk');
 const config=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
 try{
  for(const intent of ['hold','move','run'])for(const seconds of [.5,1.3,2.4,3.8,.8]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:intent,equipment:initialEquipmentLoadout(),weaponConfiguration:config,poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,poseDiagnostics:false};
   poseOperator(a,{...p,consolidatedCarry:false},0);poseOperator(b,p,0);
   const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
   assert.equal(b.root.userData.passiveCarryOwner,'chest-local');
   assert.equal(b.root.userData.poseV3CoordinatedReport,null);assert.equal(b.root.userData.poseV3SupportGrip,null);
   assert.equal(next.invalidSlots,0);assert.equal(a.hip.position.z,b.hip.position.z);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
   poseOperator(b,p,-1);assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
   const shot={...p,aiming:true,firing:true,aimBlend:1,handlingIntent:'engage'};
   poseOperator(a,{...shot,consolidatedCarry:false},0);poseOperator(b,shot,0);
   assert.equal(b.root.userData.passiveCarryOwner,null);
   assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
 }finally{a.dispose();b.dispose();}
});
