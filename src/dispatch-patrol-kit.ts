import type {CampaignOperator} from './campaign-state.ts';
import {initialWeaponConfiguration} from './equipment-weapon-assemblies.ts';
/** CP1 preparation-only patrol issue; no primary class, config, serial or ammo.
 * Not connected to CampaignOperator until its runtime contract accepts absence. */
import {resolveFactionReference,referenceLookForKit} from './faction-reference-resolver.ts';
import {readEquipmentLoadout,secondaryCarrierSpace} from './equipment-loadouts.ts';
import {initialSecondaryEquipment,placeSecondaryMagazines} from './secondary-equipment.ts';
import {initialArmorIntegrity} from './equipment-armor.ts';
import {kitMedicalSupplies} from './equipment-medical-supplies.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
import {DISPATCH_PATROL_START} from './dispatch-career-profile.ts';
export function prepareDispatchPatrolKit(owner:string,current?:WardrobeOptions){
 const reference=resolveFactionReference(DISPATCH_PATROL_START.referenceId);
 if(reference.technicalIssues.length)throw Error('Invalid patrol reference: '+reference.technicalIssues.join(', '));
 const loadout=readEquipmentLoadout({version:1,slots:{...reference.kit.slots,
  head:'head-cap',armor:'armor-soft',rig:'rig-none',belt:'belt-standard',
  backpack:'backpack-none',top:'top-light',legs:'legs-field',hands:'hands-none',
  feet:'feet-hiking-shoes',medical:'medical-basic',tactical:'tactical-none',utility:'utility-light'},
  fieldInventory:{version:1,stacks:[]},
  secondary:initialSecondaryEquipment(owner,DISPATCH_PATROL_START.sidearm)},null,owner);
 loadout.secondary=placeSecondaryMagazines(loadout.secondary!,secondaryCarrierSpace(loadout));
 const wardrobe=referenceLookForKit(DISPATCH_PATROL_START.referenceId,loadout,current).wardrobe;
 return {primary:null,loadout,wardrobe,armorCondition:initialArmorIntegrity(loadout),
  medicalSupplies:kitMedicalSupplies(loadout)} as const;
}

/** No serialized firearm or primary ammo is issued. The existing non-null
 * legacy weapon/config fields carry only a class discriminator and factory
 * defaults until the old editor API migrates; loadout.primary is authority. */
export function issueDispatchPatrolOperator(operator:CampaignOperator):CampaignOperator{
 const kit=prepareDispatchPatrolKit(operator.id,operator.wardrobe);
 return {...operator,loadout:kit.loadout,wardrobe:kit.wardrobe,
  armorCondition:kit.armorCondition,medicalSupplies:kit.medicalSupplies,
  weaponConfiguration:initialWeaponConfiguration(operator.weapon),weaponSerialId:null,
  magazine:0,reserve:0,magazines:[],loadedMagazineId:'',fieldRestockLayout:undefined};
}
