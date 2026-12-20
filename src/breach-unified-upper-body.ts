/** Unified upper-body fitting/cache authority.
 * Coupled low-ready, paired coordinated solving and support-grip choice
 * are specialized strategies under one owner, never separate rig writers.
 * Every cache key includes the complete relevant pose, assembly and
 * equipment state. No quantized continuous aiming and no render history.
 */
import * as THREE from 'three';
import {solveTwoBone,ARM_LIMITS,intersectsTorso,
 type LimbSolution} from './breach-ik.ts';
import {compactElbowViolation,constrainCarryElbow} from './breach-carry-elbow.ts';
export {constrainCarryElbow} from './breach-carry-elbow.ts';
import {anatomicalElbowCost,carryElbowViolation}
 from './breach-anatomy.ts';
import {armorArmIntrusion,armorElbowPole}
 from './breach-arm-armor-clearance.ts';
import {lowReadyFamilyFit,lowReadyElbowPole}
 from './breach-low-ready-family-fit.ts';
import {evaluateSleeveArmorContact}
 from './breach-pose-clearance-envelope.ts';
import {evaluateArmConstraint} from './breach-pose-v3-constraints.ts';
import {solveV3DynamicArm,type DynamicArmFit}
 from './breach-pose-v3-dynamic-arm.ts';
import type {OperatorPoseScratch} from './breach-operator-pose-scratch.ts';
import {neutralMannequinElbowPole} from './operator-mannequin-pose.ts';
import type {PoseConstraintMode} from './breach-pose-v3-constraints.ts';

import type {WeaponId} from './breach-combat.ts';
import {runtimePoseRevision} from './breach-runtime-pose-library.ts';
import {fitWeaponPose,liveReadyCarryPose,liveShortStockPose,clampReach,type Handling,type WeaponFit} from './breach-weapon-pose.ts';
import {cohesiveSupportFit,cohesiveCarryContacts} from './breach-cohesive-carry.ts';
import {elbowCorridor} from './breach-anatomy.ts';
import {handlingProfile} from './breach-handling-profiles.ts';
import type {WeaponConfiguration} from './equipment-weapon-assemblies.ts';
import type {PoseClearanceEnvelope} from './breach-pose-clearance-envelope.ts';
import {solveCoupledLowReady,type CoupledLowReadySolution}
 from './breach-coupled-low-ready.ts';
import {solveV3CoordinatedPose,type CoordinatedRequest,
 type CoordinatedResult} from './breach-pose-v3-coordinated.ts';
import {chooseV3SupportGrip,type SupportGripRequest,
 type SupportGripChoice} from './breach-pose-v3-support-grip.ts';

export type CoupledFitRequest={
 weapon:WeaponId;configuration:WeaponConfiguration;
 envelope:PoseClearanceEnvelope;
 shoulders:[THREE.Vector3,THREE.Vector3];
 localYaw:number;poseWeight:number;allowVisualOverlap:boolean;
};
export type FitReuse<T>={
 result:T;cached:boolean;source:'rig'|'shared'|'fresh'
};
const perRigCoupled=new WeakMap<object,{
 key:string;solution:CoupledLowReadySolution|null
}>();
const sharedCoupled=new Map<string,CoupledLowReadySolution|null>();
export const MAX_SHARED_IDLE_FITS=80;
const perRigCoordinated=new WeakMap<object,{
 key:string;result:CoordinatedResult
}>();
const perRigSupport=new WeakMap<object,{
 key:string;result:SupportGripChoice
}>();

/** Preserve the approved low-ready fit lattice until visual parity tests
 * approve its replacement: 4-decimal local yaw, 3-decimal shoulders. */
