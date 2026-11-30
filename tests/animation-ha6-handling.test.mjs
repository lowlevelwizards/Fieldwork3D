import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {handlingBendGuide,handoffShoulder,handoffPalmYaw,handlingContinuityAllowed}
 from '../src/breach-handling-continuity.ts';
import {solveTwoBone,ARM_LIMITS} from '../src/breach-ik.ts';
import {sampleHandlingTransition} from '../src/breach-pose-transition-director.ts';
import {handlingProfile} from '../src/breach-handling-profiles.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {initialWeaponConfiguration,setWeaponAttachment} from '../src/equipment-weapon-assemblies.ts';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
test('HA6 bend arc keeps exact endpoints, inputs and rigid arm lengths',()=>{
 const shoulder=V(0,4,7),wrist=V(12,0,3),a=V(1,-6,4),b=V(5,-9,-2);
 const original=[a.toArray(),b.toArray()];
 let prev=null;
 for(let i=0;i<=40;i++){
  const t=i/40,p=handlingBendGuide(shoulder,wrist,a,b,1,t);
  const solution=solveTwoBone(shoulder,wrist,10,10,p,ARM_LIMITS);
  assert.ok(solution.reached);
  assert.ok(Math.abs(solution.joint.distanceTo(shoulder)-10)<1e-6);
  assert.ok(Math.abs(solution.joint.distanceTo(solution.effector)-10)<1e-6);
  if(prev)assert.ok(solution.joint.distanceTo(prev)<2);
  prev=solution.joint.clone();
 }
 assert.deepEqual(handlingBendGuide(shoulder,wrist,a,b,1,0).toArray(),a.toArray());
 assert.deepEqual(handlingBendGuide(shoulder,wrist,a,b,1,1).toArray(),b.toArray());
 assert.deepEqual([a.toArray(),b.toArray()],original);
});
test('HA6 shoulder and palm handoffs preserve reach and reverse deterministically',()=>{
 const shoulder=V(0,4,7),source=V(0,3.72,7),wrist=V(12,0,3);
 assert.deepEqual(handoffShoulder(shoulder,source,wrist,0).toArray(),source.toArray());
 assert.strictEqual(handoffShoulder(shoulder,source,wrist,1),shoulder);
 assert.strictEqual(handoffShoulder(shoulder,V(-80,4,7),wrist,0),shoulder);
 assert.equal(handoffPalmYaw(.7,0,0),.7);assert.equal(handoffPalmYaw(.7,0,1),0);
 assert.ok(Math.abs(handoffPalmYaw(.7,0,.5)-.35)<1e-9);
 assert.ok(Math.abs(handoffPalmYaw(3,-3,.5)-Math.PI)<1e-9);
 assert.equal(handlingContinuityAllowed({}),true);
 for(const key of ['firing','aiming','down','surrender','actionOwned','unarmed'])
  assert.equal(handlingContinuityAllowed({[key]:true}),false);
});
test('HA6 live retarget snapshots visible bend planes, never replay history',()=>{
 const r={lastHandling:'low',lastHandlingAt:0,autoHandling:null,
  handlingProfile:handlingProfile('low','carbine'),weapon:new THREE.Group(),
  arms:[{bend:V(0,-1,-1)},{bend:V(0,-1,1)}]};
 const p={seconds:1,weapon:'carbine',down:false,surrender:false,aiming:false,
  firing:false,reload:0,authoredHandlingPreview:true};
 const first=sampleHandlingTransition(r,p,'ready').active;
 assert.deepEqual(first.fromBends[0].toArray(),[0,-1,-1]);
 r.arms[0].bend.set(2,-3,-4);
 assert.deepEqual(first.fromBends[0].toArray(),[0,-1,-1]);
 const next=sampleHandlingTransition(r,{...p,seconds:1.1},'short').active;
 assert.deepEqual(next.fromBends[0].toArray(),[2,-3,-4]);
 assert.equal(sampleHandlingTransition(r,{...p,seconds:.2,deterministic:true},'low').active,undefined);
});
const base={x:0,z:0,heading:0,velocity:0,seconds:1,stride:0,posture:'stand',
 injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,
 lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,
 turning:0,deterministic:true,poseV3Preview:true,poseV4ReloadPreview:true,
 poseDiagnostics:false};
