/** Equipment 02: saved per-operator choices. Item ownership and placement
 * are separate later contracts, never inferred from the choices here. */
import {DEFAULT_EQUIPMENT,LOADOUT_SLOTS,EQUIPMENT_CATALOG,
 validEquipmentChoice,equipmentMass,type EquipmentSlot} from './equipment-catalog.ts';
import type {FieldInventory} from './equipment-field-inventory.ts';
import {initialFieldInventory,readFieldInventory,fieldQuantity,fieldInventoryMass} from './equipment-field-inventory.ts';
import type {WeaponId} from './breach-combat.ts';
import {readShieldIssue,newShieldIssue,validShieldModel,shieldMass,shieldBulk,type ShieldIssue,type ShieldModel} from './equipment-shields.ts';
import {emptySecondaryEquipment,readSecondaryEquipment,secondaryLoadMass,
 placeSecondaryMagazines,type SecondaryCarrierSpace,
 type SecondaryEquipment} from './secondary-equipment.ts';
import {resolveWeaponAssembly,WEAPON_PLATFORMS,
 type WeaponConfiguration} from './equipment-weapon-assemblies.ts';

export type LoadoutSlot=Exclude<EquipmentSlot,'secondary'>;
export type NightVisionModel='monocular'|'dual-tube';
export type EquipmentLoadout={version:1;
 /** Independent mounted device. Legacy utility-NVG saves remain readable. */
 nightVision?:NightVisionModel;slots:Record<LoadoutSlot,string>;fieldInventory?:FieldInventory;
 /** S2 independent sidearm preparation; not yet a simulated active firearm. */
 secondary?:SecondaryEquipment;
 /** Independent reusable protective issue; absent on legacy kits. */
 shield?:ShieldIssue};
/** Physical magazine-equivalent carrier spaces before primary magazine issue. */
export function secondaryCarrierSpace(loadout:EquipmentLoadout):SecondaryCarrierSpace{
 const capacity=(id:string)=>Math.max(0,EQUIPMENT_CATALOG[id]?.capacity??0);
 return {rig:capacity(loadout.slots.rig),belt:capacity(loadout.slots.belt),
  backpack:capacity(loadout.slots.backpack),pocket:1};
}
const weaponItem=(weapon:WeaponId|null)=>weapon===null?'primary-none':'primary-'+weapon;
const isWeapon=(weapon:unknown):weapon is WeaponId=>
 weapon==='carbine'||weapon==='smg'||weapon==='rifle'||weapon==='shotgun';
export function initialEquipmentLoadout(weapon:WeaponId|null='carbine'):EquipmentLoadout{
 const base:EquipmentLoadout={version:1,slots:{...DEFAULT_EQUIPMENT,primary:weaponItem(weapon)},
  secondary:emptySecondaryEquipment()};
 return {...base,fieldInventory:initialFieldInventory(base)};
}
/** Reject malformed and wrong-slot entries without throwing or altering the
 * authoritative campaign primary weapon, magazine and reserve quantities. */
export function readEquipmentLoadout(raw:unknown,weapon:WeaponId|null,owner='operator',carryMode?:'unified'):EquipmentLoadout{
 const result=initialEquipmentLoadout(weapon===null?null:isWeapon(weapon)?weapon:'carbine');
 if(!raw||typeof raw!=='object'||(raw as {version?:unknown}).version!==1)
  return result;
 const slots=(raw as {slots?:unknown}).slots;
 if(!slots||typeof slots!=='object'||Array.isArray(slots))return result;
 const source=slots as Record<string,unknown>;
 for(const slot of LOADOUT_SLOTS){
  if(slot==='primary')continue;
  const value=source[slot];
  if(typeof value==='string'&&validEquipmentChoice(slot,value))
   result.slots[slot]=value;
 }
 const nvg=(raw as {nightVision?:unknown}).nightVision;
 if(nvg==='monocular'||nvg==='dual-tube'){
  result.nightVision=nvg;
  if(result.slots.utility==='utility-nvg')result.slots.utility='utility-none';
 }
 const shield=readShieldIssue((raw as {shield?:unknown}).shield);
 if(shield)result.shield=shield;
 result.fieldInventory=readFieldInventory((raw as {fieldInventory?:unknown}).fieldInventory,result);
 const secondary=readSecondaryEquipment((raw as {secondary?:unknown}).secondary,owner);
 result.secondary=carryMode==='unified'?secondary:placeSecondaryMagazines(secondary,secondaryCarrierSpace(result));
 return result;
}
export function setEquipmentChoice(loadout:EquipmentLoadout,
 slot:LoadoutSlot,itemId:string):EquipmentLoadout{
 if(!validEquipmentChoice(slot,itemId))return loadout;
 if(loadout.slots[slot]===itemId)return loadout;
 if(slot==='utility'&&itemId==='utility-nvg'&&loadout.nightVision)return loadout;
 // Never strand a physically issued pistol with no belt for its holster.
 if(slot==='belt'&&itemId==='belt-none'&&loadout.secondary?.weapon)
  return loadout;
 const next:EquipmentLoadout={...loadout,slots:{...loadout.slots,[slot]:itemId}};
 // Belt/rig/pack changes move owned magazines; never clone or refill rounds.
 if((slot==='belt'||slot==='rig'||slot==='backpack')&&next.secondary)
  next.secondary=placeSecondaryMagazines(next.secondary,secondaryCarrierSpace(next));
 // Legacy single-item slots still define ability/tool compatibility, while
 // physical quantities belong to the field manifest.
 if(slot==='tactical'||slot==='utility'){
  const previous=loadout.fieldInventory??initialFieldInventory(loadout);
  const eligible=readFieldInventory(previous,next);
  if(slot==='tactical'&&itemId==='tactical-flash'&&
    !eligible.stacks.some(row=>row.itemId==='flashbang'))
   eligible.stacks.push({itemId:'flashbang',quantity:1,location:'rig'});
  if(slot==='utility'&&itemId==='utility-wedge'&&
    !eligible.stacks.some(row=>row.itemId==='wedge'))
   eligible.stacks.push({itemId:'wedge',quantity:2,location:'belt'});
  // Removing the legacy tactical flash selector does not erase explicitly
  // equipped physical flashes; only the wedge tool gate controls wedges.
  next.fieldInventory=eligible;
 }
 return next;
}
export const issuedNightVision=(kit:EquipmentLoadout|undefined):NightVisionModel|undefined=>
 kit?.nightVision??(kit?.slots.utility==='utility-nvg'?'monocular':undefined);
