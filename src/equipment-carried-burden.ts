import {secondaryRoundTotal} from './secondary-equipment.ts';
import {totalEquipmentMass,loadoutItems,hasIssuedPrimary,type EquipmentLoadout} from './equipment-loadouts.ts';
import {kitMedicalSupplies,MEDICAL_SUPPLY_DEFINITIONS,type FieldMedicalSupplies,type MedicalSupplyId} from './equipment-medical-supplies.ts';
import {shieldBulk} from './equipment-shields.ts';
import {EQUIPMENT_CATALOG} from './equipment-catalog.ts';
import {resolveWeaponAssembly,WEAPON_PLATFORMS,type WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {TeamActor} from './breach-game.ts';
/** Abstract, deliberately class-independent GAME burden units; not ammunition
 * measurements or a second inventory. Existing counters remain authoritative. */
const ROUND_GAME_MASS=.008;
const CONTAINER_GAME_MASS=.12;
export type CarriedPayload={magazine:number;reserve:number;spareMagazines:readonly {rounds:number}[];medicalSupplies?:FieldMedicalSupplies;insertedMagazineId?:string;primaryGrounded?:boolean;shieldGrounded?:boolean};
const count=(n:number)=>Number.isFinite(n)?Math.max(0,n):0;
export function carriedEquipmentSummary(kit:EquipmentLoadout,config:WeaponConfiguration|undefined,payload:CarriedPayload){
 const effective={...kit};
 if(payload.shieldGrounded)delete effective.shield;
 let kg=totalEquipmentMass(effective,config);
 let bulk=loadoutItems(effective).reduce((n,item)=>n+item.bulk,0)+shieldBulk(effective.shield)+(effective.nightVision&&effective.slots.utility!=='utility-nvg'?1:0);
 // Legacy selector mass is not an actual smoke issue; physical stacks own it.
 if(effective.slots.tactical==='tactical-smoke')bulk-=1;
 const permitted=kitMedicalSupplies(effective);
 if(payload.medicalSupplies)for(const id of Object.keys(permitted) as MedicalSupplyId[]){
  kg-=Math.max(0,permitted[id]-count(payload.medicalSupplies[id]))*MEDICAL_SUPPLY_DEFINITIONS[id].massKg;
 }
 const primary=EQUIPMENT_CATALOG[effective.slots.primary];
 if(payload.primaryGrounded){
  const assembled=config&&effective.slots.primary==='primary-'+config.weapon?resolveWeaponAssembly(config).massKg-WEAPON_PLATFORMS[config.weapon].baseMassKg:0;
  kg-=(primary?.massKg??0)+assembled;bulk-=primary?.bulk??0;
 }
 const primaryRounds=hasIssuedPrimary(effective)?count(payload.reserve)+(payload.primaryGrounded?0:count(payload.magazine)):0;
 const loadedContainer=hasIssuedPrimary(effective)&&effective.slots.primary!=='primary-shotgun'&&!payload.primaryGrounded&&payload.insertedMagazineId!==''?1:0;
 const containers=!hasIssuedPrimary(effective)||effective.slots.primary==='primary-shotgun'?0:payload.spareMagazines.length+loadedContainer;
 kg+=(primaryRounds+(effective.secondary?secondaryRoundTotal(effective.secondary):0))*ROUND_GAME_MASS+containers*CONTAINER_GAME_MASS;
 const mobility=Math.max(.72,Math.min(1,1-Math.max(0,kg-10)*.012-Math.min(.05,Math.max(0,bulk-16)*.005)));
 return {kg:Math.max(0,kg),mobility,primaryRounds,bulk:Math.max(0,bulk)};
}
/** Commit only on issue, expenditure, recovery or handoff; no per-frame polling. */
export function refreshCarriedBurden(actor:Pick<TeamActor,'equipment'|'weaponConfiguration'|'magazine'|'reserve'|'insertedMagazineId'|'spareMagazines'|'medicalSupplies'|'groundedPrimaryId'|'shieldState'|'loadMovementScale'>){
 if(!actor.equipment)return;
 actor.loadMovementScale=carriedEquipmentSummary(actor.equipment,actor.weaponConfiguration,{
  magazine:actor.magazine,reserve:actor.reserve,insertedMagazineId:actor.insertedMagazineId,spareMagazines:actor.spareMagazines??[],
  medicalSupplies:actor.medicalSupplies,primaryGrounded:actor.groundedPrimaryId!=null,
  shieldGrounded:actor.shieldState?.mode==='grounded'
 }).mobility;
}

/** Shared roster/career projection, with optional payload for legacy preview fixtures. */
export function memberCarriedPayload(member:{magazine?:number;reserve?:number;loadedMagazineId?:string;magazines?:readonly {rounds:number}[];medicalSupplies?:FieldMedicalSupplies}):CarriedPayload|undefined{
 if(typeof member.magazine!=='number'||typeof member.reserve!=='number')return undefined;
 return {magazine:member.magazine,reserve:member.reserve,insertedMagazineId:member.loadedMagazineId,spareMagazines:member.magazines??[],medicalSupplies:member.medicalSupplies};
}
