/** HA1: typed, seekable body choreography on the existing A1 sampler.
 * No clock, actor displacement, contact scheduling, weapon transform,
 * scene writes or hand ownership. All channels are local visual requests
 * to be constrained by the existing body/IK stages before publication.
 */
import {sampleChoreography,validateChoreography,
 type ChoreographyClip} from './breach-animation-choreography.ts';
import type {FootPhase,FootTarget} from './breach-footsteps.ts';

// Translation in rig units, rotation in radians, bend guides as bounded
// dimensionless offsets. These are conservative authoring limits, not
// anatomical guarantees; actual reach still belongs to the IK solver.
export const BODY_CHANNEL_LIMITS=Object.freeze({
 pelvisY:3,pelvisForward:2,pelvisSide:2,
 torsoForward:.35,torsoSide:.25,torsoYaw:.35,
 chestLift:2,headPitchCounter:.25,headCounter:.25,
 kneeLeftForward:.5,kneeRightForward:.5,
 kneeLeftOutward:.5,kneeRightOutward:.5,
 elbowLeftOutward:.5,elbowRightOutward:.5
});
export type BodyChannel=keyof typeof BODY_CHANNEL_LIMITS;
export type BodyPose=Readonly<Partial<Record<BodyChannel,number>>>;
export const BODY_CHANNELS=Object.freeze(
 Object.keys(BODY_CHANNEL_LIMITS) as BodyChannel[]);
export type BodyBlendMode='additive'|'absolute';
export type ActiveFootPhase=Exclude<FootPhase,'planted'>;
export type BodyTiming=Readonly<{kind:'event'}|
 {kind:'contact-phase';phase:ActiveFootPhase}>;
export type BodyChoreography=ChoreographyClip<BodyPose>&Readonly<{
 format:'fieldwork-body-choreography';
 mode:BodyBlendMode;timing:BodyTiming;mask:readonly BodyChannel[];
}>;
export type BodySample=Readonly<{
 pose:BodyPose;mask:readonly BodyChannel[];mode:BodyBlendMode;weight:number;
}>;
const phases:readonly ActiveFootPhase[]=['unloading','swinging','landing','recovering'];
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
const weight01=(n:number)=>Number.isFinite(n)?clamp(n,0,1):0;
const smooth=(n:number)=>n*n*(3-2*n);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const own=(o:object,k:PropertyKey)=>Object.prototype.hasOwnProperty.call(o,k);
const isChannel=(k:string):k is BodyChannel=>own(BODY_CHANNEL_LIMITS,k);
function bounded(c:BodyChannel,n:number){
 return clamp(n,-BODY_CHANNEL_LIMITS[c],BODY_CHANNEL_LIMITS[c]);
}
export function validateBodyChoreography(clip:BodyChoreography):void{
 validateChoreography(clip);
 const mask:readonly BodyChannel[]=clip.mask;
 if(clip.format!=='fieldwork-body-choreography'||
    !['absolute','additive'].includes(clip.mode)||
    !clip.timing||!['event','contact-phase'].includes(clip.timing.kind)||
    !Array.isArray(mask)||!mask.length||
    mask.length>BODY_CHANNELS.length||
    new Set(mask).size!==mask.length||
    mask.some((c:BodyChannel)=>typeof c!=='string'||!isChannel(c)))
  throw Error('HA1: invalid body clip metadata');
 if(clip.timing.kind==='contact-phase'&&
    (clip.duration!==1||!phases.includes(clip.timing.phase)))
  throw Error('HA1: contact clips require a normalized active phase');
 // Body keys are dense within the declared mask. Missing channels never
 // silently interpolate to zero and unowned channels never enter a layer.
 for(const {value} of clip.keys){
  if(!value||typeof value!=='object'||Array.isArray(value)||
     Object.keys(value).length!==mask.length||
     mask.some((c:BodyChannel)=>!own(value,c)||typeof value[c]!=='number'||
      !Number.isFinite(value[c])||Math.abs(value[c]!)>BODY_CHANNEL_LIMITS[c]))
   throw Error('HA1: invalid body key or channel bounds');
 }
}
// Compile once at content load, never validate/clone on every pose frame.
export function compileBodyChoreography(clip:BodyChoreography):BodyChoreography{
 validateBodyChoreography(clip);
 return Object.freeze({version:1,format:'fieldwork-body-choreography',
  id:clip.id,duration:clip.duration,mode:clip.mode,
  timing:Object.freeze(clip.timing.kind==='event'?{kind:'event' as const}:
   {kind:'contact-phase' as const,phase:clip.timing.phase}),
  mask:Object.freeze([...clip.mask]),
  keys:Object.freeze(clip.keys.map(k=>Object.freeze({at:k.at,
   ...(k.ease===undefined?{}:{ease:k.ease}),value:Object.freeze({...k.value})}))),
  markers:Object.freeze((clip.markers??[]).map(m=>Object.freeze({
   at:m.at,kind:m.kind,name:m.name})))});
}
export function readBodyChoreography(source:string):BodyChoreography{
 if(source.length>100000)throw Error('HA1: body choreography JSON too large');
 const raw:unknown=JSON.parse(source);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))
  throw Error('HA1: expected body choreography object');
 return compileBodyChoreography(raw as BodyChoreography);
}
export function sampleBodyPose(clip:BodyChoreography,time:number):BodyPose{
 const sampled=sampleChoreography(clip,time,(a,b,t)=>{
  const result:Partial<Record<BodyChannel,number>>={};
  for(const c of clip.mask)result[c]=mix(a[c]!,b[c]!,t);
  return result;
 });
 // A1 returns endpoint references; callers must never mutate clip data.
 return {...sampled};
}
const mirrored:Partial<Record<BodyChannel,BodyChannel>>={
 kneeLeftForward:'kneeRightForward',kneeRightForward:'kneeLeftForward',
 kneeLeftOutward:'kneeRightOutward',kneeRightOutward:'kneeLeftOutward',
 elbowLeftOutward:'elbowRightOutward',elbowRightOutward:'elbowLeftOutward'
};
const signFlips:readonly BodyChannel[]=[
 'pelvisSide','torsoSide','torsoYaw','headCounter'
];
export function mirrorBodyPose(pose:BodyPose):BodyPose{
 const result:Partial<Record<BodyChannel,number>>={};
 for(const c of BODY_CHANNELS){
  const n=pose[c];
  if(n===undefined)continue;
  result[mirrored[c]??c]=signFlips.includes(c)?-n:n;
 }
 return result;
}
function bodySample(clip:BodyChoreography,time:number,weight:number,
 mirror:boolean):BodySample{
 const pose=sampleBodyPose(clip,time);
 return {pose:mirror?mirrorBodyPose(pose):pose,
  mask:mirror?clip.mask.map(c=>mirrored[c]??c):clip.mask,
  mode:clip.mode,weight:weight01(weight)};
}
/** Sample a caller-owned action window. At either end the visual influence
 * fades to zero; no marker can trigger an action. Explicit edge fade in
 * seconds, clamped to half the clip, with no independent transition clock. */
