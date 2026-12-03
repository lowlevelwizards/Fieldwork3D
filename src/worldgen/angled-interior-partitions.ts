/** AD7a: real angled internal privacy/divider walls in generous rooms.
 * Room rectangles remain the authoritative floor and roof footprint. An
 * angled partition has one attached end and one free end, never encloses
 * a phantom triangular room, and uses the ordinary static wall channel.
 * Run after furnishing so no new wall can cut through an existing fixture.
 */
import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,segmentsCross,withTemporarySiteGeometry,passable,route,type Pt,type Segment} from '../breach-core.ts';
const roles=new Set(['living','lobby','waiting','reception','sales','dining','cubicles']);
const lerp=(s:Segment,t:number):Pt=>({x:s.a.x+(s.b.x-s.a.x)*t,y:s.a.y+(s.b.y-s.a.y)*t});
const length=(s:Segment)=>Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y);
const dist=(p:Pt,q:Pt)=>Math.hypot(p.x-q.x,p.y-q.y);
const inside=(r:Room,p:Pt,margin=0)=>p.x>=r.x+margin&&p.x<=r.x+r.w-margin&&p.y>=r.y+margin&&p.y<=r.y+r.h-margin;
const clearance=(a:Segment,b:Segment)=>segmentsCross(a,b)?0:
 Math.min(pointToSegment(a.a,b),pointToSegment(a.b,b),pointToSegment(b.a,a),pointToSegment(b.b,a));
function clearCover(site:Site,wall:Segment):boolean{
 // Expand every existing rectangle, including window and non-solid detail
 // footprints. Conservative rejection is preferable to moving furniture.
 return site.cover.every(o=>{
  const left=o.x-o.w/2-14,right=o.x+o.w/2+14,top=o.y-o.h/2-14,bottom=o.y+o.h/2+14;
  const a={x:left,y:top},b={x:right,y:top},c={x:right,y:bottom},d={x:left,y:bottom};
  return ![wall.a,wall.b].some(p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom)&&
   ![{a,b},{a:b,b:c},{a:c,b:d},{a:d,b:a}].some(edge=>clearance(wall,edge)<.01);
 });
}
export function addAngledInteriorPartition(site:Site,seed:number):Site{
 if(site.archetype==='apartment'||site.archetype==='motel')return site;
 const landmarks=[site.objective,site.extract,...site.spawn,...site.enemies];
 const portals=[...site.doors,...(site.openings??[])];
 const options:{wall:Segment;room:Room;score:number}[]=[];
 for(const [ri,room] of site.rooms.entries()){
  if(room.unitId||!roles.has(room.purpose??'')||room.w<150||room.h<150)continue;
  for(const [wi,host] of site.walls.entries()){
   const horizontal=host.a.y===host.b.y,vertical=host.a.x===host.b.x;
   if((!horizontal&&!vertical)||length(host)<98)continue;
   const boundary=horizontal?(host.a.y===room.y||host.a.y===room.y+room.h):
    (host.a.x===room.x||host.a.x===room.x+room.w);
   if(!boundary)continue;
   for(const t of [.3,.5,.7])for(const sign of [-1,1]){
    const a=lerp(host,t);
    if(!inside(room,a)||dist(a,host.a)<26||dist(a,host.b)<26)continue;
    const center={x:room.x+room.w/2,y:room.y+room.h/2};
    const b=horizontal?{x:a.x+sign*30,y:a.y+Math.sign(center.y-a.y)*46}:
     {x:a.x+Math.sign(center.x-a.x)*46,y:a.y+sign*30};
    if(!inside(room,b,38))continue;
    const wall={a,b};
    if(landmarks.some(p=>pointToSegment(p,wall)<32)||
      portals.some(p=>clearance(wall,p)<42)||!clearCover(site,wall))continue;
    if(site.walls.some((w,i)=>i!==wi&&clearance(wall,w)<24))continue;
    const score=(Math.imul(seed^0x54c37a1,(ri+1)*137+(wi+1)*193+Math.round(t*100)*17+sign*71)>>>0)%101;
    options.push({wall,room,score});
   }
  }
 }
 options.sort((a,b)=>a.score-b.score);
 // At most two full geometry checks. The free tip has room to pass on
 // both sides, and actual movement/route predicates must confirm it.
 for(const {wall,room} of options.slice(0,2)){
  const dx=wall.b.x-wall.a.x,dy=wall.b.y-wall.a.y,len=length(wall);
  const mid=lerp(wall,.65),normal={x:-dy/len*20,y:dx/len*20};
  const a={x:mid.x+normal.x,y:mid.y+normal.y},b={x:mid.x-normal.x,y:mid.y-normal.y};
  if(!inside(room,a,12)||!inside(room,b,12))continue;
  const candidate={...site,walls:[...site.walls,wall],planFamily:(site.planFamily??site.name)+' / angled divider'};
  if(withTemporarySiteGeometry(candidate,()=>passable(a)&&passable(b)&&route(a,b).length>0))
   return candidate;
 }
 return site;
}
