/** Shared anatomical turning request. The footstep scheduler remains sole
 * authority for physical corrective steps, while this module divides
 * incoming aim directions between head, shoulders and torso.
 */
import {angleDifference,headingToRigYaw} from './breach-foot-yaw.ts';
export type TurnRequest={pelvisYaw:number;bodyHeading:number;
  targetHeading:number;speed:number;aiming:boolean;tracking?:boolean;attentionHeading?:number};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export const turnDelta=angleDifference;
/** Head rotation relative to the already resolved chest, in rig yaw. */
export function authoredHeadYaw(pelvisYaw:number,chestYaw:number,heading:number){
  return clamp(turnDelta(pelvisYaw,headingToRigYaw(heading))-chestYaw,-.70,.70);
}
export function turnHierarchy(p:TurnRequest){
  // Three.js root Y is -world heading.
  const body=turnDelta(p.pelvisYaw,headingToRigYaw(p.bodyHeading));
  const target=turnDelta(p.pelvisYaw,headingToRigYaw(p.targetHeading));
  const targetWeight=p.aiming?.42:p.tracking?.34:p.speed>3?0:.12;
  const chest=clamp(body*(1-targetWeight)+target*targetWeight,
    -.70,.70);
  const gaze=!p.aiming&&p.tracking&&p.attentionHeading!==undefined?
    turnDelta(p.pelvisYaw,headingToRigYaw(p.attentionHeading)):null;
  const head=clamp((gaze??target)-chest,gaze===null?-.43:-.70,gaze===null?.43:.70);
  const remaining=p.aiming?turnDelta(chest,target):clamp(turnDelta(chest,target),-.35,.35);
  return {chestYaw:chest,headYaw:head,
    needsFootTurn:Math.abs(body)>.52&&p.speed<12,
    extraWeaponYaw:remaining};
}
