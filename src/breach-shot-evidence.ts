/** WH6: evidence-only snapshot shared by existing committed shot paths.
 * No changes to simulation behavior, random calls, timing or eligibility.
 */
import type {TeamActor,ShotEvent} from './breach-game.ts';
import {firearmIdentity} from './breach-firearm-identity.ts';
export function captureIgnitionEvidence(a:TeamActor,range:number,moving:boolean,secondary:boolean):NonNullable<ShotEvent['ignitionEvidence']>{
 const loadedBefore=secondary?(a.equipment?.secondary?.loadedRounds??0):a.magazine;
 return Object.freeze({
  primaryPlatform:a.weapon,physicalId:firearmIdentity(a,secondary?'secondary':'primary'),
  receiver:a.weaponConfiguration?.build?.parts.receiver,family:a.weaponConfiguration?.build?.family,
  suppressed:!secondary&&a.weaponConfiguration?.slots.muzzle==='muzzle-suppressor',
  posture:a.posture,moving,velocity:a.velocity,turning:a.turning,stability:a.stability,
  suppression:a.suppression,injuryStage:a.injuryStage,recoil:a.recoil,range,loadedBefore,loadedAfter:loadedBefore-1
 });
}
