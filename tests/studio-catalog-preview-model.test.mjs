import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {detachedCatalogModel} from '../src/studio/catalog-preview-model.ts';
import {visibleArmoryBounds} from '../src/equipment-thumbnail-camera.ts';
test('detached catalog view reveals an authored hidden item without changing live visibility or scale',()=>{
 const carrier=new THREE.Group();carrier.visible=false;const source=new THREE.Group();source.visible=false;
 source.position.set(4,5,6);source.rotation.z=.4;source.scale.set(1.35,1,1);carrier.add(source);
 const geometry=new THREE.BoxGeometry(4,3,2),material=new THREE.MeshBasicMaterial();
 const model=new THREE.Mesh(geometry,material),alternate=new THREE.Mesh(geometry,material);alternate.visible=false;alternate.position.x=100;
 source.add(model,alternate);
 const snapshot=detachedCatalogModel(source);
 assert.equal(snapshot.visible,true);assert.equal(snapshot.parent,null);assert.deepEqual(snapshot.scale.toArray(),[1.35,1,1]);
 assert.equal(snapshot.children[0].geometry,geometry);assert.equal(snapshot.children[1].visible,false);
 assert.ok(visibleArmoryBounds(snapshot).max.x<4);
 assert.equal(source.parent,carrier);assert.equal(source.visible,false);assert.equal(carrier.visible,false);assert.deepEqual(source.position.toArray(),[4,5,6]);
 assert.equal(detachedCatalogModel(null),null);geometry.dispose();material.dispose();
});
