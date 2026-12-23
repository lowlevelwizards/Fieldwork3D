import {memberCarriedPayload} from '../src/equipment-carried-burden.ts';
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
 assert.equal(a.loadMovementScale,equipmentGameplaySummary(op.weapon,op.loadout,op.weaponConfiguration,.5,memberCarriedPayload(op)).mobility);
 const campaign=equipCampaignGear(newCampaign(42),'rook','armor','armor-carrier');
 const saved=readCampaign(JSON.stringify(campaign));
 assert.ok(saved);
 const person=saved.operators.find(o=>o.id===saved.squadIds[0]);
 assert.equal(person.loadout.slots.armor,'armor-carrier');
 const session=newSession(),actor=session.operators.find(a=>a.id==='rook');
 applyDeploymentInventory(actor,person);
 assert.equal(actor.loadMovementScale,equipmentGameplaySummary(person.weapon,person.loadout,person.weaponConfiguration,person.skills.handling,memberCarriedPayload(person)).mobility);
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
 for(const name of ['PRIMARY','SECONDARY','ARMOR','HEAD PROTECTION','UTILITY','MEDICAL KIT','AMMUNITION','flashbang','frag','smoke','wedge'])assert.ok(kit.includes(name),name);
 for(const authority of ['equipCampaignGear','equipCampaignFieldInventory','quoteCampaignOperatorRefill','catalogWeaponIssueOptions'])assert.ok(kit.includes(authority),authority);
 assert.equal((campaign.match(/createCampaignQuickKit\(c,p,(?:this\.handlers|\{\.\.\.this\.handlers,paintAssets:)/g)??[]).length,2);
 assert.ok(kit.includes('equipCampaignSecondary'));
 assert.ok(kit.includes('Carried supplies'));
 assert.ok(!campaign.includes("const weaponPick=node('select','campaign-select')"));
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

import {equipCampaignSecondary,setCampaignPrimaryRounds,setCampaignSecondaryRounds,setCampaignMedicalQuantities,refillCampaignPrimaryRounds} from '../src/equipment-campaign-quick-prep.ts';
import {secondaryRoundTotal} from '../src/secondary-equipment.ts';
import {acceptContract,resolveOperation} from '../src/campaign-state.ts';
import {setEquipmentChoice as choosePrepGear} from '../src/equipment-loadouts.ts';
import {mayChooseCampaignContent} from '../src/dispatch-campaign-eligibility.ts';
import {newDispatchPilotCampaign} from '../src/dispatch-campaign-starter.ts';
import {dispatchPresetDraft} from '../src/dispatch-campaign-setup.ts';

function quickPrepFixture(){
 const c=newCampaign(42),id=c.squadIds[0];
 return {...c,operators:c.operators.map(o=>{
  if(o.id!==id)return o;
  let loadout=o.loadout;
  for(const [slot,item] of [['belt','belt-padded'],['rig','rig-full'],['backpack','backpack-day'],['utility','utility-none']])loadout=choosePrepGear(loadout,slot,item);
  return {...o,loadout:{...loadout,fieldInventory:{version:1,stacks:[]}},magazine:0,reserve:0,magazines:[]};
 })};
}
test('1.1 exact primary issue and return conserve total rounds and physical IDs',()=>{
 let c=quickPrepFixture(),id=c.squadIds[0],before=structuredClone(c);
 const stock=c.supplies.ammo;
 c=setCampaignPrimaryRounds(c,id,35);
 const op=c.operators.find(o=>o.id===id);
 assert.equal(op.magazine+op.reserve,35);
 assert.equal(op.magazines.reduce((n,m)=>n+m.rounds,0),op.reserve);
 assert.equal(c.supplies.ammo,stock-35);
 assert.ok(op.magazines.every(m=>m.id!==op.loadedMagazineId));
 assert.equal(setCampaignPrimaryRounds(c,id,35),c);
 c=setCampaignPrimaryRounds(c,id,7);
 assert.equal(c.supplies.ammo,stock-7);
 assert.equal(c.operators.find(o=>o.id===id).magazine,7);
 assert.equal(setCampaignPrimaryRounds(c,id,-1),c);
 assert.equal(setCampaignPrimaryRounds(c,id,999),c);
 assert.equal(setCampaignPrimaryRounds({...before,supplies:{...before.supplies,ammo:0}},id,0).supplies.ammo,0);
 assert.equal(before.operators[0].magazine,0);
});
test('1.1 sidearm selection, stock issue, repeat choice, and return are conservative',()=>{
 let c=quickPrepFixture(),id=c.squadIds[0],stock=c.supplies.ammo;
 c=equipCampaignSecondary(c,id,'glock-g19-gen3');
 let side=c.operators[0].loadout.secondary;
 assert.equal(side.weapon,'glock-g19-gen3');
 assert.equal(secondaryRoundTotal(side),15);
 assert.equal(c.supplies.ammo,stock-15);
 assert.equal(equipCampaignSecondary(c,id,'glock-g19-gen3'),c);
 c=setCampaignSecondaryRounds(c,id,25);
 side=c.operators[0].loadout.secondary;
 assert.equal(secondaryRoundTotal(side),25);
 assert.equal(c.supplies.ammo,stock-25);
 assert.equal(readCampaign(JSON.stringify(c)).operators[0].loadout.secondary.weapon,side.weapon);
 c=equipCampaignSecondary(c,id,null);
 assert.equal(c.operators[0].loadout.secondary.weapon,null);
 assert.equal(c.supplies.ammo,stock);
});
test('1.1 secondary mission closeout retains spent rounds, does not reissue on save',()=>{
 let c=quickPrepFixture(),id=c.squadIds[0];
 c=equipCampaignSecondary(c,id,'glock-g19-gen3');
 const issued=c.operators[0].loadout.secondary,contract=c.contracts[0].id;
 c=acceptContract(c,contract);
 assert.equal(c.activeContractId,contract);
 const report={id:'quick-prep-sidearm',contractId:contract,day:c.day,outcome:'success',grade:'A',elapsed:30,
  participatingIds:[id],casualties:[],objective:true,events:[],
  secondaryRemaining:{[id]:{...issued,loadedRounds:4}}};
 const settled=resolveOperation(c,report);
 assert.equal(settled.operators[0].loadout.secondary.loadedRounds,4);
 assert.equal(readCampaign(JSON.stringify(settled)).operators[0].loadout.secondary.loadedRounds,4);
 assert.equal(resolveOperation(settled,report),settled);
});
test('1.1 exact medical issue consumes one pack and reductions do not mint packs',()=>{
 let c=quickPrepFixture(),id=c.squadIds[0],stock=c.supplies.medical;
 const empty={'tourniquet':0,'field-dressing':0,'trauma-dressing':0};
 c=setCampaignMedicalQuantities(c,id,empty);
 assert.equal(c.supplies.medical,stock);
 const desired={...empty,'tourniquet':1,'field-dressing':1};
 c=setCampaignMedicalQuantities(c,id,desired);
 assert.deepEqual(c.operators[0].medicalSupplies,desired);
 assert.equal(c.supplies.medical,stock-1);
 assert.equal(setCampaignMedicalQuantities(c,id,{...desired,'tourniquet':99}),c);
 const locked={...c,activeContractId:'locked'};
 assert.equal(setCampaignMedicalQuantities(locked,id,empty),locked);
 assert.equal(equipCampaignSecondary(locked,id,'glock-g19-gen3'),locked);
 assert.equal(setCampaignPrimaryRounds(locked,id,5),locked);
});
test('1.1 authored modern Dispatch permits curated sidearms; unknown IDs fail closed',()=>{
 const c=newDispatchPilotCampaign(42,dispatchPresetDraft('career'));
 assert.equal(mayChooseCampaignContent(c,'secondary-model','glock-g19-gen3'),true);
 assert.equal(mayChooseCampaignContent(c,'secondary-model','glock-g19x'),false);
 assert.equal(mayChooseCampaignContent(c,'secondary-model','not-a-model'),false);
});
test('1.1 capacity-aware refill cannot exceed HQ stock or configured target',()=>{
 const c=quickPrepFixture(),id=c.squadIds[0],limited={...c,supplies:{...c.supplies,ammo:8}};
 const next=refillCampaignPrimaryRounds(limited,id);
 assert.equal(next.supplies.ammo,0);
 assert.equal(next.operators[0].magazine+next.operators[0].reserve,8);
 assert.equal(refillCampaignPrimaryRounds(next,id),next);
});
