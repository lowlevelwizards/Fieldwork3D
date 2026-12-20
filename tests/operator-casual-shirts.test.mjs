import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWardrobe,readWardrobe,resolvedWardrobe,
 setWardrobeFabricCamo,setWardrobeFabricSolid,wardrobeItemsForSlot,
 sleeveStateOptions} from '../src/operator-wardrobe-data.ts';
import {CASUAL_SHIRT_CUTS} from '../src/operator-casual-shirts.ts';
import {topColorwayChoices,BUTTON_UP_FLANNEL_IDS,
 buttonUpFlannelTexture} from '../src/operator-upper-colorways.ts';
import {CASUAL_SHIRT_SOLIDS,GLOVE_SOLIDS,solidChoicesFor,garmentSolidHex}
 from '../src/operator-garment-color-policy.ts';
import {fabricCamoChoices} from '../src/operator-fabric-camo-policy.ts';

const kit=initialEquipmentLoadout();
const outfit=(top,extras={})=>({...initialWardrobe(),
 styles:{top,trousers:'bdu-trousers'},...extras});
const frame=(wardrobe,phase={})=>({
 x:0,z:0,heading:0,velocity:0,seconds:.25,stride:0,
 posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:0,
 lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
 aiming:false,firing:false,turning:0,deterministic:true,
 unarmedPreview:true,equipment:kit,wardrobe,...phase
});
test('six casual upper cuts are real catalog entries with curated solids',()=>{
 assert.deepEqual(CASUAL_SHIRT_CUTS,
  ['t-shirt','button-up-shirt','polo-shirt','tank-top','hoodie','casual-jacket']);
 for(const cut of CASUAL_SHIRT_CUTS){
  assert.ok(wardrobeItemsForSlot('top').some(item=>item.id===cut),cut);
  assert.ok(CASUAL_SHIRT_SOLIDS[cut].length>=7);
  const resolved=resolvedWardrobe(outfit(cut),kit);
  assert.equal(resolved.top,cut);
  assert.deepEqual(solidChoicesFor('top',resolved),CASUAL_SHIRT_SOLIDS[cut]);
  if(cut==='hoodie'||cut==='casual-jacket')assert.equal(fabricCamoChoices('top',resolved).length,0,cut);
  else assert.ok(fabricCamoChoices('top',resolved).length>=3,cut);
  assert.ok(!fabricCamoChoices('top',resolved).includes('ucp'),cut);
 }
 assert.ok(solidChoicesFor('top',{top:'button-up-shirt'}).includes('burnt-orange'));
 assert.ok(!solidChoicesFor('top',{top:'tank-top'}).includes('burnt-orange'));
 assert.deepEqual(sleeveStateOptions('button-up-shirt'),['unrolled','cuffed','rolled','short']);
 assert.deepEqual(sleeveStateOptions('t-shirt'),['unrolled']);
 assert.ok(garmentSolidHex('navy')!==garmentSolidHex('rust'));
});
test('each new silhouette follows articulated operator poses without changing anchors',()=>{
 const r=createOperatorRig('rook','blue');
 const foot=r.feet[0].shoe.geometry,head=r.visualKit.wardrobeHead;
 const elbow=r.arms[0].upper.geometry;
 for(const cut of CASUAL_SHIRT_CUTS){
  for(const phase of [{posture:'stand'},{posture:'crouch'},{aiming:true}]){
   poseOperator(r,frame(outfit(cut),phase),0);
   assert.equal(r.visualKit.casualShirts.cuts[cut].torso.visible,true,cut);
   for(const other of CASUAL_SHIRT_CUTS.filter(x=>x!==cut))
    assert.equal(r.visualKit.casualShirts.cuts[other].torso.visible,false);
   assert.strictEqual(r.feet[0].shoe.geometry,foot);
   assert.strictEqual(r.arms[0].upper.geometry,elbow);
   assert.strictEqual(r.visualKit.wardrobeHead,head);
  }
 }
 r.dispose();
});
test('casual short sleeves expose arm skin; tank top has no sleeve overlays',()=>{
 const r=createOperatorRig('rook','blue');
 for(const cut of ['t-shirt','polo-shirt','tank-top']){
  poseOperator(r,frame(outfit(cut)),0);
  for(const arm of r.arms){
   assert.strictEqual(arm.upper.material,r.skinMaterial,cut+' upper arm');
   assert.strictEqual(arm.lower.material,r.skinMaterial,cut+' forearm');
  }
  const model=r.visualKit.casualShirts.cuts[cut];
  assert.equal(model.upper.every(g=>g.visible),cut!=='tank-top');
  assert.equal(model.torso.visible,true);
 }
 poseOperator(r,frame(outfit('button-up-shirt',{sleeveState:'short'})),0);
 const tropical=r.visualKit.casualShirts.cuts['button-up-shirt'];
 assert.ok(tropical.upper.every(g=>g.visible));
 assert.ok([...tropical.lower,...tropical.cuffedLower,...tropical.rolledUpper].every(g=>!g.visible));
 for(const arm of r.arms){assert.strictEqual(arm.upper.material,r.skinMaterial);assert.strictEqual(arm.lower.material,r.skinMaterial);}
 for(const sleeveState of ['unrolled','cuffed','rolled']){
  poseOperator(r,frame(outfit('button-up-shirt',{sleeveState})),0);
  const model=r.visualKit.casualShirts.cuts['button-up-shirt'];
  assert.strictEqual(r.arms[0].upper.material,r.clothMaterial);
  assert.equal(model.rolledUpper.every(g=>g.visible),sleeveState==='rolled');
  assert.equal(model.cuffedLower.every(g=>g.visible),sleeveState==='cuffed');
  assert.strictEqual(r.arms[0].lower.material,
   sleeveState==='unrolled'?r.clothMaterial:r.skinMaterial);
 }
 r.dispose();
});
test('five authentic muted flannel colorways are deterministic button-up only',()=>{
 assert.equal(BUTTON_UP_FLANNEL_IDS.length,5);
 const labels=topColorwayChoices('button-up-shirt').map(x=>x[1]);
 for(const name of ['Rust red','Forest green','Dusty blue','Burnt orange','Slate gray'])
  assert.ok(labels.some(label=>label.includes(name)),name);
 const firstPixels=[];
 for(const id of BUTTON_UP_FLANNEL_IDS){
  const tex=buttonUpFlannelTexture(id);
  assert.ok(tex instanceof THREE.DataTexture,id);
  assert.strictEqual(tex,buttonUpFlannelTexture(id),'cache is deterministic');
  assert.equal(tex.image.data.length,64*64*4);
  firstPixels.push([...tex.image.data.slice(0,4)]);
 }
 assert.equal(new Set(firstPixels.map(x=>x.join(','))).size,5);
 assert.equal(buttonUpFlannelTexture('standard'),null);
 assert.deepEqual(topColorwayChoices('tank-top'),[]);
 const gray=readWardrobe({...outfit('button-up-shirt'),topColorway:'flannel-gray'});
 assert.equal(gray.topColorway,'flannel-gray');
 const operator=createOperatorRig('rook','blue');
 poseOperator(operator,frame(gray),0);
 assert.strictEqual(operator.clothMaterial.map,buttonUpFlannelTexture('flannel-gray'));
 assert.notStrictEqual(operator.clothMaterial.map,operator.trouserMaterial.map);
 operator.dispose();
});
test('flannel persists through wardrobe storage, switches back to fabric, and does not tint trousers',()=>{
 const r=createOperatorRig('rook','blue');
 const saved=outfit('button-up-shirt',{topColorway:'flannel-rust-red'});
 const reloaded=readWardrobe(JSON.parse(JSON.stringify(saved)));
 assert.equal(reloaded.topColorway,'flannel-rust-red');
 poseOperator(r,frame(reloaded),0);
 assert.strictEqual(r.clothMaterial.map,buttonUpFlannelTexture('flannel-rust-red'));
 assert.notStrictEqual(r.clothMaterial.map,r.trouserMaterial.map);
 const current=resolvedWardrobe(reloaded,kit);
 const solid=setWardrobeFabricSolid(reloaded,'top','navy',current);
 assert.equal(solid.topColorway,'standard');
 poseOperator(r,frame(solid),0);
 assert.notStrictEqual(r.clothMaterial.map,buttonUpFlannelTexture('flannel-rust-red'));
 const next=setWardrobeFabricCamo(reloaded,'top','m81-woodland',current);
 assert.equal(next.topColorway,'standard');
 poseOperator(r,frame(next),0);
 assert.match(r.clothMaterial.map.name,/m81-woodland/);
 poseOperator(r,frame(outfit('t-shirt')),0);
 assert.notStrictEqual(r.clothMaterial.map,buttonUpFlannelTexture('flannel-rust-red'));
 r.dispose();
});

