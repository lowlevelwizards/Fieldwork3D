/** AD8b: enclosed link between the original building and an annex.
 * Convert a detached candidate using a genuinely exterior primary wall.
 * Keep a separate south-side exterior entry into the annex. All portals
 * are actual wall cuts, using the shared ordinary doorway-width contract.
 */
import type {Site,Room} from '../breach-site.ts';
import type {Pt,Segment,Door} from '../breach-core.ts';
import {ordinaryDoorOpeningWidth} from '../breach-door-proportions.ts';
import {addDetachedStructure} from './detached-structures.ts';
const p=(x:number,y:number):Pt=>({x,y});
const publicRoles=new Set(['living','dining','hallway','lobby','reception','waiting',
 'sales','stockroom','storage','service','loading','bay','workshop','equipment','maintenance','packing','office','cubicles']);
const linkId='AD8-LINK-ENTRY',serviceId='AD8-ANNEX-SERVICE';
const portal=(id:string,a:Pt,b:Pt):Door=>({id,a,b,kind:'hinged',hinge:'a',open:false,openedAt:-1});
export function addConnectedAnnex(site:Site,seed:number):Site|null{
 const detached=addDetachedStructure(site,seed);
 if(!detached)return null;
 const annex=detached.rooms.at(-1)!;
 const minX=Math.min(...site.rooms.map(r=>r.x)),maxX=Math.max(...site.rooms.map(r=>r.x+r.w));
 const minY=Math.min(...site.rooms.map(r=>r.y)),maxY=Math.max(...site.rooms.map(r=>r.y+r.h));
 const west=annex.x<minX,edge=west?minX:maxX,annexEdge=west?annex.x+annex.w:annex.x;
 const linkHalf=36,entryHalf=ordinaryDoorOpeningWidth(linkId)/2;
 const candidates=site.walls.flatMap((wall,index)=>{
  if(wall.a.x!==edge||wall.b.x!==edge)return [];
  const low=Math.min(wall.a.y,wall.b.y),high=Math.max(wall.a.y,wall.b.y);
  const lo=Math.max(low+linkHalf+18,minY+annex.h/2),hi=Math.min(high-linkHalf-18,maxY-annex.h/2-16);
  if(lo>hi)return [];
  const center=Math.round((lo+hi)/2);
  const host=site.rooms.find(r=>(west?r.x:r.x+r.w)===edge&&
    r.y<=center-linkHalf&&r.y+r.h>=center+linkHalf&&publicRoles.has(r.purpose??''));
  if(!host)return [];
  if([...site.doors,...(site.openings??[])].some(d=>
   Math.min(Math.abs(d.a.x-edge),Math.abs(d.b.x-edge))<18&&
   Math.min(d.a.y,d.b.y)<center+linkHalf+24&&Math.max(d.a.y,d.b.y)>center-linkHalf-24))return [];
  return [{wall,index,center,rank:(Math.imul(seed^0x77ab1,index+17)>>>0)%997}];
 }).sort((a,b)=>a.rank-b.rank);
 for(const {wall,index,center} of candidates){
  const dy=center-annex.y-annex.h/2;
  const shifted:Room={...annex,y:annex.y+dy};
  const move=(q:Pt)=>p(q.x,q.y+dy);
  const link:Room={id:'AD8-LINK-R1',zoneId:'AD8-LINK-R1',structureId:'ANNEX-1',
   x:Math.min(edge,annexEdge),y:center-linkHalf,w:Math.abs(edge-annexEdge),h:linkHalf*2,
   kind:'hall',purpose:'hallway',tone:1};
  if(site.rooms.some(r=>r.x<link.x+link.w&&r.x+r.w>link.x&&r.y<link.y+link.h&&r.y+r.h>link.y))continue;
  const a=p(edge,center-entryHalf),b=p(edge,center+entryHalf);
  const ascending=wall.a.y<wall.b.y;
  const primary=ascending?[{...wall,b:a},{...wall,a:b}]:[{...wall,b:b},{...wall,a:a}];
  const walls:Segment[]=site.walls.flatMap((w,i)=>i===index?primary:[w]);
  walls.push({a:p(link.x,link.y),b:p(link.x+link.w,link.y)},
   {a:p(link.x,link.y+link.h),b:p(link.x+link.w,link.y+link.h)});
  const south=shifted.y+shifted.h,midX=shifted.x+shifted.w/2;
  const serviceHalf=ordinaryDoorOpeningWidth(serviceId)/2;
  const sa=p(midX-serviceHalf,south),sb=p(midX+serviceHalf,south);
  for(const w of detached.walls.slice(site.walls.length)){
   const moved={...w,a:move(w.a),b:move(w.b)};
   if(moved.a.y===south&&moved.b.y===south){
    walls.push({a:moved.a,b:sa},{a:sb,b:moved.b});
   }else walls.push(moved);
  }
  const d=detached.doors.at(-1)!;
  const inner={...d,a:move(d.a),b:move(d.b)};
  return {...detached,rooms:[...site.rooms,shifted,link],walls,
   doors:[...site.doors,portal(linkId,a,b),inner,portal(serviceId,sa,sb)],
   planFamily:(site.planFamily??site.name)+' / connected annex'};
 }
 return null;
}
