import test from 'node:test';
import assert from 'node:assert/strict';
import {newRuntimePoseLibrary,parseRuntimePoseLibrary,poseScopeKey,resolveRuntimePose,resolveRuntimeContacts,installRuntimePoseLibrary,getRuntimePoseLibrary,withRuntimePosePreview} from '../src/breach-runtime-pose-library.ts';
import {AUTHORED_READY_CARRIES} from '../src/breach-authored-ready-carries.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
const config=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
test('PW v3 independent slots, exact override, family and class inheritance, validated contact vectors',()=>{
 const d=newRuntimePoseLibrary(),p=AUTHORED_READY_CARRIES.low;
 d.poses[poseScopeKey('family','ar-m4a1')]={low:{pose:p,quality:'tuned'}};
 d.poses[poseScopeKey('weapon','ar-m4a1')]={high:{pose:AUTHORED_READY_CARRIES.high,quality:'tuned'}};
 d.contacts['class:carbine']={support:[1,0,0],firing:[0,0,0],supportRotation:[0,0,0],firingRotation:[0,0,0]};
 const lib=parseRuntimePoseLibrary(JSON.stringify(d));
 assert.equal(resolveRuntimePose('carbine',config,'low',lib).key,'family:ar:carbine');
 assert.equal(resolveRuntimePose('carbine',config,'high',lib).key,'weapon:ar-m4a1');
 assert.equal(resolveRuntimePose('carbine',config,'ads',lib),null);
 assert.equal(resolveRuntimeContacts('carbine',config,lib).key,'class:carbine');
 assert.throws(()=>parseRuntimePoseLibrary(JSON.stringify({...d,contacts:{'class:carbine':{...d.contacts['class:carbine'],support:[99,0,0]}}})));
});
test('PW weapon-local contact correction follows actual rigid weapon; restore original library',()=>{
 const old=getRuntimePoseLibrary(),d=newRuntimePoseLibrary(),input={weapon:'carbine',configuration:config,handling:'ready',yaw:0,recoil:0,aimBlend:0};
 // Compare the same installed pose library before and after contact editing;
 // shipped authored fallbacks are now nonempty and must not be removed mid-comparison.
 installRuntimePoseLibrary(d);
 const before=fitWeaponPose(input);
 d.contacts['weapon:ar-m4a1']={support:[.5,-.5,0],firing:[0,0,0],supportRotation:[0,0,0],firingRotation:[0,0,0]};
 try{installRuntimePoseLibrary(d);const after=fitWeaponPose(input);assert.ok(after.origin.distanceTo(before.origin)<1e-8);assert.ok(after.support.distanceTo(before.support)>.1);assert.ok(after.primary.distanceTo(before.primary)<1e-8);}finally{installRuntimePoseLibrary(old);}
});

import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {authoredRuntimePose} from '../src/breach-weapon-pose.ts';
import * as THREE from 'three';
test('PW AKS-74U authored override follows real strafe rig, preserves foot anchors and uses one elbow guide',()=>{
 const old=getRuntimePoseLibrary(),d=newRuntimePoseLibrary(),cfg=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ak-aks74u'),rig=createOperatorRig('pw-ak','blue',true),film=new LabDistanceMotionCache('strafe-left');
 const pose=JSON.parse(JSON.stringify(AUTHORED_READY_CARRIES.low));pose.preset='ak-aks74u';
 d.poses['weapon:ak-aks74u']={ready:{pose,quality:'tuned'}};
 d.contacts['weapon:ak-aks74u']={support:[.25,0,0],firing:[0,0,0],supportRotation:[0,0,0],firingRotation:[0,0,0]};
 try{installRuntimePoseLibrary(d);assert.equal(authoredRuntimePose('ready','carbine',cfg).preset,'ak-aks74u');let prior=null;
 for(const seconds of [.4,.6,.8,1,1.2,1.4,1.6,1.8,2]){
  const {motion:m,feet,state}=film.sample(seconds),p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:'hold',equipment:initialEquipmentLoadout(),weaponConfiguration:cfg,poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,poseDiagnostics:true};
  rig.root.position.set(m.x,0,m.z);poseOperator(rig,p,0);assert.equal(rig.root.userData.runtimePoseOwner,'authored');
  const points=rig.arms.map(a=>a.lower.position.clone().multiplyScalar(2).sub(a.hand.position));
  assert.ok(points.every(v=>v.toArray().every(Number.isFinite)));if(prior)assert.ok(points.every((v,i)=>v.distanceTo(prior[i])<.001));prior=points;
  assert.ok(rig.feet.every((f,i)=>Math.abs(f.anchor.x-feet[i].position.x)<1e-5&&Math.abs(f.anchor.z-feet[i].position.y)<1e-5));
 }
 }finally{installRuntimePoseLibrary(old);rig.dispose();}
});
test('PW aimed authored roll preserves bore direction',()=>{
 const old=getRuntimePoseLibrary(),d=newRuntimePoseLibrary(),input={weapon:'carbine',configuration:config,handling:'ads',yaw:.23,recoil:1,aimBlend:1};
 const before=fitWeaponPose(input);d.poses['weapon:ar-m4a1']={ads:{pose:AUTHORED_READY_CARRIES.high,quality:'tuned'}};
 try{installRuntimePoseLibrary(d);const after=fitWeaponPose(input),axis=f=>new THREE.Vector3(1,0,0).applyEuler(f.rotation);assert.ok(axis(after).distanceTo(axis(before))<1e-8);}finally{installRuntimePoseLibrary(old);}
});
test('Workbench published comparison scopes the library and restores the edited runtime even on failure',()=>{
 const original=getRuntimePoseLibrary(),preview=newRuntimePoseLibrary();
 try{
  withRuntimePosePreview(preview,()=>{assert.deepEqual(getRuntimePoseLibrary(),preview);});
  assert.equal(getRuntimePoseLibrary(),original);
  assert.throws(()=>withRuntimePosePreview(preview,()=>{throw Error('comparison failure');}),/comparison failure/);
  assert.equal(getRuntimePoseLibrary(),original);
 }finally{installRuntimePoseLibrary(original);}
});
