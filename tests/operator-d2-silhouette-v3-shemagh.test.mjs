import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createD2FabricWrap} from '../src/operator-d2-fabric-wraps.ts';
import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {updateOperatorAppearance} from '../src/breach-operator-appearance.ts';
import {readWardrobe} from '../src/operator-wardrobe-data.ts';

const cloth=new THREE.MeshStandardMaterial({color:0x5d594b});
const hit=(object,x,y,z,dx=0,dy=0,dz=1)=>
 new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,dy,dz))
  .intersectObject(object)[0]?.point;
test('shemagh has one low-poly mesh in each of three distinct silhouettes',()=>{
 const scarf=createD2FabricWrap('shemagh',cloth);
 const [draped,face,head]=scarf.children;
 assert.deepEqual(scarf.children.map(o=>o.userData.d2WrapMode),['draped','face-wrap','head-wrap']);
 for(const mode of scarf.children){
  assert.equal(mode.children.length,1);
  assert.ok(mode.children[0].geometry.getAttribute('position').count/3<=48,
   'broad cloth panels, no dense stepped tessellation');
 }
 assert.ok(hit(draped,0,-7,-20)?.z< -7,'bib actually projects forward over the chest');
 assert.equal(hit(draped,0,1,-20),undefined,'draped mode leaves the face uncovered');
 assert.ok(hit(face,0,2.75,-20)?.z< -4.5,'high crossover covers the nose');
 assert.ok(hit(face,3,0,-20),'wrap remains broad under the mouth');
 assert.equal(hit(face,0,-3,-20),undefined,'no bandana-like hanging point on face wrap');
 assert.equal(hit(face,0,6,-20),undefined,'no crown on face wrap');
 assert.ok(hit(head,0,5,-20),'head wrap covers the brow');
 const eye=hit(head,0,3.62,-20);
 assert.ok(!eye||eye.z>0,'front opening leaves the eye line exposed');
 for(let y=0;y<7.4;y+=.25)
  assert.ok(hit(head,0,y,20,0,0,-1)?.z>4,'closed rear amid all three bands, Y='+y);
 const bounds=new THREE.Box3().setFromObject(head);
 assert.ok(bounds.max.y>8&&bounds.min.x< -5&&bounds.max.z>5,
  'tall crown and off-side rear fold break the balaclava profile');
});
test('cloth panels share shading across their triangulation diagonals',()=>{
 const wrap=createD2FabricWrap('shemagh',cloth);
 for(const mode of wrap.children){
  const geometry=mode.children[0].geometry;
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
  // The first two triangles are the first authored quad. Its diagonal
  // endpoints occupy slots 0/3 and 2/4 in the existing fan triangulation.
  for(const [a,b] of [[0,3],[2,4]]){
   const v=(attribute,index)=>new THREE.Vector3().fromBufferAttribute(attribute,index);
   assert.deepEqual(v(position,a).toArray(),v(position,b).toArray());
   assert.deepEqual(v(normal,a).toArray(),v(normal,b).toArray());
   assert.ok(Math.abs(v(normal,a).length()-1)<1e-6);
  }
 }
});
test('chest drape stays with the torso through a head turn and mode changes',()=>{
 for(const lazy of [false,true]){
  const rig=createOperatorRig('rook','blue',lazy);
  const apply=(mode,headwear='bare',facewear='shemagh')=>updateOperatorAppearance(rig,
   {wardrobe:readWardrobe({version:1,styles:{facewear,headwear},d2FaceMode:mode,d2FaceSolid:'coyote'})});
  apply('draped');
  const layers=rig.visualKit.wardrobeHead,drape=layers.shemaghChest;
  assert.equal(drape.parent.parent,rig.visualKit.visualChest);
  assert.ok(drape.visible);
  assert.equal(drape.material,layers.shemaghFabric);
  assert.equal(layers.shemaghFabric.flatShading,false);
  assert.equal(layers.faceFabric.flatShading,true);
  assert.equal(layers.shemaghFabric.color.getHex(),layers.faceFabric.color.getHex());
  const initial=drape.getWorldPosition(new THREE.Vector3());
  layers.facewear.shemagh.parent.parent.rotation.y+=.8;
  assert.ok(drape.getWorldPosition(new THREE.Vector3()).distanceTo(initial)<1e-6);
  apply('head-wrap','ach');
  assert.equal(drape.visible,false);
  const wrap=layers.facewear.shemagh.children.find(o=>o.userData.modelAxes);
  assert.deepEqual(wrap.children.filter(o=>o.visible).map(o=>o.userData.d2WrapMode),['face-wrap']);
  apply('draped','bare','face-none');
  assert.equal(drape.visible,false);
  apply('draped');
  assert.equal(layers.shemaghChest,drape);
  assert.ok(drape.visible);
  rig.dispose();
 }
});
