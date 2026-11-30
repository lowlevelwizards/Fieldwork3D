/** HA3 lower-body expression: visual-only requests against recorded contacts.
 * No changes to step scheduling, anchors, foot height, yaw, motor or clocks.
 * Grounded shoe orientation remains exactly the recorded one. */
import type {FootTarget} from './breach-footsteps.ts';
import {footBearing} from './breach-contact-balance.ts';
import {LEG_UPPER_LENGTH,LEG_LOWER_LENGTH,LEG_HIP_SIDE,legMaximumLength}
 from './breach-leg-geometry.ts';
import {LEG_LIMITS} from './breach-ik.ts';
export type LowerBodyInput=Readonly<{
 feet:readonly [FootTarget,FootTarget];velocity:number;
 gait?:'walk'|'run'|'pie'|'squeeze';posture:'stand'|'crouch';
 injury:number;blocked?:boolean;suppressed?:boolean;aim?:number;
}>;
export type LowerBodyExpression=Readonly<{
 compression:number;supportWeight:number;kneeOutward:readonly [number,number];
 kneeForward:readonly [number,number];pitch:readonly [number,number];
}>;
type Point=Readonly<{x:number;y:number;z:number}>;
type Shift=Readonly<{y:number;z:number}>;
const unit=(n:number)=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n));
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};
const envelope=(f:FootTarget)=>typeof f.progress==='number'&&
 Number.isFinite(f.progress)&&f.progress>=0&&f.progress<=1?
 Math.sin(Math.PI*f.progress)**2:0;
const neutral:LowerBodyExpression=Object.freeze({
 compression:0,supportWeight:0,kneeOutward:Object.freeze([0,0] as const),
 kneeForward:Object.freeze([0,0] as const),pitch:Object.freeze([0,0] as const)
});
export function lowerBodyExpression(p:LowerBodyInput):LowerBodyExpression{
 if(p.blocked||p.suppressed||!Number.isFinite(p.velocity))return neutral;
 const moving=smooth(p.velocity/20);
 const gain=(p.gait==='run'?1:p.gait==='pie'?.38:p.gait==='squeeze'?.22:.64)*
  (p.posture==='crouch'?.45:1)*(p.injury>0?.48:1);
 const aim=1-unit(p.aim??0);
 let compression=0;
 const kneeOutward:[number,number]=[0,0],kneeForward:[number,number]=[0,0];
 const pitch:[number,number]=[0,0];
 for(const i of [0,1] as const){
  const f=p.feet[i],e=envelope(f);
  const bearing=unit(footBearing(f));
  const landing=f.phase==='landing'?e:0;
  const recovery=f.phase==='recovering'?e:0;
  const unloading=f.phase==='unloading'?e:0;
  const swing=f.phase==='swinging'?e:0;
  compression=Math.max(compression,(.36*landing+.14*recovery+.10*unloading)*
   moving*gain*aim);
  // Receiving knee and opposite support leg flex/cooperate. Pole requests
  // change bend direction only; ankle and two-bone lengths remain fixed.
  kneeForward[i]=(.20*landing+.13*recovery+.07*unloading+.12*swing+
   .09*envelope(p.feet[1-i as 0|1])*bearing)*moving*gain;
  kneeOutward[i]=(.12*landing+.06*recovery+.10*swing)*moving*gain;
  // Toe-off and heel arrival already have recorded pitch. Shape only
  // airborne middle swing, keeping contact orientation and endpoints.
  if(!f.contact&&f.phase==='swinging'){
   const t=unit(f.progress??0);
   pitch[i]=(.20*(2*t-1)-.055)*e*moving*gain;
  }
 }
 // Only actual foot geometry supplies the center of support. At true idle
 // no invented rocking cycle: settle into the existing contact midpoint.
 const supportWeight=(.10+.15*moving)*gain*aim;
 return {compression,supportWeight,kneeOutward,kneeForward,pitch};
}
const minReach=Math.sqrt(LEG_UPPER_LENGTH**2+LEG_LOWER_LENGTH**2+
 2*LEG_UPPER_LENGTH*LEG_LOWER_LENGTH*Math.cos(LEG_LIMITS.maxBend));
const maxReach=legMaximumLength();
function gap(hip:Point,ankle:Point,side:number,shift:Shift){
 const d=Math.hypot(hip.x-ankle.x,hip.y+shift.y-ankle.y,
  hip.z+side*LEG_HIP_SIDE+shift.z-ankle.z);
 return Math.max(0,minReach-d,d-maxReach);
}
/** Choose a bounded local hip correction from actual ankle locations.
 * Test both the planted and moving leg against the identical IK lengths.
 * Never worsen a pre-existing reach error, including near-max crouch bend.
 * No pose history, extra solver, allocation per candidate beyond the result.
 */
export function feasibleLowerBodyShift(hip:Point,
 ankles:readonly [Point,Point],feet:readonly [FootTarget,FootTarget],
 expression:LowerBodyExpression):Shift{
 if(![hip.x,hip.y,hip.z,...ankles.flatMap(a=>[a.x,a.y,a.z])].every(Number.isFinite))
  return {y:0,z:0};
 const left=unit(footBearing(feet[0])),right=unit(footBearing(feet[1]));
 const total=left+right;
 const center=total>1e-6?
  (ankles[0].z*left+ankles[1].z*right)/total:hip.z;
 const y=-clamp(expression.compression,0,.36);
 const z=clamp((center-hip.z)*expression.supportWeight,-.45,.45);
 const zero={y:0,z:0};
 const a=gap(hip,ankles[0],-1,zero),b=gap(hip,ankles[1],1,zero);
 for(const scale of [1,.5,.25,.125]){
  const shift={y:y*scale,z:z*scale};
  if(gap(hip,ankles[0],-1,shift)<=a+1e-7&&
     gap(hip,ankles[1],1,shift)<=b+1e-7)return shift;
 }
 return zero;
}
