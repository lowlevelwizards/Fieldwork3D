/** Equipment 21.03: deterministic, occluded ground footprint for rifle lights.
 * No Three.js and no gameplay visibility changes: physical rays stop at opaque
 * world walls, solid door leaves, and high cover. Never illuminates through walls.
 */
import {type Door,type Segment,type Pt,type Obstacle}
 from './breach-core.ts';
import {opticalBlockerSegments} from './breach-optical-occlusion.ts';
import {effectiveOperatorLightKind,operatorLightKind,type DroppedFlashlight,type OperatorLightKind,type WeaponLightOwner} from './equipment-weapon-light-operations.ts';
import {resolveWeaponAssembly,type WeaponConfiguration}
 from './equipment-weapon-assemblies.ts';
import type {LightProfile} from './equipment-light-field.ts';
import {mountedAccessorySeat} from './weapons/geometry/mounted-accessory-layout.ts';
export const LIGHT_BEAM_HALF_ANGLE=.34;
export const LIGHT_BEAM_RANGE=155;
export const LIGHT_BEAM_SAMPLES=21;
/** Source from the gun-mounted light rail, not the operator foot position. */
export function weaponLightEmitter(muzzle:{x:number;z:number;yaw:number},
 configuration:WeaponConfiguration):Pt{
 const gun=resolveWeaponAssembly(configuration);
 // Visible lens and emitted cone share the same longitudinal origin.
 const seat=mountedAccessorySeat(configuration,'light');
 const x=seat?.lens?.x??gun.mounted.light.mountX;
 const offset=(gun.muzzleX-x)*gun.lengthScale;
 // Weapon-local +Z is right of barrel: rotate the actual outboard lens
 // offset into the same 2D ground frame used by both gameplay and 3D beams.
 // Class-only legacy lights retain the zero-lateral fallback.
 const side=(seat?.lens?.z??0)*gun.lengthScale;
 const cs=Math.cos(muzzle.yaw),sn=Math.sin(muzzle.yaw);
 return {x:muzzle.x-cs*offset-sn*side,
  y:muzzle.z-sn*offset+cs*side};
}
/** Game-space portable lamp uses the actor's body heading and a compact
 * body-relative emitter. Both renderers and gameplay consume this descriptor. */
export function infraredLightBeam(actor:{p:Pt;heading:number}){
 return {p:{...actor.p},heading:actor.heading,range:120,halfAngle:.48,intensity:.72};
}
/** Presentation color is not a perception modifier. Keep original portable tint. */
export const OPERATOR_LIGHT_TINT:Readonly<Record<OperatorLightKind,number>>={
 webbing:0xe7d6b0,mounted:0xc5e0ff,portable:0xd8e8dc,helmet:0xd4e5e6,headlamp:0xd8e8dc,infrared:0xd8e8dc
};
export const OPERATOR_LIGHT_WARMTH:Readonly<Record<OperatorLightKind,number>>={
 webbing:.35,mounted:-.45,portable:0,helmet:-.12,headlamp:0,infrared:0
};
export function operatorLightBeam(actor:WeaponLightOwner&{p:Pt;heading:number},
 muzzle:{x:number;z:number;yaw:number},modern=false):{p:Pt;heading:number;range:number;halfAngle:number;intensity:number;profile?:LightProfile;kind:OperatorLightKind}{
 const kind=effectiveOperatorLightKind(actor)??operatorLightKind(actor)??'portable';
 if(kind==='infrared')return {...infraredLightBeam(actor),kind};
 if(kind==='webbing')return {kind,p:{x:actor.p.x+Math.cos(actor.heading)*4,y:actor.p.y+Math.sin(actor.heading)*4},heading:actor.heading,range:90,halfAngle:.58,intensity:.65,...(modern?{profile:'portable' as const}:{})};
 if(kind==='mounted'&&actor.weaponConfiguration)return {
  kind,
  p:weaponLightEmitter(muzzle,actor.weaponConfiguration),heading:muzzle.yaw,range:modern?LIGHT_BEAM_RANGE*1.12:LIGHT_BEAM_RANGE,halfAngle:LIGHT_BEAM_HALF_ANGLE,intensity:modern?1:.92,...(modern?{profile:'mounted' as const}:{})
 };
 if(kind==='headlamp')return {kind,p:{...actor.p},heading:actor.heading,range:modern?90:80,halfAngle:.62,intensity:modern?.65:.55,...(modern?{profile:'helmet' as const}:{})};
 if(kind==='helmet')return {kind,p:{...actor.p},heading:actor.heading,range:modern?110:98,halfAngle:.58,intensity:modern?.72:.6,...(modern?{profile:'helmet' as const}:{})};
 return {kind,p:{...actor.p},heading:actor.heading,range:modern?118:105,halfAngle:.46,intensity:modern?.90:.68,...(modern?{profile:'portable' as const}:{})};
}
/** Ground-owned torch stays where the fixed-step drop recorded it. */
export function droppedFlashlightBeam(item:DroppedFlashlight,modern=false){
 return {p:{...item.p},heading:item.heading,range:modern?118:105,halfAngle:.46,intensity:item.on?(modern?.90:.68):0,kind:'portable' as const,...(modern?{profile:'portable' as const}:{})};
}
export function lightRayDistance(from:Pt,angle:number,maximum:number,
 blockers:readonly Segment[]):number{
 const dx=Math.cos(angle),dy=Math.sin(angle);
 let distance=maximum;
 for(const segment of blockers){
  const vx=segment.b.x-segment.a.x,vy=segment.b.y-segment.a.y;
  const wx=segment.a.x-from.x,wy=segment.a.y-from.y;
  const denominator=dx*vy-dy*vx;
  if(Math.abs(denominator)<1e-7)continue;
  const t=(wx*vy-wy*vx)/denominator;
  const u=(wx*dy-wy*dx)/denominator;
  if(t>.01&&t<distance&&u>=0&&u<=1)distance=t;
 }
 return distance;
}
/** Build once when door/cover geometry changes; renderer may cache on revision. */
export function lightBeamBlockers(walls:readonly Segment[],doors:readonly Door[],
 cover:readonly Obstacle[]=[],coveringSegments:readonly Segment[]=[]):Segment[]{
 return opticalBlockerSegments(walls,doors,cover,false,coveringSegments);
}
/** Constant sample count enables reuse of a single BufferGeometry per light. */
export function lightBeamFootprint(from:Pt,yaw:number,
 blockers:readonly Segment[],range=LIGHT_BEAM_RANGE,halfAngle=LIGHT_BEAM_HALF_ANGLE,samples=LIGHT_BEAM_SAMPLES):Pt[]{
 const out:Pt[]=[{x:from.x,y:from.y}];
 for(let i=0;i<samples;i++){
  const angle=yaw-halfAngle+
   i*2*halfAngle/(samples-1);
  const distance=lightRayDistance(from,angle,range,blockers);
  out.push({x:from.x+Math.cos(angle)*distance,
   y:from.y+Math.sin(angle)*distance});
 }
 return out;
}