export function cachedCoupledUpperBody(rig:object,p:CoupledFitRequest,
 cachePerActor=true):FitReuse<CoupledLowReadySolution|null>{
 const key=JSON.stringify([p.weapon,p.configuration.build,
   p.configuration.slots,p.envelope.top,p.envelope.armor,p.envelope.rig,
   p.poseWeight,Number(p.localYaw.toFixed(4)),p.allowVisualOverlap,
   p.shoulders.map(v=>v.toArray().map(n=>Number(n.toFixed(3))))]);
 const local=perRigCoupled.get(rig);
 if(local?.key===key)
   return {result:local.solution,cached:true,source:'rig'};
 const hit=sharedCoupled.has(key);
 let result:CoupledLowReadySolution|null;
 if(hit)result=sharedCoupled.get(key)??null;
 else{
   result=solveCoupledLowReady({
     weapon:p.weapon,configuration:p.configuration,
     armor:p.envelope,shoulders:p.shoulders,
     nominalYaw:p.localYaw,
     allowVisualOverlap:p.allowVisualOverlap
   });
   sharedCoupled.set(key,result);
   if(sharedCoupled.size>MAX_SHARED_IDLE_FITS){
     const oldest=sharedCoupled.keys().next().value;
     if(oldest!==undefined)sharedCoupled.delete(oldest);
   }
 }
 if(cachePerActor)perRigCoupled.set(rig,{key,solution:result});
 return {result,cached:hit,source:hit?'shared':'fresh'};
}
export function cachedCoordinatedUpperBody(rig:object,p:CoordinatedRequest):
 FitReuse<CoordinatedResult>{
 const fit=p.fit;
 const key=JSON.stringify([p.weapon,p.configuration,
   p.envelope.armor,p.envelope.rig,p.envelope.top,
   fit.origin.toArray(),fit.rotation.toArray(),
   fit.stock.toArray(),fit.primary.toArray(),fit.support.toArray(),
   p.shoulders.map(v=>v.toArray()),
   (p.chestRotation??new THREE.Euler()).toArray(),
   p.releasedSupportTarget?.toArray()??null,p.mode,
   !!p.allowReloadOverlap,!!p.allowVisualOverlap,!!p.lockChest]);
 const cached=perRigCoordinated.get(rig);
 if(cached?.key===key)
   return {result:cached.result,cached:true,source:'rig'};
 const result=solveV3CoordinatedPose(p);
 perRigCoordinated.set(rig,{key,result});
 return {result,cached:false,source:'fresh'};
}
export function cachedSupportUpperBody(rig:object,p:SupportGripRequest):
 FitReuse<SupportGripChoice>{
 const fit=p.fit;
 const key=JSON.stringify([p.weapon,p.configuration,
   p.envelope.armor,p.envelope.rig,p.envelope.top,
   fit.origin.toArray(),fit.rotation.toArray(),
   fit.stock.toArray(),fit.primary.toArray(),fit.support.toArray(),
   p.shoulder.toArray(),p.firingShoulder.toArray(),p.mode]);
 const cached=perRigSupport.get(rig);
 if(cached?.key===key)
   return {result:cached.result,cached:true,source:'rig'};
 const result=chooseV3SupportGrip(p);
 perRigSupport.set(rig,{key,result});
 return {result,cached:false,source:'fresh'};
}

/** HA22 settled passive firearm placement. Once per immutable assembly,
 * handling and armor, never per footfall. No candidate torso assist.
 * A handling transition still owns its explicit rigid fit interpolation. */
type PassiveFitKey={weapon:WeaponId;configuration?:WeaponConfiguration;handling:Handling;armorPush:number;shoulderOffset?:number;shoulderPullback?:number;displayLateralClearance?:boolean};
const passiveFitCache=new WeakMap<object,{key:PassiveFitKey;fit:WeaponFit;revision:number}>();
export function settledPassiveFit(owner:object,p:PassiveFitKey):WeaponFit{
 const cached=passiveFitCache.get(owner);
 if(cached&&cached.revision===runtimePoseRevision()&&Object.keys(p).every(k=>p[k as keyof PassiveFitKey]===cached.key[k as keyof PassiveFitKey]))return cached.fit;
 const fit=fitWeaponPose({...p,yaw:0,recoil:0,aimBlend:0});
 passiveFitCache.set(owner,{key:{...p},fit,revision:runtimePoseRevision()});return fit;
}

/** Stable rest-carry bend references. Fit the neutral gun once per immutable
 * assembly/gear/handling, then transport the bend to the actual grip each
 * frame. No render history, no cached world targets, no second rig writer. */
type SteadyCarryKey={weapon:WeaponId;configuration:WeaponConfiguration|undefined;
 handling:Handling;armor:string;rig:string;top:string;armorPush:number;visual:boolean;cohesive:boolean;revision:number};
