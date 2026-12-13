import {GLOCK_9MM_WEAPON,GLOCK_9MM_BALLISTICS} from './secondary-ballistics.ts';
import {carriedEquipmentSummary,type CarriedPayload} from './equipment-carried-burden.ts';
/** Gameplay descriptions for existing fictional simulation classes. No new weapon or inventory authority. */
import type {WeaponId} from './breach-combat.ts';
export const GAMEPLAY_WEAPON_ROLES:Readonly<Record<WeaponId,{label:string;strength:string;tradeoff:string}>>=Object.freeze({
 smg:{label:'Compact',strength:'Responsive handling',tradeoff:'Limited reach'},
 carbine:{label:'Versatile',strength:'Balanced handling and reach',tradeoff:'No specialist advantage'},
 rifle:{label:'Deliberate',strength:'Steady aimed engagements',tradeoff:'Slower alignment'},
 shotgun:{label:'Specialist',strength:'Distinct short-range rhythm',tradeoff:'Limited capacity and slow recovery'}
});

import {WEAPONS} from './breach-combat.ts';
import {BALLISTICS} from './breach-ballistics.ts';
import {weaponHandlingModifiers,sightAcquisitionScale} from './equipment-weapon-handling.ts';
import {acquisitionSeconds} from './breach-firing-cadence.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import {loadMovementScale,totalEquipmentMass,hasIssuedPrimary,type EquipmentLoadout} from './equipment-loadouts.ts';
import {armorGameplayProfile} from './equipment-armor.ts';
import {SWITCH_SECONDS} from './secondary-switching.ts';
import {acquisitionSkillFactor,reloadSkillFactor} from './breach-skills.ts';
/** Same abstract game clock as the simulation. Neutral stationary baseline,
 * not a guarantee of combat outcomes or a real-world measurement. */
export const equipmentHandlingSkillFactor=acquisitionSkillFactor;
export function equipmentGameplaySummary(weapon:WeaponId,kit:EquipmentLoadout,
 config?:WeaponConfiguration,handling=.5,payload?:CarriedPayload){
 const primary=hasIssuedPrimary(kit);
 const w=primary?WEAPONS[weapon]:GLOCK_9MM_WEAPON,profile=primary?BALLISTICS[weapon]:GLOCK_9MM_BALLISTICS;
 const mods=weaponHandlingModifiers(primary?config:undefined);
 const role=primary?GAMEPLAY_WEAPON_ROLES[weapon]:{label:'Patrol pistol',strength:'Light issue',tradeoff:'No long gun'};
 const armor=armorGameplayProfile(kit);
 const issued=payload?carriedEquipmentSummary(kit,config,payload):null;
 return {
  ...role,armor,kg:issued?.kg??totalEquipmentMass(kit,config),mobility:issued?.mobility??loadMovementScale(kit,config),
  turn:profile.turnSpeed*mods.turn,
  readySeconds:acquisitionSeconds({base:w.acquisition,moving:false,
   skillFactor:equipmentHandlingSkillFactor(handling),enemy:false,
   range:90,attachmentFactor:sightAcquisitionScale(mods,90),cautious:false}),
  recovery:profile.recover*mods.recovery,
  reloadManipulation:mods.manipulation*reloadSkillFactor(handling),
  sight:mods.sightSystem,
  secondary:kit.secondary?.weapon?{switchSeconds:primary?SWITCH_SECONDS:0}:null
 };
}

/** Short descriptors for candidate cards; no speculative configuration or condition. */
export function equipmentRoleHint(weapon:WeaponId):string{
 const r=GAMEPLAY_WEAPON_ROLES[weapon];return r.label+' · '+r.tradeoff;
}
export function equipmentKitHint(weapon:WeaponId,kit:EquipmentLoadout,config?:WeaponConfiguration,handling=.5):string{
 const p=equipmentGameplaySummary(weapon,kit,config,handling);
 return p.label+' · '+Math.round(p.mobility*100)+'% mobility · '+p.armor.torso.label;
}

/** Display-only game ratings derived from the same equipped handling and
 * mobility summary. Not a cumulative power rating. */
export function equipmentComparisonPips(p:ReturnType<typeof equipmentGameplaySummary>){
 const pip=(n:number)=>Math.max(1,Math.min(5,Math.round(n)));
 return {handling:pip(5-(p.readySeconds-.20)*9),mobility:pip(1+(p.mobility-.72)*4/.28)};
}
