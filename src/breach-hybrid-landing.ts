/** Forecast a landing relative to the pelvis at touchdown, not the
 * pelvis that existed when the shoe left the floor. Production planner. */
import type {FootstepInput,FootstepState} from './breach-footsteps.ts';
import {horizontalLegReach,fitLandingToHip,LEG_HIP_SIDE}
  from './breach-leg-geometry.ts';
import {hybridPhaseDurations} from './breach-hybrid-contact.ts';
import {plannedBootYaw,angleDifference,rigYawToHeading,BOOT_CORRECTIVE_MAX_STEP_YAW} from './breach-foot-yaw.ts';
import {classifyLocomotion,type LocomotionMode} from './breach-locomotion.ts';
import {directionalFootPlan} from './breach-directional-gait.ts';
import {bootOutlineClearance,BOOT_CLEARANCE}
  from './breach-gait-geometry.ts';
type Pt={x:number;y:number};
const lateral=(p:Pt,facing:number,amount:number):Pt=>({
 x:p.x-Math.sin(facing)*amount,y:p.y+Math.cos(facing)*amount
});
const dotSide=(a:Pt,b:Pt,f:number)=>
 -(b.x-a.x)*Math.sin(f)+(b.y-a.y)*Math.cos(f);
export type HybridLanding={position:Pt;valid:boolean;futurePelvis:Pt;
 futureHip:Pt;targetYaw:number;reason:'clear'|'blocked'};
