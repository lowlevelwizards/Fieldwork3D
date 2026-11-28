import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {assembleVisibleThumbnail} from '../src/equipment-wardrobe-thumbnail.ts';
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
