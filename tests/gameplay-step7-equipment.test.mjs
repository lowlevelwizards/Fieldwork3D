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

import {equipmentGameplaySummary,equipmentRoleHint} from '../src/equipment-gameplay-role.ts';
import {initialWeaponConfiguration,setWeaponAttachment} from '../src/equipment-weapon-assemblies.ts';
import {weaponHandlingModifiers} from '../src/equipment-weapon-handling.ts';
import {armorGameplayProfile} from '../src/equipment-armor.ts';
import {initialRoster,applyRosterIdentity} from '../src/breach-roster.ts';
import {newSession,beginReload,advanceReload} from '../src/breach-game.ts';
import {reloadSkillFactor,acquisitionSkillFactor} from '../src/breach-skills.ts';
import {newCampaign,equipCampaignGear,readCampaign} from '../src/campaign-state.ts';
import {applyDeploymentInventory} from '../src/equipment-deployment-snapshot.ts';

test('7.1 broad game profiles remain distinct in neutral configured handling',()=>{
 const p=Object.fromEntries(Object.keys(WEAPONS).map(w=>[w,equipmentGameplaySummary(w,initialEquipmentLoadout(w),initialWeaponConfiguration(w))]));
 assert.ok(p.smg.readySeconds<p.carbine.readySeconds);
 assert.ok(p.carbine.readySeconds<p.rifle.readySeconds);
 assert.ok(p.smg.turn>p.rifle.turn);
 assert.equal(new Set(Object.values(p).map(r=>r.label)).size,4);
 for(const id of Object.keys(p)){assert.ok(equipmentRoleHint(id).includes(p[id].label));}
});
test('7.2 configuration projection follows live modifiers and preserves base identity',()=>{
 const kit=initialEquipmentLoadout('carbine'),base=initialWeaponConfiguration('carbine');
 const configured=setWeaponAttachment(base,'muzzle','muzzle-suppressor');
 const a=equipmentGameplaySummary('carbine',kit,base),b=equipmentGameplaySummary('carbine',kit,configured);
 assert.equal(b.turn,BALLISTICS.carbine.turnSpeed*weaponHandlingModifiers(configured).turn);
 assert.ok(b.turn<a.turn);assert.ok(b.kg>a.kg);
 assert.equal(a.label,b.label);
 assert.equal(weaponHandlingModifiers(base).turn,1);
});
test('7.3 issued protection profile matches condition capacity; headwear is not all armor',()=>{
 let kit=initialEquipmentLoadout();
 for(const id of ['armor-none','armor-soft','armor-carrier']){
  kit=setEquipmentChoice(kit,'armor',id);
  assert.equal(armorGameplayProfile(kit).torso.integrity,initialArmorIntegrity(kit).torso);
 }
 assert.equal(armorGameplayProfile(setEquipmentChoice(kit,'head','head-bump')).head.integrity,0);
 assert.equal(armorGameplayProfile(setEquipmentChoice(kit,'head','head-helmet')).head.integrity,5);
});
test('7.4 projected mobility equals deployment mobility in both campaign and Quick Play',()=>{
 const roster=initialRoster(),op=roster.members[0],s=newSession();
 applyRosterIdentity(s,roster);
 const a=s.operators.find(a=>a.id===op.id);
 assert.equal(a.loadMovementScale,loadMovementScale(op.loadout,op.weaponConfiguration));
 const campaign=equipCampaignGear(newCampaign(42),'rook','armor','armor-carrier');
 const saved=readCampaign(JSON.stringify(campaign));
 assert.ok(saved);
 const person=saved.operators.find(o=>o.id===saved.squadIds[0]);
 assert.equal(person.loadout.slots.armor,'armor-carrier');
 const session=newSession(),actor=session.operators.find(a=>a.id==='rook');
 applyDeploymentInventory(actor,person);
 assert.equal(actor.loadMovementScale,equipmentGameplaySummary(person.weapon,person.loadout,person.weaponConfiguration,person.skills.handling).mobility);
 assert.ok(actor.loadMovementScale>=.72&&actor.loadMovementScale<=1);
});
test('7.6 handling proficiency affects manipulation, not equipment or ammunition ownership',()=>{
 assert.equal(reloadSkillFactor(.5),1);assert.equal(acquisitionSkillFactor(.5),1);
 assert.ok(reloadSkillFactor(1)<reloadSkillFactor(0));
 const durations=[0,1].map(handling=>{
  const s=newSession();applyRosterIdentity(s,initialRoster());
  const a=s.operators.find(a=>a.id==='rook');a.skills={...a.skills,handling};a.magazine=0;
  const total=a.magazine+a.reserve;
  assert.ok(beginReload(s,a));const duration=a.reloadDuration;
  advanceReload(s,a,duration);
  assert.equal(a.magazine+a.reserve,total);
  return duration;
 });
 assert.ok(durations[1]<durations[0]);
});


import {readFileSync} from 'node:fs';
import {quoteCampaignOperatorRefill} from '../src/equipment-campaign-squad-refill.ts';
import {resupplyOperator,resupplyMedicalOperator} from '../src/campaign-state.ts';

test('1.1 quick kit uses one shared campaign preparation projection and stock authorities',()=>{
 const kit=readFileSync(new URL('../src/ui/campaign/quick-kit.ts',import.meta.url),'utf8');
 const campaign=readFileSync(new URL('../src/campaign-ui.ts',import.meta.url),'utf8');
 for(const name of ['PRIMARY','SECONDARY','ARMOR','HEAD PROTECTION','UTILITY','MEDICAL KIT','AMMUNITION','FLASHBANGS','WEDGES'])assert.ok(kit.includes(name),name);
 for(const authority of ['equipCampaignGear','equipCampaignFieldInventory','quoteCampaignOperatorRefill','catalogWeaponIssueOptions'])assert.ok(kit.includes(authority),authority);
 assert.equal((campaign.match(/createCampaignQuickKit\(c,p,this.handlers\)/g)??[]).length,2);
 assert.ok(kit.includes('Campaign sidearm issue unavailable'));
});
test('1.1 refill quotes and commits respect empty HQ and active contracts',()=>{
 const base=newCampaign(42),id=base.squadIds[0];
 const empty={...base,supplies:{...base.supplies,ammo:0,medical:0},
  operators:base.operators.map(o=>o.id===id?{...o,magazine:0,reserve:0,
   medicalSupplies:{'tourniquet':0,'field-dressing':0,'trauma-dressing':0}}:o)};
 const quote=quoteCampaignOperatorRefill(empty,id);
 assert.ok(quote.roundsWanted>0);
 assert.equal(quote.roundsIssued,0);
 assert.equal(quote.medicalIssued,0);
 assert.equal(resupplyOperator(empty,id),empty);
 assert.equal(resupplyMedicalOperator(empty,id),empty);
 const locked={...base,activeContractId:'test-active'};
 assert.equal(equipCampaignGear(locked,id,'armor','armor-none'),locked);
 assert.equal(resupplyOperator(locked,id),locked);
 assert.equal(resupplyMedicalOperator(locked,id),locked);
});