export function sampleBodyEvent(clip:BodyChoreography,age:number,
 weight=1,edgeFade=.08,mirror=false):BodySample|null{
 if(clip.timing.kind!=='event'||!Number.isFinite(age)||
    age<0||age>clip.duration||!Number.isFinite(edgeFade)||edgeFade<=0)
  return null;
 const fade=Math.min(edgeFade,clip.duration/2);
 const envelope=smooth(weight01(age/fade))*
  smooth(weight01((clip.duration-age)/fade));
 return bodySample(clip,age,weight01(weight)*envelope,mirror);
}
/** Sample exactly the authoritative phase/progress, never wall-clock stride.
 * Authored influence goes to zero at phase boundaries, including interruption
 * into planted. HA2 may layer adjacent profiles only after continuity tests. */
export function sampleBodyContact(clip:BodyChoreography,
 foot:Pick<FootTarget,'phase'|'progress'>,footIndex:0|1,
 weight=1):BodySample|null{
 if(clip.timing.kind!=='contact-phase'||foot.phase!==clip.timing.phase||
    typeof foot.progress!=='number'||!Number.isFinite(foot.progress)||
    foot.progress<0||foot.progress>1)return null;
 const t=foot.progress;
 const envelope=smooth(Math.min(t,1-t)*2);
 return bodySample(clip,t,weight01(weight)*envelope,footIndex===1);
}
/** Apply one ordered visual layer to the current local body request.
 * Allowed channels come from the existing action/pose director. A zero
 * layer is a true no-op, preserving even legacy values outside HA1 limits.
 * Absolute means local channel value, NOT world position or joint transform.
 */
export function composeBodyLayer(base:BodyPose,layer:BodySample|null,
 allowed:readonly BodyChannel[]=BODY_CHANNELS):BodyPose{
 if(!layer||weight01(layer.weight)===0)return base;
 const result={...base};
 const weight=weight01(layer.weight);
 for(const c of layer.mask){
  if(!isChannel(c)||!allowed.includes(c))continue;
  const target=layer.pose[c],from=base[c]??0;
  if(target===undefined||!Number.isFinite(target)||!Number.isFinite(from))
   continue;
  const limit=BODY_CHANNEL_LIMITS[c];
  // Preserve pre-existing procedural excursions: an additive layer may
  // move an out-of-range baseline toward its limit, never farther away.
  const requested=layer.mode==='additive'?
   clamp(from+bounded(c,target),Math.min(-limit,from),Math.max(limit,from)):
   bounded(c,target);
  result[c]=mix(from,requested,weight);
 }
 return result;
}
/** Interruptions use a caller-supplied already sampled local pose and
 * existing event timestamp; this module never stores transition history. */
export function blendBodyTransition(from:BodyPose,to:BodyPose,
 age:number,duration:number,mask:readonly BodyChannel[]=BODY_CHANNELS):BodyPose{
 if(!Number.isFinite(age)||!Number.isFinite(duration)||duration<=0)
  return {...from};
 const t=smooth(weight01(age/duration)),result={...from};
 if(t===0)return result;
 for(const c of mask){
  const a=from[c]??0,b=to[c]??0;
  if(Number.isFinite(a)&&Number.isFinite(b))result[c]=mix(a,b,t);
 }
 return result;
}
/** Stable selection from a caller-owned, ordered variation family.
 * Actor seed and event ordinal are recorded/stable inputs, not render RNG.
 * No variant switching merely because the renderer evaluates another frame. */
export function selectBodyVariation<T>(variants:readonly T[],
 actorSeed:number,eventOrdinal:number,family:string):T|undefined{
 if(!variants.length)return undefined;
 let hash=(2166136261^(actorSeed>>>0))>>>0;
 hash=Math.imul(hash^(eventOrdinal>>>0),16777619)>>>0;
 for(let i=0;i<family.length;i++)
  hash=Math.imul(hash^family.charCodeAt(i),16777619)>>>0;
 return variants[hash%variants.length];
}