const steadyCarryCache=new WeakMap<object,{key:SteadyCarryKey;
 bends:readonly [THREE.Vector3|null,THREE.Vector3|null]}>();
export function steadyCarryBends(owner:object,p:{weapon:WeaponId;
 configuration?:WeaponConfiguration;handling:Handling;envelope:PoseClearanceEnvelope;
 shoulders:readonly [THREE.Vector3,THREE.Vector3];armorPush:number;visual:boolean;cohesive?:boolean}):
 readonly [THREE.Vector3|null,THREE.Vector3|null]{
 const key:SteadyCarryKey={weapon:p.weapon,configuration:p.configuration,
  handling:p.handling,armor:p.envelope.armor,rig:p.envelope.rig,top:p.envelope.top,
  armorPush:p.armorPush,visual:p.visual,cohesive:!!p.cohesive,revision:runtimePoseRevision()};
 const prior=steadyCarryCache.get(owner);
 if(prior&&Object.keys(key).every(k=>key[k as keyof SteadyCarryKey]===prior.key[k as keyof SteadyCarryKey]))return prior.bends;
 let fit=fitWeaponPose({weapon:p.weapon,configuration:p.configuration,
  handling:p.handling,yaw:0,recoil:0,armorPush:p.armorPush,aimBlend:0});
 const contacts=p.cohesive?cohesiveCarryContacts(p.weapon,p.configuration):null;
 if(contacts)fit=cohesiveSupportFit(fit,contacts,p.shoulders[0]);
 const profile=handlingProfile(p.handling,p.weapon);
 const bend=(i:0|1)=>{
  const side=i===0?-1:1,shoulder=p.shoulders[i];
  const a=elbowCorridor(p.handling,side,profile);
  const grip=i===0?fit.support:fit.primary;
  const wrist=p.cohesive?clampReach(shoulder,grip,19.92):grip;
  const preferred=p.cohesive&&(p.handling==='low'||p.handling==='high')?
    new THREE.Vector3(...liveReadyCarryPose(p.handling,p.weapon,p.configuration).targets[i===0?'supportElbow':'firingElbow']).sub(shoulder):
    new THREE.Vector3(a.x,a.y,a.z).sub(shoulder);
  // Use the author-approved direction if valid before ranking alternatives.
  if(p.cohesive){const direct=trySteadyCarryArm(shoulder,wrist,preferred,side,p.envelope,p.visual);
    if(direct)return direct.bendPlane.clone();}
  const result=solveV3DynamicArm({shoulder,wrist,
   side,mode:'carry',envelope:p.envelope,preferredPole:preferred,
   allowVisualOverlap:p.visual});
  // When the neutral fit cannot meet all equipment constraints, retain a
  // deterministic authored reference for the clamped wrist. The runtime
  // solver still validates it and searches for clearance when required.
  return result.solution?.bendPlane.clone()??(p.cohesive?preferred.normalize():null);
 };
 const bends=[bend(0),bend(1)] as const;
 steadyCarryCache.set(owner,{key,bends});return bends;
}
/** Reproject only the bend plane. The actual hand target, both 10-unit bones,
 * and original fitted-gear validity are still authoritative. */
export function trySteadyCarryArm(shoulder:THREE.Vector3,wrist:THREE.Vector3,
 bend:THREE.Vector3,side:-1|1,envelope:PoseClearanceEnvelope,visual:boolean,
 out?:LimbSolution):LimbSolution|null{
 const solution=solveTwoBone(shoulder,wrist,10,10,bend,ARM_LIMITS,undefined,out);
 const report=evaluateArmConstraint({shoulder,arm:solution,side,envelope,
  mode:'carry',allowVisualOverlap:visual});
 return report.valid?solution:null;
}

/** One fallback arm solver. It first retains the interpolated pole where
 * valid, then tries finite equipment-aware candidates. The historical
 * simple armor retry is a last-resort compatibility strategy, never a
 * second renderer writer. This keeps the current silhouettes until the
 * full OBB replacement's visual-parity gate passes.
 */
