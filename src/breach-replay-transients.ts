/** Render-only subframe clock. Historical visibility and world state are
 * still evaluated against the exact archived left frame. No simulation,
 * new effects, or persistent archive fields are needed. */
import type {Session,FlashGrenade} from './breach-game.ts';
import type {Pt} from './breach-core.ts';
import {effectSampleAllows,utilityEffectRow,EFFECT_SAMPLE_MAX_AGE,
 type ReplayEffectEvidence} from './breach-replay-effect-evidence.ts';

export type ReplayTransientPresentation={
 time:number;delta:number;alpha:number;nextTime:number;
 nextUtilities:readonly FlashGrenade[];nextEvidence?:ReplayEffectEvidence;
};
const playback=new WeakMap<Session,ReplayTransientPresentation>();
export function applyReplayTransientPresentation(s:Session,p?:ReplayTransientPresentation){
 if(p)playback.set(s,p);else playback.delete(s);
}
function active(s:Session){
 const p=playback.get(s);return p?.time===s.seconds?p:undefined;
}
/** Stationary effects use elapsed film time, exactly like the existing
 * shot and atmosphere artwork. Only already-recorded effects get aged. */
export function visualReplayAge(s:Session,age:number):number{
 const p=active(s);return p&&Number.isFinite(age)?age+p.delta:age;
}
export function visualReplayEffect<T extends {age:number}>(s:Session,effect:T):T{
 const age=visualReplayAge(s,effect.age);
 return age===effect.age?effect:{...effect,age};
}
/** Interpolate matching recorded positions, never an unobserved future
 * utility or its detonation. Personal playback may move only between
 * two independently witnessed samples; otherwise hold the left pose. */
export function visualReplayUtility(s:Session,g:FlashGrenade,observerId?:string):FlashGrenade{
 const p=active(s);if(!p)return g;
 const next=p.nextUtilities.find(n=>n.id===g.id&&n.utilityItem===g.utilityItem&&
  n.ownerId===g.ownerId&&n.ownerSide===g.ownerSide&&n.age>=g.age&&
  Number.isFinite(n.p.x)&&Number.isFinite(n.p.y)&&
  Math.abs(n.age-g.age-(p.nextTime-(p.time-p.delta)))<.025);
 if(!next){
  // A recording boundary may contain a discontinuity. Never predict a
  // moving object's unrecorded endpoint (including a detonation).
  return g;
 }
 if(observerId&&!effectSampleAllows(p.nextEvidence,p.nextTime,observerId,utilityEffectRow(next)))return g;
 const lerp=(a:number,b:number)=>a+(b-a)*p.alpha;
 const point:Pt={x:lerp(g.p.x,next.p.x),y:lerp(g.p.y,next.p.y)};
 return {...g,p:point,age:lerp(g.age,next.age)};
}
/** Normal recordings are 20 Hz. Sparse/imported spans are held instead
 * of inventing long motion or aging effects across an unknown interval. */
export function replayTransientPresentation(time:number,previousTime:number,
 nextTime:number,alpha:number,nextUtilities:readonly FlashGrenade[],
 nextEvidence?:ReplayEffectEvidence):ReplayTransientPresentation|undefined{
 const delta=time-previousTime;
 if(delta<=0||nextTime-previousTime>EFFECT_SAMPLE_MAX_AGE)return undefined;
 return {time,delta,alpha,nextTime,nextUtilities,nextEvidence};
}
