import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt,type Segment} from '../breach-core.ts';
import {roomContainsRectangle,roomContainsPoint,roomFloorArea} from './room-footprint.ts';
import {describeSpatialDesign} from './spatial-design.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
import {fixtureServiceClear,requiresServiceApproach} from './fixture-service-clearance.ts';
import {publicFixtureLegal} from './public-furnishing.ts';
import {industrialFixtureLegal,industrialWorkPoints} from './industrial-clearance.ts';
import {maxSolidOccupancy} from './functional-space.ts';
import {roomSolidFootprint,withinOptionalFurnitureBudget} from './furniture-density.ts';
import {propDefinition} from './asset-catalog.ts';
export const directions:readonly Pt[]=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}];
export const inside=(r:Room,p:Pt)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h&&roomContainsPoint(r,p);
export const itemRect=(o:Obstacle,pad=0)=>({x:o.x-o.w/2-pad,y:o.y-o.h/2-pad,w:o.w+2*pad,h:o.h+2*pad});
export function installationItem(id:string,p:Pt,turn:0|1|2|3):Obstacle|null{
 const asset=propDefinition(id);if(!asset?.solid)return null;
 return {...p,w:turn%2?asset.depth:asset.width,h:turn%2?asset.width:asset.depth,fixture:id,low:asset.cover==='low',orientation:turn};
}
export const overlaps=(a:Obstacle,b:Obstacle,gap=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.y-b.y)<(a.h+b.h)/2+gap;
/** Exact segment/AABB intersection, including oblique structural walls. */
export function segmentHitsRect(s:Segment,r:{x:number;y:number;w:number;h:number}):boolean{
 let lo=0,hi=1;
 for(const axis of ['x','y'] as const){
  const start=s.a[axis],d=s.b[axis]-start,min=r[axis],max=min+(axis==='x'?r.w:r.h);
  if(Math.abs(d)<1e-8){if(start<min||start>max)return false;continue;}
  const a=(min-start)/d,b=(max-start)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return false;
 }
 return true;
}
const seamFixtures=new Set(['dining-table','meeting-table','coffee-table','sofa','rack','shelf','gondola-shelf','display-rack']);
/** Exact rectangular union containment using a partition into elementary
 * rectangles. Convex cells are supported individually; mixed polygon unions
 * deliberately decline instead of approximating missing corners. */
export function ownedInstallationFootprint(site:Site,rooms:readonly Room[],o:Obstacle,pad=8):boolean{
 const rect=itemRect(o,pad);
 if(rooms.some(r=>roomContainsRectangle(r,rect)))return true;
 if(!seamFixtures.has(o.fixture??'')||requiresServiceApproach(o.fixture)||industrialWorkPoints(o).length&&site.industrialDesign===1)return false;
 const owner=rooms.find(r=>inside(r,o));if(!owner)return false;
 const model=describeSpatialDesign(site),zone=model.zones.find(z=>z.roomIds.includes(owner.id));
 const cells=rooms.filter(r=>zone?.roomIds.includes(r.id)&&r.unitId===owner.unitId&&r.structureId===owner.structureId&&r.purpose===owner.purpose);
 if(cells.length<2||cells.some(r=>r.polygon))return false;
 const cut=(values:number[],min:number,max:number)=>[...new Set([min,max,...values.filter(v=>v>min&&v<max)])].sort((a,b)=>a-b);
 const xs=cut(cells.flatMap(r=>[r.x,r.x+r.w]),rect.x,rect.x+rect.w);
 const ys=cut(cells.flatMap(r=>[r.y,r.y+r.h]),rect.y,rect.y+rect.h);
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
  if(!cells.some(r=>roomContainsPoint(r,{x:(xs[i]+xs[i-1])/2,y:(ys[j]+ys[j-1])/2})))return false;
 }
 return ![...site.walls,...site.doors,...(site.openings??[])].some(s=>segmentHitsRect(s,rect));
}
/** Human access to shelf fronts, seats and beds is evaluated on the
 * same solid geometry as other work faces. This is an offline local
 * clearance predicate, not a claim of a complete live route. */
