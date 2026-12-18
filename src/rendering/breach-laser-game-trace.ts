/** A purely stylized level-space visual cue, not a shot or illumination source. */
import type {Pt,Segment} from '../breach-core.ts';
import type {LaserMode} from '../equipment-laser-device.ts';
import {lightRayDistance} from '../equipment-weapon-light-beam.ts';
export const LASER_GAME_TINT:Readonly<Record<LaserMode,string>>={red:'#ff5261',green:'#73ff96',ir:'#b8ffcf'};
export type LaserGameTrace={start:Pt;end:Pt;height:number;endHeight?:number};
export function laserGameTrace(muzzle:{x:number;z:number;y?:number;yaw:number;pitch?:number},mode:LaserMode,blockers:readonly Segment[]):LaserGameTrace{
 const start={x:muzzle.x,y:muzzle.z};
 // Bounded art cue shared by both game views; no calibrated physical simulation.
 const pitch=muzzle.pitch??0,height=muzzle.y??15;
 const horizontal=Math.cos(pitch),slope=Math.tan(pitch);
 const reach=lightRayDistance(start,muzzle.yaw,Math.min(
  (mode==='ir'?105:95)*horizontal,slope<0?Math.max(0,height-.4)/-slope:Infinity),blockers);
 return {start,end:{x:start.x+Math.cos(muzzle.yaw)*reach,y:start.y+Math.sin(muzzle.yaw)*reach},height,...(muzzle.pitch===undefined?{}:{endHeight:height+slope*reach})};
}
