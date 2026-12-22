import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {StaticSceneBatches} from '../src/rendering/breach-static-batcher.ts';

function frame(){
 const root=new THREE.Group();
 const geometry=new THREE.BoxGeometry(4,7,3);
 const material=new THREE.MeshStandardMaterial({color:0x776b5e});
 const owners=Array.from({length:5},(_,i)=>{
   const owner=new THREE.Group();owner.position.set(i*25,0,0);
   const mesh=new THREE.Mesh(geometry,material);
   mesh.position.set(0,6,0);mesh.castShadow=true;
   owner.add(mesh);root.add(owner);
   return {owner,mesh};
 });
 root.updateWorldMatrix(true,true);
 return {root,geometry,material,owners};
}
test('static box instancing reduces five same-shape draws to one',()=>{
 const {root,geometry,owners}=frame();
 const batches=new StaticSceneBatches();
 for(const {owner} of owners)
   batches.collect(owner,owner,new Set([geometry]));
 batches.flush(root);
 assert.deepEqual(batches.stats(),{original:5,instances:1,avoided:4});
 assert.ok(owners.every(({owner})=>owner.children.length===0));
 const instanced=root.children.find(o=>o instanceof THREE.InstancedMesh);
 assert.ok(instanced);
 assert.equal(instanced.count,5);
 const matrix=new THREE.Matrix4(),pos=new THREE.Vector3();
 instanced.getMatrixAt(4,matrix);
 pos.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(pos.x-100)<.0001);
 batches.setVisible(owners[4].owner,false);
 instanced.getMatrixAt(4,matrix);
 assert.equal(matrix.determinant(),0,'hidden owner never leaks its instance');
 batches.setVisible(owners[4].owner,true);
 instanced.getMatrixAt(4,matrix);
 pos.setFromMatrixPosition(matrix);assert.equal(pos.x,100);
 batches.clear();
 assert.equal(batches.stats().avoided,0);
 assert.ok(!root.children.includes(instanced));
 geometry.dispose();
});

test('never batches unique materials or independently controlled children',()=>{
 const {root,geometry,owners}=frame();
 const batches=new StaticSceneBatches();
 owners[0].mesh.material=new THREE.MeshStandardMaterial({color:0xff0000,
   transparent:true,opacity:.5});
 owners[1].mesh.visible=false;
 owners[2].mesh.children.push(new THREE.Group());
 const onlyOne=new Set([geometry]);
 for(const {owner} of owners)
   batches.collect(owner,owner,onlyOne);
 batches.flush(root);
 assert.equal(batches.stats().original,2,'only eligible shared opaque boxes');
 assert.equal(batches.stats().instances,1);
 assert.equal(owners[0].owner.children.length,1);
 assert.equal(owners[1].owner.children.length,1);
 assert.equal(owners[2].owner.children.length,1);
 batches.clear();
 geometry.dispose();
});

test('CORE B5 dense static instances retain owner identity across non-tail removal and reveal',()=>{
 const {root,geometry,material,owners}=frame();
 const batches=new StaticSceneBatches();
 owners[1].owner.visible=false;
 for(const {owner} of owners)batches.collect(owner,owner,new Set([geometry]));
 batches.flush(root);
 const batch=root.children.find(o=>o instanceof THREE.InstancedMesh);
 const matrix=new THREE.Matrix4();
 const visible=()=>Array.from({length:batch.count},(_,i)=>{
  batch.getMatrixAt(i,matrix);return matrix.elements[12];
 }).sort((a,b)=>a-b);
 assert.deepEqual(visible(),[0,50,75,100]);
 batches.setVisible(owners[0].owner,false);assert.deepEqual(visible(),[50,75,100]);
 batches.setVisible(owners[1].owner,true);assert.deepEqual(visible(),[25,50,75,100]);
 batches.setVisible(owners[4].owner,false);assert.deepEqual(visible(),[25,50,75]);
 batches.setVisible(owners[0].owner,true);assert.deepEqual(visible(),[0,25,50,75]);
 for(const {owner} of owners)batches.setVisible(owner,false);
 assert.equal(batch.count,0);assert.equal(batch.visible,false);
 batches.setVisible(owners[4].owner,true);assert.deepEqual(visible(),[100]);
 batches.clear();geometry.dispose();material.dispose();
});

test('opaque facade packing shares heterogeneous static draws but retains exact per-owner disclosure',()=>{
 const root=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const window=new THREE.Group(),door=new THREE.Group(),frame=new THREE.Group();
 root.add(window,door);door.add(frame);
 window.position.set(15,0,20);window.rotation.y=.4;door.position.set(60,0,10);
 const box=new THREE.Mesh(new THREE.BoxGeometry(4,7,3),material);
 const trim=new THREE.Mesh(new THREE.BoxGeometry(2,17,4),material);
 for(const mesh of [box,trim]){
  mesh.userData.fogFacade=true;mesh.userData.fieldworkTransparencyRole='opaque';
  mesh.position.y=12;
 }
 const glass=new THREE.Mesh(new THREE.BoxGeometry(4,7,1),material);
 glass.userData.fogFacade=true;glass.userData.fieldworkTransparencyRole='opaque';
 const covering=new THREE.Group();covering.add(new THREE.Mesh(new THREE.BoxGeometry(2,3,1),material));
 window.add(box,glass,covering);frame.add(trim);
 root.updateMatrixWorld(true,true);
 const expected=[box,trim].flatMap(m=>{
  const pos=m.geometry.getAttribute('position');
  return Array.from({length:pos.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).toArray());
 });
 const batches=new StaticSceneBatches();
 const owners=[{owner:window,parent:window,exclude:new Set([glass])},{owner:door,parent:frame}];
 batches.packOpaqueFacades(root,owners);
 const batch=root.children.find(m=>m.userData.fieldworkDrawFamily==='static-facade-batch');
 assert.ok(batch);
 assert.equal(glass.parent,window);assert.equal(covering.parent,window);
 assert.equal(box.parent.visible,false);assert.equal(trim.parent.visible,false);
 const geometry=batch.geometry,index=geometry.index;
 const position=geometry.getAttribute('position');
 assert.equal(position.count,expected.length);
 expected.forEach((p,i)=>assert.ok(new THREE.Vector3().fromBufferAttribute(position,i).distanceTo(new THREE.Vector3(...p))<.00001));
 const countA=box.geometry.index.count,countB=trim.geometry.index.count;
 assert.equal(geometry.drawRange.count,countA+countB);
 const version=index.version;batches.syncOpaqueFacades();assert.equal(index.version,version,'unchanged frame never uploads indices');
 window.visible=false;batches.syncOpaqueFacades();
 assert.equal(geometry.drawRange.count,countB);
 assert.ok(index.array.slice(0,countB).every(i=>i>=box.geometry.getAttribute('position').count));
 door.visible=false;batches.syncOpaqueFacades();assert.equal(batch.visible,false);
 window.visible=true;batches.syncOpaqueFacades();
 assert.equal(geometry.drawRange.count,countA);assert.ok(batch.visible);
 assert.ok(index.array.slice(0,countA).every(i=>i<box.geometry.getAttribute('position').count));
 door.visible=true;batches.syncOpaqueFacades();assert.equal(geometry.drawRange.count,countA+countB);
 let disposed=0;geometry.addEventListener('dispose',()=>disposed++);
 batches.clear();batches.clear();
 assert.equal(disposed,1);assert.ok(!root.children.includes(batch));
 assert.equal(box.parent.visible,false);
 for(const node of [box,trim,glass,...covering.children])node.geometry.dispose();
 material.dispose();
});
