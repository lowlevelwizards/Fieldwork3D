/** AD9c: geometry-aware seam and through-route reservations. Pure static
 * planning, no A* or global state. Only the newly authored geometry cohort
 * uses these extra reservations; legacy room layouts retain their policy.
 */
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Pt,type Segment} from '../breach-core.ts';
import {roomContainsRectangle} from './room-footprint.ts';
import {roomSideContacts} from './independent-partitions.ts';
import type {CirculationReservation} from './circulation-reservations.ts';
type Geometry=Pick<Site,'rooms'|'doors'|'openings'> & Partial<Pick<Site,'walls'|'planFamily'|'architecturalTransitions'>>;
const radius=12;
export const geometryCirculationRoom=(site:Geometry,r:Room)=>!!r.polygon||!!r.structureId||
 !!site.planFamily?.includes('compound alcove')||!!site.planFamily?.includes('staggered partitions');
const inside=(r:Room,p:Pt,margin=radius)=>roomContainsRectangle(r,{...p,w:0,h:0},margin);
const clear=(p:Pt,walls:readonly Segment[])=>walls.every(w=>pointToSegment(p,w)>=radius);
const midpoint=(s:Segment):Pt=>({x:(s.a.x+s.b.x)/2,y:(s.a.y+s.b.y)/2});
/** A genuine seam must have an operator-width gap in the actual walls,
 * not merely an unblocked midpoint. Do not count a real door twice. */
export function geometrySeams(site:Geometry):{roomId:string;point:Pt;inward:Pt}[]{
 if(!site.walls)return [];
 const walls=site.walls,result:{roomId:string;point:Pt;inward:Pt}[]=[];
 const real=[...site.doors,...(site.openings??[]).filter(o=>site.architecturalTransitions!==1||o.kind!=='serving')];
 for(const [i,r] of site.rooms.entries()){
  if(r.kind==='hall'||!r.zoneId||r.polygon||!geometryCirculationRoom(site,r))continue;
  for(const side of ['north','south','west','east'] as const){
   const horizontal=side==='north'||side==='south';
   const coord=side==='north'?r.y:side==='south'?r.y+r.h:side==='west'?r.x:r.x+r.w;
   const inward=horizontal?{x:0,y:side==='north'?1:-1}:{x:side==='west'?1:-1,y:0};
   for(const c of roomSideContacts(site.rooms,i,side)){
    const other=c.neighbor===undefined?undefined:site.rooms[c.neighbor];
    if(!other||other.zoneId!==r.zoneId||other.polygon||c.hi-c.lo<48)continue;
    for(const fraction of [.5,.3,.7]){
     const q=c.lo+(c.hi-c.lo)*fraction;
     if(q-c.lo<20||c.hi-q<20)continue;
     const p=horizontal?{x:q,y:coord}:{x:coord,y:q};
     if(real.some(d=>Math.hypot(midpoint(d).x-p.x,midpoint(d).y-p.y)<32))continue;
     if(![-16,0,16].every(t=>clear(horizontal?{x:q+t,y:coord}:{x:coord,y:q+t},walls)))continue;
     result.push({roomId:r.id,point:p,inward});break;
    }
   }
  }
 }
 return result;
}
export function geometryCirculationReservations(site:Geometry):CirculationReservation[]{
 if(!site.walls||!site.rooms.some(r=>geometryCirculationRoom(site,r)))return [];
 const walls=site.walls,result:CirculationReservation[]=[];
 const seams=geometrySeams(site);
 const safeLeg=(r:Room,a:Pt,b:Pt)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8));
  return Array.from({length:n+1},(_,i)=>({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}))
    .every(p=>inside(r,p)&&clear(p,walls));
 };
 for(const r of site.rooms){
  if(r.kind==='hall'||!geometryCirculationRoom(site,r))continue;
  const access:Pt[]=[];
  const approaches=[...seams.filter(s=>s.roomId===r.id).map(s=>({p:s.point,n:s.inward})),
   ...[...site.doors,...(site.openings??[]).filter(o=>site.architecturalTransitions!==1||o.kind!=='serving')].flatMap(d=>{
    const p=midpoint(d),dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,len=Math.hypot(dx,dy);
    if(len<32)return [];
    return [-1,1].map(sign=>({p,n:{x:-dy/len*sign,y:dx/len*sign}}))
     .filter(({n})=>inside(r,{x:p.x+n.x*14,y:p.y+n.y*14})&&
      !inside(r,{x:p.x-n.x*14,y:p.y-n.y*14},0));
   })];
  for(const {p,n} of approaches){
   const from={x:p.x+n.x*14,y:p.y+n.y*14};
   const to=[48,36,24].map(d=>({x:p.x+n.x*d,y:p.y+n.y*d})).find(q=>safeLeg(r,from,q));
   if(!to||access.some(a=>Math.hypot(a.x-to.x,a.y-to.y)<10))continue;
   access.push(to);result.push({roomId:r.id,kind:'through-route',from,to,radius});
  }
  if(access.length<2)continue;
  const centers=[{x:r.x+r.w/2,y:r.y+r.h/2},
   ...[.3,.5,.7].flatMap(y=>[.3,.5,.7].map(x=>({x:r.x+r.w*x,y:r.y+r.h*y})))];
  const hub=centers.filter(p=>inside(r,p)&&access.every(a=>safeLeg(r,a,p)))
   .sort((a,b)=>access.reduce((s,p)=>s+Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y),0))[0];
  if(hub)for(const from of access)result.push({roomId:r.id,kind:'through-route',from,to:hub,radius});
 }
 return result;
}