export function hybridLanding(input:FootstepInput,index:number,
 other:FootstepState,stepFoot:FootstepState,
 mode:LocomotionMode=classifyLocomotion(input.speed,
  input.facingYaw??-input.rootYaw,input.travelYaw,input.turning),
 supportedYaw=input.rootYaw):HybridLanding{
 const motorFacing=input.facingYaw??-input.rootYaw;
 const lag=angleDifference(supportedYaw,input.rootYaw);
 // Landing is constrained in the support frame, not the motor's as-yet
 // unsupported heading. Forecast only one bounded orientation increment.
 const transitional=Math.abs(lag)>.35;
 const stationaryPivot=mode==='pivot'&&input.stationaryTurn&&input.speed<6&&input.gait==='walk'&&
   input.posture==='stand'&&input.injury<2;
 const goal=stationaryPivot?(input.pivotGoalYaw??input.rootYaw):input.rootYaw;
 const shortest=angleDifference(supportedYaw,goal);
 const pivotArc=input.turnSide&&Math.abs(shortest)>Math.PI-.22?
   input.turnSide*Math.abs(shortest):shortest;
 const placementYaw=supportedYaw+Math.max(-.64,Math.min(.64,pivotArc));
 const facing=stationaryPivot?rigYawToHeading(placementYaw):
   transitional?rigYawToHeading(supportedYaw+Math.max(-.35,Math.min(.35,lag))):motorFacing;
 const policy=directionalFootPlan(input,mode,index as 0|1,stepFoot.worldYaw);
 const d=hybridPhaseDurations(input);
 // Bounded motor-velocity projection for an airborne foot, never a
 // presentation-layer position correction.
 const horizon=d.unload+d.swing+d.landing*.5;
 const pace=input.startingTransfer?input.speed+Math.min(21,180*horizon*.5):input.speed;
 const expected=Math.min(pace*horizon*policy.travelProjection,
   horizontalLegReach()*.89,input.remainingTravel??Infinity);
 const project=(distance:number)=>{
   const corner=input.travelCorner;
   const before=Math.min(distance,corner?.distance??Infinity);
   const after=distance-before,yaw=corner?.yaw??input.travelYaw;
   return {x:input.position.x+Math.cos(input.travelYaw)*before+Math.cos(yaw)*after,
     y:input.position.y+Math.sin(input.travelYaw)*before+Math.sin(yaw)*after};
 };
 const future=project(expected);
 const sign=index===0?-1:1,width=input.gait==='squeeze'?2.6:
  input.posture==='crouch'?6.2:5.6;
 const futureHip=lateral(future,facing,sign*LEG_HIP_SIDE);
 // Leave reserve for the *next* support transfer at brisk corner speed.
 // Bounded by half nominal reach; existing candidate reach and swing
 // vetoes still decide whether the additional lead is feasible.
 const travelLead=(transitional||input.correctiveTransfer)&&input.speed>34&&input.gait!=='pie'&&input.gait!=='squeeze'&&input.injury<2?
   Math.max(policy.travelLead,Math.min(horizontalLegReach()*.48,input.speed*(d.unload+d.swing)*.75)):
   policy.travelLead;
 const launchLead=input.startingTransfer&&input.posture==='stand'&&input.injury<2?3.5:0;
 const boundedLead=Math.min(travelLead+launchLead,Math.max(0,(input.remainingTravel??Infinity)-expected));
 const projected=project(expected+boundedLead);
 const preferred=lateral(projected,stationaryPivot||transitional?facing:policy.landingFacing,
   sign*width+policy.sideBias);
 const otherSide=dotSide(future,other.plantedAt,facing);
 const wanted=dotSide(future,preferred,facing);
 // Keep an ordinary lateral shuffle wider than the boot itself.
 // Squeeze travel may use longitudinal staggering, but never overlap.
 const separation=input.gait==='squeeze'?2.0:3.5;
 const fittedSide=sign<0?Math.min(wanted,otherSide-separation):
   Math.max(wanted,otherSide+separation);
 const lateralCorrection=fittedSide-wanted;
 const spaced={x:preferred.x-Math.sin(facing)*lateralCorrection,
   y:preferred.y+Math.cos(facing)*lateralCorrection};
 const limited=fitLandingToHip(spaced,input.position,horizontalLegReach()+LEG_HIP_SIDE+1.25);
 const fitted=fitLandingToHip(limited,futureHip,horizontalLegReach()-.7);
 // Try anatomically reachable solutions outward from the opposite shoe
 // before contracting the stride. Never alter an already planted anchor.
 // A doorway can reject both the leading stride and its contractions.
 // Try a short step onto the correct side of the support boot, with the
 // very same reach/outline/swept-clearance checks as a regular landing.
 const square=fitLandingToHip(lateral(future,facing,
   sign<0?Math.min(-width,otherSide-separation):Math.max(width,otherSide+separation)),
   futureHip,horizontalLegReach()-.7);
 const initialClearance=bootOutlineClearance({position:stepFoot.plantedAt,worldYaw:stepFoot.worldYaw},
   {position:other.plantedAt,worldYaw:other.worldYaw});
 // Both feet must take the same route around a reversal. A boot still
 // trailing the pelvis can otherwise take the opposite arc across ±pi.
 const turnTarget=stationaryPivot?supportedYaw+Math.max(-1.45,Math.min(1.45,pivotArc)):
   transitional?supportedYaw+Math.max(-1.15,Math.min(1.15,lag)):input.rootYaw;
 const standardYaw=plannedBootYaw(stepFoot.worldYaw,turnTarget,undefined,input.turnSide);
 // Test a purposeful larger stationary replant first, then the normal
 // conservative increment if the physical candidate cannot accommodate it.
 let targetYaw=mode==='pivot'&&input.speed<6&&input.gait!=='squeeze'&&input.gait!=='pie'&&input.injury<2?
   plannedBootYaw(stepFoot.worldYaw,turnTarget,stationaryPivot?1.1:BOOT_CORRECTIVE_MAX_STEP_YAW,input.turnSide):standardYaw;
 const clearSwing=(p:Pt)=>{
   let prior=initialClearance;
   for(const t of [.2,.4,.6,.8,1]){
     const k=t*t*(3-2*t);
     const pos={x:stepFoot.plantedAt.x+(p.x-stepFoot.plantedAt.x)*k,
       y:stepFoot.plantedAt.y+(p.y-stepFoot.plantedAt.y)*k};
     const swingYaw=stepFoot.worldYaw+Math.atan2(
       Math.sin(targetYaw-stepFoot.worldYaw),
       Math.cos(targetYaw-stepFoot.worldYaw))*k;
     const boots=index===0?
       [{position:pos,worldYaw:swingYaw},
        {position:other.plantedAt,worldYaw:other.worldYaw}]:
       [{position:other.plantedAt,worldYaw:other.worldYaw},
        {position:pos,worldYaw:swingYaw}];
     const clearance=bootOutlineClearance(boots[0],boots[1]);
     // A narrowed initial stance can begin in contact. The foot may leave
     // that overlap only monotonically; a new overlap is never allowed.
     if(clearance<BOOT_CLEARANCE&&!(prior<BOOT_CLEARANCE&&clearance>prior+.001))return false;
     prior=clearance;
   }
   return true;
 };
 // First-veto evidence preserves the original short-circuit order and
 // never calls clearance or swing checks twice.
 const candidateVeto=(p:Pt)=>{
   if(input.footAllowed&&!input.footAllowed(p))return 'geometry';
   if(!(Math.hypot(p.x-futureHip.x,p.y-futureHip.y)<horizontalLegReach()-.25))return 'reach';
   if(!(sign<0?dotSide(future,p,facing)<=otherSide-separation+.25:
       dotSide(future,p,facing)>=otherSide+separation-.25))return 'side';
   if(!(bootOutlineClearance({position:p,worldYaw:targetYaw},
       {position:other.plantedAt,worldYaw:other.worldYaw})>=BOOT_CLEARANCE))return 'outline';
   if(!clearSwing(p))return 'swing';
   if(input.footSwingAllowed&&!input.footSwingAllowed(stepFoot.plantedAt,p,stepFoot.worldYaw,targetYaw))return 'environment-sweep';
   return 'accepted';
 };
 const accepts=(p:Pt)=>{
   const veto=candidateVeto(p);
   input.diagnostic?.({kind:'candidate',time:input.time,index,mode,position:{...p},veto});
   return veto==='accepted';
 };
 // Most ordinary steps accept the first trial. Construct alternatives
 // only after a veto, keeping the existing ranking and clearance tests.
 const search=()=>{
   if(accepts(fitted))return fitted;
   const c=Math.cos(facing),s=Math.sin(facing);
   for(const offset of [1.2,2.4,3.6,4.8,6]){
     const p={x:fitted.x-s*sign*offset,y:fitted.y+c*sign*offset};
     if(accepts(p))return p;
   }
   for(const distance of [3.5,5,6.5,8.5,10])for(const direction of [-1,1]){
     const p={x:fitted.x+c*distance*direction,y:fitted.y+s*distance*direction};
     if(accepts(p))return p;
   }
   for(const t of [.85,.7,.55,.4]){
     const p={x:stepFoot.plantedAt.x+(fitted.x-stepFoot.plantedAt.x)*t,
       y:stepFoot.plantedAt.y+(fitted.y-stepFoot.plantedAt.y)*t};
     if(accepts(p))return p;
   }
   if((input.watchTravel||input.gait==='squeeze'||input.correctiveTransfer)&&accepts(square))return square;
 };
 // Let the trailing boot catch up during a moving WATCH reversal.
 // The same swept outline and support tests must accept the larger turn.
 if(input.watchTravel&&Math.abs(lag)>.55&&input.gait==='walk'&&
    input.posture==='stand'&&input.injury<2&&input.speed>=6)
   targetYaw=plannedBootYaw(stepFoot.worldYaw,turnTarget,.95,input.turnSide);
 let found=search();
 if(!found&&targetYaw!==standardYaw){targetYaw=standardYaw;found=search();}
 // Along a wall, extending farther out or shortening toward the old
 // ankle can leave every trial on the blocked side. Step closer to the
 // centerline with longitudinal stagger, retaining all physical vetoes.
 if(!found&&input.footSwingAllowed){
   const compact:Pt[]=[];
   for(const offset of [3.5,2,0]){
     const center=lateral(future,facing,sign*offset);
     for(const ahead of [0,4,-4,8,-8])
       compact.push({x:center.x+Math.cos(facing)*ahead,y:center.y+Math.sin(facing)*ahead});
   }
   found=compact.find(accepts);
   if(!found&&targetYaw!==stepFoot.worldYaw){
     targetYaw=stepFoot.worldYaw;
     found=compact.find(accepts);
   }
 }
 return {position:found??fitted,valid:!!found,
   futurePelvis:future,futureHip,targetYaw,reason:found?'clear':'blocked'};
}
