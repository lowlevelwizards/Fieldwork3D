/** Pure two-foot support estimate; never directly moves an actor or shoe. */
import {horizontalLegReach,LEG_HIP_SIDE} from './breach-leg-geometry.ts';
import {hybridPhaseDurations} from './breach-hybrid-contact.ts';
import {rigYawToHeading} from './breach-foot-yaw.ts';
import type {FootstepInput,FootstepState} from './breach-footsteps.ts';
export function supportZone(feet:readonly [FootstepState,FootstepState],
 pelvis:{x:number;y:number}){
 const support=feet.filter(f=>f.contact);
 const base:readonly FootstepState[]=support.length?support:feet;
 const center={x:base.reduce((n,f)=>n+f.plantedAt.x,0)/base.length,
   y:base.reduce((n,f)=>n+f.plantedAt.y,0)/base.length};
 const offset=Math.hypot(center.x-pelvis.x,center.y-pelvis.y);
 return {center,offset,supported:support.length>0};
}

/** Nominal supported hip envelope, not the final posed/anatomical C4 solve.
 * Forecast actual travel through one contact transfer. No motor changes. */
export function supportReach(feet:readonly [FootstepState,FootstepState],
 input:FootstepInput,pelvisYaw:number){
 const facing=rigYawToHeading(pelvisYaw),sx=-Math.sin(facing)*LEG_HIP_SIDE,
  sy=Math.cos(facing)*LEG_HIP_SIDE;
 const d=hybridPhaseDurations(input),horizon=d.unload+d.swing;
 const advance=Math.min(Math.max(0,input.speed)*horizon,input.remainingTravel??Infinity);
 const dx=Math.cos(input.travelYaw)*advance,dy=Math.sin(input.travelYaw)*advance;
 const reach=horizontalLegReach();
 return ([0,1] as const).map(i=>{
  const anchor=feet[i].plantedAt,sign=i===0?-1:1;
  const x=input.position.x+sign*sx,y=input.position.y+sign*sy;
  const current=Math.hypot(anchor.x-x,anchor.y-y);
  const projected=Math.hypot(anchor.x-x-dx,anchor.y-y-dy);
  return {index:i,current,projected,margin:reach-Math.max(current,projected)};
 });
}