test('HA6 real rig sidearm draw/reversal preserves output, endpoints and issued mesh',()=>{
 const a=createOperatorRig('ha6-pair','blue',true),b=createOperatorRig('ha6-pair','blue',true);
 const equipment={...initialEquipmentLoadout(),secondary:initialSecondaryEquipment('ha6-pair','glock-g19x')};
 let changed=0;
 try{
  for(const fraction of [0,.08,.1,.2,.35,.5,.7,.85,1,.7,.35,.1,0]){
   const p={...base,equipment,secondarySwitch:{active:fraction===1?'secondary':'primary',
    desired:fraction===0?'primary':'secondary',fraction}};
   const before=JSON.stringify(equipment);
   poseOperator(a,p,0);poseOperator(b,{...p,authoredHandlingPreview:true},0);
   const x=captureAnimationQuality(a,1),y=captureAnimationQuality(b,1);
   assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])
    assert.deepEqual(y.slots[id],x.slots[id]);
   const difference=compareAnimationFrames(x,y);
   if(fraction===0||fraction===1)assert.equal(difference.frozenDrift,false);
   else if(difference.maxVisibleRotationRadians>.001)changed++;
   poseOperator(b,{...p,authoredHandlingPreview:true},0);
   assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,1)).frozenDrift,false);
   let count=0;b.root.traverse(o=>{if(o.userData.secondaryWeaponVisual)count++;});
   assert.equal(count,1);assert.equal(JSON.stringify(equipment),before);
  }
  assert.ok(changed>0);
 }finally{a.dispose();b.dispose();}
});

test('HA6 slung and held handoffs keep weapon fit and protected action endpoints',()=>{
 const a=createOperatorRig('ha6-slung','blue',true),b=createOperatorRig('ha6-slung','blue',true);
 const equipment={...initialEquipmentLoadout(),secondary:initialSecondaryEquipment('ha6-slung','glock-g19x')};
 const weaponConfiguration=setWeaponAttachment(initialWeaponConfiguration('carbine'),'sling','sling-two-point');
 try{
  for(const fraction of [0,.4,.45,.48,.495,.5,.55,.7,.9,1,.7,.495,0]){
   const p={...base,equipment,weaponConfiguration,
    secondarySwitch:{active:fraction===1?'secondary':'primary',desired:fraction===0?'primary':'secondary',fraction}};
   poseOperator(a,p,0);poseOperator(b,{...p,authoredHandlingPreview:true},0);
   const x=captureAnimationQuality(a,1),y=captureAnimationQuality(b,1);
   assert.equal(y.invalidSlots,0);
   assert.ok(a.weapon.position.distanceTo(b.weapon.position)<1e-7);
   assert.ok(a.weapon.quaternion.angleTo(b.weapon.quaternion)<1e-6);
   assert.equal(a.weapon.visible,b.weapon.visible);
   for(const id of ['leg-0-shoe','leg-1-shoe'])assert.deepEqual(y.slots[id],x.slots[id]);
   poseOperator(b,{...p,authoredHandlingPreview:true},-1);
   assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,1)).frozenDrift,false);
  }
  for(const weapon of ['carbine','rifle','smg','shotgun']){
   for(const handlingOverride of ['low','ready','high','short','ads']){
    const p={...base,weapon,weaponConfiguration:initialWeaponConfiguration(weapon),handlingOverride,aiming:true,firing:true,aimBlend:1};
    poseOperator(a,p,0);poseOperator(b,{...p,authoredHandlingPreview:true},0);
    assert.equal(compareAnimationFrames(captureAnimationQuality(a,1),captureAnimationQuality(b,1)).frozenDrift,false);
   }
  }
 }finally{a.dispose();b.dispose();}
});
