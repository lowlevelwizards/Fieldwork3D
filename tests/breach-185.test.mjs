import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {turnHierarchy} from '../src/breach-turn-hierarchy.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {canonicalRootOrientation} from '../src/operator-axis-convention.ts';
import {patientRootTransform} from '../src/breach-transport-patient-pose.ts';
import {Vector3} from 'three';
test('185: exactly one final pelvis/root yaw assignment in rig pose',()=>{
  const s=readFileSync(new URL('../src/breach-operator-animation-controller.ts',import.meta.url),'utf8');
  const pose=s.slice(s.indexOf('export function poseOperator('));
  assert.equal((pose.match(/r\.root\.rotation\.y=/g)||[]).length,0);
  assert.equal((pose.match(/r\.legacyYaw=/g)||[]).length,1);
  assert.equal((pose.match(/frame\.root\.quaternion\.copy\(/g)||[]).length,1);
  assert.match(pose,/const scheduledYaw=p\.pelvisYaw/);
  assert.match(pose,/const turn=turnHierarchy/);
});
test('185: head and torso yaw remain bounded',()=>{
  const r=turnHierarchy({pelvisYaw:0,bodyHeading:2.9,
    targetHeading:-2.9,speed:0,aiming:true});
  assert.ok(Math.abs(r.chestYaw)<=.7);
  assert.ok(Math.abs(r.headYaw)<=.43);
});

test('185: recorded pelvis owns ordinary root; transported patient owns its complete frame',()=>{
 const rig=createOperatorRig('c1-frame','blue',true);
 const base={x:100,z:120,heading:.85,velocity:0,seconds:2,stride:0,
  posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,
  lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,
  turning:0,deterministic:true,poseDiagnostics:false,pelvisYaw:-.25};
 const patient={mode:'drag',carrierId:'carrier',heading:1.65,roll:1.42,chest:{x:130,y:8.6,z:140},release:0,motion:0};
 try{
  const ordinary=()=>{
   rig.root.position.set(base.x,0,base.z);
   poseOperator(rig,base,1/60);
   assert.equal(rig.legacyYaw,base.pelvisYaw);
   assert.ok(rig.root.quaternion.angleTo(canonicalRootOrientation(rig.legacyPitch,base.pelvisYaw,rig.legacyRoll))<1e-6);
  };
  const carried=()=>{
   rig.root.position.set(base.x,0,base.z);
   poseOperator(rig,{...base,down:true,downProgress:1,transportPatient:patient},1/60);
   rig.root.updateMatrixWorld(true);
   const expected=patientRootTransform(patient,rig.root.scale.x);
   assert.equal(rig.legacyYaw,-patient.heading);
   assert.equal(rig.legacyPitch,0);assert.equal(rig.legacyRoll,patient.roll);
   assert.ok(rig.root.quaternion.angleTo(expected.quaternion)<1e-6);
   assert.ok(rig.root.position.distanceTo(expected.position)<1e-5);
   assert.ok(rig.chest.getWorldPosition(new Vector3()).distanceTo(new Vector3(patient.chest.x,patient.chest.y,patient.chest.z))<1e-4);
   assert.ok(rig.legGap.every(Number.isFinite));
   return rig.feet.map(f=>f.shoe.getWorldPosition(new Vector3()).toArray());
  };
  ordinary();const first=carried();ordinary();assert.deepEqual(carried(),first);
 }finally{rig.dispose();}
});
