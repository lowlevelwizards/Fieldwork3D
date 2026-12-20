import test from 'node:test';import assert from 'node:assert/strict';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialWardrobe} from '../src/operator-wardrobe-data.ts';
import {clothesInspection,studioClothingCategory,studioIdentityGroup} from '../src/studio/clothes-inspection.ts';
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

test('identity inspection clears face obstructions only in the detached projection',()=>{
 const kit=initialEquipmentLoadout(),w=initialWardrobe();w.styles={...w.styles,facewear:'gaiter',eyewear:'glasses-standard',headset:'radio-hook'};
 const before=structuredClone(w),view=clothesInspection(kit,w,true);
 assert.equal(view.wardrobe.styles.facewear,'face-none');assert.equal(view.wardrobe.styles.eyewear,'eyes-none');assert.equal(view.wardrobe.styles.headset,'comms-none');
 assert.equal(clothesInspection(kit,w).wardrobe.styles.facewear,'gaiter');assert.deepEqual(w,before);
 assert.equal(studioIdentityGroup('head','identity-hair'),true);assert.equal(studioIdentityGroup('head','facewear'),false);assert.equal(studioIdentityGroup('top','identity-hair'),false);
});
