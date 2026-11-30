import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {initialWardrobe,resolvedWardrobe} from '../src/operator-wardrobe-data.ts';
import {studioAppearanceGroups,editStudioAppearance} from '../src/studio/appearance-model.ts';
import {fabricCamoChoices} from '../src/operator-fabric-camo-policy.ts';
import {ARMOR_VISUAL_TEXTILES} from '../src/operator-rig-authenticity-policy.ts';
const group=(kit,w,slot,id)=>studioAppearanceGroups(kit,w,slot).find(g=>g.id===id);
test('fabric choices reuse current cut policy and preserve physical kit',()=>{
 const kit=initialEquipmentLoadout(),w=initialWardrobe(),before=structuredClone(kit);
 const fabric=group(kit,w,'top','fabric');
 assert.deepEqual(fabric.choices.filter(c=>c.id.startsWith('camo:')).map(c=>c.camo),fabricCamoChoices('top',resolvedWardrobe(w,kit)));
 const p=fabric.choices.find(c=>c.id.startsWith('camo:'));assert.ok(p);
 const next=editStudioAppearance(kit,w,'top','fabric',p.id);assert.equal(next.fabricCamo.top,p.camo);
 const reroll=editStudioAppearance(kit,next,'top','fabric','reroll');assert.notEqual(reroll.fabricCamoRoll.top,next.fabricCamoRoll.top);
 const solid=fabric.choices.find(c=>c.id.startsWith('solid:'));const changed=editStudioAppearance(kit,reroll,'top','fabric',solid.id);
 assert.equal(changed.fabricCamo.top,undefined);assert.equal(changed.lastFabricCamo.top,p.camo);assert.deepEqual(kit,before);
 assert.equal(editStudioAppearance(kit,w,'top','fabric','camo:invalid'),w);
});
test('armor uses approved cut solids, bare armor has no material panel',()=>{
 const kit=setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier'),w=initialWardrobe();
 const style=resolvedWardrobe(w,kit).armorStyle;const choices=group(kit,w,'armor','fabric').choices;
 assert.deepEqual(choices.filter(c=>c.id.startsWith('solid:')).map(c=>c.id.slice(6)),ARMOR_VISUAL_TEXTILES[style].solids);
 const bare=setEquipmentChoice(kit,'armor','armor-none');assert.equal(group(bare,w,'armor','fabric'),undefined);
});
test('footwear changes expose curated colors and low shoes reject blousing',()=>{
 const kit=setEquipmentChoice(initialEquipmentLoadout(),'feet','feet-light'),w=initialWardrobe();
 const colors=group(kit,w,'feet','footwear');assert.ok(colors.choices.length>1);
 const color=colors.choices.find(c=>!c.selected);assert.equal(editStudioAppearance(kit,w,'feet','footwear',color.id).footwearColor,color.id);
 const hems=group(kit,w,'legs','hem');assert.ok(hems);assert.ok(!hems.choices.some(c=>c.id==='bloused'));
 assert.equal(editStudioAppearance(kit,w,'legs','hem','bloused'),w);
});

test('blousing preference is retained across low shoes and restored with boots',()=>{const base=initialEquipmentLoadout(),low=setEquipmentChoice(base,'feet','feet-light'),high=setEquipmentChoice(base,'feet','feet-boots');const w={...initialWardrobe(),styles:{trousers:'bdu-trousers'},trouserHem:'bloused'};const a=group(low,w,'legs','hem');assert.ok(a.choices.find(c=>c.id==='unbloused').selected);assert.match(a.choices.find(c=>c.id==='unbloused').note,/preference retained/);assert.equal(w.trouserHem,'bloused');assert.ok(group(high,w,'legs','hem').choices.find(c=>c.id==='bloused').selected);const cuffed=editStudioAppearance(low,w,'legs','hem','cuffed');assert.equal(cuffed.trouserHem,'cuffed');});
