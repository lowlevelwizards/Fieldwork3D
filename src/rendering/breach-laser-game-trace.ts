/** A purely stylized level-space visual cue, not a shot or illumination source. */
import type {Pt,Segment} from '../breach-core.ts';
import type {LaserMode} from '../equipment-laser-device.ts';
import {lightRayDistance} from '../equipment-weapon-light-beam.ts';
export const LASER_GAME_TINT:Readonly<Record<LaserMode,string>>={red:'#ff5261',green:'#73ff96',ir:'#b8ffcf'};
export type LaserGameTrace={start:Pt;end:Pt;height:number};
export function laserGameTrace(muzzle:{x:number;z:number;y?:number;yaw:number},mode:LaserMode,blockers:readonly Segment[]):LaserGameTrace{
 const start={x:muzzle.x,y:muzzle.z};
 // Bounded art cue shared by both game views; no calibrated physical simulation.
 const reach=lightRayDistance(start,muzzle.yaw,mode==='ir'?105:95,blockers);
 return {start,end:{x:start.x+Math.cos(muzzle.yaw)*reach,y:start.y+Math.sin(muzzle.yaw)*reach},height:muzzle.y??15};
}
