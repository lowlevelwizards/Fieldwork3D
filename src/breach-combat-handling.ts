/** G5: shared Fieldwork handling. Geometry, identification and shot permission
 * are owned by the existing simulation; this model only shapes readiness and
 * the firearm's handling state. No new clock or persistent state. */
import type {BallisticProfile,FiringMode} from './breach-ballistics.ts';
import {normalizedShootingSkill,skillMultiplier,type ShootingSkills} from './breach-skills.ts';

export const clampUnit=(value:number)=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
export type WeaponCondition=Readonly<{motion:number;pressure:number;disturbance:number}>;
type ConditionInput={velocity:number;turning:number;suppression:number;injuryStage:number;
 skills?:Partial<ShootingSkills>};

export function weaponControlCondition(a:ConditionInput):WeaponCondition{
 // Foot speed and a pivot disturb the same sight picture, not two penalties.
 const speed=clampUnit((Math.abs(a.velocity)-8)/27);
 const turn=clampUnit((Math.abs(a.turning)-.12)/1.2);
 const motion=Math.max(speed,turn);
 const pressure=clampUnit(clampUnit(a.suppression)*
  (1-(normalizedShootingSkill(a.skills?.composure)-.5)*.56));
 const injury=clampUnit(a.injuryStage/2);
 // Diminishing returns rather than multiplying full-motion, stress and injury
 // penalties. The same bounded result travels through every weapon profile.
 const disturbance=1-(1-motion*.62)*(1-pressure*.58)*(1-injury*.38);
 return {motion,pressure,disturbance};
}

type ControlState={recoil:number;stability:number;skills?:Partial<ShootingSkills>};
export function advanceWeaponControl(a:ControlState,dt:number,profile:BallisticProfile,
 recoveryMultiplier:number,condition:WeaponCondition):{recoil:number;stability:number}{
 const step=Math.max(0,dt*recoveryMultiplier);
 const recoil=Math.max(0,a.recoil-step*profile.recover*
  skillMultiplier(a.skills?.recoilControl,.82));
 const recovery=.62*skillMultiplier(a.skills?.composure,.58)*(1-recoil*.5);
 // Smoothly crosses from settling to loss of stability under movement/stress.
 const stability=clampUnit(a.stability+step*(recovery-1.45*condition.disturbance));
 return {recoil,stability};
}

export function shotControlImpulse(a:ControlState,mode:FiringMode|'area',
 profile:BallisticProfile,kickMultiplier:number,grouped:boolean):{recoil:number;stability:number}{
 const recoil=Math.min(.9,a.recoil+profile.recoilKick*kickMultiplier*
   (grouped?1.20:1)*(2-skillMultiplier(a.skills?.recoilControl,.66)));
 const loss=(mode==='point'?.23:mode==='ads'?.16:.13)*
   (2-skillMultiplier(a.skills?.composure,.48));
 return {recoil,stability:clampUnit(a.stability-loss-(mode==='area'?0:recoil*.10))};
}

export function weaponControlCone(a:ControlState,mode:FiringMode,profile:BallisticProfile,
 condition:WeaponCondition,range:number,optimalRange:number):number{
 const settled=clampUnit(a.stability),recoil=clampUnit(a.recoil);
 const rangeBlend=clampUnit((range/Math.max(1,optimalRange)-.78)/.48);
 const precision=normalizedShootingSkill(a.skills?.precision),
   longRange=normalizedShootingSkill(a.skills?.longRange);
 const skill=mode==='point'?normalizedShootingSkill(a.skills?.pointShooting):
   precision+(longRange-precision)*rangeBlend;
 const base=mode==='point'?profile.pointSpread:profile.adsSpread;
 return (base*(1+(.9-settled)*.90+condition.disturbance*1.32)+
   recoil*.53+(1-settled)*.012)*
   (2-skillMultiplier(skill,mode==='point'?.52:.52+rangeBlend*.16));
}
