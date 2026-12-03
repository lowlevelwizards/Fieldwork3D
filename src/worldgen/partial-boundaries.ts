/** A low divider is existing physical cover, not an invented wall system.
 * Anchor to mixed-use seams only, keep their middle walking lane clear,
 * and reject any candidate that obstructs an existing physical approach. */
import type {Site} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
import {openSpaceSeams} from './spatial-design.ts';
import {boundaryPolicy,boundaryLength,boundaryMid} from './architectural-boundaries.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
const overlaps=(a:Obstacle,b:Obstacle)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+6&&Math.abs(a.y-b.y)<(a.h+b.h)/2+6;
export function addPartialBoundaries(site:Site,seed:number):Site{
 if(site.architecturalTransitions!==1)return site;
 const seams=openSpaceSeams(site),lanes=circulationReservations(site);
 const cover=site.cover.slice(),critical=[...site.spawn,...site.enemies,site.entrance,site.objective,site.extract];
 let added=0;
 for(const seam of seams){
  if(added>=2)break;
  const a=site.rooms.find(r=>r.id===seam.roomA)!,b=site.rooms.find(r=>r.id===seam.roomB)!;
  if(!a||!b||a.polygon||b.polygon||a.purpose===b.purpose||!boundaryPolicy(site.archetype,a,b).partial)continue;
  const len=boundaryLength(seam.span),vertical=Math.abs(seam.span.a.x-seam.span.b.x)<.05;
  if(len<152||(!vertical&&Math.abs(seam.span.a.y-seam.span.b.y)>.05))continue;
  // Leave some fully open plans; deterministic per boundary, no shared RNG.
  if((seed+a.id.length+b.id.charCodeAt(b.id.length-1))%3===1)continue;
  const ux=(seam.span.b.x-seam.span.a.x)/len,uy=(seam.span.b.y-seam.span.a.y)/len;
  const size=Math.min(56,Math.floor(len/2)-34);
  if(size<32)continue;
  const order=(seed+added)%2===0?[0,1]:[1,0];
  for(const side of order){
   const t=side===0?10+size/2:len-10-size/2;
   const p={x:seam.span.a.x+ux*t,y:seam.span.a.y+uy*t};
   const obj:Obstacle={...p,w:vertical?9:size,h:vertical?size:9,low:true,fixture:'half-wall',material:'brick'};
   if(critical.some(q=>Math.abs(q.x-p.x)<obj.w/2+22&&Math.abs(q.y-p.y)<obj.h/2+22))continue;
   if(cover.some(o=>overlaps(o,obj)))continue;
   if([...site.doors,...(site.openings??[])].some(d=>pointToSegment(p,d)<size/2+32))continue;
   if((site.windows??[]).some(w=>Math.hypot(p.x-w.x,p.y-w.y)<size/2+24))continue;
   if([a.id,b.id].some(id=>overlapsCirculationReservation(obj,lanes,id)))continue;
   const probes:Pt[]=[-.5,0,.5].map(f=>({x:p.x+ux*size*f,y:p.y+uy*size*f}));
   if(probes.some(q=>site.walls.some(w=>pointToSegment(q,w)<6)))continue;
   cover.push(obj);added++;break;
  }
 }
 return added?{...site,cover}:site;
}
