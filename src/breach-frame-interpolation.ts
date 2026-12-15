/** Render-only interpolation between fixed 60 Hz actor poses.
 * Never mutates simulation or affects ballistic RNG and replay film.
 */
import {FIXED_DT} from './breach-fixed-clock.ts';
export type RenderActor={x:number;z:number;heading:number;weaponYaw:number;velocity?:number;turning?:number;stride?:number;aim?:number};
export type RenderFrame={previous:Record<string,RenderActor>;alpha:number;
  /** One physical fixed-step sample for render-only door hinge blending. */
  previousDoors?:Record<string,number>};
type ActorLike={id:string;p:{x:number;y:number};
  heading:number;weaponYaw:number;velocity?:number;turning?:number;stride?:number;aim?:number};
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
/** One clock for root interpolation and recorded contacts. With no prior
 * frame (paused, seek, first submission), use the exact simulation time. */
export function interpolatedPoseTime(seconds:number,alpha?:number):number{
 return Math.max(0,seconds-(alpha===undefined?0:(1-clamp(alpha))*FIXED_DT));
}
export const shortestArc=(a:number,b:number)=>
  Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const lerpAngle=(a:number,b:number,t:number)=>
  a+shortestArc(a,b)*clamp(t);
export function renderSnapshot(actors:readonly ActorLike[]){
  const result:Record<string,RenderActor>={};
  for(const a of actors){
    const value:RenderActor={x:a.p.x,z:a.p.y,heading:a.heading,weaponYaw:a.weaponYaw};
    if(a.velocity!==undefined)value.velocity=a.velocity;
    if(a.turning!==undefined)value.turning=a.turning;
    if(a.stride!==undefined)value.stride=a.stride;
    if(a.aim!==undefined)value.aim=a.aim;
    result[a.id]=value;
  }
  return result;
}
/** Same previous/current pair as root interpolation, no render history. */
export function interpolatedPoseScalar(actor:ActorLike,frame:RenderFrame|null|undefined,key:'velocity'|'turning'|'stride'|'aim'):number{
 const current=actor[key]??0,previous=frame?.previous[actor.id]?.[key];
 return frame&&previous!==undefined&&Number.isFinite(previous)&&Number.isFinite(current)?previous+(current-previous)*clamp(frame.alpha):current;
}
export function interpolatedActor(actor:ActorLike,frame?:RenderFrame|null):
  RenderActor{
  const b={x:actor.p.x,z:actor.p.y,heading:actor.heading,
    weaponYaw:actor.weaponYaw};
  if(!frame||!frame.previous[actor.id])return b;
  const a=frame.previous[actor.id],t=clamp(frame.alpha);
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,
    heading:lerpAngle(a.heading,b.heading,t),
    weaponYaw:lerpAngle(a.weaponYaw,b.weaponYaw,t)};
}
