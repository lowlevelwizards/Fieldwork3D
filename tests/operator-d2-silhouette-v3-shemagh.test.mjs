import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createD2ShemaghMode,shemaghWeaveTexture} from '../src/operator-d2-shemagh-v2.ts';
import {createD2FabricWrap} from '../src/operator-d2-fabric-wraps.ts';
import {createOperatorRig} from '../src/breach-operator-rig.ts';
import {updateOperatorAppearance} from '../src/breach-operator-appearance.ts';
import {createShemaghSwatch} from '../src/studio/shemagh-swatch.ts';
import {SHEMAGH_PALETTE} from '../src/operator-shemagh-palette.ts';
import {appearanceThumbnailContext,shemaghThumbnailWardrobe} from '../src/operator-appearance-thumbnail-context.ts';
import {bareLabEquipment} from '../src/operator-lab-baseline.ts';
import {wardrobeAccessoryThumbnail,wardrobeGearMannequin} from '../src/equipment-wardrobe-thumbnail.ts';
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
  assert.ok(mode.children[0].geometry.getAttribute('position').count/3<=70,
   'broad cloth panels, no dense stepped tessellation');
 }
 assert.ok(draped.children[0].geometry.getAttribute('position').count/3<=65,
  'one chest panel, one raised collar, and tucked edges');
 assert.ok(hit(draped,0,-8,-20)?.z< -9,'center point projects over the chest');
 assert.equal(hit(draped,0,1,-20),undefined,'draped mode leaves the face uncovered');
 assert.ok(hit(draped,0,-1.1,-20),'collar remains below the jaw');
 assert.ok(hit(draped,4.68,10,0,0,-1,0)?.y< -2.4,'fold still sits over the shoulder');
 assert.equal(hit(draped,5.10,10,0,0,-1,0),undefined,'outer corners no longer flare past the fold');
 assert.ok(hit(draped,0,-.68,-20),'taller collar rises slightly but does not cover the face');
 for(const sign of [-1,1]){
  assert.ok(hit(draped,sign*2,-6,-20),'the main drape is centered');
  assert.ok(hit(draped,sign*3.7,-2.1,-20),'the collar has squared sides');
  assert.ok(hit(draped,sign*4.2,-1.15,-20)?.z< -5.2,'the collar is not pinched at the top');
  assert.ok(hit(draped,sign*4.2,-2.98,-20)?.z< -5.2,'the collar meets the lower fold');
  assert.equal(hit(draped,sign*2,-8,-20),undefined,'hem tapers toward one center point');
 }
 assert.ok(hit(face,0,2.13,-20)?.z< -4.9,'the nose peak still covers the front');
 assert.equal(hit(face,0,2.43,-20),undefined,'the lower top edge keeps the upper face clear');
 assert.equal(hit(face,3,1.93,-20),undefined,'the top edge falls away from the center peak');
 assert.ok(hit(face,0,1,-20).z<hit(face,3,1,-20).z-.3,'one shallow outward center fold');
 assert.ok(hit(face,3,0,-20),'wrap remains broad under the mouth');
 assert.equal(face.children[0].geometry.getAttribute('position').count/3,40,
  'one extra cloth fold, no stacked bevels');
 assert.ok(hit(face,0,-3.4,-20),'upper wrap overlaps the torso fold');
 assert.equal(hit(face,0,-4,-20),undefined,'the long drape is separate from the head');
 assert.ok(hit(face,0,.55,20,0,0,-1)?.z>4,'back of the band still wraps the head');
 assert.equal(hit(face,0,2.4,20,0,0,-1)?.z>0,false,'the band sits below nose height at the back');
 assert.equal(hit(face,3,-4.5,-20),undefined,'only the front panel drops past the jaw');
 assert.equal(hit(face,0,6,-20),undefined,'no crown on face wrap');
 assert.ok(hit(head,0,6,-20),'head wrap covers the brow');
 assert.ok(hit(head,4.62,1,-20)&&!hit(face,4.62,1,-20),'full wrap has a wider cheek layer');
 assert.ok(!hit(head,4.17,7.61,-20),'the upper crown tapers toward the top on both sides');
 for(const x of [-3.95,3.95])for(const z of [-4.28,4.05])
  assert.ok(Math.abs((hit(head,x,12,z,0,-1,0)?.y??0)-7.64)<1e-5,
   'the square top retains its full height at all four corners');
 for(const x of [-2.2,0,2.2]){
  const opening=hit(head,x,5.05,-20);
  assert.ok(!opening||opening.z>0,'the eye strip stays open across the front');
 }

 const eye=hit(head,0,3.62,-20);
 assert.ok(!eye||eye.z>0,'front opening leaves the eye line exposed');
 for(let y=0;y<7.25;y+=.25)
  assert.ok(hit(head,0,y,20,0,0,-1)?.z>4,'continuous crown and nape, Y='+y);
 assert.ok(hit(head,0,1,-20)?.z< -4.5,'head wrap keeps the lower face covered');
 assert.ok(hit(head,0,2.13,-20)?.z< -4.9,'head wrap keeps the same centered nose fold');
 assert.equal(hit(head,0,-5,-20),undefined,'the shared drape is mounted to the torso');
 const bounds=new THREE.Box3().setFromObject(head);
 assert.ok(bounds.max.y>7.45&&bounds.max.y<7.70&&bounds.min.x>-5.03&&bounds.min.x<-4.9&&bounds.max.z<4.55,
  'full wrap retains compact crown height, broad cheeks, and no tail');
});
test('visible drape and wraps are flat panels, not triangulated shading facets',()=>{
 const [draped,face,head]=createD2FabricWrap('shemagh',cloth).children;
 const normal=(mode,x,y)=>new THREE.Raycaster(
  new THREE.Vector3(x,y,-20),new THREE.Vector3(0,0,1))
  .intersectObject(mode)[0]?.face.normal;
 for(const [mode,p,q] of [[draped,[-2,-5],[2,-5]],[face,[-2,.25],[-1,-.6]],[face,[2,.25],[1,-.6]],[head,[-2,6],[2,6]]]){
  const a=normal(mode,...p),b=normal(mode,...q);
  assert.ok(a&&b&&a.z<-.8&&a.dot(b)>1-1e-6,'one plane across the visible face');
 }
 for(const sign of [-1,1]){
  const cheek=(y,z)=>new THREE.Raycaster(new THREE.Vector3(sign*15,y,z),
   new THREE.Vector3(-sign,0,0)).intersectObject(face)[0]?.face.normal;
  for(const y of [.2,-2.4]){
   const a=cheek(y,-3),b=cheek(y,2);
   assert.ok(a&&b&&sign*a.x>.99&&a.dot(b)>1-1e-6,'each cheek band stays on one flat plane');
  }
 }

 for(const sign of [-1,1]){
  const side=(y,z)=>new THREE.Raycaster(new THREE.Vector3(sign*15,y,z),
   new THREE.Vector3(-sign,0,0)).intersectObject(head)[0]?.face.normal;
  for(const [p,q] of [[[5.9,-2],[3.15,2.35]],[[1,-3],[0,2]]]){
   const a=side(...p),b=side(...q);
   assert.ok(a&&b&&sign*a.x>.99&&a.dot(b)>1-1e-6,
    'crown and mask each have a flat side plane without diagonal facets');
  }
 }
});
test('chest drape stays with the torso through a head turn and mode changes',()=>{
 for(const lazy of [false,true]){
  const rig=createOperatorRig('rook','blue',lazy);
  const apply=(mode,headwear='bare',facewear='shemagh')=>updateOperatorAppearance(rig,
   {wardrobe:readWardrobe({version:1,styles:{facewear,headwear},d2FaceMode:mode})});
  apply('draped');
  const layers=rig.visualKit.wardrobeHead,drape=layers.shemaghChest;
  assert.equal(drape.parent.parent,rig.visualKit.visualChest);
  assert.ok(drape.visible);
  assert.equal(drape.material,layers.shemaghFabric);
  assert.equal(drape.material.map,shemaghWeaveTexture('olive'));
  assert.equal(layers.faceFabric.map,null,'weave does not leak to other facewear');
  assert.equal(drape.material.map.magFilter,THREE.NearestFilter);
  const weave=drape.material.map;
  assert.equal(weave.generateMipmaps,true);
  assert.ok(new Set(weave.image.data).size>=3,'weave is not a single-tone fill');
  assert.equal(drape.geometry.getAttribute('uv').count,drape.geometry.getAttribute('position').count);
  assert.ok(drape.material.flatShading);
  assert.equal(drape.geometry.drawRange.start,0);
  const initial=drape.getWorldPosition(new THREE.Vector3());
  layers.facewear.shemagh.parent.parent.rotation.y+=.8;
  assert.ok(drape.getWorldPosition(new THREE.Vector3()).distanceTo(initial)<1e-6);
  apply('face-wrap');
  assert.equal(layers.shemaghChest,drape,'the two styles share the same shoulder and chest fold');
  const shoulderFoldStart=drape.userData.shoulderFoldStart;
  assert.ok(shoulderFoldStart>0);
  assert.deepEqual(drape.geometry.drawRange,{start:shoulderFoldStart,
   count:drape.geometry.getAttribute('position').count-shoulderFoldStart},
  'the lifted wrap replaces the standing collar, not the shared drape');
  assert.ok(drape.visible);
  assert.ok(drape.getWorldPosition(new THREE.Vector3()).distanceTo(initial)<1e-6);
  apply('head-wrap');
  const compact=layers.shemaghCompactChest;
  assert.ok(compact.visible&&!drape.visible,'full wrap switches to its shorter torso-bound drape');
  assert.equal(compact.parent,drape.parent);
  assert.equal(compact.geometry.drawRange.start,shoulderFoldStart);
  const compactPositions=compact.geometry.getAttribute('position');
  const topSeam=[];
  for(let i=shoulderFoldStart;i<compactPositions.count;i++){
   if(Math.abs(compactPositions.getY(i)+3.34)<1e-5)
    topSeam.push(Math.abs(compactPositions.getX(i)));
  }
  assert.ok(topSeam.length>=4&&topSeam.every(x=>Math.abs(x-4.32)<1e-5),
   'shoulder fold and drape share the same two front seam corners');
  const localDrape=new THREE.Mesh(compact.geometry,compact.material);
  assert.ok(hit(localDrape,0,-6.9,-20));
  assert.equal(hit(localDrape,0,-8,-20),undefined,'compact hem ends higher');
  assert.equal(hit(localDrape,4.9,-3.8,-20),undefined,'compact hem is inset from the shoulders');
  apply('head-wrap','ach');
  assert.ok(drape.visible&&!compact.visible,'helmet fallback uses the complete lower face wrap');
  const wrap=layers.facewear.shemagh.children.find(o=>o.userData.modelAxes);
  assert.deepEqual(wrap.children.filter(o=>o.visible).map(o=>o.userData.d2WrapMode),['face-wrap']);
  updateOperatorAppearance(rig,{wardrobe:readWardrobe({version:1,
   styles:{facewear:'shemagh',headwear:'bare'},d2FaceMode:'head-wrap',d2FaceSolid:'coyote'})});
  assert.equal(drape.material.map,shemaghWeaveTexture('coyote'),'saved dyes win over the default');
  assert.equal(compact.material.map,drape.material.map,'one weave across wearing modes');
  apply('draped','bare','face-none');
  assert.equal(drape.visible,false);
  apply('draped');
  assert.equal(layers.shemaghChest,drape);
  assert.equal(drape.geometry.drawRange.start,0,'the original collar returns in neck mode');
  assert.ok(drape.visible);
  rig.dispose();
 }
});

