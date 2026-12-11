import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {compileRigidVisualOwner} from '../src/rendering/fieldwork-model-compiler.ts';

test('compiler preserves non-full draws, reflected parts and morph geometry',()=>{
 const root=new THREE.Group(), material=new THREE.MeshStandardMaterial();
 const make=()=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1),material);
 const a=make(),b=make(),partial=make(),mirror=make(),morph=make();
 partial.geometry.setDrawRange(0,3);
 mirror.scale.x=-1;
 morph.geometry.morphAttributes.position=[morph.geometry.getAttribute('position').clone()];
 root.add(a,b,partial,mirror,morph);
 const result=compileRigidVisualOwner(root);
 assert.equal(result.sourceMeshes,2);
 assert.equal(result.avoidedDraws,1);
 for(const part of [partial,mirror,morph])assert.equal(part.parent,root);
 result.restore();
 for(const part of [a,b,partial,mirror,morph])part.geometry.dispose();
 material.dispose();
});

test('rigid compilation respects manually authored local matrices',()=>{
 const root=new THREE.Group(),material=new THREE.MeshStandardMaterial();
 const a=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 const b=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
 b.matrixAutoUpdate=false;b.matrix.makeTranslation(12,0,0);
 root.add(a,b);
 const result=compileRigidVisualOwner(root);
 assert.equal(result.avoidedDraws,1);
 const mesh=root.children.find(x=>x.userData.fieldworkCompiledModel);
 mesh.geometry.computeBoundingBox();
 assert.equal(mesh.geometry.boundingBox.max.x,13);
 assert.equal(b.matrix.elements[12],12);
 result.restore();a.geometry.dispose();b.geometry.dispose();material.dispose();
});
