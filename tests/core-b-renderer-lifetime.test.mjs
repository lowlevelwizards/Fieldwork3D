import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig,compileTacticalRigHead} from '../src/breach-operator-rig.ts';
import {OperatorOutlinePass} from '../src/rendering/breach-operator-outline-pass.ts';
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
 for(const [resource,n] of observed)assert.ok(n<=1,`duplicate disposal: ${resource.type} ${resource.name||resource.uuid} (${n})`);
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

test('B4 each static hair style is one rigid mesh and quiet eyes remain individually addressable',()=>{
 const rig=createOperatorRig('core-b-hair','blue',true);
 try{
  compileTacticalRigHead(rig);
  const first=rig.visualKit.haircuts[0].children[0];
  compileTacticalRigHead(rig);
  assert.equal(rig.visualKit.haircuts[0].children[0],first,'compilation is idempotent');
  for(const style of rig.visualKit.haircuts){
   const parts=style.children.filter(o=>o instanceof THREE.Mesh);
   assert.equal(parts.length,1);
   assert.ok(parts[0].geometry.getAttribute('position').count>=24);
  }
  assert.equal(rig.visualKit.graphicMarks.children.filter(o=>o instanceof THREE.Mesh).length,1);
  assert.equal(rig.visualKit.eyeMarks.length,2);
  assert.notEqual(rig.visualKit.eyeMarks[0],rig.visualKit.eyeMarks[1]);
 }finally{rig.dispose();}
});

test('B8 outline pass releases only its owned GPU resources, once',()=>{
 const pass=new OperatorOutlinePass();
 const resources=[pass.target,pass.shader,pass.quadGeometry];
 const counts=resources.map(()=>0);
 resources.forEach((resource,i)=>resource.addEventListener('dispose',()=>counts[i]++));
 pass.clear();assert.deepEqual(counts,[0,0,0]);
 pass.dispose();pass.dispose();assert.deepEqual(counts,[1,1,1]);
});


test('B8 palette-derived gear variants share one release owner even when only the clone is attached',async()=>{
 const {gearMarkedMaterial,gearMaterialOwner}=await import('../src/operator-gear-pixel-art.ts');
 const source=new THREE.MeshStandardMaterial();
 const a=gearMarkedMaterial(source,'webbing',12,6),b=gearMarkedMaterial(source,'flap',12,6);
 assert.notEqual(a,b);assert.equal(gearMaterialOwner(a),source);assert.equal(gearMaterialOwner(b),source);
 let sourceDisposed=0,variantDisposals=0;
 source.addEventListener('dispose',()=>sourceDisposed++);
 for(const variant of [a,b])variant.addEventListener('dispose',()=>variantDisposals++);
 for(const owner of new Set([a,b,source].map(gearMaterialOwner)))owner.dispose();
 assert.equal(sourceDisposed,1);assert.equal(variantDisposals,2);
});
