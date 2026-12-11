import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {consolidateStaticFixtureParts} from '../src/rendering/breach-fixture-draw-batching.ts';

test('B4/B8 operator rig retires each geometry/material once across repeated teardown',()=>{
 const rig=createOperatorRig('core-b-lifetime','blue',true);
 const geometry=new Set(),materials=new Set();
 rig.root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  geometry.add(node.geometry);
  for(const mat of Array.isArray(node.material)?node.material:[node.material])materials.add(mat);
  for(const g of Object.values(node.userData.garmentSegmentGeometries??{}))geometry.add(g);
 });
 const observed=new Map();
 for(const resource of [...geometry,...materials]){
  observed.set(resource,0);
  resource.addEventListener('dispose',()=>observed.set(resource,observed.get(resource)+1));
 }
 rig.dispose();rig.dispose();
 assert.ok(observed.get(rig.clothMaterial)===1);
 assert.ok(observed.get(rig.skinMaterial)===1);
 assert.ok(observed.get(rig.feet[0].upper.geometry)===1);
 assert.ok([...observed.values()].every(n=>n<=1),'no duplicate disposal notifications');
});

test('B5 incompatible vertex schema bypasses cloning and leaves source draws intact',()=>{
 const root=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 const b=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 b.geometry.deleteAttribute('uv');
 let clones=0;
 for(const mesh of [a,b]){
  const clone=mesh.geometry.clone.bind(mesh.geometry);
  mesh.geometry.clone=()=>{clones++;return clone();};
  root.add(mesh);
 }
 assert.equal(consolidateStaticFixtureParts(root).avoided,0);
 assert.equal(clones,0);assert.deepEqual(root.children,[a,b]);
 a.geometry.dispose();b.geometry.dispose();material.dispose();
});

test('B5 manual transforms survive batching, partial and reflected draws are kept',()=>{
 const root=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 const b=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 b.matrixAutoUpdate=false;b.matrix.makeTranslation(15,0,0);
 root.add(a,b);
 assert.equal(consolidateStaticFixtureParts(root).avoided,1);
 root.children[0].geometry.computeBoundingBox();
 assert.equal(root.children[0].geometry.boundingBox.max.x,16);
 root.children[0].geometry.dispose();root.clear();
 b.geometry.setDrawRange(0,3);a.scale.x=-1;root.add(a,b);
 assert.equal(consolidateStaticFixtureParts(root).avoided,0);
 assert.deepEqual(root.children,[a,b]);
 a.geometry.dispose();b.geometry.dispose();material.dispose();
});
