import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {assembleVisibleThumbnail,wardrobeAccessoryThumbnail,wardrobeGarmentThumbnail,isCosmeticThumbnailSlot} from '../src/equipment-wardrobe-thumbnail.ts';
test('thumbnail assembly preserves world transforms and borrows visible meshes only',()=>{
 const root=new THREE.Group();root.position.set(2,3,4);root.rotation.y=.7;
 const geometry=new THREE.BoxGeometry(2,3,4),material=new THREE.MeshBasicMaterial();
 const mesh=new THREE.Mesh(geometry,material);mesh.position.set(1,2,3);root.add(mesh);
 const hidden=new THREE.Group();hidden.visible=false;hidden.add(new THREE.Mesh(geometry,material));root.add(hidden);
 const child=new THREE.Mesh(geometry,material);child.position.y=4;mesh.add(child);
 root.updateMatrixWorld(true);const out=assembleVisibleThumbnail([{object:root},{object:mesh}]);
 assert.equal(out.children.length,2);assert.equal(out.children[0].geometry,geometry);assert.equal(out.children[0].material,material);
 assert.deepEqual(out.children[0].matrix.elements,mesh.matrixWorld.elements);
 assert.equal(mesh.parent,root);assert.equal(child.parent,mesh);assert.equal(out.children[0].children.length,0);
 const one=assembleVisibleThumbnail([{object:mesh,deep:false}]);assert.equal(one.children.length,1);
 assert.equal(assembleVisibleThumbnail([{object:hidden}]),null);
 geometry.dispose();material.dispose();
});

test('cosmetic capture isolates only the requested visible accessory mesh',()=>{
 const geometry=new THREE.BoxGeometry(2,3,4),material=new THREE.MeshBasicMaterial();
 const root=new THREE.Group(),face=new THREE.Group(),eyes=new THREE.Group(),knee=new THREE.Group(),wrist=new THREE.Group();
 for(const g of [face,eyes,knee,wrist]){g.add(new THREE.Mesh(geometry,material));root.add(g);}
 eyes.visible=false;
 const rig={visualKit:{wardrobeHead:{facewear:{mask:face},eyewear:{glasses:eyes},headset:{}},wardrobeBody:{knees:{pads:[knee]},wrist:{watch:wrist}}}};
 for(const [slot,id,source] of [['facewear','mask',face],['knees','pads',knee],['wrist','watch',wrist]]){
  const isolated=wardrobeAccessoryThumbnail(rig,slot,id);assert.equal(isolated.children.length,1);assert.equal(isolated.children[0].geometry,source.children[0].geometry);
 }
 assert.equal(wardrobeAccessoryThumbnail(rig,'eyewear','glasses'),null);
 assert.equal(wardrobeAccessoryThumbnail(rig,'headset','missing'),null);
 assert.equal(isCosmeticThumbnailSlot('headwear'),false);assert.equal(isCosmeticThumbnailSlot('knees'),true);
 assert.equal(root.children.length,4);geometry.dispose();material.dispose();
});

test('casual tank top includes the authored fabric torso despite having no overlay meshes',()=>{
 const root=new THREE.Group(),baseTorso=new THREE.Mesh(new THREE.BoxGeometry(2,3,4),new THREE.MeshBasicMaterial());root.add(baseTorso);
 const torso=new THREE.Group();root.add(torso);
 const model={torso,upper:[],lower:[],cuffedLower:[],rolledUpper:[]};
 const rig={visualKit:{baseTorso,casualShirts:{cuts:{'tank-top':model}}}};
 const result=wardrobeGarmentThumbnail(rig,'top',{top:'tank-top'});
 assert.equal(result.children.length,1);assert.equal(result.children[0].geometry,baseTorso.geometry);
 baseTorso.geometry.dispose();baseTorso.material.dispose();
});
