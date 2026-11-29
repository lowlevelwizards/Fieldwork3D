import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {wardrobeGarmentThumbnail,assembleVisibleThumbnail,wardrobeGearMannequin} from '../src/equipment-wardrobe-thumbnail.ts';

test('field blouse includes the base fabric torso and sleeves, not bare skin or hidden alternatives',()=>{
 const cloth=new THREE.MeshBasicMaterial(),skin=new THREE.MeshBasicMaterial();
 const mesh=(m=cloth)=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1),m);
 const torso=mesh(),upper=mesh(),lower=mesh(skin),detail=new THREE.Group(),trim=mesh(),hidden=new THREE.Group();
 detail.add(trim);hidden.add(mesh());hidden.visible=false;
 const model={torso:detail,upper:[],lower:[hidden],cuffedLower:[],rolledUpper:[],cuffed:[]};
 const rig={skinMaterial:skin,arms:[{upper,lower}],visualKit:{baseTorso:torso,fieldBlouses:{'bdu-shirt':model}}};
 const shot=wardrobeGarmentThumbnail(rig,'top',{top:'bdu-shirt'});
 const geos=shot.children.map(m=>m.geometry);
 assert.ok(geos.includes(torso.geometry));assert.ok(geos.includes(upper.geometry));assert.ok(geos.includes(trim.geometry));
 assert.ok(!geos.includes(lower.geometry));assert.equal(geos.length,3);
});

test('isolated pack body and harness assembly retains both world transforms without modifying their parents',()=>{
 const body=new THREE.Group(),harness=new THREE.Group(),parent=new THREE.Group();
 const a=new THREE.Mesh(new THREE.BoxGeometry(2,3,4)),b=new THREE.Mesh(new THREE.BoxGeometry(1,2,3));
 body.add(a);harness.add(b);parent.add(body,harness);harness.position.x=5;
 const shot=assembleVisibleThumbnail([{object:body},{object:harness}]);
 assert.equal(shot.children.length,2);assert.equal(body.parent,parent);assert.equal(harness.parent,parent);
 assert.equal(shot.children[1].matrix.elements[12],5);
});

test('field trousers retain their base leg fabric and visible hem/boot assembly',()=>{
 const cloth=new THREE.MeshBasicMaterial(),mesh=()=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1),cloth);
 const upper=mesh(),lower=mesh(),hem=mesh(),boot=mesh(),shaft=mesh(),inactive=mesh();inactive.visible=false;
 const rig={feet:[{upper,lower}],visualKit:{fieldTrousers:{'bdu-trousers':{thigh:[],unbloused:[hem],bloused:[inactive],cuffed:[]}},footwear:{active:'boot',models:[{boot:{foot:boot,shaft}}]}}};
 const shot=wardrobeGarmentThumbnail(rig,'legs',{trousers:'bdu-trousers'},true);
 assert.deepEqual(new Set(shot.children.map(m=>m.geometry)),new Set([upper,lower,hem,boot,shaft].map(m=>m.geometry)));
});

test('Studio mannequin includes exposed arm fabric/skin without changing legacy garment extraction',()=>{
 const skin=new THREE.MeshBasicMaterial(),cloth=new THREE.MeshBasicMaterial(),mesh=m=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1),m);
 const torso=mesh(cloth),upper=mesh(skin),lower=mesh(skin),detail=new THREE.Group();detail.add(mesh(cloth));
 const rig={skinMaterial:skin,arms:[{upper,lower}],visualKit:{baseTorso:torso,fieldBlouses:{},casualShirts:{cuts:{'tank-top':{torso:detail,upper:[],lower:[],cuffedLower:[],rolledUpper:[]}}}}};
 const shot=wardrobeGarmentThumbnail(rig,'top',{top:'tank-top'},false,true);assert.ok(shot.children.some(m=>m.geometry===upper.geometry));assert.ok(shot.children.some(m=>m.geometry===lower.geometry));assert.equal(upper.parent,null);
});
test('gear mannequin includes body region and selected equipment only',()=>{
 const mesh=()=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1)),torso=mesh(),upper=mesh(),gear=new THREE.Group(),part=mesh(),unrelated=mesh();gear.add(part);const root=new THREE.Group();root.add(torso,upper,gear,unrelated);
 const shot=wardrobeGearMannequin({visualKit:{baseTorso:torso},arms:[{upper}]},'rig',gear);
 assert.deepEqual(new Set(shot.children.map(m=>m.geometry)),new Set([torso,upper,part].map(m=>m.geometry)));assert.equal(part.parent,gear);
});
