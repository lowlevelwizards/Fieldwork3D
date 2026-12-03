/** Pre-furnishing local circulation reservations.
 * Constrain optional furniture only: a required sink/table/lift can still be
 * placed and the authoritative post-furnishing route check decides viability.
 * No path search or mutable global state is involved.
 */
import type {Site,Room} from '../breach-site.ts';
import {industrialAccessReservations} from './industrial-clearance.ts';
import {humanCirculationReservations} from './human-circulation-reservations.ts';
import {geometryCirculationReservations} from './geometry-circulation.ts';
import {openSpaceSeams} from './spatial-design.ts';
import {functionalSpacePlan} from './functional-space.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
export type CirculationReservation={
 roomId:string;kind:'door-approach'|'through-route';
 from:Pt;to:Pt;radius:number;sharedSpace?:true;humanPrimary?:true;
};
type SiteGeometry=Pick<Site,'rooms'|'doors'|'openings'> &
 Partial<Pick<Site,'archetype'|'walls'|'planFamily'|'spatialDesign'|'architecturalTransitions'|'windows'|'circulationDesign'|'industrialDesign'|'cover'>>;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const inBounds=(p:Pt,r:Room,margin=1)=>p.x>=r.x+margin&&
 p.x<=r.x+r.w-margin&&p.y>=r.y+margin&&p.y<=r.y+r.h-margin;
function roomPortal(room:Room,mid:Pt):Pt|null{
 const tolerance=2;
 if(mid.y>room.y+7&&mid.y<room.y+room.h-7){
  if(Math.abs(mid.x-room.x)<=tolerance)return {x:room.x+Math.min(54,room.w*.48),y:mid.y};
  if(Math.abs(mid.x-room.x-room.w)<=tolerance)return {x:room.x+room.w-Math.min(54,room.w*.48),y:mid.y};
 }
 if(mid.x>room.x+7&&mid.x<room.x+room.w-7){
  if(Math.abs(mid.y-room.y)<=tolerance)return {x:mid.x,y:room.y+Math.min(54,room.h*.48)};
  if(Math.abs(mid.y-room.y-room.h)<=tolerance)return {x:mid.x,y:room.y+room.h-Math.min(54,room.h*.48)};
 }
 return null;
}
/** The compiler emits no Door for a same-zone, open-plan room seam.
 * These are still real passages: without a reservation, the first bank of
 * desks can wall off the adjoining cubicle cells from the rest of the office.
 * Only synthesize a seam when its midpoint has no authoritative wall.
 */
