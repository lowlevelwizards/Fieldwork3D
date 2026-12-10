/** S7.1 authoritative, deterministic pistol muzzle built from the SAME
 * Glock artwork socket and S6.2 two-hand pose as the actual held model.
 * Actor local +X is forward, +Z is firing-side. Never reads 3D scene.
 * Only fully selected issued pistols can reach the shared shot resolver.
 */
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {glockArtSockets} from './weapons/geometry/glock-family-silhouettes.ts';
import {secondaryUpperBodyTargets,secondaryCarryPitch} from './secondary-upper-body-pose.ts';
import {legRestRise} from './breach-leg-geometry.ts';
import {chooseCarry} from './breach-carry-policy.ts';
import type {Handling,HandlingIntent} from './breach-weapon-pose.ts';
import type {MuzzleSample} from './breach-muzzle.ts';
import {GLOCK_CASING_PORT} from './breach-casing-sockets.ts';
export const HELD_GLOCK_SCALE=.50; // Shared drawn-pistol presentation and simulated muzzle scale.
export type SecondaryMuzzleInput=Readonly<{
 x:number;z:number;heading:number;weaponYaw:number;
 aim:number;velocity:number;posture?:'stand'|'crouch';
 coverStanceDrop?:number;weapon:GlockAppearanceId;sampleEjection?:boolean;
 handlingIntent?:HandlingIntent;friendlyAhead?:boolean;friendlyNear?:boolean;carryOverride?:Handling;
 threatRange?:number|null;
}>;
export function secondaryMuzzleAtShot(p:SecondaryMuzzleInput):MuzzleSample{
 const mode=p.carryOverride??(p.handlingIntent?chooseCarry({aim:p.aim,moving:Math.min(1,p.velocity/72),obstruction:false,friendlyNear:!!p.friendlyNear,friendlyAhead:p.friendlyAhead,intent:p.handlingIntent,threatRange:p.threatRange}).handling:undefined);
 const liveStance=mode==='low'||mode==='high'||mode==='ready'?mode:undefined;
 const pitch=secondaryCarryPitch(liveStance);
 const grip=secondaryUpperBodyTargets({fraction:1,aim:p.aim,
  moving:p.velocity>3,obstructed:false,liveStance}).firing;
 const sockets=glockArtSockets(p.weapon);
 // The wrist follows the operator's anatomical chest/heading, while
 // the physically rotated handgun points along the independent weaponYaw.
 // Rotating the wrist itself with the barrel displaced the shot origin
 // whenever LOOK/WATCH tracked an off-axis threat.
 const bodyX=Math.cos(p.heading)*grip.x-Math.sin(p.heading)*grip.z;
 const bodyZ=Math.sin(p.heading)*grip.x+Math.cos(p.heading)*grip.z;
 const localX=HELD_GLOCK_SCALE*(sockets.muzzle.x-sockets.holsterPivot.x);
 const localY=HELD_GLOCK_SCALE*(sockets.muzzle.y-sockets.holsterPivot.y);
 const muzzleForward=localX*Math.cos(pitch)-localY*Math.sin(pitch);
 const muzzleUp=localX*Math.sin(pitch)+localY*Math.cos(pitch);
 const muzzleRight=HELD_GLOCK_SCALE*
  (sockets.muzzle.z-sockets.holsterPivot.z);
 const yaw=p.weaponYaw;
 const ejection=p.sampleEjection?(()=>{
  const dx=HELD_GLOCK_SCALE*(GLOCK_CASING_PORT.x-sockets.holsterPivot.x);
  const dz=HELD_GLOCK_SCALE*(GLOCK_CASING_PORT.z-sockets.holsterPivot.z);
  return {x:p.x+bodyX+Math.cos(yaw)*dx-Math.sin(yaw)*dz,
   z:p.z+bodyZ+Math.sin(yaw)*dx+Math.cos(yaw)*dz,
   y:26+legRestRise(p.velocity,p.posture??'stand')+grip.y+
    HELD_GLOCK_SCALE*(GLOCK_CASING_PORT.y-sockets.holsterPivot.y)-
    (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0)};
 })():undefined;
 return {x:p.x+bodyX+Math.cos(yaw)*muzzleForward-
    Math.sin(yaw)*muzzleRight,
  z:p.z+bodyZ+Math.sin(yaw)*muzzleForward+
    Math.cos(yaw)*muzzleRight,
  y:26+legRestRise(p.velocity,p.posture??'stand')+
   grip.y+muzzleUp-
   (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0),
  yaw,pitch,...(ejection?{ejection}:{})};
}
