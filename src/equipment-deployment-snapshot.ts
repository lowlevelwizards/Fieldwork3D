import {initialSecondarySwitch} from './secondary-switching.ts';
import {carriedEquipmentSummary,refreshCarriedBurden} from './equipment-carried-burden.ts';
import {quoteUnifiedCarryTransaction} from './equipment-unified-loadout.ts';
import {reconcileUnifiedFieldLimit,type UnifiedDeployedCarry} from './equipment-unified-deployed.ts';
import type {WardrobeOptions} from './operator-wardrobe-data.ts';
/** L2.12F1 — a deployment is a detached view of the saved operator kit.
 * Roster/Campaign remain the sole owners of pre-mission equipment, ammo and
 * medical stock. This snapshot is projected once onto the existing TeamActor
 * fields; it is NOT a second inventory ledger or a serialized save format.
 */
import type {WeaponId} from './breach-combat.ts';
import type {TeamActor} from './breach-game.ts';
import type {MagazineItem} from './breach-magazines.ts';
import {SECONDARY_CAPACITY} from './secondary-equipment.ts';
import {fitMagazineInventory,liveMagazineCapacity} from './arsenal/live-magazine-capacity.ts';
import {readLoadedMagazineId} from './equipment-magazine-persistence.ts';
import {stageMagazines,type LocatedMagazine} from './equipment-magazine-placement.ts';
import {readEquipmentLoadout,equippedFlashCharges,equippedRestraintCharges,hasIssuedPrimary,
 type EquipmentLoadout} from './equipment-loadouts.ts';
import {kitMedicalSupplies,normalizedMedicalSupplies,
 type FieldMedicalSupplies} from './equipment-medical-supplies.ts';
