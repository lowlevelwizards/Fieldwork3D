import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {IDENTITY_MARKINGS} from '../src/operator-identity-markings.ts';
import {markingBitmap} from '../src/operator-identity-marking-art.ts';
import {createIdentityVisuals,updateIdentityVisuals}
 from '../src/operator-identity-marking-visuals.ts';
import {createHeadwearSilhouette,
 HEAD_SILHOUETTE_METRICS} from '../src/operator-headwear-silhouettes.ts';
import {createHeadwearDetailMaterial} from '../src/operator-headwear-materials.ts';
import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {updateOperatorAppearance} from '../src/breach-operator-appearance.ts';
import {readWardrobe} from '../src/operator-wardrobe-data.ts';
import {headwearColorChoices,headwearSolidHex}
 from '../src/operator-headwear-colors.ts';
import {headwearCamoChoices} from '../src/operator-headwear-camo.ts';
import {referenceLookForKit,resolveFactionReference}
 from '../src/faction-reference-resolver.ts';

test('R5B: each registered identification has a real opaque nearest-pixel image',()=>{
 for(const item of IDENTITY_MARKINGS){
  const image=markingBitmap(item.id);
  assert.ok(image,item.id);
  assert.equal(image.pixels.length,image.width*image.height*4,item.id);
  assert.ok(image.pixels.some(x=>x>0),item.id);
 }
 assert.equal(markingBitmap('badge-invented'),null);
});
test('R5B: patches follow limb parents and chest identifiers are external-armor-only',()=>{
 const chest=new THREE.Group();
 const arms=[0,1].map(()=>({upper:new THREE.Mesh(new THREE.BoxGeometry(2,4,4),
  new THREE.MeshBasicMaterial())}));
 const v=createIdentityVisuals(chest,arms);
 assert.equal(arms[0].upper.children.includes(v.meshes.leftShoulder),true);
 assert.equal(arms[1].upper.children.includes(v.meshes.rightShoulder),true);
 updateIdentityVisuals(v,{rightShoulder:'flag-ukraine',chest:'label-police'},
  'armor-bare','bdu-shirt','no-rig');
 assert.equal(v.meshes.rightShoulder.visible,true);
 assert.equal(v.meshes.chest.visible,false);
 updateIdentityVisuals(v,{chest:'label-police'},
  'soft-vest','bdu-shirt','no-rig');
 assert.equal(v.meshes.rightShoulder.visible,false);
 assert.equal(v.meshes.chest.visible,true);
 assert.ok(v.materials.chest.map);
});
test('national flags fit the outer sleeve without IK stretch or edge-on ribbons',()=>{
 const chest=new THREE.Group();
 const arms=[0,1].map(()=>({upper:new THREE.Mesh(new THREE.BoxGeometry(3.9,1,4),
  new THREE.MeshBasicMaterial())}));
 // alignSegment scales this source-height-one limb to a 10-unit arm.
 for(const arm of arms)arm.upper.scale.y=10;
 const visuals=createIdentityVisuals(chest,arms);
 for(const slot of ['leftShoulder','rightShoulder','armband']){
  const patch=visuals.meshes[slot];
  assert.equal(patch.userData.mountSurface,'upper-arm-outward-X');
  assert.ok(patch.position.x>2,'patch must sit outside the actual sleeve radius');
  assert.equal(patch.position.z,0,'no +/-Z edge-on placement');
  assert.ok(Math.abs(patch.rotation.y-Math.PI/2)<1e-8);
  const size=new THREE.Box3().setFromObject(patch).getSize(new THREE.Vector3());
  assert.ok(size.y<2.2,'flag must not inherit 10x arm stretch: '+size.y);
  assert.ok(size.z>2.2&&size.z<4.2,'flag must remain readable across sleeve');
 }
 assert.equal(visuals.meshes.chest.parent,chest);
});
test('R5C: fitted beret is a small closed asymmetric mesh that covers the cube corners',()=>{
 const m=HEAD_SILHOUETTE_METRICS.beret;
 assert.equal(m.billLength,0);
 assert.ok(headwearColorChoices('beret').includes('beret-maroon'));
 assert.deepEqual(headwearCamoChoices('beret'),[]);
 assert.ok(headwearSolidHex('beret','beret-scarlet')!==null);
 const material=createHeadwearDetailMaterial('beret');
 const group=createHeadwearSilhouette('beret',material);
 assert.equal(group.children.length,1);
 assert.equal(group.userData.primitive,'beret-one-piece-felt-profile');
 const mesh=group.children[0],geo=mesh.geometry;
 assert.equal(mesh.material,material);
 assert.equal(material.flatShading,false,'broad panels keep a single normal');
 const p=geo.getAttribute('position'),idx=geo.getIndex();
 assert.equal(idx.count/3,36);
 assert.equal(geo.getAttribute('uv').count,p.count);
 assert.equal(geo.getAttribute('color').count,p.count);
 const box=geo.boundingBox;
 assert.ok(box.max.x+box.min.x>1.2,'overhang belongs to one side');
 assert.ok(box.max.y>10.2&&box.max.y<10.5,'tall crown still reads as a beret');
 assert.ok(box.max.x-box.min.x>11,'crown is visibly wider than the fitted base');
 const roofCorners=new Set();
 const outerSide=new Set();
 for(let k=0;k<p.count;k++){
  const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
  if(y>8)roofCorners.add([x,z].join(','));
  if(x>6.6)outerSide.add(z);
 }
 assert.equal(roofCorners.size,4,'one straight-edged roof without corner chamfers');
 assert.ok(Math.max(...outerSide)-Math.min(...outerSide)>9,
  'the blunt fold spans the full depth of the crown');
 assert.ok(Math.abs(box.min.z-m.frontExtent)<1e-5&&Math.abs(box.max.z-m.rearExtent)<1e-5);
 const edges=new Map(),point=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',');
 for(let i=0;i<idx.count;i+=3)for(let k=0;k<3;k++){
  const a=point(idx.getX(i+k)),b=point(idx.getX(i+(k+1)%3));
  const key=[a,b].sort().join('/');
  const edge=edges.get(key)??{count:0,dir:0};
  edge.count++;edge.dir+=a<b?1:-1;edges.set(key,edge);
 }
 assert.ok([...edges.values()].every(e=>e.count===2&&e.dir===0),'no exposed or reversed seams');
 const ray=(x,y,z,dx,dy,dz)=>new THREE.Raycaster(new THREE.Vector3(x,y,z),
  new THREE.Vector3(dx,dy,dz)).intersectObject(mesh)[0]?.point;
 for(const x of [-3.99,3.99])for(const z of [-3.99,3.99]){
  assert.ok(ray(x,20,z,0,-1,0)?.y>7,'top covers all skull corners');
  assert.ok((ray(x,6.5,z<0?-20:20,0,0,z<0?1:-1)?.z??0)*Math.sign(z)>4,
   'no bare-head stripe between wool and band at the corners');
 }
 geo.dispose();material.dispose();
});

