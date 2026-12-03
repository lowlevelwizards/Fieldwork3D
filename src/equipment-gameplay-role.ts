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
import {loadMovementScale,totalEquipmentMass,type EquipmentLoadout} from './equipment-loadouts.ts';
import {armorGameplayProfile} from './equipment-armor.ts';
import {SWITCH_SECONDS} from './secondary-switching.ts';
import {skillMultiplier} from './breach-skills.ts';
/** Same abstract game clock as the simulation. Neutral stationary baseline,
 * not a guarantee of combat outcomes or a real-world measurement. */
export function equipmentHandlingSkillFactor(handling=.5):number{
 return 2-skillMultiplier(Number.isFinite(handling)?handling:.5,.4);
}
export function equipmentGameplaySummary(weapon:WeaponId,kit:EquipmentLoadout,
 config?:WeaponConfiguration,handling=.5){
 const w=WEAPONS[weapon],profile=BALLISTICS[weapon];
 const mods=weaponHandlingModifiers(config);
 const role=GAMEPLAY_WEAPON_ROLES[weapon];
 const armor=armorGameplayProfile(kit);
 return {
  ...role,armor,kg:totalEquipmentMass(kit,config),mobility:loadMovementScale(kit,config),
  turn:profile.turnSpeed*mods.turn,
  readySeconds:acquisitionSeconds({base:w.acquisition,moving:false,
   skillFactor:equipmentHandlingSkillFactor(handling),enemy:false,
   range:90,attachmentFactor:sightAcquisitionScale(mods,90),cautious:false}),
  recovery:profile.recover*mods.recovery,
  reloadManipulation:mods.manipulation,
  sight:mods.sightSystem,
  secondary:kit.secondary?.weapon?{switchSeconds:SWITCH_SECONDS}:null
 };
}