export type FallbackArmRequest={
 shoulder:THREE.Vector3;wrist:THREE.Vector3;desired:THREE.Vector3;
 preferredPole:THREE.Vector3;previousBend:THREE.Vector3;
 side:-1|1;neutral:boolean;down:boolean;surrender:boolean;
 firing:boolean;sourceContinuity:boolean;
 /** Live strafe uses previous rendered bend, replay always uses pose time. */
 liveContinuity?:boolean;
 /** Live arm-plane rate limit, not a wrist or action-clock filter. */
 jointContinuityDt?:number;
 /** HA18 rest reference is a pure bend direction, not previous-frame state. */
 steadyBend?:THREE.Vector3|null;
 cohesiveCarry?:boolean;
 /** Live-only validated bend rate limit; deterministic replay stays pure. */
 carryContinuityDt?:number;
 outboardFiring?:boolean;
 transitionPhase?:number;
 envelope:PoseClearanceEnvelope|null;
 mode:PoseConstraintMode;allowVisualOverlap:boolean;
 curatedSupport:boolean;
 familyLow:ReturnType<typeof lowReadyFamilyFit>;
 /** Existing last-resort front approximation; not simulation physics. */
 legacyFront:number;
 scratch:OperatorPoseScratch;
 armIndex:0|1;
};
export type FallbackArmResult={
 solution:LimbSolution;dynamic:DynamicArmFit|null;
 used:'authored'|'dynamic'|'legacy'|'generic'
};
export function solveUnifiedFallbackArm(req:FallbackArmRequest):
 FallbackArmResult{
 const {shoulder,wrist,desired,preferredPole,previousBend,
   side,envelope,scratch,armIndex}=req;
 let solved=solveTwoBone(shoulder,wrist,10,10,preferredPole,
   ARM_LIMITS,req.neutral?undefined:previousBend,
   scratch.arms[armIndex]);
 // A collision-free pose cannot escape through the back of the shoulder.
 // All paths, including the early continuity/preview exits, use the same
 // bounded forward/down hemisphere. Re-solve exact bone lengths: do not
 // move an already solved elbow independently of the wrist.
 const finish=(solution:LimbSolution,dynamic:DynamicArmFit|null,
   used:FallbackArmResult['used']):FallbackArmResult=>{
   const result=(target:LimbSolution)=>({solution:stabilizeHeldElbow(shoulder,
     target,previousBend,side,req.jointContinuityDt??0,req.legacyFront,envelope??undefined),dynamic,used});
   if(req.neutral||req.down||req.surrender)return {solution,dynamic,used};
   if(req.mode!=='carry'&&req.mode!=='aim')return result(solution);
   return result(constrainCarryElbow(shoulder,wrist,solution,side,
     req.legacyFront,req.outboardFiring));
 };
 // Lab-only authored retargets must not snap between discrete
 // finite candidate families halfway through a pose. Use one smooth pole
 // throughout the blend, with a bounded, continuous outboard correction
 // for hard/soft gear contact. Never lerp elbow positions (which would
 // stretch 10+10 anatomy); re-solve full IK at each sampled timestamp.
 // The correction fades to zero at the destination, which is solved by
 // the settled coordinated/paired arm authority. Strict contact audit
 // still evaluates the original discrete admissibility policy below.
 if(req.sourceContinuity&&req.allowVisualOverlap&&envelope&&solved.reached){
   const phase=Math.max(0,Math.min(1,req.transitionPhase??.5));
   const envelopeWeight=Math.sin(Math.PI*phase);
   const pole=preferredPole.clone().normalize();
   for(let iter=0;iter<3;iter++){
     const report=evaluateSleeveArmorContact(
       shoulder,solved.joint,solved.effector,envelope);
     let rigid=0,soft=0;
     for(const contact of report.contacts){
       const exceed=Math.max(contact.upperExcess,contact.lowerExcess);
       if(contact.material==='rigid')rigid=Math.max(rigid,exceed);
       else soft=Math.max(soft,exceed);
     }
     // Each correction is proportional to actual penetration, with no
     // discontinuous "if valid, switch pose family" branch.
     const correction=Math.min(1.7,rigid*.45+soft*.16)*envelopeWeight;
     if(correction<=1e-6)continue;
     pole.x+=correction*.27;
     pole.y-=correction*.20;
     pole.z+=side*correction;
     pole.normalize();
     solved=solveTwoBone(shoulder,wrist,10,10,pole,ARM_LIMITS,
       previousBend,scratch.arms[armIndex]);
   }
   // A short-stock elbow may begin behind the ordinary carry hemisphere.
   // Running finish() mid-bridge abruptly changes its bend plane at the
   // first nonzero frame. This authored, preview-only arm is already
   // following the shortest safe circular path to its settled valid pose.
   // Preserve that path until the transition completes; the settled frame
   // restores normal carry/armor correction without moving the actual gun.
   return {solution:solved,dynamic:null,used:'authored'};
 }
 // Keep the prior visible bend as long as it is still valid; approach
 // the settled reference along the same exact wrist circle. If the
 // previous pole is no longer valid, clearance takes priority.
 const retainContinuity=(target:LimbSolution):LimbSolution=>{
   if(!envelope||!req.cohesiveCarry||req.carryContinuityDt===undefined||req.carryContinuityDt<=0)return target;
   const prior=trySteadyCarryArm(shoulder,wrist,previousBend,side,envelope,req.allowVisualOverlap);
   if(!prior)return target;
   const angle=prior.bendPlane.angleTo(target.bendPlane);
   const fraction=Math.min(1,req.carryContinuityDt*5/Math.max(angle,1e-6));
   if(fraction>=1)return target;
   const pole=continuousElbowPole(shoulder,wrist,prior.joint,target.joint,side,fraction);
   return trySteadyCarryArm(shoulder,wrist,pole,side,envelope,req.allowVisualOverlap)??target;
 };
 if(req.steadyBend&&envelope&&req.mode==='carry'&&!req.sourceContinuity){
   const target=req.cohesiveCarry?wrist:desired;
   const stable=trySteadyCarryArm(shoulder,target,req.steadyBend,side,
     envelope,req.allowVisualOverlap,scratch.arms[armIndex]);
   if(stable)return {solution:retainContinuity(stable),dynamic:null,used:'authored'};
   // Retain the authored bend as the reference even if a collision forces
   // a correction. Fit the attainable wrist, not the impossible raw grip.
   // Move only as far along the elbow arc as the existing clearance gate
   // requires. This avoids a full elbow-family jump at the validity edge.
   if(req.cohesiveCarry){
     const reference=solveTwoBone(shoulder,wrist,10,10,req.steadyBend,ARM_LIMITS);
     const candidate=solveV3DynamicArm({shoulder,wrist,side,mode:'carry',envelope,
       preferredPole:req.steadyBend,referenceBend:reference.bendPlane,
       continuityBias:8,allowVisualOverlap:req.allowVisualOverlap});
     if(candidate.solution){
       let lo=0,hi=1,best=candidate.solution;
       for(let i=0;i<7;i++){
         const mid=(lo+hi)*.5;
         const pole=continuousElbowPole(shoulder,wrist,reference.joint,candidate.solution.joint,side,mid);
         const tested=trySteadyCarryArm(shoulder,wrist,pole,side,envelope,req.allowVisualOverlap);
         if(tested){best=tested;hi=mid;}else lo=mid;
       }
       return {solution:retainContinuity(best),dynamic:candidate,used:'authored'};
     }
   }
   // Scratch was used by the validation probe; restore the original fallback.
   solved=solveTwoBone(shoulder,wrist,10,10,preferredPole,ARM_LIMITS,
     previousBend,scratch.arms[armIndex]);
 }
 let dynamicAccepted=false;
 if(req.sourceContinuity&&envelope&&solved.reached){
   dynamicAccepted=evaluateSleeveArmorContact(shoulder,
     solved.joint,solved.effector,envelope).valid;
 }
 if(dynamicAccepted)
   return finish(solved,null,'authored');
 let dynamic:DynamicArmFit|null=null;
 if(envelope&&!req.neutral&&!req.down&&!req.surrender&&!req.firing){
   dynamic=solveV3DynamicArm({
     shoulder,wrist:req.cohesiveCarry?wrist:desired,side,mode:req.mode,
     envelope,preferredPole,
     // During interruption, prefer the existing visible elbow among
     // equally valid OBB candidates; never infer a new random pole.
     referenceBend:req.sourceContinuity||req.liveContinuity?
       req.previousBend:undefined,
     continuityBias:req.liveContinuity?2.1:0,
     outboardFiring:req.outboardFiring,
     allowVisualOverlap:req.allowVisualOverlap
   });
   if(dynamic.solution)
     return finish(retainContinuity(dynamic.solution),dynamic,'dynamic');
 }
 if(!req.neutral&&!req.down&&!req.surrender){
   const score=(candidate:LimbSolution)=>armorArmIntrusion(
     shoulder,candidate.joint,candidate.effector,req.legacyFront)+
     (intersectsTorso(candidate.joint,.25)?2.5:0)+
     (req.mode==='carry'||req.mode==='aim'?
       anatomicalElbowCost(shoulder,candidate.joint,candidate.effector,
         side,req.outboardFiring):0);
   let bestScore=score(solved);
   if(bestScore>.04){
     const pole0=req.curatedSupport&&req.familyLow?
       lowReadyElbowPole(shoulder,req.familyLow,1):
       armorElbowPole(shoulder,side,0);
     const retry=solveTwoBone(shoulder,wrist,10,10,
       new THREE.Vector3(pole0.x,pole0.y,pole0.z),
       ARM_LIMITS,previousBend,scratch.armRetry[armIndex]);
     const retryScore=score(retry);
     if(retryScore+.015<bestScore){solved=retry;bestScore=retryScore;}
     const pole1=armorElbowPole(shoulder,side,1);
     const alternate=solveTwoBone(shoulder,wrist,10,10,
       new THREE.Vector3(pole1.x,pole1.y,pole1.z),
       ARM_LIMITS,previousBend,scratch.armFallback[armIndex]);
     const alternateScore=score(alternate);
     if(alternateScore+.015<bestScore){
       solved=alternate;bestScore=alternateScore;
     }
     return finish(solved,dynamic,'legacy');
   }
 }
 return finish(solved,dynamic,'generic');
}