test('R5C: saved drape and colors use the same beret on eager and lazy head rigs',()=>{
 for(const lazy of [false,true]){
  const rig=createOperatorRig('rook','blue',lazy);
  const layers=rig.visualKit.wardrobeHead,beret=layers.headwear.beret;
  const apply=(drape,color)=>updateOperatorAppearance(rig,{wardrobe:readWardrobe({
   version:1,styles:{headwear:'beret'},beretDrape:drape,headwearColor:color})});
  const appliedColor=()=>rig.colors.get(layers.headwearMaterials.beret)?.getHex();
  apply('right','olive-drab');
  const initialMesh=beret.getObjectByName('beret-one-piece-felt-profile')??beret.children[0];
  assert.ok(beret.visible&&beret.scale.x===1);
  assert.equal(appliedColor(),headwearSolidHex('beret','olive-drab'));
  const count=beret.children.length;
  apply('left','black');
  assert.equal(beret.scale.x,-1);
  assert.equal(beret.getObjectByName('beret-one-piece-felt-profile')??beret.children[0],initialMesh);
  assert.equal(beret.children.length,count,'changing drape reuses the geometry');
  assert.equal(appliedColor(),headwearSolidHex('beret','black'));
  rig.dispose();
 }
});

test('R5C: reference preview preserves the equipped kit',()=>{
 const r=resolveFactionReference('indonesian-kopassus-1990');
 assert.equal(r.wardrobe.styles.headwear,'beret');
 assert.equal(r.wardrobe.headwearColor,'beret-scarlet');
 assert.equal(r.wardrobe.beretDrape,'right');
 assert.equal(r.wardrobe.markings?.rightShoulder,'flag-indonesia');
 const matched=referenceLookForKit('indonesian-kopassus-1990',r.kit);
 assert.equal(matched.wardrobe.styles.headwear,'beret');
 assert.equal(matched.wardrobe.markings?.rightShoulder,'flag-indonesia');
});
