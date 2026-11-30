/** Pure time-sampled handling transitions. No render-dt accumulation:
 * deterministic scrubbing/replay and mid-transition retargeting are possible. */
import type {Handling} from './breach-weapon-pose.ts';
import {handlingProfile,type HandlingProfile} from './breach-handling-profiles.ts';
import type {WeaponId} from './breach-combat.ts';
import type {WeaponFit} from './breach-weapon-pose.ts';
import type * as THREE from 'three';
export type HandlingWeaponSnapshot={origin:THREE.Vector3;rotation:THREE.Euler};
export type HandlingTransition={from:Handling;to:Handling;alpha:number;
  fromProfile?:HandlingProfile;fromWeapon?:HandlingWeaponSnapshot;
  /** HA6 live-only source bend planes, captured on a handling retarget. */
  fromBends?:readonly [THREE.Vector3,THREE.Vector3];
  /** Lab-only complete visible source; never an extra live muzzle authority. */
  authoredFrom?:WeaponFit;
  authoredChest?:{position:THREE.Vector3;rotation:THREE.Euler};
  authoredHip?:{position:THREE.Vector3;rotation:THREE.Euler};
  authoredArms?:readonly {shoulder:THREE.Vector3;elbow:THREE.Vector3;
    wrist:THREE.Vector3;bend:THREE.Vector3}[]};
import {smoothPosePhase} from './breach-animation-easing.ts';
export const smoothHandling=smoothPosePhase;
export function blendedHandlingProfile(from:Handling,to:Handling,
 alpha:number,weapon:WeaponId,fromSnapshot?:HandlingProfile):HandlingProfile{
 const a=fromSnapshot??handlingProfile(from,weapon),b=handlingProfile(to,weapon),
   t=smoothHandling(alpha);
 const result={...b};
 for(const key of Object.keys(b) as (keyof HandlingProfile)[])
   result[key]=a[key]+(b[key]-a[key])*t;
 return result;
}
export function timedHandling(from:Handling,to:Handling,
 seconds:number,start:number,duration:number):HandlingTransition{
 // Return the raw phase; profile, gun and IK each ease once.
 return {from,to,alpha:Math.max(0,Math.min(1,(seconds-start)/
   Math.max(.0001,duration)))};
}
