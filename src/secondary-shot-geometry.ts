/** S7.1 authoritative, deterministic pistol muzzle built from the SAME
 * Glock artwork socket and S6.2 two-hand pose as the actual held model.
 * Actor local +X is forward, +Z is firing-side. Never reads 3D scene.
 * Only fully selected issued pistols can reach the shared shot resolver.
 */
import type {GlockAppearanceId} from './weapons/geometry/glock-family-silhouettes.ts';
import {weaponLandmarks} from './breach-weapon-presentation.ts';
import {secondaryUpperBodyTargets,secondaryReadyPitch,secondaryReadyBlend} from './secondary-upper-body-pose.ts';
import {legRestRise} from './breach-leg-geometry.ts';
import {chooseCarry} from './breach-carry-policy.ts';
import type {Handling,HandlingIntent} from './breach-weapon-pose.ts';
import type {WeaponSpanSample} from './breach-muzzle.ts';
export {HELD_PISTOL_ART_SCALE as HELD_GLOCK_SCALE} from './breach-weapon-presentation.ts';
export type SecondaryMuzzleInput=Readonly<{
 x:number;z:number;heading:number;weaponYaw:number;
 aim:number;velocity:number;posture?:'stand'|'crouch';
 coverStanceDrop?:number;weapon:GlockAppearanceId;sampleEjection?:boolean;
 handlingIntent?:HandlingIntent;friendlyAhead?:boolean;friendlyNear?:boolean;carryOverride?:Handling;
 threatRange?:number|null;
 pistolCompact?:number;carryBlend?:number;carryFrom?:Handling;progressiveReady?:boolean;
}>;
export function secondaryMuzzleAtShot(p:SecondaryMuzzleInput,presentationSpan=false):WeaponSpanSample{
 const mode=p.carryOverride??(p.handlingIntent?chooseCarry({aim:p.aim,moving:Math.min(1,p.velocity/72),obstruction:false,friendlyNear:!!p.friendlyNear,friendlyAhead:p.friendlyAhead,intent:p.handlingIntent,threatRange:p.threatRange}).handling:undefined);
 const liveStance=mode==='low'||mode==='high'||mode==='ready'?mode:undefined;
 const progress=p.progressiveReady?p.carryBlend:undefined;
 const from=p.carryFrom==='low'||p.carryFrom==='high'||p.carryFrom==='ready'?p.carryFrom:undefined;
 const compact=presentationSpan?p.pistolCompact??0:0;
 const pitch=secondaryReadyPitch(liveStance,progress,from)-compact*.12;
 const grip=secondaryUpperBodyTargets({fraction:1,aim:p.aim,
  moving:p.velocity>3,obstructed:false,liveStance,liveFrom:progress===undefined?undefined:from,
  compact,stanceBlend:secondaryReadyBlend(progress)}).firing;
 const {muzzleFromPivot,ejectionFromPivot,scale}=weaponLandmarks(p.weapon);
 // The wrist follows the operator's anatomical chest/heading, while
 // the physically rotated handgun points along the independent weaponYaw.
 // Rotating the wrist itself with the barrel displaced the shot origin
 // whenever LOOK/WATCH tracked an off-axis threat.
 const bodyX=Math.cos(p.heading)*grip.x-Math.sin(p.heading)*grip.z;
 const bodyZ=Math.sin(p.heading)*grip.x+Math.cos(p.heading)*grip.z;
 const localX=scale*muzzleFromPivot.x;
 const localY=scale*muzzleFromPivot.y;
 const muzzleForward=localX*Math.cos(pitch)-localY*Math.sin(pitch);
 const muzzleUp=localX*Math.sin(pitch)+localY*Math.cos(pitch);
 const muzzleRight=scale*muzzleFromPivot.z;
 const yaw=p.weaponYaw;
 const ejection=p.sampleEjection?(()=>{
  const dx=scale*ejectionFromPivot.x;
  const dz=scale*ejectionFromPivot.z;
  return {x:p.x+bodyX+Math.cos(yaw)*dx-Math.sin(yaw)*dz,
   z:p.z+bodyZ+Math.sin(yaw)*dx+Math.cos(yaw)*dz,
   y:26+legRestRise(p.velocity,p.posture??'stand')+grip.y+
    scale*ejectionFromPivot.y-
    (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0)};
 })():undefined;
 const wristY=26+legRestRise(p.velocity,p.posture??'stand')+grip.y-
   (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0);
 return {x:p.x+bodyX+Math.cos(yaw)*muzzleForward-
    Math.sin(yaw)*muzzleRight,
  z:p.z+bodyZ+Math.sin(yaw)*muzzleForward+
    Math.cos(yaw)*muzzleRight,
  y:26+legRestRise(p.velocity,p.posture??'stand')+
   grip.y+muzzleUp-
   (p.posture==='crouch'?8:0)-(p.coverStanceDrop??0),
  yaw,pitch,...(ejection?{ejection}:{}),
  ...(presentationSpan?{rear:{x:p.x+bodyX,y:wristY,z:p.z+bodyZ}}:{})};
}
