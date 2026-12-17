/** Shared anatomical turning request. The footstep scheduler remains sole
 * authority for physical corrective steps, while this module divides
 * incoming aim directions between head, shoulders and torso.
 */
import {angleDifference,headingToRigYaw} from './breach-foot-yaw.ts';
export type TurnRequest={pelvisYaw:number;bodyHeading:number;
  targetHeading:number;speed:number;aiming:boolean;tracking?:boolean};
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export const turnDelta=angleDifference;
export function turnHierarchy(p:TurnRequest){
  // Three.js root Y is -world heading.
  const body=turnDelta(p.pelvisYaw,headingToRigYaw(p.bodyHeading));
  const target=turnDelta(p.pelvisYaw,headingToRigYaw(p.targetHeading));
  const targetWeight=p.aiming?.42:p.tracking?.34:p.speed>3?0:.12;
  const chest=clamp(body*(1-targetWeight)+target*targetWeight,
    -.70,.70);
  const head=clamp(target-chest,-.43,.43);
  const remaining=p.aiming?turnDelta(chest,target):clamp(turnDelta(chest,target),-.35,.35);
  return {chestYaw:chest,headYaw:head,
    needsFootTurn:Math.abs(body)>.52&&p.speed<12,
    extraWeaponYaw:remaining};
}
