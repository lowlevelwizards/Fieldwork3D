/** Build 141D: CPU occlusion rays produce a continuous directional visibility
 * polygon. The renderer only composites it; intelligence remains authoritative
 * in breach-game. Endpoints and cone edges are included for crisp corners. */
import {WALLS,COVER,type Pt,type Segment,type Door,type Obstacle} from './breach-core.ts';
import {opticalBlockerSegments} from './breach-optical-occlusion.ts';
import {angularRayBuckets} from './breach-ray-angle-buckets.ts';
export const VISION_HALF_ANGLE=1.15;
const cross=(ax:number,ay:number,bx:number,by:number)=>ax*by-ay*bx;
function rayHit(p:Pt,dx:number,dy:number,s:Segment,range:number){
  const ex=s.b.x-s.a.x,ey=s.b.y-s.a.y;
  const ox=s.a.x-p.x,oy=s.a.y-p.y,denom=cross(dx,dy,ex,ey);
  if(Math.abs(denom)<1e-8)return range;
  const t=cross(ox,oy,ex,ey)/denom;
  const u=cross(ox,oy,dx,dy)/denom;
  return t>=0&&u>=0&&u<=1?Math.min(range,t):range;
}
export function visionPolygon(origin:Pt,heading:number,range=240,
  walls:readonly Segment[]=WALLS,doors:readonly Door[]=[],lowObstructs=false,
  cover:readonly Obstacle[]=COVER,
  coveringSegments:readonly Segment[]=[]):Pt[]{
  return visionPolygonFromBlockers(origin,heading,range,
    opticalBlockerSegments(walls,doors,cover,lowObstructs,coveringSegments));
}

/** One fresh optical setup per height band in a single synchronous
 * presentation paint. No cross-frame geometry/door cache or stale LOS. */
export function createVisionPolygonSampler(walls:readonly Segment[],
  doors:readonly Door[],cover:readonly Obstacle[],coverings:(low:boolean)=>readonly Segment[]){
  let standing:readonly Segment[]|undefined,low:readonly Segment[]|undefined;
  return (origin:Pt,heading:number,range:number,lowObstructs:boolean):Pt[]=>{
    const blockers=lowObstructs?(low??=opticalBlockerSegments(walls,doors,cover,true,coverings(true))):
      (standing??=opticalBlockerSegments(walls,doors,cover,false,coverings(false)));
    return visionPolygonFromBlockers(origin,heading,range,blockers);
  };
}

function visionPolygonFromBlockers(origin:Pt,heading:number,range:number,
  blockers:readonly Segment[]):Pt[]{
  // Preserve every original angle sample and resulting polygon vertex.
  // Only the ray intersection loop is culled: segments outside the
  // enclosing square cannot intersect a finite ray of this range.
  const reach=Math.max(0,range),minX=origin.x-reach,maxX=origin.x+reach,
    minY=origin.y-reach,maxY=origin.y+reach;
  const rayBlockers=blockers.filter(edge=>
    Math.max(edge.a.x,edge.b.x)>=minX&&
    Math.min(edge.a.x,edge.b.x)<=maxX&&
    Math.max(edge.a.y,edge.b.y)>=minY&&
    Math.min(edge.a.y,edge.b.y)<=maxY);
  const angles:number[]=[];
  for(let i=0;i<=64;i++)
    angles.push(-VISION_HALF_ANGLE+2*VISION_HALF_ANGLE*i/64);
  // Preserve the historical endpoint ray sampling exactly, including
  // distant angle events; only ray/segment INTERSECTION uses the angular
  // broadphase. This prevents contour shape drift in existing missions.
  for(const line of blockers)for(const point of [line.a,line.b]){
    const absolute=Math.atan2(point.y-origin.y,point.x-origin.x);
    const delta=Math.atan2(Math.sin(absolute-heading),
      Math.cos(absolute-heading));
    if(Math.abs(delta)>VISION_HALF_ANGLE+.004)continue;
    for(const eps of [-.0015,0,.0015])
      angles.push(Math.max(-VISION_HALF_ANGLE,
        Math.min(VISION_HALF_ANGLE,delta+eps)));
  }
  angles.sort((a,b)=>a-b);
  const buckets=range>360?
    angularRayBuckets(origin,heading,rayBlockers,VISION_HALF_ANGLE):null;
  if(buckets)return conservativeLongRangePolygon(origin,heading,range,angles,buckets.candidates);
  const polygon:Pt[]=[{...origin}];
  let last=-Infinity;
  for(const delta of angles){
    if(delta-last<.0001)continue;
    last=delta;
    const angle=heading+delta,dx=Math.cos(angle),dy=Math.sin(angle);
    let hit=range;
    // Exact intersection: the buckets only reject segments which cannot
    // occupy this direction, never replace depth/occlusion geometry.
    for(const edge of rayBlockers){
      hit=Math.min(hit,rayHit(origin,dx,dy,edge,hit));
      if(hit<=.05)break;
    }
    polygon.push({x:origin.x+dx*hit,y:origin.y+dy*hit});
  }
  return polygon;
}

/** At long distances connecting a near endpoint ray to a far endpoint ray
 * can expose a sliver behind a grazing obstruction. Partition the cone at
 * every angular event (including coincident endpoint directions), then
 * restrict each sector's two endpoints to all segments spanning the sector.
 * A chord between two points on the observer side of every blocker stays
 * on that side. The small inward bias handles inclusive box-grazing tests.
 * Short-range historical polygons are untouched. */
function conservativeLongRangePolygon(origin:Pt,heading:number,range:number,
 angles:readonly number[],candidates:(delta:number)=>readonly Segment[]):Pt[]{
 const unique=angles.filter((a,i)=>i===0||a-angles[i-1]>1e-10);
 const polygon:Pt[]=[{...origin}];
 const lineDepth=(dx:number,dy:number,e:Segment)=>{
  const ex=e.b.x-e.a.x,ey=e.b.y-e.a.y,denom=cross(dx,dy,ex,ey);
  if(Math.abs(denom)<1e-12)return range;
  return Math.max(0,Math.min(range,cross(e.a.x-origin.x,e.a.y-origin.y,ex,ey)/denom));
 };
 for(let i=1;i<unique.length;i++){
  const a=unique[i-1],b=unique[i],mid=(a+b)/2;
  const ux=Math.cos(heading+a),uy=Math.sin(heading+a);
  const vx=Math.cos(heading+b),vy=Math.sin(heading+b);
  const mx=Math.cos(heading+mid),my=Math.sin(heading+mid);
  let left=range,right=range;
  for(const e of candidates(mid)){
   if(rayHit(origin,mx,my,e,range)>=range)continue;
   left=Math.min(left,lineDepth(ux,uy,e));
   right=Math.min(right,lineDepth(vx,vy,e));
  }
  const add=(x:number,y:number,d:number)=>{
   const reach=d<range?Math.max(0,d-.025):d;
   polygon.push({x:origin.x+x*reach,y:origin.y+y*reach});
  };
  add(ux,uy,left);add(vx,vy,right);
 }
 return polygon;
}
