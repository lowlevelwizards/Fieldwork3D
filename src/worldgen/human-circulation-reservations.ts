/** Static architectural reservations for new maps only. The real floor and
 * collision geometry determines legal lanes; no runtime movement changes. */
import type {Room,Site} from '../breach-site.ts';
import {pointToSegment,type Pt,type Segment,type Obstacle} from '../breach-core.ts';
import {roomContainsRectangle,roomContainsPoint} from './room-footprint.ts';
import {boundaryLength,boundaryMid} from './architectural-boundaries.ts';
import {openSpaceSeams} from './spatial-design.ts';
import {circulationClass} from './circulation-network.ts';
import type {CirculationReservation} from './circulation-reservations.ts';
type Geometry=Pick<Site,'rooms'|'doors'|'openings'>&Partial<Pick<Site,'walls'|'windows'|'cover'|'archetype'|'architecturalTransitions'|'circulationDesign'>>;
const sensitiveWet=new Set(['bathroom','half-bath','restroom']);
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
function within(r:Room,p:Pt,radius:number){
 return roomContainsRectangle(r,{x:p.x,y:p.y,w:0,h:0},radius);
}
function solidDistance(p:Pt,o:Obstacle){
 return Math.hypot(Math.max(0,Math.abs(p.x-o.x)-o.w/2),Math.max(0,Math.abs(p.y-o.y)-o.h/2));
}
export function humanCirculationReservations(site:Geometry):CirculationReservation[]{
 if(site.circulationDesign!==1||!site.walls)return [];
 const walls=site.walls,cover=site.cover??[],results:CirculationReservation[]=[];
 const structural=cover.filter(o=>['half-wall','support-column','window-sill','glass-barrier'].includes(o.fixture??''));
 const segments:Segment[]=[...site.doors,...(site.openings??[]).filter(o=>o.kind!=='serving'),
  ...openSpaceSeams({...site,walls}).map(s=>s.span)];
 for(const r of site.rooms){
  const cls=circulationClass(r),wet=sensitiveWet.has(r.purpose??'');
  const radius=cls==='primary'?13:10;
  const access:Pt[]=[];
  const safe=(p:Pt,margin=radius)=>within(r,p,margin)&&walls.every(w=>pointToSegment(p,w)>=margin+1)&&structural.every(o=>solidDistance(p,o)>=margin);
  const leg=(a:Pt,b:Pt)=>Array.from({length:Math.max(2,Math.ceil(dist(a,b)/6))+1},(_,i,arr?:unknown)=>i).every(i=>{
   const n=Math.max(2,Math.ceil(dist(a,b)/6)),t=i/n;
   return safe({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},radius);
  });
  for(const s of segments){
   const len=boundaryLength(s);if(len<24)continue;
   const m=boundaryMid(s),nx=-(s.b.y-s.a.y)/len,ny=(s.b.x-s.a.x)/len;
   for(const sign of [-1,1]){
    if(!roomContainsPoint(r,{x:m.x+nx*sign*12,y:m.y+ny*sign*12})||
       roomContainsPoint(r,{x:m.x-nx*sign*12,y:m.y-ny*sign*12}))continue;
    const from={x:m.x+nx*sign*(radius+2),y:m.y+ny*sign*(radius+2)};
    const to=(wet?[28,22,18]:[48,38,28,20]).map(d=>({x:m.x+nx*sign*d,y:m.y+ny*sign*d})).find(p=>leg(from,p));
    if(!to||access.some(p=>dist(p,to)<10))continue;
    access.push(to);
    results.push({roomId:r.id,kind:'door-approach',from,to,radius,
     ...(wet||cls==='primary'?{humanPrimary:true as const}:{})});
   }
  }
  if(access.length<2||wet||cls==='private')continue;
  const candidates=[.5,.3,.7].flatMap(y=>[.5,.3,.7].map(x=>({x:r.x+r.w*x,y:r.y+r.h*y})));
  const hub=candidates.filter(p=>safe(p)&&access.every(a=>leg(a,p))).sort((a,b)=>
   access.reduce((s,p)=>s+dist(a,p)-dist(b,p),0))[0];
  if(hub)for(const from of access)results.push({roomId:r.id,kind:'through-route',from,to:hub,radius,
   ...(cls==='primary'||cls==='public'?{humanPrimary:true as const}:{})});
 }
 return results;
}
