import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FAMILY_PRESETS} from '../src/equipment-weapon-families.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {authoredRuntimePose,fitWeaponPose,stocklessMP5K} from '../src/breach-weapon-pose.ts';
import {bundledRuntimePoseLibrary,installRuntimePoseLibrary,getRuntimePoseLibrary} from '../src/breach-runtime-pose-library.ts';
import {cohesiveCarryContacts,cohesiveSupportFit} from '../src/breach-cohesive-carry.ts';

test('authored reference library transfers aim posture without overwriting five originals',()=>{
 const old=getRuntimePoseLibrary(),lib=bundledRuntimePoseLibrary();
 try{
  installRuntimePoseLibrary(lib);
  const before=JSON.stringify(getRuntimePoseLibrary());
  let count=0;
  for(const p of FAMILY_PRESETS){
   const cfg=selectWeaponFamilyPreset(initialWeaponConfiguration(p.weapon),p.id);
   if(stocklessMP5K(cfg))continue;
   const ready=authoredRuntimePose('ready',p.weapon,cfg);
   const ads=authoredRuntimePose('ads',p.weapon,cfg);
   const point=authoredRuntimePose('point',p.weapon,cfg);
   assert.ok(ready&&ads&&point,p.id);
   assert.ok(ads.targets.stock[1]>ready.targets.stock[1],p.id+' stock lift');
   assert.ok(ads.torso[2]<ready.torso[2],p.id+' forward lean');
   for(const pose of [ready,point,ads]){
    assert.ok(Object.values(pose.targets).flat().every(Number.isFinite),p.id);
    assert.ok(pose.targets.supportShoulder[0]<=5.8,p.id);
   }
   for(const mode of ['ready','ads']){
    const row=lib.poses['weapon:'+p.id]?.[mode];
    if(row)assert.deepEqual(authoredRuntimePose(mode,p.weapon,cfg),row.pose);
   }
   const a=fitWeaponPose({weapon:p.weapon,configuration:cfg,handling:'ready',yaw:0,recoil:0,aimBlend:0});
   const b=fitWeaponPose({weapon:p.weapon,configuration:cfg,handling:'ads',yaw:0,recoil:0,aimBlend:1});
   const mid=fitWeaponPose({weapon:p.weapon,configuration:cfg,handling:'point',yaw:0,recoil:0,aimBlend:.5});
   assert.ok(b.stock.y>a.stock.y,p.id+' runtime seat');
   assert.ok(Math.abs(mid.stock.y-(a.stock.y+b.stock.y)*.5)<1e-8,p.id+' continuous seat');
   const contacts=cohesiveCarryContacts(p.weapon,cfg);
   if(contacts){
    const s=new THREE.Vector3(...ads.targets.supportShoulder);
    const f=cohesiveSupportFit(b,contacts,s);
    const local=f.support.clone().sub(f.origin).applyQuaternion(new THREE.Quaternion().setFromEuler(f.rotation).invert());
    const lo=new THREE.Vector3(contacts.support.near.x*contacts.scale,contacts.support.near.y,contacts.support.near.z);
    const hi=new THREE.Vector3(contacts.support.far.x*contacts.scale,contacts.support.far.y,contacts.support.far.z);
    assert.ok(new THREE.Line3(lo,hi).closestPointToPoint(local,true,new THREE.Vector3()).distanceTo(local)<1e-7,p.id+' support furniture');
    assert.deepEqual(f.primary,b.primary);
    assert.deepEqual(f.rotation,b.rotation);
   }
   count++;
  }
  assert.ok(count>30);
  assert.equal(JSON.stringify(getRuntimePoseLibrary()),before);
 }finally{installRuntimePoseLibrary(old);}
});
