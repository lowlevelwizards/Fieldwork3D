/** Production distance-driven procedural gait. The same fixed-step contacts
 * are used by live recording, replay and the gait lab.
 * This controller never moves the motor; unreachable paths produce a
 * diagnostic request instead of silently stalling a planted shoe. */
import {createFootstepScheduler,safePlantPoint,classifyPlant,type FootstepScheduler,
  type FootstepInput,type FootTarget} from './breach-footsteps.ts';
import {horizontalLegReach,LEG_HIP_SIDE}
  from './breach-leg-geometry.ts';
import {classifyLocomotion,sideOffset} from './breach-locomotion.ts';
import {decideHybridStep,hybridStepThreshold} from './breach-hybrid-step-planner.ts';
import {advanceHybridContact,beginHybridContact,hybridFootTarget,needsBriskCorrectiveTransfer} from './breach-hybrid-contact.ts';
import {hybridLanding} from './breach-hybrid-landing.ts';
import {rigYawToHeading,angleDifference} from './breach-foot-yaw.ts';
import {supportedPivotYaw} from './breach-directional-gait.ts';
import {supportReach} from './breach-support-zone.ts';

type Pt={x:number;y:number};
const clone=(p:Pt)=>({x:p.x,y:p.y});
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const lateral=(p:Pt,yaw:number,side:number,width:number):Pt=>({
  x:p.x-Math.sin(yaw)*side*width,
  y:p.y+Math.cos(yaw)*side*width
});
export type DistanceGaitState=FootstepScheduler&{
  accumulated:number;lastFacing:number;starvations:number;
  reachViolations:number;stepsTaken:number;lastStanceWidth:number;
  lastTravelAt:number;shuffleLead:number;shuffleNext:'lead'|'follow';
  rejected?:{at:number;x:number;y:number;yaw:number;pelvis:number;index:0|1;mode:string;speed:number;travelYaw:number;clearanceRevision?:number};
};
export function createDistanceGait():DistanceGaitState{
  return Object.assign(createFootstepScheduler(),{
    accumulated:0,lastFacing:0,starvations:0,reachViolations:0,
    stepsTaken:0,lastStanceWidth:5.6,lastTravelAt:-100,shuffleLead:1,
    shuffleNext:'lead' as const});
}
export function cloneDistanceGait(s:DistanceGaitState):DistanceGaitState{
  return {...s,lastPosition:clone(s.lastPosition),
    feet:s.feet.map(f=>({...f,plantedAt:clone(f.plantedAt),
      swingFrom:clone(f.swingFrom),swingTo:clone(f.swingTo)})) as
      DistanceGaitState['feet']};
}
export function advanceDistanceGait(s:DistanceGaitState,input:FootstepInput):
  [FootTarget,FootTarget]{
  const facing=input.facingYaw??rigYawToHeading(input.rootYaw);
  const width=input.gait==='squeeze'?2.6:
    input.posture==='crouch'?6.2:5.6;
  if(!s.initialized||input.time<s.lastTime-1e-4||
      input.time-s.lastTime>1.2){
    s.initialized=true;s.accumulated=0;s.lastTime=input.time;
    s.lastPosition=clone(input.position);s.lastFacing=facing;
    s.pelvisYaw=input.rootYaw;s.mode='idle';
    s.lastStepAt=-100;s.lastTravelAt=-100;s.lastStepFoot=1;s.resets++;
    s.lastStanceWidth=width;s.shuffleLead=1;s.shuffleNext='lead';s.rejected=undefined;
    s.feet.forEach((f,i)=>{
      const preferred=lateral(input.position,facing,i===0?-1:1,width);
      const p=input.footAllowed&&!input.footAllowed(preferred)?safePlantPoint(input,i):preferred;
      f.plantedAt=clone(p);f.swingFrom=clone(p);f.swingTo=clone(p);
      f.phase='planted';f.contact=true;f.phaseStart=input.time;
      f.phaseDuration=0;f.lastTouchdown=input.time;
      f.worldYaw=input.rootYaw;f.fromYaw=input.rootYaw;
      f.targetYaw=input.rootYaw;
    });
  }
  const dt=clamp(input.time-s.lastTime,0,.08);
  const displacement=distance(input.position,s.lastPosition);
  const travelled=dt>0&&displacement>.015?displacement:0;
  const turning=Math.abs(Math.atan2(
    Math.sin(facing-s.lastFacing),Math.cos(facing-s.lastFacing)));
  const interval=hybridStepThreshold(input);
  s.lastStanceWidth=width;
  const starting=travelled>0&&input.time-s.lastTravelAt>.16;
  const startingTransfer=travelled>0&&input.speed<13&&(starting||s.lastStepAt<0)&&
    input.startTransferAllowed!==false&&input.posture==='stand'&&input.injury<2&&
    !input.blocked&&(input.gait===undefined||input.gait==='walk');
  if(travelled>0)s.lastTravelAt=input.time;
  if(startingTransfer)input={...input,startingTransfer:true};
  const previousMode=s.mode;
  s.mode=classifyLocomotion(travelled/Math.max(dt,1/60),
    facing,input.travelYaw,turning/Math.max(dt,1/60),s.mode);
  if(s.mode!==previousMode){
    s.shuffleLead=s.mode==='strafe-left'?0:1;
    s.shuffleNext='lead';
  }
  const distanceStep=travelled+(travelled<.04?turning*8.5:0);
  s.accumulated=Math.min(interval*1.35,s.accumulated+distanceStep);
  if(travelled===0&&turning<.002)s.accumulated=Math.max(0,s.accumulated-dt*interval*2);
  // Select launch timing before support forecast and landing; no retiming
  // of an already committed step. Include the first brisk lateral corner
  // tick before the supported pelvis has accumulated a large yaw lag.
  if(needsBriskCorrectiveTransfer(input,s.mode,s.pelvisYaw,turning,travelled>0)){
    input={...input,correctiveTransfer:true};
  }
  // Advance each physical contact phase exactly once on the fixed timeline.
  for(const foot of s.feet)advanceHybridContact(foot,input.time);
  const centerHip=(footIndex:number,at:Pt)=>lateral(at,facing,
    footIndex===0?-1:1,LEG_HIP_SIDE);
  input.diagnostic?.({kind:'support',time:input.time,mode:s.mode,pelvisYaw:s.pelvisYaw,
    motorYaw:input.rootYaw,reach:supportReach(s.feet,input,s.pelvisYaw),phases:s.feet.map(f=>f.phase)});
  const request=decideHybridStep(s,input,travelled,turning);
  const rejected=s.rejected;
  const retryWait=!!request&&!!rejected&&request.index===rejected.index&&s.mode===rejected.mode&&
    input.clearanceRevision===rejected.clearanceRevision&&input.time-rejected.at<.12&&Math.hypot(input.position.x-rejected.x,input.position.y-rejected.y)<.25&&
    Math.abs(angleDifference(rejected.yaw,input.rootYaw))<.02&&Math.abs(angleDifference(rejected.pelvis,s.pelvisYaw))<.02&&
    Math.abs(input.speed-rejected.speed)<1&&Math.abs(angleDifference(rejected.travelYaw,input.travelYaw))<.03;
  if(retryWait)input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'retry-wait'});
  if(request&&!retryWait){
    input.diagnostic?.({kind:'request',time:input.time,mode:s.mode,index:request.index,
      reason:request.reason,accumulated:s.accumulated,threshold:request.threshold});
    s.accumulated=Math.max(0,s.accumulated-request.threshold);
    let index=request.index;
    let foot=s.feet[index];
    const mode=request.reason==='turn'?'pivot':s.mode;
    // When movement resumes mid-pivot, the pelvis may still face across
    // the travel path even though the motor is already backpedaling. Start
    // this corrective turn on the brisk transfer timing so the opposite
    // planted boot can release before the moving root exceeds reach.
    const movingWatchPivot=request.reason==='turn'&&input.watchTravel&&
      s.mode==='backward'&&input.speed>24&&
      Math.abs(angleDifference(s.pelvisYaw,input.rootYaw))>1;
    const stepInput=(request.reason==='turn'&&!travelled&&input.stationaryTurn||
      movingWatchPivot||
      input.startingTransfer||request.reason==='settle'&&input.remainingTravel!==undefined)&&
      input.gait==='walk'&&input.posture==='stand'&&input.injury<2?
      {...input,correctiveTransfer:true}:input;
    let landing=hybridLanding(stepInput,index,s.feet[1-index],foot,mode,s.pelvisYaw);
    let recovered=false;
    // A leaf or traversal can cut the old contact off from every legal
    // swing. Only reclaim an already unreachable, stationary anchor.
    // Start the recorded swing at the same local plant used by playback
    // for a lost contact. Never move the supporting or airborne boot.
    if(!landing.valid&&input.footSwingAllowed&&foot.phase==='planted'&&
       classifyPlant(input.position,foot.plantedAt)!=='valid'){
      const local=safePlantPoint(input,index);
      if(input.footSwingAllowed(local,local,input.rootYaw,input.rootYaw)){
        const retry=hybridLanding(stepInput,index,s.feet[1-index],
          {...foot,plantedAt:local,worldYaw:input.rootYaw},mode,s.pelvisYaw);
        if(retry.valid){
          foot.plantedAt=local;foot.worldYaw=input.rootYaw;landing=retry;recovered=true;
        }
      }
    }
    // An obstructed corrective step must not starve the opposite boot.
    // A committed airborne step is still never cancelled or rescheduled.
    const noProgress=!recovered&&request.reason==='settle'&&distance(landing.position,foot.plantedAt)<.5&&
      Math.abs(angleDifference(foot.worldYaw,landing.targetYaw))<.05;
    if(noProgress)landing.valid=false;
    if(!landing.valid){
      const alternate=(1-index) as 0|1;
      const other=hybridLanding(stepInput,alternate,foot,s.feet[alternate],mode,s.pelvisYaw);
      if(other.valid&&(distance(other.position,s.feet[alternate].plantedAt)>.5||
        Math.abs(angleDifference(s.feet[alternate].worldYaw,other.targetYaw))>.05)){
        index=alternate;foot=s.feet[index];landing=other;
      }
    }
    if(!landing.valid){
      // No phantom touchdown. Re-evaluate when support/motor input changes
      // or after a short bounded interval (moving doors/cover can change).
      s.rejected={at:input.time,x:input.position.x,y:input.position.y,yaw:input.rootYaw,pelvis:s.pelvisYaw,index:request.index,mode:s.mode,speed:input.speed,travelYaw:input.travelYaw,clearanceRevision:input.clearanceRevision};
      s.starvations++;s.accumulated=Math.min(interval,s.accumulated+request.threshold);
    }else{
    s.rejected=undefined;
    const target=landing.position;
    foot.swingFrom=clone(foot.plantedAt);foot.swingTo=clone(target);
    foot.fromYaw=foot.worldYaw;
    foot.targetYaw=landing.targetYaw;
    beginHybridContact(foot,stepInput);
    // A delayed transfer leaving a squeeze can start with the boot
    // already stretched. Release weight promptly before the next stride.
    if(input.watchTravel&&input.gait==='walk'&&input.speed>0){
      if(distance(input.position,foot.plantedAt)>horizontalLegReach()+2)
        foot.phaseDuration=Math.min(foot.phaseDuration,.012);
      const other=s.feet[1-index].plantedAt;
      const horizon=foot.phaseDuration+foot.swingDuration;
      const projected={x:input.position.x+Math.cos(input.travelYaw)*input.speed*horizon,
        y:input.position.y+Math.sin(input.travelYaw)*input.speed*horizon};
      if(distance(other,projected)>horizontalLegReach()+LEG_HIP_SIDE){
        foot.phaseDuration=Math.min(foot.phaseDuration,.012);
        foot.swingDuration=Math.min(foot.swingDuration,.118);
      }
    }
    foot.lastTouchdown=-100;
    foot.reason=request.reason;
    s.lastStepFoot=index;s.lastStepAt=input.time;s.stepsTaken++;
    if(s.mode==='strafe-left'||s.mode==='strafe-right')
      s.shuffleNext=index===s.shuffleLead?'follow':'lead';
    }
    input.diagnostic?.({kind:'result',time:input.time,mode,index,reason:request.reason,
      valid:landing.valid,starvations:s.starvations,steps:s.stepsTaken,
      phases:s.feet.map(f=>f.phase),pelvisYaw:s.pelvisYaw,motorYaw:input.rootYaw});
  }
  const result=s.feet.map((f,i)=>{
    const hip=centerHip(i,input.position);
    if(f.contact&&distance(hip,f.plantedAt)>horizontalLegReach()+.5)
      s.reachViolations++;
    return hybridFootTarget(f,input);
  }) as [FootTarget,FootTarget];
  // Foot contact planning never alters the authoritative motor.
  s.lastPosition=clone(input.position);s.lastTime=input.time;
  s.lastFacing=facing;s.lastYaw=input.rootYaw;
  // A2.3: stationary turns cannot swivel the hips through two unmoving
  // planted boots. Use their real, fixed-step corrective replant yaws.
  const supportedYaw=(i:0|1)=>{
    const planted=s.feet[i].worldYaw;
    return result[i].contact?planted:
      planted+clamp(angleDifference(planted,result[i].worldYaw),-.30,.30);
  };
  const nextYaw=supportedPivotYaw(s.pelvisYaw,input.rootYaw,
    // Follow the actual swing continuously instead of waiting for a
    // full yaw increment at touchdown. Planted boots retain their yaw.
    supportedYaw(0),supportedYaw(1),
    travelled<.04&&input.speed<6,input.turnSide);
  // Limit twist against the actual stance, including the moving boot.
  // Let the next swing open the stance instead of rotating both hips
  // through planted legs. Never edit a world contact to correct yaw.
  const left=result[0].position,right=result[1].position;
  if(sideOffset(left,right,-nextYaw)>=1.5)s.pelvisYaw=nextYaw;
  else{
    const stanceYaw=Math.atan2(right.x-left.x,right.y-left.y);
    const limit=Math.acos(Math.min(1,1.5/Math.max(1e-6,distance(left,right))));
    const aligned=stanceYaw+clamp(angleDifference(stanceYaw,nextYaw),-limit,limit);
    const rate=travelled<.04&&input.speed<6?.085:.115;
    s.pelvisYaw+=clamp(angleDifference(s.pelvisYaw,aligned),-rate,rate);
  }
  return result;
}