test('plaid is a legible checked textile at torso scale, not a flat tint',()=>{
 for(const id of BUTTON_UP_FLANNEL_IDS){
  const tex=buttonUpFlannelTexture(id),pixels=tex.image.data;
  assert.ok(tex.repeat.x>=2,'plaid repeats on an operator torso');
  assert.ok(tex.repeat.y>=2,'plaid repeats vertically');
  const sample=(x,y)=>[...pixels.slice((y*64+x)*4,(y*64+x)*4+3)].join(',');
  assert.notEqual(sample(5,5),sample(5,12),'crossed bands must differ from stripes');
  assert.notEqual(sample(5,12),sample(12,12),'horizontal and vertical bands');
  assert.notEqual(sample(12,12),sample(13,12),'fine woven ticking');
  const rgb=(x,y)=>[...pixels.slice((y*64+x)*4,(y*64+x)*4+3)];
  const brightness=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
  assert.ok(brightness(rgb(13,12))-brightness(rgb(12,12))<22,
   id+' pale plaid threads must be subdued rather than white');
  assert.equal(pixels[(12*64+13)*4+3],255,
   'plaid stays opaque; muted highlights never reveal underlying skin');
 }
});
test('all casual tops recolor the ONE actual torso, without duplicate jacket shells',()=>{
 const r=createOperatorRig('rook','blue');
 const torso=r.visualKit.baseTorso;
 for(const top of CASUAL_SHIRT_CUTS){
  const selected=CASUAL_SHIRT_SOLIDS[top].includes('ranger-green')?'ranger-green':CASUAL_SHIRT_SOLIDS[top][0];
  poseOperator(r,frame(outfit(top,{fabricSolids:{top:selected}})),0);
  const model=r.visualKit.casualShirts.cuts[top];
  assert.strictEqual(r.visualKit.baseTorso,torso,top+' keeps foundation');
  assert.ok(torso.geometry instanceof THREE.BufferGeometry,top+' uses a real torso');
  assert.strictEqual(r.poseCavity.torso.source,r.clothMaterial,
   'torso shadow receiver follows the one cloth color');
  assert.strictEqual(torso.material,r.poseCavity.torso.material);
  assert.equal(torso.material.color.getHex(),garmentSolidHex(selected),
   'visible torso uses selected shirt color');
  assert.equal(r.colors.get(r.clothMaterial).getHex(),garmentSolidHex(selected));
  assert.equal(torso.visible,top!=='tank-top',top+' only shows its selected silhouette');
  assert.ok(model.torso.visible,top+' small details active');
  if(top==='tank-top')continue; // the rest use thin accents on the shared torso
  for(const part of model.torso.children){
   if(!(part instanceof THREE.Mesh))continue;
   const names=(part.geometry.userData.fieldworkLightingPartSpans??[{partId:part.name}]).map(p=>p.partId);
   for(const name of new Set(names)){
    const size=partBounds(model.torso,name).getSize(new THREE.Vector3());
    assert.ok(size.x<.8||size.y<3.5,top+' '+name+' must remain a thin accent or shallow folded feature, never a duplicate torso');
   }
   assert.ok(part.material!==r.skinMaterial,
    top+' no false skin plaque over chest');
  }
 }
 const tank=r.visualKit.casualShirts.cuts['tank-top'].torso;
 const raisedCloth=[];
 for(const mesh of tank.children)if(mesh.material===r.clothMaterial){
  const positions=mesh.geometry.getAttribute('position');
  for(let i=0;i<positions.count;i++){
   const point=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrix);
   if(point.y>6.05)raisedCloth.push(point.z);
  }
 }
 assert.ok(raisedCloth.some(z=>z< -3)&&raisedCloth.some(z=>z>3)&&
  raisedCloth.every(z=>Math.abs(z)>3),'two cloth straps leave the middle of the neckline open');
 assert.ok(partBounds(tank,'tank:shoulders').getSize(new THREE.Vector3()).y>2,
  'the integrated skin shoulders replace a fake cutout');
 r.dispose();
});
/** Preserve names through draw-call merging: one material can merge
 * dozens of little sewn blocks without losing part-span identification. */
