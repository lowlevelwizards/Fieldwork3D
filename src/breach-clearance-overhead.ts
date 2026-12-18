/** Shared presentation-only geometry for overhead weapon checks. These
 * accents do not change the navmesh, projectile rules, or site saves. */
import type {Door,Pt} from './breach-core.ts';
import type {Site} from './breach-site.ts';
import {DOOR_CLEAR_VISUAL_HEIGHT as HEADER,doorProportions} from './breach-door-proportions.ts';
import {planFacadeAwnings} from './worldgen/facade-awnings.ts';
export type ReadyOverhead=Readonly<{x:number;y:number;w:number;h:number;bottom:number;top:number;angle?:number}>;
const NO_OVERHEAD:readonly ReadyOverhead[]=[];
const awnings=new WeakMap<Site,readonly ReadyOverhead[]>();
export function siteReadyOverhead(site:Site|null|undefined):readonly ReadyOverhead[]{
 if(!site)return NO_OVERHEAD;
 const cached=awnings.get(site);if(cached)return cached;
 const planned=planFacadeAwnings(site).map(a=>({x:a.x,y:a.y,w:a.w,h:a.h,bottom:HEADER+.70,top:HEADER+3.25}));
 awnings.set(site,planned);return planned;
}
const lintels=new WeakMap<Door,ReadyOverhead|null>();
export function readyDoorLintel(door:Door):ReadyOverhead|null{
 const cached=lintels.get(door);if(cached!==undefined)return cached;
 if(door.id==='PROPERTY-GATE'||door.style==='mesh-gate'||door.style==='screen'){
  lintels.set(door,null);return null;
 }
 const x=(door.a.x+door.b.x)/2,y=(door.a.y+door.b.y)/2;
 const dx=door.b.x-door.a.x,dy=door.b.y-door.a.y;
 const trim=doorProportions(door);
 const lintel={x,y,w:Math.hypot(dx,dy)+trim.jambWidth,h:trim.headerDepth,
  angle:Math.atan2(dy,dx),bottom:HEADER,top:HEADER+trim.headerHeight};
 lintels.set(door,lintel);return lintel;
}
/** Clip the actual pitched span to a solid overhead footprint and its
 * height interval. A nearby beam cannot veto a weapon beside it. */
export function hitsReadyOverhead(from:Pt,fromY:number,to:Pt,toY:number,solid:ReadyOverhead):boolean{
 const r=.85;
 const reach=(solid.w+solid.h)/2+r;
 if(Math.min(from.x,to.x)>solid.x+reach||Math.max(from.x,to.x)<solid.x-reach||
    Math.min(from.y,to.y)>solid.y+reach||Math.max(from.y,to.y)<solid.y-reach||
    Math.max(fromY,toY)<solid.bottom-r||Math.min(fromY,toY)>solid.top+r)return false;
 const theta=solid.angle??0,c=Math.cos(theta),s=Math.sin(theta);
 const a=from.x-solid.x,b=from.y-solid.y,dx=to.x-from.x,dy=to.y-from.y;
 let lo=0,hi=1;
 for(const [origin,delta,min,max] of [
  [a*c+b*s,dx*c+dy*s,-solid.w/2-r,solid.w/2+r],
  [-a*s+b*c,-dx*s+dy*c,-solid.h/2-r,solid.h/2+r],
  [fromY,toY-fromY,solid.bottom-r,solid.top+r]
 ]){
  if(Math.abs(delta)<1e-8){if(origin<min||origin>max)return false;continue;}
  const a=(min-origin)/delta,b=(max-origin)/delta;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return false;
 }
 return true;
}