export function installationAccessClear(site:Site,room:Room,item:Obstacle,all:readonly Obstacle[]):boolean{
 if(site.specializedInstallations!==1)return true;
 const id=item.fixture??'',t=item.orientation??0,f=directions[t],side={x:-f.y,y:f.x};
 const depth=t%2?item.w/2:item.h/2,width=t%2?item.h/2:item.w/2;
 const point=(forward:number,lateral:number)=>({x:item.x+f.x*forward+side.x*lateral,y:item.y+f.y*forward+side.y*lateral});
 const free=(p:Pt)=>roomContainsRectangle(room,{...p,w:0,h:0},8)&&
  !site.walls.some(w=>pointToSegment(p,w)<9)&&
  !all.some(o=>o!==item&&Math.abs(o.x-p.x)<o.w/2+8&&Math.abs(o.y-p.y)<o.h/2+8);
 if(['rack','shelf','wall-shelf','display-rack','gondola-shelf','bookcase'].includes(id)){
  const front=[-.6,0,.6].map(k=>point(depth+16,Math.max(0,width-8)*k));
  return front.every(free);
 }
 if(['chair','office-chair','armchair','sofa','bar-stool'].includes(id))
  return [point(-depth-16,0),point(0,width+16),point(0,-width-16)].some(free);
 if(id==='bed')return [point(depth+16,0),point(0,width+16),point(0,-width-16)].some(free);
 return true;
}
export function installationValidator(site:Site){
 const lanes=circulationReservations(site),model=describeSpatialDesign(site);
 const anchors=[...site.spawn,...site.enemies,site.entrance,site.objective,site.extract];
 const portals=[...site.doors,...(site.openings??[])];
 const legal=(r:Room,o:Obstacle,all:readonly Obstacle[])=>fixtureServiceClear(r,o,all)&&publicFixtureLegal(site,r,o,all)&&industrialFixtureLegal(site,r,o,all)&&installationAccessClear(site,r,o,all);
 return (rooms:readonly Room[],existing:readonly Obstacle[],added:readonly Obstacle[],optional=false):boolean=>{
  if(!added.length)return false;
  const all=[...existing,...added];
  for(const [i,o] of added.entries()){
   const r=rooms.find(r=>inside(r,o));if(!r||!ownedInstallationFootprint(site,rooms,o))return false;
   if(existing.some(p=>overlaps(p,o,4))||added.some((p,j)=>j!==i&&overlaps(p,o,4)))return false;
   if(site.walls.some(w=>segmentHitsRect(w,itemRect(o,5))))return false;
   if(anchors.some(p=>Math.abs(p.x-o.x)<o.w/2+23&&Math.abs(p.y-o.y)<o.h/2+23))return false;
   if(portals.some(p=>pointToSegment(o,p)<Math.min(o.w,o.h)/2+17))return false;
   if(rooms.some(q=>overlapsCirculationReservation(o,lanes,q.id)))return false;
   if(!legal(r,o,all))return false;
  }
  // Only neighboring objects can lose a working face. Do not weaken the
  // prior service contract or allow a solid chair to occupy a service point.
  for(const p of existing){
   if(!added.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<Math.hypot(o.w,o.h)/2+Math.hypot(p.w,p.h)/2+48))continue;
   const r=site.rooms.find(q=>inside(q,p));
   if(r&&legal(r,p,existing)&&!legal(r,p,all))return false;
  }
  if(optional){
   const affected=rooms.filter(r=>added.some(o=>inside(r,o)));
   if(affected.some(r=>!withinOptionalFurnitureBudget(r,existing,added.filter(o=>inside(r,o)).reduce((n,o)=>n+o.w*o.h,0))))return false;
   const space=model.spaces.find(s=>rooms.some(r=>s.roomIds.includes(r.id)));
   const cells=site.rooms.filter(r=>space?.roomIds.includes(r.id));
   if(cells.length&&cells.reduce((n,r)=>n+roomSolidFootprint(r,all),0)>cells.reduce((n,r)=>n+roomFloorArea(r)*maxSolidOccupancy(r),0))return false;
  }
  return true;
 };
}
