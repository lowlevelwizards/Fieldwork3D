/** HA4: authored momentum and pivot response layered on existing motion.
 * Samples recorded impulse ages, not render delta or a new transition clock.
 * Contact and action owners always win. No root or foot writes. */
import {compileBodyChoreography,sampleBodyPose,type BodyPose,
 type BodyChannel,type BodyChoreography} from './breach-body-choreography.ts';
import type {FootTarget} from './breach-footsteps.ts';
import type {MomentumChoreography,MomentumCue} from './breach-motion-transitions.ts';
const channels=['pelvisY','torsoForward','torsoSide','torsoYaw','chestLift',
 'headPitchCounter','headCounter'] as const satisfies readonly BodyChannel[];
type Values=readonly [number,number,number,number,number,number,number];
const zero:Values=[0,0,0,0,0,0,0];
const pose=(v:Values):BodyPose=>Object.fromEntries(channels.map((c,i)=>[c,v[i]]));
function clip(id:string,keys:readonly (readonly [number,Values])[]):BodyChoreography{
 return compileBodyChoreography({version:1,format:'fieldwork-body-choreography',
  id:'ha4-'+id,duration:1,mode:'additive',timing:{kind:'event'},mask:channels,
  keys:keys.map(([at,v])=>({at,value:pose(v),ease:'smooth'}))});
}
// Negative torsoForward leans into motion. Braking absorbs with the
// opposite lean, then recovers. No upward pelvis request near reach limit.
const start=clip('commit',[[0,zero],[.18,[-.11,-.065,-.024,0,.02,.027,.014]],
 [.45,[-.05,-.042,-.016,0,.08,.018,.01]],[1,zero]]);
const brake=clip('absorb',[[0,zero],[.18,[-.18,.075,.045,0,-.16,-.031,-.027]],
 [.46,[-.30,.048,.028,0,-.12,-.020,-.017]],[.75,[-.08,-.012,-.008,0,.03,.006,.005]],[1,zero]]);
const settle=clip('settle',[[0,zero],[.3,[-.17,.026,.017,0,-.08,-.012,-.01]],
 [.68,[-.05,-.008,-.004,0,.025,.004,.003]],[1,zero]]);
const pivot=clip('pivot',[[0,zero],[.3,[-.08,0,.028,.035,-.025,0,-.018]],
 [.62,[-.14,0,-.018,-.028,-.05,0,.012]],[1,zero]]);
const reversal=clip('redirect',[[0,zero],[.3,[-.16,.024,.035,.016,-.06,-.01,-.022]],
 [.66,[-.10,-.028,-.018,-.012,.025,.012,.012]],[1,zero]]);
export type TransitionInput=Readonly<{
 velocity:number;heading:number;travelYaw:number;pelvisYaw?:number;
 turning:number;feet:readonly [FootTarget,FootTarget];
 cues?:MomentumChoreography;gait?:'walk'|'run'|'pie'|'squeeze';
 posture:'stand'|'crouch';injury:number;aim?:number;
 blocked?:boolean;suppressed?:boolean;
}>;
const unit=(x:number)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
const smooth=(x:number)=>{const t=unit(x);return t*t*(3-2*t);};
const angle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));
function active(c:MomentumCue|null|undefined):c is MomentumCue{
 return !!c&&Number.isFinite(c.age)&&Number.isFinite(c.duration)&&
 c.duration>0&&c.age>=0&&c.age<c.duration&&unit(c.strength)>0;
}
const progress=(f:FootTarget)=>typeof f.progress==='number'&&
 Number.isFinite(f.progress)&&f.progress>=0&&f.progress<=1?f.progress:0;
const pulse=(f:FootTarget)=>Math.sin(Math.PI*progress(f))**2;
export function sampleAuthoredTransitions(p:TransitionInput):BodyPose{
 if(p.suppressed||!Number.isFinite(p.velocity)||!Number.isFinite(p.heading)||
  !Number.isFinite(p.travelYaw))return {};
 const gain=(p.gait==='squeeze'?.25:p.gait==='pie'?.45:p.gait==='run'?1:.76)*
  (p.posture==='crouch'?.55:1)*(p.injury>0?.55:1)*(1-unit(p.aim??0));
 if(gain===0)return {};
 const result:Partial<Record<BodyChannel,number>>={};
 const direction=angle(p.travelYaw-p.heading);
 const forward=Math.cos(direction),side=Math.sin(direction);
 const add=(c:BodyChoreography,t:number,w:number,f:number,s:number)=>{
  if(w<=0||t<=0||t>=1)return;
  const sample=sampleBodyPose(c,t);
  for(const channel of channels){
   let value=sample[channel]??0;
   if(channel==='torsoForward'||channel==='headPitchCounter')value*=f;
   if(channel==='torsoSide'||channel==='torsoYaw'||channel==='headCounter')value*=s;
   result[channel]=(result[channel]??0)+value*w*gain;
  }
 };
 const drive=p.cues?.drive,b=p.cues?.brake;
 if(!p.blocked&&active(drive)){
  add(start,drive.age/drive.duration,unit(drive.strength)*smooth(p.velocity/12),forward,side);
 }
 if(!p.blocked&&active(b)){
  add(brake,b.age/b.duration,unit(b.strength),forward,side);
 }
 // Overlapping recent brake and drive: a bounded redirect response, never
 // infer a new direction or alter the motor. Works for restart/reversal.
 if(!p.blocked&&active(drive)&&active(b)){
  add(reversal,drive.age/drive.duration,
   Math.min(unit(drive.strength),unit(b.strength))*
    (1-smooth(b.age/b.duration))*.65,forward,side);
 }
 const slow=1-smooth(p.velocity/16);
 for(const i of [0,1] as const){
  const foot=p.feet[i],t=progress(foot);
  // Recovering after a stop or obstruction uses the actual finishing step.
  // Both planted = no residual movement.
  if(foot.phase==='landing'||foot.phase==='recovering'){
   add(settle,t,slow*pulse(foot)*.55,forward,(i===0?-1:1)*.5);
  }
  // A turn is derived from existing pelvis/facing mismatch and recorded
  // corrective foot phase. No rotation of the root or planted shoe.
  // Older replay foot samples omit reason; the recorded pelvis/facing
  // mismatch plus a low-speed corrective phase is sufficient evidence.
  if(!p.blocked&&foot.phase!=='planted'&&
     (foot.reason==='turn'||(foot.reason===undefined&&p.velocity<6))){
   const mismatch=angle(p.heading+(p.pelvisYaw??-p.heading));
   const amount=smooth(Math.abs(mismatch)/.55)*smooth(p.turning/2)*slow;
   add(pivot,t,amount*pulse(foot),0,Math.sign(mismatch));
  }
 }
 // Bound simultaneous contributions; movement pose remains subordinate
 // to reach, existing body motion and weapon fitting.
 if(result.pelvisY!==undefined)result.pelvisY=Math.max(-.45,Math.min(0,result.pelvisY));
 for(const c of ['torsoForward','torsoSide','torsoYaw','headPitchCounter','headCounter'] as const)
  if(result[c]!==undefined)result[c]=Math.max(-.09,Math.min(.09,result[c]!));
 if(result.chestLift!==undefined)result.chestLift=Math.max(-.24,Math.min(.12,result.chestLift));
 return result;
}
