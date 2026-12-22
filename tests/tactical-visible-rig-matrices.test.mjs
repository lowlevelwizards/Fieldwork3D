import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {installTacticalVisibleRigMatrices,withTacticalVisibleRigMatrices,updateVisibleRigidWorldMatrices} from '../src/rendering/tactical-visible-rig-matrices.ts';
const basic={x:0,z:0,heading:0,travelYaw:0,pelvisYaw:0,velocity:0,seconds:10,stride:0,posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,firing:false,turning:0,handlingOverride:'ready',poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,deterministic:true};
function visibleMatrices(root){const out=[];root.traverseVisible(node=>out.push(node.matrixWorld.toArray()));return out;}
test('standard renderer work skips inactive rig branches, exact matrices on reveal',()=>{
 const rig=createOperatorRig('test','blue',true);
 try{
  const scene=new THREE.Scene();scene.add(rig.root);poseOperator(rig,basic,0);
  installTacticalVisibleRigMatrices(rig.root);
  let total=0,visible=0,updates=0;const original=[];
  rig.root.traverseVisible(()=>visible++);
  rig.root.traverse(node=>{total++;const old=node.updateMatrix;original.push([node,old]);node.updateMatrix=function(){updates++;return old.call(this);}});
  scene.updateMatrixWorld(true);const baseline=visibleMatrices(rig.root);assert.equal(updates,total);
  updates=0;withTacticalVisibleRigMatrices(()=>scene.updateMatrixWorld(true));
  assert.deepEqual(visibleMatrices(rig.root),baseline);
  assert.equal(updates,visible);assert.ok(visible<total*.5);
  const dormant=rig.root.children[0].children.flatMap(node=>node.children).find(n=>!n.visible&&n.children.length>0);
  assert.ok(dormant);dormant.visible=true;rig.root.position.set(14,3,21);rig.root.rotation.y=.45;
  withTacticalVisibleRigMatrices(()=>scene.updateMatrixWorld(true));const revealed=visibleMatrices(rig.root);
  scene.updateMatrixWorld(true);assert.deepEqual(visibleMatrices(rig.root),revealed);
  for(const [node,old] of original)node.updateMatrix=old;
 }finally{rig.dispose();}
});
test('hidden queries remain native and submission failures restore ordinary updates',()=>{
 const scene=new THREE.Scene(),root=new THREE.Group(),hidden=new THREE.Group(),socket=new THREE.Object3D();
 root.add(hidden);hidden.add(socket);scene.add(root);hidden.visible=false;
 installTacticalVisibleRigMatrices(root);installTacticalVisibleRigMatrices(root);
 root.position.x=8;socket.position.x=3;
 assert.throws(()=>withTacticalVisibleRigMatrices(()=>{scene.updateMatrixWorld(true);throw Error('submit');}));
 assert.equal(socket.getWorldPosition(new THREE.Vector3()).x,11);
 root.position.x=12;scene.updateMatrixWorld(true);
 assert.equal(socket.matrixWorld.elements[12],15);
 root.position.x=16;withTacticalVisibleRigMatrices(()=>scene.updateMatrixWorld(true));
 assert.equal(socket.matrixWorld.elements[12],15);
 hidden.visible=true;updateVisibleRigidWorldMatrices(root,true);
 assert.equal(socket.matrixWorld.elements[12],19);
});
test('custom update methods retain their native subtree behavior',()=>{
 const scene=new THREE.Scene(),root=new THREE.Group(),special=new THREE.Group(),child=new THREE.Object3D();
 special.updateMatrixWorld=function(force){this.userData.invoked=true;THREE.Group.prototype.updateMatrixWorld.call(this,force);};
 special.add(child);root.add(special);scene.add(root);installTacticalVisibleRigMatrices(root);
 child.position.x=12;withTacticalVisibleRigMatrices(()=>scene.updateMatrixWorld(true));
 assert.equal(special.userData.invoked,true);assert.equal(child.matrixWorld.elements[12],12);
});
