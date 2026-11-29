import test from 'node:test';import assert from 'node:assert/strict';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWardrobe} from '../src/operator-wardrobe-data.ts';
import {clothesInspection,studioClothingCategory} from '../src/studio/clothes-inspection.ts';
test('clothes-only inspection strips the presentation kit without mutating saved gear or clothing',()=>{
 const kit=initialEquipmentLoadout(),wardrobe=initialWardrobe(),before=structuredClone({kit,wardrobe});
 const view=clothesInspection(kit,wardrobe);
 assert.equal(view.equipment.slots.belt,'belt-none');
 assert.equal(view.equipment.slots.backpack,'backpack-none');
 assert.equal(view.equipment.secondary,undefined);
 assert.equal(view.equipment.fieldInventory.stacks.length,0);
 assert.equal(view.equipment.slots.top,kit.slots.top);
 assert.equal(view.equipment.slots.legs,kit.slots.legs);
 assert.equal(view.wardrobe.styles.armorStyle,'armor-bare');
 assert.deepEqual({kit,wardrobe},before);
});
test('clothing categories default to unobstructed inspection only',()=>{
 for(const s of ['top','legs','hands','feet'])assert.equal(studioClothingCategory(s),true);
 for(const s of ['head','belt','backpack','primary',null])assert.equal(studioClothingCategory(s),false);
});
