import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {attachChestAtWaist,WAIST_TO_CHEST,doorLeanAngle,doorContactInChest} from '../src/breach-waist-anchor.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
test('HA23 torso rotates around the waist without changing its attachment length',()=>{
 const hip=new THREE.Object3D(),chest=new THREE.Object3D();hip.position.set(-.85,20.2,.3);
 for(let i=0;i<=100;i++){
  chest.rotation.set(.13,-.26,doorLeanAngle(25,i/100));
  attachChestAtWaist(hip,chest);
  const waist=chest.position.clone().add(new THREE.Vector3(0,-WAIST_TO_CHEST,0).applyEuler(chest.rotation));
  assert.ok(waist.distanceTo(hip.position)<1e-9);
  const world=new THREE.Vector3(25,19,8),root=new THREE.Vector3(2,0,1),rotation=new THREE.Euler(.03,-.4,.05);
  const local=doorContactInChest(world.clone(),root,rotation,chest);
  assert.ok(local.applyEuler(chest.rotation).add(chest.position).applyEuler(rotation).add(root).distanceTo(world)<1e-9);
 }
});
test('HA23 reload and legacy door tracks keep the actual waist attached; deterministic seeks and feet',()=>{
 const a=createOperatorRig('ha23-pair','blue',true),b=createOperatorRig('ha23-pair','blue',true);
 const config=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
 try{
 for(const track of ['door','reload','reload-retention','reload-interrupt']){
  const film=new LabDistanceMotionCache(track);
  for(const seconds of [.1,.3,.55,.8,1.0,1.2,1.5,.3]){
   const {motion:m,feet,state}=film.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon:'carbine',reload:m.reload,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:m.doorAt,doorPoint:track==='door'?{x:25.5,y:8}:undefined,doorMethod:'open',down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:'hold',equipment:initialEquipmentLoadout(),weaponConfiguration:config,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   poseOperator(a,{...p,anchoredActionTorso:false},0);poseOperator(b,p,0);
   const old=captureAnimationQuality(a,seconds),next=captureAnimationQuality(b,seconds);
   assert.equal(next.invalidSlots,0);
   if(b.root.userData.actionTorsoOwner==='waist-hinge'){
    const waist=b.chest.position.clone().add(new THREE.Vector3(0,-WAIST_TO_CHEST,0).applyEuler(b.chest.rotation));
    assert.ok(waist.distanceTo(b.hip.position)<1e-6,track+' '+seconds);
   }
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(next.slots[id],old.slots[id]);
   poseOperator(b,p,-1);assert.equal(compareAnimationFrames(next,captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
 }
 }finally{a.dispose();b.dispose();}
});
test('HA23 180 degree pivot continuously follows boot yaw with bounded support',()=>{
 const film=new LabDistanceMotionCache('turn-180');
 let prev=null,peak=0;
 for(let i=0;i<=480;i++){
  const {state}=film.sample(i/120);
  if(prev!==null)peak=Math.max(peak,Math.abs(Math.atan2(Math.sin(state.pelvisYaw-prev),Math.cos(state.pelvisYaw-prev))));
  prev=state.pelvisYaw;
 }
 assert.ok(peak<=.091);
 assert.ok(Math.abs(Math.atan2(Math.sin(prev+Math.PI),Math.cos(prev+Math.PI)))<.65);
});