test('woven UVs meet at cheek corners and follow the bib hem instead of a flat decal',()=>{
 const [draped,face]=createD2FabricWrap('shemagh',cloth).children;
 const mesh=face.children[0],p=mesh.geometry.getAttribute('position'),uv=mesh.geometry.getAttribute('uv');
 const corners=new Map();
 let overlaps=0;
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].join(',');
  const prior=corners.get(key);
  if(prior){
   const du=uv.getX(i)-prior[0];
   const phase=Math.abs(du-Math.round(du));
   const dy=Math.abs(uv.getY(i)-prior[1]);
   const sameCourse=phase<1e-6&&dy<1e-6;
   const newCourse=phase<1e-6&&Math.abs(dy-41/64)<1e-6;
   assert.ok(sameCourse||newCourse,'only the cloth overlap shifts the two-axis weave phase');
   if(newCourse)overlaps++;
  } else corners.set(key,[uv.getX(i),uv.getY(i)]);
 }
 assert.ok(overlaps>0,'the upper cloth starts at a different texture phase at the overlap');
 assert.ok(Math.max(...uv.array.filter((_,i)=>i%2===0))-Math.min(...uv.array.filter((_,i)=>i%2===0))>.9,
  'cloth coordinates continue around both cheeks and the nape');
 const bib=draped.children[0];
 for(const x of [0,2.1,-2.1]){
  const y=-8.72+Math.abs(x)*.70+.36;
  const intersection=new THREE.Raycaster(new THREE.Vector3(x,y,-20),new THREE.Vector3(0,0,1))
   .intersectObject(bib)[0];
  assert.ok(intersection?.uv?.y>=37/64,'lower edges stay in the woven band chart');
 }
 const {data,width}=shemaghWeaveTexture().image;
 assert.equal(width,64,'restore the coarse diamond weave atlas');
 const sample=(x,y)=>data[(y*width+x)*4];
 const clothValue=SHEMAGH_PALETTE.olive.cloth>>16;
 assert.equal(sample(2,0),clothValue,'the weave has open cloth');
 assert.ok(sample(0,0)<sample(1,1)&&sample(1,1)<clothValue,'knots stand out from finer connecting threads');
 for(let row=0;row<28;row++)for(let x=0;x<8;x++){
  assert.equal(sample(x,row),sample(x+8,row),'the original repeat is eight texels wide');
  assert.equal(sample(x,row),sample(x,row+6),'the original repeat is six texels tall');
 }
 assert.notEqual(sample(16,37),sample(16,43),'the pointed binding has a separate tone');
 assert.notDeepEqual(Array.from({length:8},(_,x)=>sample(x,54)),Array.from({length:8},(_,x)=>sample(x,0)),
  'the upper course is cut on the bias');
 const uvAt=(mesh,x)=>new THREE.Raycaster(new THREE.Vector3(x,-4.75,-20),new THREE.Vector3(0,0,1))
  .intersectObject(mesh)[0].uv.x;
 const compact=createD2ShemaghMode('draped',cloth,true).children[0];
 assert.ok(Math.abs((uvAt(bib,1)-uvAt(bib,0))-(uvAt(compact,1)-uvAt(compact,0)))<1e-6,
  'compact drape keeps the same physical pixel pitch as the full-size drape');
});

