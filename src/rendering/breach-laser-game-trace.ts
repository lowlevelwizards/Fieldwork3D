/** Shared visual cue for Fieldwork's tactical renderers. It never changes
 * gameplay visibility or shot behavior. */
import {W,H,doorOpticalSegment,doorTransmitsSightAndLight,type Door,type Pt,type Segment} from '../breach-core.ts';
import {coverImpactFraction} from '../breach-cover-height.ts';
import {DOOR_LEAF_VISUAL_HEIGHT,WALL_VISUAL_HEIGHT} from '../breach-door-proportions.ts';
import {coverBlocksOpticalSight} from '../breach-optical-occlusion.ts';
import type {WorldBounds} from '../breach-site.ts';
import type {SessionWorldGeometry} from '../breach-world-context.ts';
import type {LaserMode} from '../equipment-laser-device.ts';

export const LASER_GAME_TINT:Readonly<Record<LaserMode,string>>={red:'#ff5261',green:'#73ff96',ir:'#b8ffcf'};
type Surface=Segment&{top?:number};
type CoverProbe=SessionWorldGeometry['someCoverAlongRay'];
export type LaserGameTrace={start:Pt;end:Pt;height:number;endHeight:number;hit:boolean;visibilityPoint:Pt};
const DEFAULT_BOUNDS:WorldBounds={minX:0,minY:0,maxX:W,maxY:H};
const FLOOR_CUE_Y=.4;

export function laserSceneSurfaces(walls:readonly Segment[],doors:readonly Door[],coverings:readonly Segment[]):Surface[]{
 const out:Surface[]=[...walls,...coverings];
 for(const door of doors){
  if(doorTransmitsSightAndLight(door))continue;
  const leaf=doorOpticalSegment(door);
  if(Math.hypot(leaf.b.x-leaf.a.x,leaf.b.y-leaf.a.y)>.1)out.push({...leaf,top:DOOR_LEAF_VISUAL_HEIGHT});
 }
 return out;
}

export function laserGameTrace(muzzle:{x:number;z:number;y?:number;yaw:number;pitch?:number},
 surfaces:readonly Surface[],bounds=DEFAULT_BOUNDS,someCover?:CoverProbe):LaserGameTrace{
 const start={x:muzzle.x,y:muzzle.z};
 const pitch=muzzle.pitch??0,height=muzzle.y??15;
 const flat=Math.cos(pitch),rise=Math.sin(pitch);
 const dx=Math.cos(muzzle.yaw)*flat,dz=Math.sin(muzzle.yaw)*flat;
 const point=(t:number):Pt=>({x:start.x+dx*t,y:start.y+dz*t});
 const exit=(origin:number,delta:number,lo:number,hi:number)=>Math.abs(delta)<1e-7?Infinity:
  Math.max(0,((delta>0?hi:lo)-origin)/delta);
 const edge=Math.min(exit(start.x,dx,bounds.minX,bounds.maxX),exit(start.y,dz,bounds.minY,bounds.maxY));
 const floor=rise<0?Math.max(0,height-FLOOR_CUE_Y)/-rise:Infinity;
 let distance=Math.min(edge,floor),hit=floor<=edge&&Number.isFinite(floor);
 // A vertical upward cue has no surface in the roofless tactical view.
 // Keep its height finite without inventing a dot in midair.
 if(!Number.isFinite(distance))distance=Math.max(0,WALL_VISUAL_HEIGHT-height);
 for(const surface of surfaces){
  const vx=surface.b.x-surface.a.x,vz=surface.b.y-surface.a.y;
  const wx=surface.a.x-start.x,wz=surface.a.y-start.y;
  const denominator=dx*vz-dz*vx;
  if(Math.abs(denominator)<1e-7)continue;
  const t=(wx*vz-wz*vx)/denominator,u=(wx*dz-wz*dx)/denominator;
  if(t<=.01||t>distance||u<0||u>1||height+rise*t>(surface.top??WALL_VISUAL_HEIGHT))continue;
  distance=t;hit=true;
 }
 if(someCover&&distance>0){
  const end=point(distance),max=distance,endY=height+rise*distance;
  someCover(start,end,cover=>{
   if(!coverBlocksOpticalSight(cover,true))return false;
   const fraction=coverImpactFraction(start,end,height,endY,cover);
   if(fraction!==null&&fraction*max<distance){distance=fraction*max;hit=true;}
   return false; // Find the nearest candidate, not the first indexed item.
  });
 }
 const end=point(distance);
 // A contact itself can be on the far side of the sight predicate due to
 // inclusive intersections. Check just inside the illuminated side instead.
 return {start,end,height,endHeight:height+rise*distance,hit,visibilityPoint:hit?point(Math.max(0,distance-.25)):end};
}

/** An undisclosed hit must not hide the whole nearby beam, or place a dot at
 * the edge of fog. Keep only the portion the presentation can disclose. */
export function discloseLaserTrace(trace:LaserGameTrace,visible:(p:Pt)=>boolean):LaserGameTrace|null{
 if(visible(trace.visibilityPoint))return trace;
 if(!visible(trace.start))return null;
 let lo=0,hi=1;
 const point=(t:number):Pt=>({x:trace.start.x+(trace.end.x-trace.start.x)*t,
  y:trace.start.y+(trace.end.y-trace.start.y)*t});
 for(let i=0;i<6;i++){
  const mid=(lo+hi)/2;
  if(visible(point(mid)))lo=mid;else hi=mid;
 }
 if(lo===0)return null;
 const end=point(lo);
 return {...trace,end,visibilityPoint:end,endHeight:trace.height+(trace.endHeight-trace.height)*lo,hit:false};
}
