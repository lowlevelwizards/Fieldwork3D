/** A service counter should face its public activity, not an arbitrary
 * empty corner. Reposition existing fixtures only, before queue dressing.
 * Both working faces and every existing reserved walking lane must survive. */
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
import {openSpaceSeams} from './spatial-design.ts';
import {boundaryLength,boundaryPair} from './architectural-boundaries.ts';
import {industrialFixtureLegal} from './industrial-clearance.ts';
import {publicFixtureLegal} from './public-furnishing.ts';
import {roomContainsPoint,roomContainsRectangle} from './room-footprint.ts';
import {counterApproachFor,SERVICE_COUNTERS} from './service-counter-access.ts';
import {fixtureServiceClear,requiresServiceApproach} from './fixture-service-clearance.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
import {rotatedFootprint,type QuarterTurn} from './prop-orientation.ts';
const facing=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}] as const;
const allowed=new Set(['checkout|sales','reception|waiting','lobby|reception','dining|reception','checkout|dining']);
const customerRoom=(r:Room)=>['sales','waiting','lobby','dining'].includes(r.purpose??'');
const staffRoom=(r:Room)=>['checkout','reception'].includes(r.purpose??'');
const inside=(r:Room,p:Pt)=>p.x>r.x+1&&p.x<r.x+r.w-1&&p.y>r.y+1&&p.y<r.y+r.h-1&&roomContainsPoint(r,p);
const overlap=(a:Obstacle,b:Obstacle)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+5&&Math.abs(a.y-b.y)<(a.h+b.h)/2+5;
const interfaces=(site:Site)=>openSpaceSeams(site).flatMap(seam=>{
 const a=site.rooms.find(r=>r.id===seam.roomA),b=site.rooms.find(r=>r.id===seam.roomB);
 if(!a||!b||a.polygon||b.polygon||!allowed.has(boundaryPair(a,b)))return [];
 const staff=staffRoom(a)&&customerRoom(b)?a:staffRoom(b)&&customerRoom(a)?b:null;
 if(!staff)return [];
 const customer=staff===a?b:a,span=seam.span,len=boundaryLength(span);
 if(len<104)return [];
 const vertical=Math.abs(span.a.x-span.b.x)<.05;
 if(!vertical&&Math.abs(span.a.y-span.b.y)>.05)return [];
 const turn:QuarterTurn=vertical?(customer.x>staff.x?1:3):(customer.y>staff.y?0:2);
 return [{staff,customer,span,len,turn}];
});
export type CounterInterface={staffRoomId:string;customerRoomId:string;fixture:string;x:number;y:number;customerClear:boolean;staffClear:boolean};
export function inspectCounterInterfaces(site:Site):CounterInterface[]{
 return interfaces(site).flatMap(({staff,customer,span,turn})=>site.cover.filter(o=>
  SERVICE_COUNTERS.has(o.fixture??'')&&inside(staff,o)&&o.orientation===turn&&
  pointToSegment(o,span)<=(turn%2?o.w:o.h)/2+36).map(o=>{
   const access=counterApproachFor(staff,o,site.cover,site);
   return {staffRoomId:staff.id,customerRoomId:customer.id,fixture:o.fixture!,x:o.x,y:o.y,
    customerClear:access.customerClear,staffClear:access.staffClear};
 }));
}
export function alignServiceBoundaries(site:Site,items:readonly Obstacle[]):Obstacle[]{
 const cover=[...items];
 if(site.architecturalTransitions!==1)return cover;
 const lanes=circulationReservations(site),critical=[...site.spawn,...site.enemies,site.entrance,site.objective,site.extract];
 let moved=0;
 const used=new Set<number>();
 for(const {staff,span,len,turn} of interfaces(site)){
  if(moved>=2)break;
  const i=cover.findIndex((o,j)=>!used.has(j)&&SERVICE_COUNTERS.has(o.fixture??'')&&inside(staff,o));
  if(i<0)continue;
  const old=cover[i],dims=rotatedFootprint(old,turn),normal=facing[turn];
  const halfDepth=(turn%2?dims.w:dims.h)/2,halfAlong=(turn%2?dims.h:dims.w)/2;
  const initialAccess=counterApproachFor(staff,old,cover,site);
  if(old.orientation===turn&&pointToSegment(old,span)<=halfDepth+36&&initialAccess.customerClear&&initialAccess.staffClear)continue;
  const baseline=cover.filter(o=>o!==old&&requiresServiceApproach(o.fixture)&&inside(staff,o)&&fixtureServiceClear(staff,o,cover));
  for(const fraction of [.24,.76,.32,.68]){
   if(fraction*len<halfAlong+10||(1-fraction)*len<halfAlong+10)continue;
   const offset=halfDepth+29;
   const p={x:span.a.x+(span.b.x-span.a.x)*fraction-normal.x*offset,
    y:span.a.y+(span.b.y-span.a.y)*fraction-normal.y*offset};
   const candidate:Obstacle={...old,...p,...dims,orientation:turn};
   if(!roomContainsRectangle(staff,{x:p.x-dims.w/2,y:p.y-dims.h/2,w:dims.w,h:dims.h},9))continue;
   if(cover.some((o,j)=>i!==j&&overlap(o,candidate)))continue;
   if(overlapsCirculationReservation(candidate,lanes,staff.id))continue;
   const radius=Math.hypot(dims.w,dims.h)/2;
   if(site.walls.some(w=>pointToSegment(p,w)<radius+2)||
    site.doors.some(d=>pointToSegment(p,d)<radius+35)||
    (site.openings??[]).some(d=>pointToSegment(p,d)<radius+32)||
    critical.some(q=>Math.abs(p.x-q.x)<dims.w/2+24&&Math.abs(p.y-q.y)<dims.h/2+24))continue;
   const next=cover.map((o,j)=>i===j?candidate:o);
   const access=counterApproachFor(staff,candidate,next,site);
   if(!access.customerClear||!access.staffClear||!fixtureServiceClear(staff,candidate,next))continue;
   if(baseline.some(o=>!fixtureServiceClear(staff,o,next)))continue;
   if(site.wholeZoneFurnishing===1&&cover.some((o,j)=>{
    if(j===i)return false;const r=site.rooms.find(q=>inside(q,o));
    if(!r)return false;
    const usable=(items:readonly Obstacle[])=>fixtureServiceClear(r,o,items)&&publicFixtureLegal(site,r,o,items)&&industrialFixtureLegal(site,r,o,items);
    return usable(cover)&&!usable(next);
   }))continue;
   cover[i]=candidate;used.add(i);moved++;break;
  }
 }
 return cover;
}