/** Keep the wrist fixed on its owner while changing elbow planes.
 * If the gradual route would add hard clipping, use the valid solve. */
export function stabilizeHeldElbow(shoulder:THREE.Vector3,target:LimbSolution,
 previousBend:THREE.Vector3,side:-1|1,dt:number,armorFront:number,
 envelope?:PoseClearanceEnvelope,carryCorridor:boolean|'compact'=false):LimbSolution{
 if(dt<=0)return target;
 const from=solveTwoBone(shoulder,target.effector,10,10,previousBend,ARM_LIMITS);
 const angle=from.bendPlane.angleTo(target.bendPlane);
 const weight=Math.min(1,8*dt/Math.max(1e-6,angle));
 if(weight>=1)return target;
 const intrusion=(limb:LimbSolution)=>armorArmIntrusion(shoulder,limb.joint,limb.effector,armorFront)+
   (intersectsTorso(limb.joint,.25)?2.5:0);
 const hardDepth=(limb:LimbSolution)=>envelope?
   evaluateSleeveArmorContact(shoulder,limb.joint,limb.effector,envelope).contacts
    .reduce((depth,c)=>c.material==='rigid'?Math.max(depth,c.upperExcess,c.lowerExcess):depth,0):0;
 // The proxy's soft margin is a preference, not a hard wall. A small
 // difference here must not telegraph an elbow-family switch.
 const maxIntrusion=intrusion(target)+.75;
 const maxHardDepth=hardDepth(target)+.015;
 // Check both arcs on the same elbow circle. The outgoing pole
 // sometimes meets armor on the direct route while the opposite side
 // is clear. Prefer the smallest safe move that also improves alignment.
 const axis=target.effector.clone().sub(shoulder).normalize();
 const signedAngle=Math.atan2(axis.dot(from.bendPlane.clone().cross(target.bendPlane)),
   from.bendPlane.dot(target.bendPlane));
 const direction=Math.sign(signedAngle)||side;
 const clear=(candidate:LimbSolution)=>candidate.reached&&
   (!carryCorridor||(carryCorridor==='compact'?compactElbowViolation:carryElbowViolation)(shoulder,candidate.joint,side)<.001)&&
   intrusion(candidate)<=maxIntrusion&&hardDepth(candidate)<=maxHardDepth&&
   (!intersectsTorso(candidate.joint,.25)||intersectsTorso(target.joint,.25));
 // If the currently shown branch still fits the hand, do not jump to
 // an alternate elbow across a blocked arc. Expanded searches below are
 // only for a genuinely obstructed outgoing arm.
 const canHold=carryCorridor==='compact'&&clear(from);
 const advances=canHold?[weight]:[weight,weight+(1-weight)*.18,weight+(1-weight)*.36,
   weight+(1-weight)*.54,weight+(1-weight)*.72,weight+(1-weight)*.90];
 for(const advance of advances){
   const turn=angle*advance;
   for(const sideOfArc of [direction,-direction]){
     const guide=from.bendPlane.clone().applyAxisAngle(axis,turn*sideOfArc);
     const candidate=solveTwoBone(shoulder,target.effector,10,10,guide,ARM_LIMITS);
     if(clear(candidate)&&(!canHold||candidate.bendPlane.angleTo(target.bendPlane)<angle))
       return candidate;
   }
 }
 return canHold?from:target;
}