test('all three shemagh cards show the named wrap and its visible chest drape',()=>{
 const rig=createOperatorRig('rook','blue',true);
 const original=readWardrobe({version:1,styles:{facewear:'shemagh',headwear:'ach',eyewear:'goggles-field'},d2FaceMode:'head-wrap',shemaghColor:'red-white'});
 const card=appearanceThumbnailContext(bareLabEquipment(),original,'facewear','shemagh',true);
 assert.equal(card.wardrobe.d2FaceMode,'draped');
 assert.equal(card.wardrobe.styles.headwear,'bare');
 assert.equal(card.wardrobe.shemaghColor,'red-white');
 const layers=rig.visualKit.wardrobeHead;
 for(const mode of ['draped','face-wrap','head-wrap']){
  const wardrobe=shemaghThumbnailWardrobe(original,mode);
  updateOperatorAppearance(rig,{wardrobe});
  const full=layers.shemaghChest,compact=layers.shemaghCompactChest;
  const source=wardrobeAccessoryThumbnail(rig,'facewear','shemagh');
  assert.ok(source,'even the neck-only card has visible scarf geometry');
  const rendered=wardrobeGearMannequin(rig,'head',source);
  assert.ok(rendered,'the shared head framing includes the scarf and wearer');
  const expected=mode==='head-wrap'?compact:full;
  const hidden=mode==='head-wrap'?full:compact;
  const drape=rendered.children.find(m=>m.geometry===expected.geometry);
  assert.ok(drape&&!rendered.children.some(m=>m.geometry===hidden.geometry));
  assert.equal(drape.material.map,shemaghWeaveTexture('red-white'),'catalog keeps the selected dye');
  const wrap=layers.facewear.shemagh.children.find(child=>child.userData.modelAxes);
  for(const state of wrap.children){
   const mesh=state.children[0];
   if(mesh)assert.equal(rendered.children.some(m=>m.geometry===mesh.geometry),state.userData.d2WrapMode===mode);
  }
 }
 assert.equal(original.styles.headwear,'ach','card pose does not change the real outfit');
 rig.dispose();
});