import {issuedWedges} from './equipment-entry-tools.ts';
import {initialShieldState,releaseShield} from './breach-shield-state.ts';
import {readSlingKind} from './breach-weapon-retention.ts';
import {initialWeaponConfiguration,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {resolveCatalogConfiguration,starterWeaponPreset} from './breach-weapon-issue.ts';

export type DeploymentInventorySource={
 id:string;weapon:WeaponId;loadout:EquipmentLoadout;
 weaponConfiguration:WeaponConfiguration;
 magazine:number;reserve:number;magazines:readonly MagazineItem[];
 loadedMagazineId:string;
 /** Explicit staging switch; production callers remain V1 until the full migration. */
 carryMode?:'unified';wardrobe?:WardrobeOptions;
 /** Campaign can have depleted medical stock; Quick Play issues kit defaults. */
 medicalSupplies?:FieldMedicalSupplies;
};
export type DeploymentInventorySnapshot={
 weapon:WeaponId;equipment:EquipmentLoadout;
 weaponConfiguration:WeaponConfiguration;
 magazine:number;reserve:number;insertedMagazineId:string;
 spareMagazines:LocatedMagazine[];
 medicalSupplies:FieldMedicalSupplies;
 flashCharges:number;wedgeRemaining:number;restraintRemaining:number;
 weaponLightOn:boolean;loadMovementScale:number;
 unifiedCarry?:UnifiedDeployedCarry;
};
/** The existing fit/placement functions own all magazine conservation and
 * physical placement. Valid author-chosen IDs, rounds and locations survive;
 * invalid legacy magazine data is repaired from the same owned reserve.
 * Every nested mutable record is detached before a live mission can spend it.
 */
export function captureDeploymentInventory(
 source:DeploymentInventorySource):DeploymentInventorySnapshot{
 const primary=hasIssuedPrimary(source.loadout);
 let equipment=readEquipmentLoadout(source.loadout,primary?source.weapon:null,source.id,source.carryMode);
 const config=primary?structuredClone(resolveCatalogConfiguration(source.weaponConfiguration,source.weapon,starterWeaponPreset(source.id))):initialWeaponConfiguration(source.weapon);
 const fitted=primary?fitMagazineInventory(source.id,source.weapon,config,
  source.magazine,source.reserve,source.magazines):{magazine:0,reserve:0,magazines:[]};
 // Deployment preparation moves existing rounds into the inserted magazine
 // or tube, without adding ammunition or replacing issued serials.
 const transfer=Math.min(fitted.reserve,Math.max(0,liveMagazineCapacity(source.weapon,config)-fitted.magazine));
 fitted.magazine+=transfer;
 fitted.reserve-=transfer;
 let remaining=transfer;
 fitted.magazines=fitted.magazines.flatMap(m=>{
  const take=Math.min(remaining,m.rounds);remaining-=take;
  return m.rounds>take?[{...m,rounds:m.rounds-take}]:[];
 });
 const side=equipment.secondary;
 if(side?.weapon){
  let loaded=side.loadedRounds;
  const cap=SECONDARY_CAPACITY[side.weapon];
  const spares=side.spareMagazines.map(m=>{
   const take=Math.min(Math.max(0,cap-loaded),m.rounds);loaded+=take;
   return {...m,rounds:m.rounds-take};
  });
  equipment={...equipment,secondary:{...side,loadedRounds:loaded,spareMagazines:spares}};
 }
 let spareMagazines=source.weapon==='shotgun'?[]:
  stageMagazines(fitted.magazines,equipment);
 let unifiedCarry:UnifiedDeployedCarry|undefined;
 if(source.carryMode==='unified'){
  const fit=quoteUnifiedCarryTransaction({kit:equipment,wardrobe:source.wardrobe,magazines:fitted.magazines,
   primaryPart:primary?config.build?.parts.magazine:undefined,shellReserve:primary&&source.weapon==='shotgun'?fitted.reserve:undefined});
  if(!fit.ok)throw Error('UNIFIED CARRY DOES NOT FIT: '+fit.reason);
  equipment=fit.kit;
  spareMagazines=fit.magazines.map(m=>{
   if(!m.location||m.location==='overflow')throw Error('UNIFIED CARRY MISSING MAGAZINE '+m.id);
   return {...m,location:m.location};
  });
  unifiedCarry={input:fit.input,manifest:fit.manifest};
 }
 const permitted=kitMedicalSupplies(equipment);
 const medicalSupplies=source.medicalSupplies?
  normalizedMedicalSupplies(source.medicalSupplies,permitted):permitted;
 return {
  weapon:source.weapon,equipment,weaponConfiguration:config,
  magazine:fitted.magazine,reserve:fitted.reserve,
  insertedMagazineId:primary?readLoadedMagazineId(source.id,source.weapon,
   source.loadedMagazineId,spareMagazines):'',
  spareMagazines,medicalSupplies,...(unifiedCarry?{unifiedCarry}:{}),
  flashCharges:equippedFlashCharges(equipment),
  wedgeRemaining:issuedWedges(equipment),
  restraintRemaining:equippedRestraintCharges(equipment),
  weaponLightOn:primary&&config.slots.light==='light-compact',
  loadMovementScale:carriedEquipmentSummary(equipment,config,{magazine:fitted.magazine,reserve:fitted.reserve,spareMagazines,medicalSupplies}).mobility
 };
}
/** Apply the immutable-in-intent handoff to the simulator's existing, single
 * live combat inventory. No additional per-frame authority is introduced. */
export function applyDeploymentInventory(
 actor:TeamActor,source:DeploymentInventorySource):DeploymentInventorySnapshot{
 const snapshot=captureDeploymentInventory(source);
 applyCapturedDeploymentInventory(actor,snapshot);
 return snapshot;
}
/** Squad preflight computes every snapshot before mutating any actor. */
export function applyCapturedDeploymentInventory(actor:TeamActor,snapshot:DeploymentInventorySnapshot,startHolstered=false):void{
 const primary=hasIssuedPrimary(snapshot.equipment);
 const previouslyPrimary=hasIssuedPrimary(actor.equipment);
 actor.weapon=snapshot.weapon;
 actor.equipment=snapshot.equipment;
 const shield=initialShieldState(snapshot.equipment.shield);
 if(shield)actor.shieldState=primary&&readSlingKind(snapshot.weaponConfiguration.slots.sling)==='none'?releaseShield(shield,actor.p):shield;
 else delete actor.shieldState;
 actor.unifiedCarry=snapshot.unifiedCarry;
 actor.weaponConfiguration=primary?snapshot.weaponConfiguration:undefined;
 if(!primary||!previouslyPrimary){
  actor.secondarySwitch=initialSecondarySwitch(primary,startHolstered||!snapshot.equipment.secondary?.weapon);
  actor.secondaryReload=null;actor.retentionTransition=undefined;actor.groundedPrimaryId=null;
  actor.primaryPlacement=undefined;actor.retentionHolstering=false;
 }
 actor.magazine=snapshot.magazine;
 actor.reserve=snapshot.reserve;
 actor.insertedMagazineId=snapshot.insertedMagazineId;
 actor.insertedMagazineCapacity=undefined;
 actor.spareMagazines=snapshot.spareMagazines;
 actor.medicalSupplies=snapshot.medicalSupplies;
 actor.flashCharges=snapshot.flashCharges;
 actor.wedgeRemaining=snapshot.wedgeRemaining;
 actor.restraintRemaining=snapshot.restraintRemaining;
 actor.weaponLightOn=snapshot.weaponLightOn;
 actor.nvgDeployed=false;
 actor.loadMovementScale=snapshot.loadMovementScale;
 refreshCarriedBurden(actor);
 actor.reload=0;actor.reloadMode=null;
}
/** The existing Campaign flash allocator may issue fewer charges than the
 * saved requested kit. Reflect that actual issue in the detached mission
 * visual/physical manifest too, without modifying Campaign stock or the kit.
 * Later F2 owns GO-time consumption and access semantics.
 */
export function limitDeployedFlashIssue(actor:TeamActor,issued:number):void{
 const actual=Math.max(0,Math.min(actor.flashCharges,
  Number.isFinite(issued)?Math.floor(issued):0));
 actor.flashCharges=actual;
 if(!actor.equipment?.fieldInventory)return;
 let remaining=actual;
 const stacks=actor.equipment.fieldInventory.stacks.flatMap(row=>{
  if(row.itemId!=='flashbang')return [{...row}];
  const quantity=Math.min(remaining,row.quantity);
  remaining-=quantity;
  return quantity>0?[{...row,quantity}]:[];
 });
 actor.equipment={...actor.equipment,
  fieldInventory:{version:1,stacks}};
 if(actor.unifiedCarry)actor.unifiedCarry=reconcileUnifiedFieldLimit(actor.unifiedCarry,'flashbang',actor.equipment.fieldInventory!);
 refreshCarriedBurden(actor);
}

/** Compatibility entry for primary-free deployments. All inventory and carry
 * validation use the same detached snapshot as armed operators. */
export function applyPatrolDeploymentInventory(actor:TeamActor,source:{
 id:string;loadout:EquipmentLoadout;wardrobe?:WardrobeOptions;medicalSupplies?:FieldMedicalSupplies;carryMode?:'unified';startHolstered?:boolean
}):void{
 if(hasIssuedPrimary(source.loadout))throw Error('Primary-free deployment requires explicit primary absence');
 const snapshot=captureDeploymentInventory({...source,weapon:actor.weapon,weaponConfiguration:initialWeaponConfiguration(actor.weapon),
  magazine:0,reserve:0,magazines:[],loadedMagazineId:''});
 applyCapturedDeploymentInventory(actor,snapshot,source.startHolstered);
}
