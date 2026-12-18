/** Deliberate stepping is a support decision, not a frame-time oscillator.
 * Fixed-step hybrid planner used by live recording and the Lab.
 */
import type {FootstepInput,FootstepState} from './breach-footsteps.ts';
import {horizontalLegReach,LEG_HIP_SIDE} from './breach-leg-geometry.ts';
import {supportZone,supportReach} from './breach-support-zone.ts';
import {sideOffset} from './breach-locomotion.ts';
import {angleDifference,BOOT_REPLANT_ERROR,rigYawToHeading}
  from './breach-foot-yaw.ts';
type Pt={x:number;y:number};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
export type HybridStepRequest={index:0|1;reason:'locomotion'|'turn'|'settle';threshold:number};
export type HybridPlanningState={
 feet:readonly [FootstepState,FootstepState];lastStepFoot:number;
 lastStepAt:number;accumulated:number;lastFacing:number;
 mode:string;shuffleLead:number;shuffleNext:'lead'|'follow';
 /** Supported pelvis (rig yaw), optional for standalone policy callers. */
 pelvisYaw?:number;
};
export function hybridStepThreshold(input:FootstepInput){
 const run=input.gait==='run',pie=input.gait==='pie',
   squeeze=input.gait==='squeeze',wound=input.injury>=2;
 const direction=Math.cos(input.travelYaw-(input.facingYaw??-input.rootYaw));
 const lateral=Math.abs(direction)<.65;
 const reverse=direction<-.65;
 // A full stride is deliberate; minor correction steps use a separate
 // need based on support reach, not a constant 3-unit scurry.
 const base=run?13.2:pie?6:squeeze?4.6:
   input.posture==='crouch'?7.7:wound?8.2:lateral?9.2:reverse?9.0:11.2;
 return base;
}
export function decideHybridStep(
 s:HybridPlanningState,input:FootstepInput,travelled:number,
 turnDelta:number):HybridStepRequest|null{
 if(input.down){input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'down'});return null;}
 const busy=s.feet.some(f=>f.phase==='swinging'||f.phase==='unloading');
 if(busy){input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'busy'});return null;} // never cancel a foot midair
 const threshold=hybridStepThreshold(input);
 const moving=travelled>.015;
 const pivot=!moving&&turnDelta>.012;
 const supported=s.pelvisYaw??input.rootYaw;
 const transitional=moving&&Math.abs(angleDifference(supported,input.rootYaw))>.35;
 const gap=sideOffset(s.feet[0].plantedAt,s.feet[1].plantedAt,rigYawToHeading(supported));
 const narrowGap=gap<(input.gait==='squeeze'?1.75:3.1);
 const localSupport=narrowGap||input.watchTravel||input.gait==='squeeze'||input.correctiveTransfer;
 const envelope=localSupport?supportReach(s.feet,input,supported):undefined;
 const trailing=envelope&&envelope[1].margin<envelope[0].margin?1:0;
 const trailingNeedsTransfer=!!envelope&&moving&&envelope[trailing].margin<0&&
   envelope[trailing].margin<envelope[1-trailing].margin-2.2;
 const elapsed=input.time-s.lastStepAt;
 // Don't start a long swing on the wrong support boot after a change
 // of direction. A hip-relative fit can still leave the other ankle
 // outside the recorder's whole-body reach by the next transfer.
 if(input.cornerSupport&&moving&&!narrowGap&&input.gait==='walk'&&input.speed>24&&
    input.correctiveTransfer&&elapsed+1e-8>=.13){
   const advance=Math.min(input.speed*.25,input.remainingTravel??Infinity);
   const future={x:input.position.x+Math.cos(input.travelYaw)*advance,
     y:input.position.y+Math.sin(input.travelYaw)*advance};
   const gaps=s.feet.map(f=>Math.max(dist(f.plantedAt,input.position),dist(f.plantedAt,future)));
   const endangered=(gaps[1]>gaps[0]?1:0) as 0|1;
   if(gaps[endangered]>horizontalLegReach()+LEG_HIP_SIDE-.25&&
      gaps[1-endangered]<gaps[endangered]-2.2)
     return {index:endangered,reason:'locomotion',threshold};
 }
 const normalReady=elapsed>=
    (input.gait==='run'?.125:input.gait==='pie'?.22:input.gait==='squeeze'?.20:.18);
 // A completed brisk transfer may release a truly overextended trailing
 // support before ordinary cadence, never a prediction-only concern.
 // The busy guard still forbids launching while the opposite foot swings.
 const earlyEnvelope=!normalReady&&transitional&&input.correctiveTransfer&&
   elapsed+1e-8>=.15?supportReach(s.feet,input,supported):undefined;
 const endangered=earlyEnvelope&&earlyEnvelope[1].margin<earlyEnvelope[0].margin?1:0;
 const interval=input.watchTravel&&envelope&&envelope[trailing].current>horizontalLegReach()?.13:.15;
 const transferReady=trailingNeedsTransfer&&elapsed+1e-8>=interval&&(!transitional||input.watchTravel);
 const ready=normalReady||transferReady||!!(earlyEnvelope&&s.feet[endangered].phase==='planted'&&
   earlyEnvelope[endangered].current>horizontalLegReach()&&earlyEnvelope[endangered].margin<0);
 if(!ready){input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'cadence'});return null;}
 const side=s.mode==='strafe-left'||s.mode==='strafe-right';
 let next=(side?(s.shuffleNext==='lead'?
   s.shuffleLead:1-s.shuffleLead):1-s.lastStepFoot) as 0|1;
 // At rest or during a pivot, correct the more misaligned shoe first.
 // Do not force a previously selected lead to repeat unnecessarily.
 const goal=input.pivotGoalYaw??input.rootYaw;
 const yawErrors=s.feet.map(f=>Math.abs(angleDifference(f.worldYaw,goal)));
 const needsYaw=!moving&&Math.max(...yawErrors)>BOOT_REPLANT_ERROR;
 if(needsYaw&&(yawErrors[next]<=BOOT_REPLANT_ERROR||yawErrors[1-next]>yawErrors[next]+.24))next=(1-next) as 0|1;
 // Let the last weight transfer catch the known end of the stride instead of
 // waiting for the root to stop first. Do not close an already balanced stance.
 if(moving&&input.remainingTravel!==undefined&&input.gait==='walk'&&
    input.remainingTravel<Math.min(13,input.speed*.24)){
   const x=input.position.x+Math.cos(input.travelYaw)*input.remainingTravel;
   const y=input.position.y+Math.sin(input.travelYaw)*input.remainingTravel;
   const aim=input.facingYaw??rigYawToHeading(input.rootYaw);
   const endReach=s.feet.map((f,i)=>{
     const side=i===0?-LEG_HIP_SIDE:LEG_HIP_SIDE;
     return dist(f.plantedAt,{x:x-Math.sin(aim)*side,y:y+Math.cos(aim)*side});
   });
   const trailing=(endReach[1]>endReach[0]?1:0) as 0|1;
   if(endReach[trailing]>5.7&&endReach[trailing]>endReach[1-trailing]+2.2)
     return {index:trailing,reason:'settle',threshold};
   // Root movement is still allowed, but the feet are already there.
   if(endReach[trailing]<=6.8)return null;
 }
 // A scripted lead/follow can pick the fresh boot while the trailing
 // one is already out of reach. Free the endangered boot first. When
 // almost crossed, make the next actual lift a corrective plant.
 // During a sideways restart a second follow step cannot make progress
 // until the lead foot opens space on the travel side.
 if(side&&input.watchTravel&&trailing===s.lastStepFoot&&envelope&&
    envelope[s.shuffleLead].current>LEG_HIP_SIDE&&trailing!==s.shuffleLead&&
    (trailingNeedsTransfer||narrowGap))
   return {index:s.shuffleLead as 0|1,reason:'locomotion',threshold};
 // In a broad lateral transfer, repeating the still-landing trailing boot
 // leaves the opposite support stranded. Open the planted side instead.
 if(trailingNeedsTransfer&&!narrowGap&&!input.watchTravel&&side&&
    s.feet[trailing].phase==='landing'&&s.feet[1-trailing].phase==='planted')
   return {index:(1-trailing) as 0|1,reason:'locomotion',threshold};
 if(trailingNeedsTransfer||narrowGap)
   return {index:trailing,reason:narrowGap||transitional&&!input.watchTravel?'turn':'locomotion',threshold};
 if(s.feet[next].phase!=='planted'&&s.feet[next].phase!=='recovering'&&
    s.feet[next].phase!=='landing'){input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'phase'});return null;}
 const reaches=s.feet.map(f=>dist(f.plantedAt,input.position));
 const urgent=Math.max(...reaches)>horizontalLegReach()-2.1;
 const offset=supportZone(s.feet,input.position).offset;
 if(!moving&&!needsYaw&&reaches[1-next]>reaches[next]+2.2&&Math.max(...reaches)>7.5)next=(1-next) as 0|1;
 // A wide but balanced stance is not a reason to insert another step
 // once the motor stops. Measure reach from the hip, not the root center.
 const stanceReach=!moving&&!narrowGap&&input.gait==='walk'&&!needsYaw?
   supportReach(s.feet,input,supported)[next].current:reaches[next];
 const needsSettle=!moving&&!input.travelPending&&(stanceReach>6.8||
   (offset>3.8&&input.time-s.lastStepAt>.55));
 // Only intervene in a genuinely directional transition, not every
 // ordinary forward stride. Select the endangered hip-relative support
 // rather than alternating blindly while the pelvis trails the motor.
 if(transitional){
  const turnEnvelope=earlyEnvelope??envelope??supportReach(s.feet,input,supported);
  const endangered=turnEnvelope[1].margin<turnEnvelope[0].margin?1:0;
  if(turnEnvelope[endangered].margin<1.0){
   return {index:endangered,reason:'turn',threshold};
  }
 }
 const residualYaw=needsYaw;
 if(!moving&&!pivot&&!needsSettle&&!residualYaw){input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'rest'});return null;}
 // Only one step can launch per fixed tick. The accumulator retains a
 // bounded distance debt when a high-speed motor outruns the feet.
 // From a fresh running stance, the trailing boot must begin its first
 // unloading before the other shoe's full swing uses up its reach budget.
 // Waiting for the normal walk-like initial distance caused a visible
 // emergency anchor replacement on the second step. The usual steady
 // cadence, one-airborne-foot rule and actual motor are unchanged.
 const runLaunch=input.gait==='run'&&s.lastStepAt<0;
 if(moving&&(input.startingTransfer||runLaunch||s.accumulated>=threshold||urgent||
    s.lastStepAt<0&&s.accumulated>=threshold*.36))
   return {index:!side&&urgent&&reaches[1-next]>reaches[next]+2?
     (1-next) as 0|1:next,reason:'locomotion',threshold};
 if((pivot||residualYaw)&&(residualYaw||turnDelta>.17||
    s.accumulated>threshold))
   return {index:next,reason:'turn',threshold};
 if(needsSettle)return {index:next,reason:'settle',threshold};
 input.diagnostic?.({kind:'decision',time:input.time,mode:s.mode,status:'threshold'});
 return null;
}
export function balancedLanding(
 requested:Pt,hip:Pt,
 maxReach=horizontalLegReach()-.7):Pt{
 const dx=requested.x-hip.x,dy=requested.y-hip.y;
 const len=Math.max(1e-6,Math.hypot(dx,dy));
 const scale=clamp(maxReach/len,0,1);
 // Do not project a shoe toward the other foot when the point already
 // meets reach; output is only an anatomical fit, never a visual teleport.
 return {x:hip.x+dx*scale,y:hip.y+dy*scale};
}
