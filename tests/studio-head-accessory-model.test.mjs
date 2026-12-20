import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWardrobe,readWardrobe} from '../src/operator-wardrobe-data.ts';
import {studioAppearanceGroups,editStudioAppearance} from '../src/studio/appearance-model.ts';
import {seededSkinTone,seededHairStyle,seededHairTone} from '../src/operator-identity-palette.ts';
const kit=initialEquipmentLoadout(),seed=481;
const groups=w=>studioAppearanceGroups(kit,w,'head',seed);
const group=(w,id)=>groups(w).find(g=>g.id===id);
const pick=(w,g,id)=>editStudioAppearance(kit,w,'head',g,id,seed);
test('identity begins with real seeded defaults and persists explicit cosmetic selections',()=>{
 const w=initialWardrobe(),before=structuredClone(kit);
 for(const [id,expected] of [['identity-skin',seededSkinTone(seed)],['identity-hair',seededHairStyle(seed)],['identity-hair-tone',seededHairTone(seed)]])
  assert.equal(group(w,id).choices.find(c=>c.selected).id,expected);
 const other=group(w,'identity-skin').choices.find(c=>!c.selected);
 const next=readWardrobe(pick(w,'identity-skin',other.id));assert.equal(next.skinTone,other.id);assert.deepEqual(kit,before);
});
test('facewear modes and material use existing wardrobe fields',()=>{
 const w=pick(initialWardrobe(),'facewear','balaclava-three');
 assert.equal(w.styles.facewear,'balaclava-three');
 const next=readWardrobe(pick(pick(w,'face-wear','two-hole'),'face-fabric','olive'));
 assert.equal(next.d2FaceMode,'two-hole');assert.equal(next.d2FaceSolid,'olive');
 assert.equal(pick(next,'face-wear','head-wrap'),next);
});
test('full masks preserve existing eyewear preference, block new incompatible selections and allow clear',()=>{
 const glasses=pick(initialWardrobe(),'eyewear','glasses-standard');
 const masked=readWardrobe(pick(glasses,'facewear','gas-m40'));
 assert.equal(masked.styles.eyewear,'glasses-standard');
 assert.equal(group(masked,'eyewear').choices.find(c=>c.id==='glasses-standard').selected,true);
 assert.equal(group(masked,'eyewear').choices.find(c=>c.id==='goggles-field').disabled,true);
 assert.equal(group(masked,'eye-tint'),undefined);
 assert.equal(pick(masked,'eyewear','goggles-field'),masked);
 assert.equal(pick(masked,'eyewear','eyes-none').styles.eyewear,'eyes-none');
 const restored=pick(masked,'facewear','face-none');assert.ok(group(restored,'eye-tint'));
});
test('goggle position and independent frame and tint roundtrip through wardrobe reader',()=>{
 let w=pick(initialWardrobe(),'eyewear','goggles-field');
 w=pick(w,'goggle-position','neck');w=pick(w,'eye-frame','olive');w=pick(w,'eye-tint','amber');
 assert.deepEqual(readWardrobe(w).d2Accessories,{eyeFrame:'olive',eyeTint:'amber',eyePosition:'neck'});
});

test('head accessory models belong to Items while configuration stays contextual',()=>{
 const w=initialWardrobe();
 for(const id of ['facewear','eyewear','headset'])assert.equal(group(w,id).tab,'items');
 assert.equal(group(w,'identity-skin').tab,'details');
 const next=pick(w,'eyewear','goggles-field');assert.equal(group(next,'eye-frame').tab,'materials');
 assert.equal(group(next,'goggle-position').tab,'details');
});

test('knee and wrist items are cosmetic-only choices with explicit thumbnail identity',()=>{
 const w=initialWardrobe(),before=structuredClone(kit);
 for(const [slot,groupId,id] of [['legs','knees','knee-hard'],['hands','wrist','watch']]){
  const g=studioAppearanceGroups(kit,w,slot,seed).find(g=>g.id===groupId);
  assert.equal(g.tab,'items');
  assert.deepEqual(g.choices.find(c=>c.id===id).thumbnail,{slot:groupId,id});
  const next=editStudioAppearance(kit,w,slot,groupId,id,seed);
  assert.equal(next.styles[groupId],id);assert.deepEqual(kit,before);
  assert.equal(editStudioAppearance(kit,w,slot,groupId,'missing',seed),w);
 }
});

test('woven shemagh swatches save independently and preserve legacy Winter White',()=>{
 const w=pick(initialWardrobe(),'facewear','shemagh');
 const dyes=look=>group(look,'face-fabric').choices;
 assert.equal(dyes(w).find(c=>c.selected).shemaghColor,'olive');
 assert.equal(dyes(w).length,9);
 assert.ok(dyes(w).every(c=>c.shemaghColor===c.id));
 assert.ok(!dyes(w).some(c=>c.id==='winter-white'));
 const legacy=readWardrobe({...w,d2FaceSolid:'winter-white'});
 assert.equal(dyes(legacy).find(c=>c.selected).id,'winter-white');
 const updated=readWardrobe(JSON.parse(JSON.stringify(pick(legacy,'face-fabric','black-red'))));
 assert.equal(updated.shemaghColor,'black-red');
 assert.equal(updated.d2FaceSolid,'winter-white');
 assert.ok(!dyes(updated).some(c=>c.id==='winter-white'));
 assert.equal(dyes(pick(updated,'facewear','bandana')).find(c=>c.selected).id,'winter-white');
 assert.equal(dyes(pick(pick(updated,'facewear','gaiter'),'facewear','shemagh')).find(c=>c.selected).id,'black-red');
 assert.equal(readWardrobe({...w,shemaghColor:'constructor'}).shemaghColor,undefined);
});