/** Explicit choice converts old utility-based issue without duplicating mass. */
export function setNightVision(kit:EquipmentLoadout,model:NightVisionModel|null):EquipmentLoadout{
 if(model!==null&&model!=='monocular'&&model!=='dual-tube')return kit;
 if((issuedNightVision(kit)??null)===model&&kit.slots.utility!=='utility-nvg')return kit;
 const next=kit.slots.utility==='utility-nvg'?setEquipmentChoice(kit,'utility','utility-none'):{...kit};
 if(model)next.nightVision=model;else delete next.nightVision;
 return next;
}
/** Preparation-only selection; never repairs an already selected shield. */
export function setShieldIssue(kit:EquipmentLoadout,model:ShieldModel|null):EquipmentLoadout{
 if(model!==null&&!validShieldModel(model))return kit;
 if((kit.shield?.model??null)===model)return kit;
 const next={...kit};
 if(model)next.shield=newShieldIssue(model);else delete next.shield;
 return next;
}
export function syncPrimaryWeapon(loadout:EquipmentLoadout,
 weapon:WeaponId):EquipmentLoadout{
 if(!EQUIPMENT_CATALOG[weaponItem(weapon)])return loadout;
 return setEquipmentChoice(loadout,'primary',weaponItem(weapon));
}
/** Total includes the mass delta of real attachments, while the base primary
 * is already counted in the authoritative equipment catalog. */
export const totalEquipmentMass=(loadout:EquipmentLoadout,
 config?:WeaponConfiguration)=>{
 const field=loadout.fieldInventory??initialFieldInventory(loadout);
 // The old flash/wedge slot mass was the same physical issue, not extras.
 const legacyIncluded=(loadout.slots.tactical==='tactical-flash'?.38:loadout.slots.tactical==='tactical-smoke'?.45:0)+
  (loadout.slots.utility==='utility-wedge'?.28:0);
 const baseline=equipmentMass(LOADOUT_SLOTS.map(slot=>loadout.slots[slot]))-
  legacyIncluded+fieldInventoryMass(field)+
  secondaryLoadMass(loadout.secondary??emptySecondaryEquipment())+shieldMass(loadout.shield)+
  (loadout.slots.utility==='utility-nvg'?0:loadout.nightVision==='dual-tube'?.82:loadout.nightVision==='monocular'?.64:0);
 if(!config||loadout.slots.primary!=='primary-'+config.weapon)return baseline;
 const assembled=resolveWeaponAssembly(config);
 return baseline+assembled.massKg-WEAPON_PLATFORMS[config.weapon].baseMassKg;
};
export const loadoutItems=(loadout:EquipmentLoadout)=>
 LOADOUT_SLOTS.map(slot=>EQUIPMENT_CATALOG[loadout.slots[slot]])
  .filter((item):item is NonNullable<typeof item>=>!!item);

/** Equipment 07: movement load is computed at deployment and when a kit
 * changes, never per simulation frame. No penalty to light configurations. */
export function mobilityForBurden(kg:number,bulk:number):number{
 return Math.max(.72,Math.min(1,1-Math.max(0,kg-10)*.012-Math.min(.05,Math.max(0,bulk-16)*.005)));
}
export function loadMovementScale(loadout:EquipmentLoadout,
 config?:WeaponConfiguration):number{
 const kg=totalEquipmentMass(loadout,config);
 // Only extra bulk beyond a standard kit contributes; keep the existing
 // mobility floor and avoid a separate sprint/stamina or collision rule.
 const bulk=loadoutItems(loadout).reduce((sum,item)=>sum+item.bulk,0)-(loadout.slots.tactical==='tactical-smoke'?1:0)+shieldBulk(loadout.shield)+(loadout.nightVision&&loadout.slots.utility!=='utility-nvg'?1:0);
 return mobilityForBurden(kg,bulk);
}
export function loadMobilityDescription(loadout:EquipmentLoadout,
 config?:WeaponConfiguration):string{
 const factor=loadMovementScale(loadout,config);
 return factor>=.96?'LIGHT':factor>=.87?'STANDARD':factor>=.78?'HEAVY':'OVERLOADED';
}

/** An equipped flash is a single carried, usable charge. This does not
 * increase the existing two-device team-wide mission allotment. */
export const equippedFlashCharges=(loadout:EquipmentLoadout):number=>
 fieldQuantity(loadout.fieldInventory??initialFieldInventory(loadout),'flashbang');
/** Compatibility-only legacy counter. Custody has no issued consumable.
 * Old saved flex-cuff stacks are stripped by readFieldInventory. */
export const equippedRestraintCharges=(_loadout:EquipmentLoadout):number=>0;

/** Explicit absence only; old actors without a kit retain legacy primary behavior. */
export const hasIssuedPrimary=(kit?:Pick<EquipmentLoadout,'slots'>):boolean=>kit?.slots?.primary!=='primary-none';
