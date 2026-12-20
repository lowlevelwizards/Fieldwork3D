/** Shared bounded carry elbow solve for clearance previews and visible IK. */
import * as THREE from 'three';
import {solveTwoBone,ARM_LIMITS,intersectsTorso,type LimbSolution} from './breach-ik.ts';
import {ANATOMY,anatomicalElbowCost,carryElbowViolation} from './breach-anatomy.ts';
import {armorArmIntrusion} from './breach-arm-armor-clearance.ts';

/** Keep the contact and both bones intact while rejecting backward/winged
 * carry elbows. The same bounded pole set serves general and compact carry. */
export function constrainCarryElbow(shoulder:THREE.Vector3,wrist:THREE.Vector3,
 solution:LimbSolution,side:-1|1,armorFront:number,outboardFiring?:boolean,
 scanCircle=false,compact=false):LimbSolution{
 const measure=(limb:LimbSolution)=>compact?
   compactElbowViolation(shoulder,limb.joint,side):carryElbowViolation(shoulder,limb.joint,side);
 if(measure(solution)<.001)return solution;
 let best=solution,bestScore=measure(solution)*100+
   anatomicalElbowCost(shoulder,solution.joint,solution.effector,side,outboardFiring);
 const poles:readonly [number,number,number][]=[
   [5,-9,side*1.2],[7,-7,side*.7],[4,-9,side*3],[6,-6,side*2],[3,-7,side*.25]
 ];
 const consider=(pole:THREE.Vector3)=>{
   const candidate=solveTwoBone(shoulder,wrist,10,10,pole,ARM_LIMITS);
   if(!candidate.reached)return;
   const score=measure(candidate)*100+
     anatomicalElbowCost(shoulder,candidate.joint,candidate.effector,side,outboardFiring)+
     armorArmIntrusion(shoulder,candidate.joint,candidate.effector,armorFront)*.08;
   if(score<bestScore-.001){best=candidate;bestScore=score;}
 };
 for(const [x,y,z] of poles)consider(new THREE.Vector3(x,y,z));
 if(scanCircle&&measure(best)>.001&&solution.reached){
   // A compact contact can place the valid arc between the familiar
   // ready poles. Rotate around the fixed wrist axis before giving up.
   const axis=wrist.clone().sub(shoulder).normalize();
   const start=best.bendPlane.clone();
   for(let i=1;i<=6;i++)for(const direction of [-1,1])
     consider(start.clone().applyAxisAngle(axis,i*Math.PI/6*direction));
 }
 return best;
}

// Use one bounded bend corridor throughout the fold, not opposing
// hand-authored poles on either side of the route switch.
export function compactElbowViolation(shoulder:THREE.Vector3,elbow:THREE.Vector3,side:-1|1){
 const flare=side*(elbow.z-shoulder.z);
 return Math.max(0,shoulder.x-elbow.x-1.45)+Math.max(0,elbow.y-shoulder.y-1.45)+
  Math.max(0,flare-7.9)+Math.max(0,-flare-(side===-1?6.4:3.2))+
  (intersectsTorso(elbow,.1)?6:0);
}
export const COMPACT_SHOULDERS=[
 new THREE.Vector3(ANATOMY.shoulderLeft.x,ANATOMY.shoulderLeft.y,ANATOMY.shoulderLeft.z),
 new THREE.Vector3(ANATOMY.shoulderRight.x,ANATOMY.shoulderRight.y,ANATOMY.shoulderRight.z)
] as const;

export function compactCarryArms(support:THREE.Vector3,primary:THREE.Vector3,armorPush:number){
 const front=armorPush>=.8?9.8:armorPush>0?8.8:7.1;
 const arm=(index:0|1,wrist:THREE.Vector3)=>{
  const side=index===0?-1:1,shoulder=COMPACT_SHOULDERS[index];
  const initial=solveTwoBone(shoulder,wrist,10,10,
   new THREE.Vector3(index===0?6:4,-8,side*3),ARM_LIMITS);
  return constrainCarryElbow(shoulder,wrist,initial,side,front,index===1,true,true);
 };
 const left=arm(0,support),right=arm(1,primary);
 const valid=[left,right].every((a,i)=>a.reached&&
   compactElbowViolation(COMPACT_SHOULDERS[i],a.joint,i===0?-1:1)<.001);
 const cost=anatomicalElbowCost(COMPACT_SHOULDERS[0],left.joint,support,-1)+
   anatomicalElbowCost(COMPACT_SHOULDERS[1],right.joint,primary,1,true)+
   .10*(armorArmIntrusion(COMPACT_SHOULDERS[0],left.joint,support,front)+
   armorArmIntrusion(COMPACT_SHOULDERS[1],right.joint,primary,front))+
   .38*Math.max(0,support.distanceTo(COMPACT_SHOULDERS[0])-16);
 return {valid,cost,arms:[left,right] as [LimbSolution,LimbSolution]};
}

/** A moving shoulder can protract to meet the fore-end, just as it does
 * in the authored fits. Derive it from the displayed grip, never the
 * incoming stance name. Both clearance and final IK use these sockets. */
export function carryShoulders(support:THREE.Vector3,primary:THREE.Vector3){
 const socket=(i:0|1,hand:THREE.Vector3)=>{
  const base=COMPACT_SHOULDERS[i],distance=hand.distanceTo(base);
  const travel=Math.min(i===0?4.8:2,distance-18.8);
  if(travel>0)return base.clone().lerp(hand,travel/distance);
  if(distance<7&&distance>.01)return base.clone().lerp(hand,Math.max(-1.4,distance-7)/distance);
  return base;
 };
 return [socket(0,support),socket(1,primary)] as [THREE.Vector3,THREE.Vector3];
}
