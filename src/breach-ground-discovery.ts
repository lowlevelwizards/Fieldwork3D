/** Pure directional candidate sampling for the simulation's ground pass.
 * Renderers must never call this to grant sight. Every candidate still
 * requires the simulation's true wall, door and cover occlusion check.
 * Preserves original 20/10 centers; reach is supplied by the observer.
 */
import type {GroundView} from './breach-ground-view.ts';
import {groundViewCandidate} from './breach-ground-view.ts';
import type {Pt} from './breach-core.ts';
export type GroundSamplingBounds={minX:number;minY:number;maxX:number;maxY:number};
export type GroundSample=(col:number,row:number,p:Pt)=>void;
export function forEachGroundSightCandidate(view:GroundView,
 bounds:GroundSamplingBounds,step:10|20,visit:GroundSample,
 farBucket?:number,closeRadius=0):void{
 const minX=Math.max(Math.floor(bounds.minX/step),
   Math.floor((view.x-view.radius)/step));
 const maxX=Math.min(Math.ceil(bounds.maxX/step)-1,
   Math.floor((view.x+view.radius)/step));
 const minY=Math.max(Math.floor(bounds.minY/step),
   Math.floor((view.y-view.radius)/step));
 const maxY=Math.min(Math.ceil(bounds.maxY/step)-1,
   Math.floor((view.y+view.radius)/step));
 for(let row=minY;row<=maxY;row++)for(let col=minX;col<=maxX;col++){
   // Far discovery historically schedules only one deterministic 1/16
   // bucket per observation. Reject the other 15 buckets *before* the
   // FOV dot/radius test and temporary point allocation. The callback
   // receives exactly the original ordered candidate subset.
   if(farBucket!==undefined&&((col+row*3)&15)!==farBucket)continue;
   const x=col*step+step/2,y=row*step+step/2;
   // Only the live ground-journal caller opts into close awareness. All
   // samples still pass the authoritative occlusion check in that caller.
   const close=closeRadius>0&&(x-view.x)**2+(y-view.y)**2<=closeRadius**2;
   if(close||groundViewCandidate(view,x,y))visit(col,row,{x,y});
 }
}
