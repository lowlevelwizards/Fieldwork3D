import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS} from '../src/breach-combat.ts';
import {BALLISTICS} from '../src/breach-ballistics.ts';
import {initialEquipmentLoadout,loadMovementScale,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {initialArmorIntegrity} from '../src/equipment-armor.ts';

test('7.0 baseline: distinct primary roles have finite game values',()=>{
 for(const id of Object.keys(WEAPONS)){
  assert.ok(WEAPONS[id].acquisition>0);assert.ok(BALLISTICS[id].turnSpeed>0);
 }
 assert.ok(WEAPONS.smg.acquisition<WEAPONS.rifle.acquisition);
 assert.ok(WEAPONS.rifle.optimalRange>WEAPONS.carbine.optimalRange);
 assert.ok(WEAPONS.shotgun.capacity<WEAPONS.carbine.capacity);
});
test('7.0 baseline: functional armor and mobility differ without cosmetic tiers',()=>{
 const kit=initialEquipmentLoadout();
 const none=setEquipmentChoice(kit,'armor','armor-none');
 const soft=setEquipmentChoice(kit,'armor','armor-soft');
 const plate=setEquipmentChoice(kit,'armor','armor-carrier');
 assert.ok(initialArmorIntegrity(none).torso<initialArmorIntegrity(soft).torso);
 assert.ok(initialArmorIntegrity(soft).torso<initialArmorIntegrity(plate).torso);
 assert.ok(loadMovementScale(none)>=loadMovementScale(soft));
 assert.ok(loadMovementScale(soft)>=loadMovementScale(plate));
});
