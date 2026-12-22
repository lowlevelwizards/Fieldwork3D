import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {TacticalCosmeticBatches,tacticalCosmeticOwners} from '../src/rendering/tactical-cosmetic-batches.ts';
import {createOperatorRig,compileTacticalRigHead,poseOperator} from '../src/breach-operator-rig.ts';
import {updateOperatorAppearance} from '../src/breach-operator-appearance.ts';
import {applyStudioGraphicLighting} from '../src/operator-studio-graphic-lighting.ts';
import {APPROVED_GRAPHIC_LIGHTING} from '../src/operator-studio-light-lab.ts';
import {applyOperatorShadowLod} from '../src/operator-shadow-quality.ts';

test('tactical cosmetics reuse buffers; exact local transforms, visibility, and disposal remain source-owned',()=>{
 const owner=new THREE.Group(),nested=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const meshes=[new THREE.Mesh(new THREE.BoxGeometry(2,3,4),material),
  new THREE.Mesh(new THREE.BoxGeometry(3,2,1),material)];
 owner.add(meshes[0],nested);nested.add(meshes[1]);
 nested.position.x=7;nested.rotation.y=.4;meshes[1].scale.z=.8;
 const hidden=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);hidden.visible=false;owner.add(hidden);
 const other=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);other.castShadow=true;owner.add(other);
 const batcher=new TacticalCosmeticBatches();let first,disposals=0,sourceDisposals=0;
 meshes[0].geometry.addEventListener('dispose',()=>sourceDisposals++);
 try{
  owner.updateWorldMatrix(true,true);
  const expected=meshes.flatMap(m=>{
   const a=m.geometry.getAttribute('position');
   return Array.from({length:a.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld));
  });
  batcher.withBatches([owner],()=>{
   first=owner.children.find(m=>m.name==='tactical-cosmetic-batch');
   assert.ok(first);
   const p=first.geometry.getAttribute('position');
   assert.equal(p.count,expected.length);
   for(let i=0;i<p.count;i++)assert.ok(new THREE.Vector3().fromBufferAttribute(p,i).distanceTo(expected[i])<.00001);
   assert.ok(meshes.every(m=>!m.visible));assert.equal(other.visible,true);assert.equal(hidden.visible,false);
  });
  first.geometry.addEventListener('dispose',()=>disposals++);
  assert.ok(meshes.every(m=>m.visible));assert.equal(first.parent,null);
  // Moving the overall character/owner does not regenerate static geometry.
  owner.position.x=42;
  assert.throws(()=>batcher.withBatches([owner],()=>{
   assert.ok(owner.children.includes(first));throw Error('render failure');
  }));
  assert.ok(meshes.every(m=>m.visible));assert.equal(first.parent,null);
  assert.equal(disposals,0);
  // Appearance-dependent transforms are actually recompiled.
  nested.position.x=11;
  batcher.withBatches([owner],()=>assert.ok(!owner.children.includes(first)));
  assert.equal(disposals,1);
  // A hidden source stays hidden and is never in the batch.
  meshes[0].visible=false;
  batcher.withBatches([owner],()=>assert.equal(owner.children.some(m=>m.name==='tactical-cosmetic-batch'),false));
  assert.equal(meshes[0].visible,false);assert.equal(sourceDisposals,0);
 }finally{batcher.clear();for(const mesh of [...meshes,hidden,other])mesh.geometry.dispose();material.dispose();}
 assert.equal(sourceDisposals,1);
});

test('real operator wardrobe uses fewer visible draws without changing triangle count or persistent source mesh membership',()=>{
 const rig=createOperatorRig('test','blue',true);compileTacticalRigHead(rig);
 const batcher=new TacticalCosmeticBatches();
 const count=()=>{
  let draws=0,triangles=0;
  rig.root.traverseVisible(n=>{if(n instanceof THREE.Mesh&&n.geometry.getAttribute('position')?.count){
   draws++;triangles+=(n.geometry.index?.count??n.geometry.getAttribute('position').count)/3;
  }});
  return {draws,triangles};
 };
 try{
  const appearance={down:false,surrender:false};
  updateOperatorAppearance(rig,appearance);
  poseOperator(rig,{...appearance,x:0,z:0,heading:0,travelYaw:0,pelvisYaw:0,velocity:0,seconds:10,stride:0,posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,aiming:false,firing:false,turning:0,handlingOverride:'ready',poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,deterministic:true},0);
  applyStudioGraphicLighting(rig.root,APPROVED_GRAPHIC_LIGHTING);
  applyOperatorShadowLod(rig.root,'medium');
  const before=count();
  batcher.withBatches(tacticalCosmeticOwners(rig),()=>{
   const after=count();
   assert.ok(after.draws<before.draws,JSON.stringify({before,after}));
   assert.equal(after.triangles,before.triangles);
  });
  assert.deepEqual(count(),before);
 }finally{batcher.clear();rig.dispose();}
});