function partBounds(group,name){
 const box=new THREE.Box3();
 let count=0;
 for(const mesh of group.children){
  if(!(mesh instanceof THREE.Mesh))continue;
  const positions=mesh.geometry.getAttribute('position');
  const spans=mesh.geometry.userData.fieldworkLightingPartSpans??[
   {partId:mesh.name,start:0,count:positions.count}
  ];
  mesh.updateMatrix();
  for(const span of spans){
   if(span.partId!==name)continue;
   for(let j=span.start;j<span.start+span.count;j++){
    const v=new THREE.Vector3().fromBufferAttribute(positions,j)
     .applyMatrix4(mesh.matrix);
    box.expandByPoint(v);count++;
   }
  }
 }
 assert.ok(count>0,'missing authored clothing feature: '+name);
 return box;
}
test('neckline overlays never sit inside torso front; T-shirt has no collar clutter',()=>{
 const r=createOperatorRig('rook','blue');
 const tees=r.visualKit.casualShirts.cuts['t-shirt'];
 assert.equal(tees.torso.children.length,0,'tee uses plain torso, no neck strips');
 for(const [cut,names] of [
  ['polo-shirt',['polo:collar-leaf','polo:short-placket','polo:button']],
  ['button-up-shirt',['button-up:folded-collar','button-up:placket',
    'button-up:chest-pocket','button-up:pocket-flap','button-up:button']]
 ]){
  const group=r.visualKit.casualShirts.cuts[cut].torso;
  for(const name of names){
   const box=partBounds(group,name);
   assert.ok(box.min.x>=5.12,
    cut+' '+name+' must clear front X=5 with enough depth separation');
  }
 }
 assert.ok(partBounds(r.visualKit.casualShirts.cuts['polo-shirt'].torso,
  'polo:collar-leaf').getSize(new THREE.Vector3()).y>.8);
 assert.ok(partBounds(r.visualKit.casualShirts.cuts['polo-shirt'].torso,
  'polo:button').getSize(new THREE.Vector3()).z>=.38);
 assert.ok(partBounds(r.visualKit.casualShirts.cuts['button-up-shirt'].torso,
  'button-up:chest-pocket').getSize(new THREE.Vector3()).z>=3.7);
 assert.ok(partBounds(r.visualKit.casualShirts.cuts['button-up-shirt'].torso,
  'button-up:button').getSize(new THREE.Vector3()).y>=.45);
 r.dispose();
});
test('short sleeves are slightly larger, with the distinctive polo hem restored',()=>{
 const r=createOperatorRig('rook','blue');
 for(const cut of ['t-shirt','polo-shirt']){
  const model=r.visualKit.casualShirts.cuts[cut];
  for(const sleeve of model.upper){
   const shape=partBounds(sleeve,cut+':short-sleeve');
   const size=shape.getSize(new THREE.Vector3());
   assert.ok(size.x>=4.20&&size.x<=4.35,cut+' modest upper-arm width');
   assert.ok(size.y>=.49-1e-6&&size.y<=.52+1e-6,cut+' modest sleeve length');
   assert.ok(size.z>=4.35&&size.z<=4.45,cut+' modest upper-arm depth');
   if(cut==='polo-shirt'){
    const hem=partBounds(sleeve,'polo:sleeve-hem');
    assert.ok(hem.max.y>shape.max.y,'hem sits at the distal sleeve edge');
    assert.ok(hem.max.x>shape.max.x&&hem.max.z>shape.max.z,
     'hem is proud of sleeve silhouette without big armor pad');
   }else assert.equal(sleeve.children.length,1,'tee has no added cuff');
  }
 }
 r.dispose();
});
test('cuffed button-up has ONE lower wrist band and continuous elbow-to-cuff sleeve',()=>{
 const r=createOperatorRig('rook','blue');
 const model=r.visualKit.casualShirts.cuts['button-up-shirt'];
 for(const cuff of model.cuffedLower){
  const sleeve=partBounds(cuff,'button-up:cuffed-forearm-sleeve');
  const hem=partBounds(cuff,'button-up:wrist-cuff');
  assert.ok(sleeve.min.y<=-.49,'fabric starts at the elbow');
  assert.ok(sleeve.max.y>=.33,'cloth extends toward wrist');
  assert.ok(hem.min.y>=.25&&hem.max.y<=.37,
   'only cuff ring sits near wrist, not up by elbow');
  assert.ok(sleeve.max.y>=hem.min.y,
   'single cuff and sleeve overlap without a skin gap');
  const authoredNames=cuff.children.flatMap(mesh=>
   (mesh.geometry?.userData.fieldworkLightingPartSpans??
    [{partId:mesh.name}]).map(p=>p.partId));
  assert.equal(authoredNames.filter(n=>n==='button-up:wrist-cuff').length,1,
   'only one wrist cuff per arm');
  assert.ok(!authoredNames.includes('button-up:elbow-join')&&
   !authoredNames.includes('button-up:raised-forearm-cuff'),
   'old duplicate rings must be removed');
 }
 for(const posture of ['stand','crouch']){
  poseOperator(r,frame(outfit('button-up-shirt',{sleeveState:'cuffed'}),
   {posture}),0);
  assert.ok(model.cuffedLower.every(g=>g.visible));
  assert.ok(model.lower.every(g=>!g.visible));
  for(const arm of r.arms){
   assert.strictEqual(arm.upper.material,r.clothMaterial);
   assert.strictEqual(arm.lower.material,r.skinMaterial);
  }
 }
 r.dispose();
});
test('gloves are independent from shirts, can be hidden and retain their own color',()=>{
 assert.ok(GLOVE_SOLIDS.length>=8);
 const r=createOperatorRig('rook','blue');
 const saved=outfit('button-up-shirt',{
  gloveSolid:'coyote',styles:{top:'button-up-shirt',gloves:'gloves-field'},
  fabricSolids:{top:'rust'}});
 const roundtrip=readWardrobe(JSON.parse(JSON.stringify(saved)));
 assert.equal(roundtrip.gloveSolid,'coyote');
 poseOperator(r,frame(roundtrip),0);
 assert.ok(r.gloveCovers.every(x=>x.visible));
 assert.notStrictEqual(r.gloveCovers[0].material,r.clothMaterial);
 assert.notStrictEqual(r.gloveCovers[0].material,r.vestMaterial);
 assert.equal(r.colors.get(r.gloveMaterial).getHex(),garmentSolidHex('coyote'));
 const newShirt={...roundtrip,fabricSolids:{top:'navy'}};
 poseOperator(r,frame(newShirt),0);
 assert.equal(r.colors.get(r.gloveMaterial).getHex(),garmentSolidHex('coyote'));
 poseOperator(r,frame({...newShirt,styles:{top:'tank-top',gloves:'gloves-none'}}),0);
 assert.ok(r.gloveCovers.every(x=>!x.visible));
 const manual={...roundtrip,gloveSolid:'black'};
 poseOperator(r,frame(manual),0);
 assert.equal(r.colors.get(r.gloveMaterial).getHex(),garmentSolidHex('black'));
 const withoutHands={...kit,slots:{...kit.slots,hands:'hands-none'}};
 assert.equal(resolvedWardrobe(manual,withoutHands).gloves,'gloves-field',
  'explicit glove appearance is independent of equipment truth');
 assert.equal(readWardrobe({...manual,gloveSolid:'invalid'}).gloveSolid,undefined);
 r.dispose();
});