/** Smooth a bend direction ON the 10+10 arm's shoulder-to-wrist circle.
 * An elbow coordinate is only a POLE HINT, never a rendered joint. The
 * two-bone solver below still owns exact bone lengths and wrist contact.
 * For opposite elbow hemispheres, prefer a downward/outboard sweep to
 * winding through the torso or passing through a straight-arm singularity.
 * Pure and time-sampled: no dependence on previous rendered frames.
 */
export function continuousElbowPole(shoulder:THREE.Vector3,
 wrist:THREE.Vector3,fromJoint:THREE.Vector3,toJoint:THREE.Vector3,
 side:-1|1,alpha:number):THREE.Vector3{
 const axis=wrist.clone().sub(shoulder).normalize();
 if(axis.lengthSq()<1e-8)axis.set(1,0,0);
 const flatten=(joint:THREE.Vector3)=>{
   const v=joint.clone().sub(shoulder);
   v.addScaledVector(axis,-v.dot(axis));
   if(v.lengthSq()<1e-8){
     v.set(0,-1,side);
     v.addScaledVector(axis,-v.dot(axis));
   }
   return v.normalize();
 };
 const from=flatten(fromJoint),to=flatten(toJoint);
 const cross=new THREE.Vector3().crossVectors(from,to);
 let angle=Math.atan2(axis.dot(cross),from.dot(to));
 const alternate=angle>=0?angle-2*Math.PI:angle+2*Math.PI;
 if(Math.abs(angle)>Math.PI*.75){
   const score=(a:number)=>{
     const mid=from.clone().applyAxisAngle(axis,a*.5);
     return -mid.y+side*mid.z*.8;
   };
   if(score(alternate)>score(angle)+.0001)angle=alternate;
 }
 return from.applyAxisAngle(axis,angle*Math.max(0,Math.min(1,alpha)));
}

