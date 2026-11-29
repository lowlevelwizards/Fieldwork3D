import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {frameStudioArmoryObject,visibleArmoryBounds} from '../src/equipment-thumbnail-camera.ts';

test('visible thumbnail bounds exclude hidden alternatives and preserve transforms',()=>{
 const root=new THREE.Group(),small=new THREE.Mesh(new THREE.BoxGeometry(2,4,2)),hidden=new THREE.Group();
 hidden.visible=false;hidden.add(new THREE.Mesh(new THREE.BoxGeometry(100,100,100)));
 root.add(small,hidden);small.position.x=3;
 const b=visibleArmoryBounds(root);
 assert.deepEqual(b.min.toArray(),[2,-2,-1]);assert.deepEqual(b.max.toArray(),[4,2,1]);
});
test('orthographic thumbnail fits every projected corner with usable padding',()=>{
 for(const category of ['weapon','head','armor','rig','belt','backpack','small','top','legs','feet']){
  const bounds=new THREE.Box3(new THREE.Vector3(-2,-5,-3),new THREE.Vector3(8,12,5));
  const s=frameStudioArmoryObject(bounds,category);
  const c=new THREE.OrthographicCamera(-s.halfWidth,s.halfWidth,s.halfHeight,-s.halfHeight,.1,1200);
  c.position.copy(s.position);c.lookAt(s.center);c.updateMatrixWorld(true);
  let max=0;
  for(let i=0;i<8;i++){
   const v=new THREE.Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z).project(c);
   max=Math.max(max,Math.abs(v.x),Math.abs(v.y));assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1,category);
  }
  assert.ok(max>.8,category+' too small');
 }
});
