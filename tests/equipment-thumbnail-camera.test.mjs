import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {armoryShotPreset,frameArmoryObject,frameStudioArmoryObject,studioCatalogLightPositions}
 from '../src/equipment-thumbnail-camera.ts';

test('weapons render in a wide side profile; other categories use a distinct object angle',()=>{
 const weapon=armoryShotPreset('weapon');
 const head=armoryShotPreset('head');
 assert.ok(weapon.width/weapon.height>1.7);
 assert.ok(Math.abs(weapon.direction.z)>.95);
 assert.ok(Math.abs(head.direction.x)>.5);
 assert.ok(head.width/head.height<1.25);
});

test('all eight world-space corners fit the projected thumbnail with generous margin',()=>{
 const examples=[
  [new THREE.Box3(new THREE.Vector3(-52,-3,-2),
   new THREE.Vector3(52,3,2)),'weapon'],
  [new THREE.Box3(new THREE.Vector3(-4,-10,-4),
   new THREE.Vector3(5,10,4)),'small'],
  [new THREE.Box3(new THREE.Vector3(-8,-5,-13),
   new THREE.Vector3(6,7,13)),'belt'],
  [new THREE.Box3(new THREE.Vector3(-15,-18,-6),
   new THREE.Vector3(14,18,9)),'armor']
 ];
 for(const [bounds,category] of examples){
  const shot=frameArmoryObject(bounds,category);
  const camera=new THREE.PerspectiveCamera(34,
   shot.width/shot.height,.1,1200);
  camera.position.copy(shot.position);
  camera.lookAt(shot.center);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const point=new THREE.Vector3();
  for(let bits=0;bits<8;bits++){
   point.set((bits&1)?bounds.max.x:bounds.min.x,
    (bits&2)?bounds.max.y:bounds.min.y,
    (bits&4)?bounds.max.z:bounds.min.z).project(camera);
   assert.ok(Math.abs(point.x)<.88&&Math.abs(point.y)<.88,
    category+' corner '+bits+' clipped: '+JSON.stringify(point));
  }
 }
});

test('Studio weapon cards face the canonical positive-X front, with wide silhouette and projected margin',()=>{
 const bounds=new THREE.Box3(new THREE.Vector3(-32,-7,-3),new THREE.Vector3(24,5,3));
 const shot=frameStudioArmoryObject(bounds,'weapon');
 const direction=shot.position.clone().sub(shot.center).normalize();
 assert.ok(direction.x>.25&&direction.z>.8&&direction.y>0);
 const camera=new THREE.OrthographicCamera(-shot.halfWidth,shot.halfWidth,shot.halfHeight,-shot.halfHeight,.1,1200);
 camera.position.copy(shot.position);camera.lookAt(shot.center);camera.updateMatrixWorld(true);
 for(let bits=0;bits<8;bits++){
  const p=new THREE.Vector3(bits&1?bounds.max.x:bounds.min.x,bits&2?bounds.max.y:bounds.min.y,bits&4?bounds.max.z:bounds.min.z).project(camera);
  assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.9);
 }
});

test('catalog key and fill translate with item bounds and illuminate the camera-facing surface',()=>{
 const center=new THREE.Vector3(0,35,0),camera=new THREE.Vector3(-30,40,25);
 const a=studioCatalogLightPositions(center,camera);
 const offset=new THREE.Vector3(23,-70,17);
 const b=studioCatalogLightPositions(center.clone().add(offset),camera.clone().add(offset));
 for(const key of ['key','fill']){
  assert.ok(b[key].clone().sub(a[key]).distanceTo(offset)<1e-8);
  assert.ok(a[key].clone().sub(center).dot(camera.clone().sub(center))>0);
 }
});

test('Studio capture ratios match weapon and gear card frames, including compact sidearms',()=>{const bounds=new THREE.Box3(new THREE.Vector3(-12,-9,-3),new THREE.Vector3(12,9,3));for(const [category,ratio] of [['weapon',16/9],['sidearm',8/7],['head',8/7],['backpack',8/7]]){const shot=frameStudioArmoryObject(bounds,category);assert.equal(shot.width/shot.height,ratio);assert.ok(Math.abs(shot.halfWidth/shot.halfHeight-ratio)<1e-10);const camera=new THREE.OrthographicCamera(-shot.halfWidth,shot.halfWidth,shot.halfHeight,-shot.halfHeight,.1,1200);camera.position.copy(shot.position);camera.lookAt(shot.center);camera.updateMatrixWorld(true);for(let bits=0;bits<8;bits++){const p=new THREE.Vector3(bits&1?bounds.max.x:bounds.min.x,bits&2?bounds.max.y:bounds.min.y,bits&4?bounds.max.z:bounds.min.z).project(camera);assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.9);}}});

test('full operator portrait card fits tall bounds including equipment',()=>{const shot=frameStudioArmoryObject(new THREE.Box3(new THREE.Vector3(-20,0,-12),new THREE.Vector3(20,64,12)),'operator');assert.equal(shot.width/shot.height,5/7);assert.ok(shot.halfHeight>32);});
