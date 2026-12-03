/** Bounded operator-footprint mobility audit for generated doorway traffic.
 * No A* calls, global site mutation or additional map generation passes. */
import type {Site} from '../breach-site.ts';
import {OPERATOR_RADIUS,pointToSegment,doorLeafSegment,type Pt,
  type Obstacle,type Door} from '../breach-core.ts';
import {SQUEEZE_RADIUS} from '../breach-navigation.ts';
import {isFootstepObstacle} from '../breach-traversal-surfaces.ts';
export type MobilityIssue={doorId:string;kind:'blocked-approach'|
 'pinched-threshold'|'blocked-swing'|'blocked-flow'|'tight-approach';side?:number};
export type MobilityAudit={checkedDoors:number;issues:MobilityIssue[];
 blockedApproaches:number;pinchedThresholds:number;blockedSwings:number;
 blockedFlow:number;tightApproaches:number};
type AuditSite=Pick<Site,'doors'|'cover'> & Partial<Pick<Site,'walls'|'bounds'>>;
const distance=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const boxGap=(p:Pt,o:Obstacle)=>Math.hypot(
 Math.max(0,Math.abs(p.x-o.x)-o.w/2),
 Math.max(0,Math.abs(p.y-o.y)-o.h/2));
function free(site:AuditSite,p:Pt,r=OPERATOR_RADIUS){
 const b=site.bounds;
 return (!b||(p.x>=b.minX+13&&p.y>=b.minY+20&&
   p.x<=b.maxX-13&&p.y<=b.maxY-13))&&
   !(site.walls??[]).some(w=>pointToSegment(p,w)<r+1)&&
   !site.cover.some(o=>isFootstepObstacle(o)&&boxGap(p,o)<r+.1);
}
/** A scatter of individually clear points does not prove the doorway is
 * approachable. Traverse a tiny bounded lattice from the throat toward the
 * room: every edge is swept at the same body radius used by gameplay.
 * Small lateral adjustments permit a real, slightly bent entry path.
 * No global A* or mutation; bounded work for mobile map generation. */
function approachChannel(site:AuditSite,door:Door,side:number,r:number):boolean{
 const width=distance(door.a,door.b)||1;
 const center={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
 const tx=(door.b.x-door.a.x)/width,ty=(door.b.y-door.a.y)/width;
 const nx=-ty*side,ny=tx*side;
 const depths=[0,9,18,28,40,52];
 const offsets=[0,-8,8,-16,16];
 const point=(depth:number,offset:number):Pt=>({
   x:center.x+nx*depth+tx*offset,
   y:center.y+ny*depth+ty*offset
 });
 const sweep=(a:Pt,b:Pt)=>{
   const steps=Math.ceil(distance(a,b)/3);
   for(let i=1;i<=steps;i++){
    const t=i/steps;
    if(!free(site,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},r))
      return false;
   }
   return true;
 };
 let reachable=[point(0,0)].filter(p=>free(site,p,r));
 if(!reachable.length)return false;
 for(let i=1;i<depths.length;i++){
  const next:Pt[]=[];
  for(const offset of offsets){
   // The first segment is still inside the actual door frame, not inside
   // an adjacent wall. Beyond the jamb, small lateral steering is allowed.
   if(i===1&&Math.abs(offset)>width/2-r-1)continue;
   const at=point(depths[i],offset);
   if(!free(site,at,r))continue;
   if(reachable.some(from=>sweep(from,at)))next.push(at);
  }
  if(!next.length)return false;
  reachable=next;
 }
 return true;
}
/** Conservative per-door AABB broadphase. All lattice samples and the
 * moving leaf fit within this square, including body clearance. Long or
 * diagonal walls are kept by endpoint AABB intersection, not midpoint. */
function localDoorGeometry(site:AuditSite,center:Pt,width:number):AuditSite{
 const reach=Math.max(52+16+Math.max(OPERATOR_RADIUS,SQUEEZE_RADIUS)+2,width*2+8);
 const l=center.x-reach,r=center.x+reach,t=center.y-reach,b=center.y+reach;
 return {...site,walls:site.walls?.filter(w=>Math.max(w.a.x,w.b.x)>=l&&
   Math.min(w.a.x,w.b.x)<=r&&Math.max(w.a.y,w.b.y)>=t&&Math.min(w.a.y,w.b.y)<=b),
  cover:site.cover.filter(o=>o.x+o.w/2>=l&&o.x-o.w/2<=r&&
   o.y+o.h/2>=t&&o.y-o.h/2<=b)};
}
export function auditTacticalMobility(site:AuditSite,maxDoors=32,localize=true):MobilityAudit{
 const issues:MobilityIssue[]=[];
 const doors=site.doors.slice(0,Math.max(0,maxDoors));
 for(const door of doors){
  const width=distance(door.a,door.b)||1;
  const center={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
  const local=localize?localDoorGeometry(site,center,width):site;
  const tx=(door.b.x-door.a.x)/width,ty=(door.b.y-door.a.y)/width;
  if(door.kind!=='shutter'&&width<OPERATOR_RADIUS*2+4)
   issues.push({doorId:door.id,kind:'pinched-threshold'});
  for(const side of [-1,1]){
   let found=false;
   for(const depth of [19,24,30,38]){
    if(found)break;
    for(const offset of [0,-9,9,-16,16]){
     const p={x:center.x-ty*side*depth+tx*offset,
       y:center.y+tx*side*depth+ty*offset};
     if(free(local,p)){found=true;break;}
    }
   }
   if(!found){
     issues.push({doorId:door.id,kind:'blocked-approach',side});
     continue;
   }
   if(!approachChannel(local,door,side,OPERATOR_RADIUS)){
     // The operator can use a natural sideways squeeze when ordinary
     // shoulder clearance cannot pass; that is a mild circulation problem,
     // not a fully inaccessible doorway.
     issues.push({doorId:door.id,side,
       kind:approachChannel(local,door,side,SQUEEZE_RADIUS)?
         'tight-approach':'blocked-flow'});
   }
  }
  if(door.kind==='hinged'||door.kind===undefined){
   // A single partly-open pose can miss a desk that interrupts the arc
   // earlier or later. Sample the SAME moving leaf and clearance used by
   // the door motor; skip the hinge's unavoidable early jamb contact.
   const sweepSteps=Math.max(16,Math.ceil(width*1.54/2));
   const blocked=Array.from({length:sweepSteps},(_,i)=>(i+1)/sweepSteps)
    .some(fraction=>{
     if(fraction<.14)return false;
     const leaf=doorLeafSegment({...door,open:true,openFraction:fraction});
     return [.35,.55,.75,.94,.99].some(t=>{
      const p={x:leaf.a.x+(leaf.b.x-leaf.a.x)*t,
       y:leaf.a.y+(leaf.b.y-leaf.a.y)*t};
      return (local.walls??[]).some(w=>pointToSegment(p,w)<1.25)||
       local.cover.some(o=>boxGap(p,o)<1.25);
     });
    });
   if(blocked)issues.push({doorId:door.id,kind:'blocked-swing'});
  }
 }
 return {checkedDoors:doors.length,issues,
   blockedApproaches:issues.filter(i=>i.kind==='blocked-approach').length,
   pinchedThresholds:issues.filter(i=>i.kind==='pinched-threshold').length,
   blockedSwings:issues.filter(i=>i.kind==='blocked-swing').length,
   blockedFlow:issues.filter(i=>i.kind==='blocked-flow').length,
   tightApproaches:issues.filter(i=>i.kind==='tight-approach').length};
}