/** SR9 retention is a hand-target producer, not an independent IK solver.
 * Carry source pole rotates continuously toward the free-arm anatomy.
 * Reuse the continuous fitted sleeve strategy, not the discrete armed
 * candidate ranking that would select a forward combat elbow at rest. */
export function solveUnifiedRetentionArm(req:Readonly<{
 shoulder:THREE.Vector3;desired:THREE.Vector3;sourcePole:THREE.Vector3;
 release:number;side:-1|1;envelope:PoseClearanceEnvelope;
 outboardStow?:boolean;
 oneHandHold?:boolean;poseWeight?:number;
 scratch:OperatorPoseScratch;armIndex:0|1;
}>):FallbackArmResult{
 const {shoulder,desired,sourcePole,side,envelope,scratch,armIndex}=req;
 const delta=desired.clone().sub(shoulder);
 const reach=delta.length();
 const wrist=reach>19.92?shoulder.clone().addScaledVector(delta,19.92/reach):desired;
 const release=Math.max(0,Math.min(1,req.release));
 const rest=req.oneHandHold?new THREE.Vector3(-3.2,-7.0,side*1.6):
  req.outboardStow?new THREE.Vector3(-2.2,-5.8,side*2.5):neutralMannequinElbowPole(side);
 const blend=req.oneHandHold?Math.max(release,Math.max(0,Math.min(1,req.poseWeight??1))):release;
 // Once free, do not derive a pole from the animated armed solution.
 // This also removes the near-antipodal source-angle ambiguity at rest.
 const pole=blend>=1?rest.clone():continuousElbowPole(shoulder,wrist,
  shoulder.clone().add(sourcePole),shoulder.clone().add(rest),side,blend);
 // Near full extension, the downward pole becomes degenerate. A
 // deterministic rear/outboard reference keeps the bend on the right side.
 return solveUnifiedFallbackArm({
  shoulder,wrist,desired,preferredPole:pole,previousBend:rest,side,
  neutral:false,down:false,surrender:false,firing:false,
  sourceContinuity:true,transitionPhase:release*.5,
  envelope,mode:'interaction',allowVisualOverlap:true,
  curatedSupport:false,familyLow:null,legacyFront:envelope.front,
  scratch,armIndex
 });
}