test('each wrap has a broad lower course and one inset upper course',()=>{
 const modes=createD2FabricWrap('shemagh',cloth).children;
 for(const g of modes){
  const mask=g.userData.d2WrapMode!=='draped',lower=mask?-2.2:-1.88,upper=mask?-.45:-1.23;
  const a=hit(g,15,lower,0,-1,0,0),b=hit(g,15,upper,0,-1,0,0);
  assert.ok(a&&b&&a.x>b.x+.16,'the lower cloth course projects beyond the upper course');
 }
});

test('authored yarn colors share one coarse texture shape, including inverted contrast',()=>{
 const rgb=(tex,x,y)=>{
  const at=(y*tex.image.width+x)*4,b=tex.image.data;
  return (b[at]<<16)|(b[at+1]<<8)|b[at+2];
 };
 for(const [id,{cloth:base,thread}] of Object.entries(SHEMAGH_PALETTE)){
  const atlas=shemaghWeaveTexture(id);
  assert.equal(atlas,shemaghWeaveTexture(id),'shared per dye');
  if(id==='winter-white')continue; // Legacy keeps the previous lit-color ramp exactly.
  const mix=amount=>[16,8,0].reduce((hex,shift)=>{
   const start=(base>>shift)&255,end=(thread>>shift)&255;
   return hex|(Math.round(start+(end-start)*amount)<<shift);
  },0);
  assert.equal(rgb(atlas,2,0),base,'the openings use the existing cloth color');
  assert.equal(rgb(atlas,0,0),mix(50/128),'knots use the existing yarn color');
  assert.equal(rgb(atlas,1,1),mix(22/128),'fine threads use the lighter weave tone');
  assert.equal(rgb(atlas,16,37),mix(44/128),'the original quiet binding follows the tip');
 }
 assert.ok(SHEMAGH_PALETTE.brown.cloth<SHEMAGH_PALETTE.brown.thread);
 assert.ok(SHEMAGH_PALETTE.black.cloth<SHEMAGH_PALETTE.black.thread);
 assert.ok(SHEMAGH_PALETTE.charcoal.cloth>SHEMAGH_PALETTE.charcoal.thread);
});

test('shemagh swatch shows the open weave using actual atlas pixels',()=>{
 let pixels;
 const canvas={setAttribute(){},getContext:()=>({
  createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)}),
  putImageData:sample=>{pixels=sample.data;}
 })};
 createShemaghSwatch({createElement:()=>canvas},'off-white','swatch');
 assert.equal(canvas.width,24);
 const texture=shemaghWeaveTexture('off-white').image;
 for(let row=0;row<canvas.height;row++){
  const source=((27-row)*texture.width+8)*4,length=canvas.width*4;
  assert.deepEqual(pixels.slice(row*length,(row+1)*length),new Uint8ClampedArray(texture.data.slice(source,source+length)));
 }
 assert.equal(new Set(Array.from({length:pixels.length/4},(_,i)=>pixels[i*4])).size,3);
});