test('EB14 civilian trousers and full sleeves render on shared rig with no field trouser overlays',()=>{
 const r=createOperatorRig('guard','red');
 for(const top of ['hoodie','casual-jacket'])for(const trousers of ['jeans','civilian-cargo','track-pants']){
  const wardrobe={...initialWardrobe(),styles:{top,trousers,footwear:'sneakers'},trouserHem:'unbloused'};
  const equipment={...kit,slots:{...kit.slots,feet:'feet-light',legs:'legs-light',top:'top-light'}};
  poseOperator(r,frame(wardrobe,{equipment}),0);
  assert.ok(r.visualKit.casualShirts.cuts[top].torso.visible);
  assert.ok(r.visualKit.casualShirts.cuts[top].lower.every(g=>g.visible));
  assert.ok(r.visualKit.wardrobeBody.trousers[trousers].every(g=>g.visible));
  assert.ok(Object.values(r.visualKit.fieldTrousers).every(m=>m.thigh.every(g=>!g.visible)));
  assert.ok(r.visualKit.footwear.models.every(v=>!v['combat-boots'].shaft.visible));
 }
 r.dispose();
});

test('ST22 short sleeve shells overlap proximal joint and clear the base limb cross-section',()=>{const r=createOperatorRig('rook','blue');try{for(const [cut,name] of [['t-shirt','t-shirt:short-sleeve'],['polo-shirt','polo-shirt:short-sleeve'],['button-up-shirt','button-up:tropical-short-sleeve']])for(const sleeve of r.visualKit.casualShirts.cuts[cut].upper){const b=partBounds(sleeve,name);assert.ok(b.min.y<-.5);assert.ok(b.max.x>2.15);assert.ok(b.max.z>2.2);} }finally{r.dispose();}});