function openPlanSeams(site:SiteGeometry):{a:Pt;b:Pt}[]{
 if(!['office','apartment','townhouse'].includes(site.archetype??'')||
   !site.walls)return [];
 const rooms=site.rooms.filter(r=>r.kind==='room'&&
   r.zoneId?.startsWith('ZONE-'));
 const seams:{a:Pt;b:Pt}[]=[];
 const clear=(p:Pt)=>!site.walls!.some(w=>pointToSegment(p,w)<2);
 for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++){
  const a=rooms[i],b=rooms[j];
  if(a.zoneId!==b.zoneId)continue;
  let midpoint:Pt|undefined,along:'x'|'y'|undefined,span=0;
  if(Math.abs(a.x+a.w-b.x)<.1||Math.abs(b.x+b.w-a.x)<.1){
   const lo=Math.max(a.y,b.y),hi=Math.min(a.y+a.h,b.y+b.h);
   span=hi-lo;midpoint={x:Math.abs(a.x+a.w-b.x)<.1?b.x:a.x,
    y:(lo+hi)/2};along='y';
  }else if(Math.abs(a.y+a.h-b.y)<.1||Math.abs(b.y+b.h-a.y)<.1){
   const lo=Math.max(a.x,b.x),hi=Math.min(a.x+a.w,b.x+b.w);
   span=hi-lo;midpoint={x:(lo+hi)/2,
    y:Math.abs(a.y+a.h-b.y)<.1?b.y:a.y};along='x';
  }
  if(!midpoint||!along||span<48||!clear(midpoint))continue;
  const half=Math.min(24,span/4);
  seams.push({a:{...midpoint,[along]:midpoint[along]-half},
   b:{...midpoint,[along]:midpoint[along]+half}});
 }
 return seams;
}
export function circulationReservations(site:SiteGeometry):CirculationReservation[]{
 const result:CirculationReservation[]=[];
 const realPortals=[...site.doors,...(site.openings??[]).filter(o=>site.architecturalTransitions!==1||o.kind!=='serving')];
 const seams=openPlanSeams(site);
 const sharedSeams=site.spatialDesign&&site.walls?openSpaceSeams({...site,walls:site.walls})
  .filter(s=>site.rooms.find(r=>r.id===s.roomA)?.purpose!==site.rooms.find(r=>r.id===s.roomB)?.purpose)
  .map(s=>s.span):[];
 const portals=[...realPortals,...seams,...sharedSeams];
 for(const room of site.rooms){
  if(room.kind==='hall')continue;
  const access:Pt[]=[];
  for(const portal of portals){
   const mid={x:(portal.a.x+portal.b.x)/2,
    y:(portal.a.y+portal.b.y)/2};
   const inside=roomPortal(room,mid);
   if(!inside||!inBounds(inside,room))continue;
   access.push(inside);
   const from={x:clamp(mid.x,room.x+4,room.x+room.w-4),
    y:clamp(mid.y,room.y+4,room.y+room.h-4)};
   result.push({roomId:room.id,kind:'door-approach',
    from,to:inside,radius:17});
   // Keep the opening usable even when a room has only one connection.
   // Unlike ordinary door-approach guidance, this reservation also applies
   // to mandatory desks/fixtures; it is actual continuous open floor.
   if(seams.includes(portal)||sharedSeams.includes(portal))result.push({roomId:room.id,
    kind:'through-route',from,to:inside,radius:17,...(sharedSeams.includes(portal)?{sharedSpace:true as const}:{})});
  }
  // A primary public-through room should not become an accidental solid
  // storage maze. A narrow center spine is an advisory optional-prop budget.
  // Keep the established primary-public-flow contracts unchanged, while
  // protecting new bedroom-to-service routes only in the family types where
  // the physical audit uncovered otherwise sealed interiors. Avoid shifting
  // unrelated seeded garage/clinic/combat scenarios (Stage 1 goldens).
  const extra=(site.archetype==='apartment'&&
    ['kitchen','living'].includes(room.purpose??''))||
   (site.archetype==='townhouse'&&room.purpose==='living')||
   (site.archetype==='office'&&['office','cubicles','meeting'].includes(room.purpose??''))||
   (site.archetype==='motel'&&room.purpose==='guest');
  if(access.length>=2&&(functionalSpacePlan(room).routePriority===3||extra)){
   const center={x:room.x+room.w/2,y:room.y+room.h/2};
   for(const from of access)result.push({
    roomId:room.id,kind:'through-route',from,to:center,radius:12});
  }
 }
 return [...result,...geometryCirculationReservations(site),...humanCirculationReservations(site),...industrialAccessReservations(site)];
}
export function overlapsCirculationReservation(
 obstacle:Pick<Obstacle,'x'|'y'|'w'|'h'>,
 reservations:readonly CirculationReservation[],roomId:string):boolean{
 for(const lane of reservations)if(lane.roomId===roomId){
  const length=Math.hypot(lane.to.x-lane.from.x,lane.to.y-lane.from.y);
  const samples=Math.max(1,Math.ceil(length/8));
  for(let i=0;i<=samples;i++){
   const t=i/samples;
   const x=lane.from.x+(lane.to.x-lane.from.x)*t;
   const y=lane.from.y+(lane.to.y-lane.from.y)*t;
   if(Math.abs(x-obstacle.x)<obstacle.w/2+lane.radius&&
      Math.abs(y-obstacle.y)<obstacle.h/2+lane.radius)return true;
  }
 }
 return false;
}