/** Rotate the pole out around the plate and then back as the grip drops.
 * Keep the wrist socket and both segment lengths fixed throughout. */
export function solveSteepLowArm(shoulder:THREE.Vector3,wrist:THREE.Vector3,
 depth:number,previous:THREE.Vector3,dt:number,front:number,envelope:PoseClearanceEnvelope){
 const angle=THREE.MathUtils.degToRad(108+24*Math.min(1,depth*5)+36*depth);
 const pole=new THREE.Vector3(Math.cos(angle),0,Math.sin(angle));
 const target=solveTwoBone(shoulder,wrist,10,10,pole,ARM_LIMITS);
 const valid=(arm:LimbSolution)=>evaluateArmConstraint({shoulder,arm,side:1,
   envelope,mode:'carry',steepLow:true,allowVisualOverlap:true}).valid;
 if(!valid(target))return null;
 const smooth=stabilizeHeldElbow(shoulder,target,previous,1,dt,front,envelope);
 return smooth===target||valid(smooth)?smooth:target;
}

export function solveCarryFrame(fit:WeaponFit,shoulders:[THREE.Vector3,THREE.Vector3],
 armorFront:number,weapon:WeaponId,configuration?:WeaponConfiguration){
 const tilt=fit.rotation.z;
 const low=liveReadyCarryPose('low',weapon,configuration);
 const high=liveReadyCarryPose('high',weapon,configuration);
 const short=liveShortStockPose(weapon,configuration);
 const unit=(v:number)=>Math.max(0,Math.min(1,v));
 const tuck=unit((4-fit.stock.x)/10);
 const over=unit((fit.stock.y-2)/6);
 const pose=tilt>0?high:low;
 const amount=unit(tilt/((pose.weaponRotation[2]||1)*Math.PI/180));
 const arm=(i:0|1)=>{
  const shoulder=shoulders[i],side=i===0?-1:1;
  const key=i===0?'supportElbow':'firingElbow';
  const guide=new THREE.Vector3(4,-4,side*9)
   .lerp(new THREE.Vector3(...pose.targets[key]),amount)
   .lerp(new THREE.Vector3(...short.targets[key]).lerp(new THREE.Vector3(...high.targets[key]),over),tuck);
  const pole=guide.sub(shoulder);
  if(i===1){
   const deep=unit((-tilt+low.weaponRotation[2]*Math.PI/180)/(.001+1.4+low.weaponRotation[2]*Math.PI/180));
   if(deep>0)pole.normalize().lerp(new THREE.Vector3(-1,0,.3),deep);
  }
  const wrist=i===0?fit.support:fit.primary;
  const initial=solveTwoBone(shoulder,wrist,10,10,pole,ARM_LIMITS);
  // A compressed elbow can bend backward without intersecting the torso.
  // Use the compact anatomical corridor, not torso overlap alone.
  if(fit.handling!=='short'&&!intersectsTorso(initial.joint,.1))return initial;
  return constrainCarryElbow(shoulder,wrist,initial,side,armorFront,i===1,true,true);
 };
 const arms:[LimbSolution,LimbSolution]=[arm(0),arm(1)];
 return arms.every(a=>a.reached)?arms:undefined;
}
