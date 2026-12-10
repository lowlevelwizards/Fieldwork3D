import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEquipmentLoadout,readEquipmentLoadout,totalEquipmentMass} from '../src/equipment-loadouts.ts';
import {itemsForSlot,EQUIPMENT_CATALOG} from '../src/equipment-catalog.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {initialSecondarySwitch,requestSecondarySwitch,advanceSecondarySwitch,advanceInterruptedSecondarySwitch} from '../src/secondary-switching.ts';
import {DISPATCH_PATROL_PROFILE,validDispatchPatrolProfile,projectDispatchCareerChapter,DISPATCH_PATROL_START} from '../src/dispatch-career-profile.ts';
import {prepareDispatchPatrolKit} from '../src/dispatch-patrol-kit.ts';
import {chooseHostileBudget} from '../src/worldgen/encounter-population.ts';

test('CP0 profile is explicit and chapters derive from lifetime successful responses',()=>{
 assert.equal(validDispatchPatrolProfile(DISPATCH_PATROL_PROFILE),true);
 for(const bad of [undefined,null,{version:2,id:'patrol-career'},{...DISPATCH_PATROL_PROFILE,extra:true}])assert.equal(validDispatchPatrolProfile(bad),false);
 for(const [n,id,capacity] of [[0,'patrol',2],[3,'enhanced',3],[7,'tactical',4],[12,'special',6],[20,'established',8],[300,'established',8]]){
  const result=projectDispatchCareerChapter({successful:n});
  assert.equal(result.chapter.id,id);assert.equal(result.chapter.deployment,capacity);
 }
 assert.equal(projectDispatchCareerChapter({successful:2}).remaining,1);
 assert.throws(()=>projectDispatchCareerChapter({successful:-1}));
});
test('CP1 absence is explicit, massless, and legacy selection remains unchanged',()=>{
 const absent=initialEquipmentLoadout(null);
 const old=initialEquipmentLoadout('carbine');
 assert.equal(absent.slots.primary,'primary-none');
 assert.equal(readEquipmentLoadout(absent,null).slots.primary,'primary-none');
 assert.equal(readEquipmentLoadout(absent,'carbine').slots.primary,'primary-carbine');
 assert.equal(EQUIPMENT_CATALOG['primary-none'].massKg,0);
 assert.ok(Math.abs(totalEquipmentMass(old)-totalEquipmentMass(absent)-3.15)<1e-8);
 assert.ok(!itemsForSlot('primary').some(x=>x.id==='primary-none'));
});
test('CP1 prepared patrol issue has no phantom weapon or specialist stock',()=>{
 const kit=prepareDispatchPatrolKit('patrol-fixture');
 assert.equal(kit.primary,null);assert.equal(kit.loadout.slots.primary,'primary-none');
 assert.equal(kit.loadout.slots.head,'head-cap');assert.equal(kit.loadout.slots.rig,'rig-none');
 assert.equal(kit.loadout.slots.utility,'utility-light');
 assert.equal(kit.loadout.secondary.weapon,DISPATCH_PATROL_START.sidearm);
 assert.ok(kit.loadout.secondary.loadedRounds>0);
 assert.deepEqual(kit.loadout.fieldInventory.stacks,[]);
 assert.equal(kit.loadout.nightVision,undefined);assert.equal(kit.loadout.shield,undefined);
});
test('CP1 explicit pistol-only switch rejects nonexistent primary and interruption preserves hand',()=>{
 const pistol=initialSecondaryEquipment('p','glock-g19-gen3');
 const state=initialSecondarySwitch(false);
 assert.deepEqual(state,{active:'secondary',desired:'secondary',fraction:1});
 assert.equal(requestSecondarySwitch(state,'primary',pistol,true,false).accepted,false);
 assert.equal(advanceInterruptedSecondarySwitch(state,.1,pistol,true,false),state);
 assert.equal(advanceSecondarySwitch(initialSecondarySwitch(),.1,pistol,true,false).active,'secondary');
 assert.equal(requestSecondarySwitch(state,'primary',pistol).accepted,true);
});
test('CP1 optional encounter limit preserves objective floor and legacy behavior',()=>{
 const site={seed:1,rooms:[{kind:'room',id:'room1',w:180,h:180}],identity:{capacity:12}};
 for(let seed=1;seed<=64;seed++){
  const base={seed,mission:'clear',risk:1,presence:'heavy'};
  assert.equal(chooseHostileBudget(site,{...base,hostileLimit:2},'guarded'),2);
  assert.equal(chooseHostileBudget(site,{...base,hostileLimit:0},'guarded'),2);
  assert.equal(chooseHostileBudget(site,{...base,hostileLimit:12},'guarded'),chooseHostileBudget(site,base,'guarded'));
  assert.ok(chooseHostileBudget(site,{seed,mission:'rescue',risk:1,hostileLimit:2},'routine')<=2);
 }
});
