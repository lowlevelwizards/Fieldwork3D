/** Five-phase physical contact animation for the production hybrid.
 * Uses the shared boot articulation rather than another bob oscillator.
 */
import {footArticulation} from './breach-foot-articulation.ts';
import {angleDifference} from './breach-foot-yaw.ts';
import type {LocomotionMode} from './breach-locomotion.ts';
import type {FootstepInput,FootstepState,FootTarget,FootPhase,GroundPoint,StepReason}
  from './breach-footsteps.ts';
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)};
/** Reuse the bounded corrective transfer for the first lateral step of a
 * brisk corner as well as a brisk sideways or backward step. A planted
 * boot has less reach along those travel directions even with fixed facing. */
export function needsBriskCorrectiveTransfer(input:FootstepInput,mode:LocomotionMode,
 pelvisYaw:number,headingDelta:number,travelling=false){
 if(input.down||input.speed<=34||input.posture!=='stand'||input.injury>=2||
    (input.gait!==undefined&&input.gait!=='walk'))return false;
 return travelling&&(input.speed>=46||mode==='backward'||mode.startsWith('strafe'))||
   Math.abs(angleDifference(pelvisYaw,input.rootYaw))>.35||
   mode.startsWith('strafe')&&headingDelta>.04;
}
export function hybridPhaseDurations(input:FootstepInput){
 const run=input.gait==='run',pie=input.gait==='pie',
   squeeze=input.gait==='squeeze',crouch=input.posture==='crouch',
   offset=input.travelYaw-(input.facingYaw??-input.rootYaw),
   side=Math.abs(Math.sin(offset))>.6,reverse=Math.cos(offset)<-.55;
 const speed=Math.max(0,input.speed);
 // Longer transfers at low speed; shorten only when actual displacement
 // would otherwise pull the supporting leg out of reach.
 const swing=run?.118:pie?.235:squeeze?.21:crouch?.215:side?.17:reverse?.185:.19;
 const fast=run||pie||squeeze?0:Math.min(.035,Math.max(0,speed-34)*.001);
 // A brisk correction reuses the existing run unload lower bound.
 const corrective=input.correctiveTransfer&&!run&&!pie&&!squeeze&&!crouch&&input.injury<2;
 return {unload:run?.028:pie?.07:corrective?.028:.044,
   swing:corrective?Math.max(.118,(swing-fast)*.65):swing-fast,
   landing:run?.04:pie?.07:.060,
   recovery:run?.04:pie?.09:.075};
}
export function hybridSwingLift(input:FootstepInput):number{
 const speed=Math.max(0,input.speed);
 const ordinary=1.65+1.05*clamp(speed/53);
 return (input.gait==='run'?3.25:input.gait==='pie'||input.gait==='squeeze'?1.65:ordinary)*(input.posture==='crouch'?.64:1)*(input.injury>=2?.80:1);
}
export function beginHybridContact(f:FootstepState,input:FootstepInput){
 const d=hybridPhaseDurations(input);
 f.phase='unloading';f.contact=true;f.phaseStart=input.time;
 f.phaseDuration=d.unload;f.swingDuration=d.swing;
 f.landingDuration=d.landing;f.recoveryDuration=d.recovery;
 f.swingLift=hybridSwingLift(input);
}
export function advanceHybridContact(f:FootstepState,time:number){
 for(let step=0;step<5;step++){
   if(f.phase==='planted'||time<f.phaseStart+f.phaseDuration-1e-8)break;
   f.phaseStart+=f.phaseDuration;
   switch(f.phase){
     case 'unloading':
       f.phase='swinging';f.contact=false;
       f.phaseDuration=f.swingDuration;break;
     case 'swinging':
       f.phase='landing';f.contact=true;
       f.phaseDuration=f.landingDuration;
       f.plantedAt={...f.swingTo};f.worldYaw=f.targetYaw;
       f.lastTouchdown=f.phaseStart;break;
     case 'landing':
       f.phase='recovering';f.phaseDuration=f.recoveryDuration;break;
     case 'recovering':
       f.phase='planted';f.phaseDuration=0;break;
   }
 }
}
/** Shared target geometry for fixed-step contacts and archived events.
 * The caller owns phase timing; historical initial marks retain their own
 * progress convention. No renderer state or collision query enters here. */
export function sampleContactPhase(phase:FootPhase,progress:number,
 from:GroundPoint,to:GroundPoint,fromYaw:number,toYaw:number,lift:number,
 reason?:StepReason):FootTarget{
 const t=clamp(progress),shape=footArticulation(phase,t);
 if(phase==='swinging'){
  const x=ease(t);
  return {position:{x:lerp(from.x,to.x,x),y:lerp(from.y,to.y,x)},
   height:shape.rise*lift,
   worldYaw:fromYaw+Math.atan2(Math.sin(toYaw-fromYaw),Math.cos(toYaw-fromYaw))*x,
   phase,contact:false,progress:t,pitch:shape.pitch,...(reason?{reason}:{})};
 }
 const before=phase==='unloading';
 return {position:{...(before?from:to)},height:0,worldYaw:before?fromYaw:toYaw,
  phase,contact:true,progress:t,pitch:shape.pitch,...(reason?{reason}:{})};
}
export function hybridFootTarget(f:FootstepState,input:FootstepInput):FootTarget{
 const t=f.phaseDuration>0?clamp((input.time-f.phaseStart)/f.phaseDuration):1;
 return sampleContactPhase(f.phase,t,
  f.phase==='swinging'?f.swingFrom:f.plantedAt,
  f.phase==='swinging'?f.swingTo:f.plantedAt,
  f.phase==='swinging'?f.fromYaw:f.worldYaw,
  f.phase==='swinging'?f.targetYaw:f.worldYaw,
  f.swingLift??(f.phase==='swinging'?hybridSwingLift(input):0),f.reason);
}
