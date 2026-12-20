import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {fabricCamoChoices} from '../src/operator-fabric-camo-policy.ts';
import {garmentSolidHex,resolveClothingMaterial,solidChoicesFor} from '../src/operator-garment-color-policy.ts';
import {initialWardrobe,resolvedWardrobe,setWardrobeStyle,wardrobeItemsForSlot} from '../src/operator-wardrobe-data.ts';
import {editStudioAppearance,studioAppearanceGroups} from '../src/studio/appearance-model.ts';
const kit=initialEquipmentLoadout();
const base={x:0,z:0,heading:0,velocity:0,seconds:0,stride:0,
 posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:0,
 lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,
 firing:false,turning:0,deterministic:true,equipment:kit};
const style=(slot,id,w=initialWardrobe())=>setWardrobeStyle(w,slot,id);
test('all clothing defaults are offered and reject incompatible saved materials',()=>{
 for(const channel of ['top','trousers']){
  for(const {id} of wardrobeItemsForSlot(channel)){
   const w=style(channel,id);
   const outfit=resolvedWardrobe(w);
   const saved={...w,fabricCamo:{[channel]:'bad-print'},fabricSolids:{[channel]:'medical-red'}};
   const fallback=resolveClothingMaterial(channel,outfit,saved);
   assert.deepEqual(fallback,resolveClothingMaterial(channel,outfit,w),id);
   if(!fallback.specialty)assert.ok(solidChoicesFor(channel,outfit).includes(fallback.solid),id);
   if(resolvedWardrobe(w,kit)[channel]!==id)continue;
   const slot=channel==='top'?'top':'legs';
   const groups=studioAppearanceGroups(kit,saved,slot);
   if(fallback.solid)assert.ok(groups.find(g=>g.id==='fabric').choices.some(c=>c.selected&&c.id==='solid:'+fallback.solid),id);
   else assert.ok(groups.flatMap(g=>g.choices).some(c=>c.selected&&['standard','auto'].includes(c.id)),id);
  }
 }
});
test('switching from field trousers to jeans cannot transfer an unavailable color or pattern',()=>{
 const r=createOperatorRig('rook','blue');
 try{
  const old={...style('trousers','bdu-trousers'),fabricSolids:{trousers:'field-green'},fabricCamo:{trousers:'emr'}};
  const jeans=style('trousers','jeans',old);
  for(const appearanceSeed of [0,1,7,839]){
   poseOperator(r,{...base,wardrobe:jeans,appearanceSeed},0);
   assert.equal(r.colors.get(r.trouserMaterial).getHex(),garmentSolidHex('muted-blue'));
  }
  assert.equal(resolveClothingMaterial('trousers',resolvedWardrobe(old,kit),old).manual,'field-green');
 }finally{r.dispose();}
});
test('Gorka jacket and trouser swatches agree; prints and inserts are exclusive',()=>{
 const r=createOperatorRig('rook','blue');
 try{
  let w=style('top','gorka-jacket',style('trousers','gorka-trousers'));
  const outfit=resolvedWardrobe(w,kit);
  const {mountainCanvas,mountainPanel,mountainLegCanvas,mountainLegPanel}=r.visualKit.newUpper;
  assert.deepEqual(fabricCamoChoices('top',outfit),fabricCamoChoices('trousers',outfit));
  assert.deepEqual(solidChoicesFor('top',outfit),solidChoicesFor('trousers',outfit));
  w=editStudioAppearance(kit,w,'top','top-colorway','ss-leto');
  poseOperator(r,{...base,wardrobe:w},0);
  assert.notEqual(mountainPanel.map,mountainCanvas.map);
  const originalLeg=r.colors.get(mountainLegCanvas).getHex();
  w=editStudioAppearance(kit,w,'top','fabric','camo:ss-leto');
  poseOperator(r,{...base,wardrobe:w},0);
  assert.equal(mountainPanel.map,mountainCanvas.map);
  assert.equal(r.colors.get(mountainLegCanvas).getHex(),originalLeg);
  w=editStudioAppearance(kit,w,'legs','fabric','solid:forest-green');
  poseOperator(r,{...base,wardrobe:w},0);
  assert.equal(r.colors.get(mountainLegCanvas).getHex(),garmentSolidHex('forest-green'));
  assert.notEqual(r.colors.get(mountainLegCanvas).getHex(),r.colors.get(mountainLegPanel).getHex());
 }finally{r.dispose();}
});
test('track stripes follow both limb segments; tank top replaces rather than overlays the torso',()=>{
 const r=createOperatorRig('rook','blue');
 try{
  const w=style('top','tank-top',style('trousers','track-pants'));
  poseOperator(r,{...base,wardrobe:w},0);
  assert.equal(r.visualKit.baseTorso.visible,false);
  assert.ok(r.visualKit.casualShirts.cuts['tank-top'].torso.visible);
  const groups=r.visualKit.wardrobeBody.trousers['track-pants'];
  assert.deepEqual(groups.map(g=>g.parent),r.feet.flatMap(f=>[f.upper,f.lower]));
  assert.ok(groups.every(g=>g.visible&&g.children[0].material.color.getHex()===0xf7f7f4));
  poseOperator(r,{...base,wardrobe:style('top','t-shirt',w)},0);
  assert.equal(r.visualKit.baseTorso.visible,true);
 }finally{r.dispose();}
});
