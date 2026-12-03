import type {Site,Room} from '../breach-site.ts';
import {pointToSegment,type Obstacle,type Pt} from '../breach-core.ts';
import type {CirculationReservation} from './circulation-reservations.ts';
import {roomContainsPoint,roomContainsRectangle} from './room-footprint.ts';
import {counterApproachFor,SERVICE_COUNTERS} from './service-counter-access.ts';
type Geometry=Pick<Site,'rooms'|'doors'|'openings'>&Partial<Pick<Site,'industrialDesign'|'walls'|'cover'>>;
const directions:readonly Pt[]=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}];
const workFixtures=new Set(['vehicle-lift','workbench','tool-chest','tool-rack','parts-bin','rack','shelf','packing-station','generator','tank','control-panel','compressor','utility-sink','laundry-machine']);
const workRoom=new Set(['bay','workshop','parts','storage','loading','packing','equipment','control','maintenance','service']);
const overlapPoint=(o:Obstacle,p:Pt,margin:number)=>Math.abs(o.x-p.x)<o.w/2+margin&&Math.abs(o.y-p.y)<o.h/2+margin;
export function industrialWorkPoints(item:Obstacle):Pt[]{
 if(!workFixtures.has(item.fixture??''))return [];
 const f=directions[item.orientation??0],side={x:-f.y,y:f.x};
 const d=f.x?item.w/2:item.h/2,w=f.x?item.h/2:item.w/2;
 if(item.fixture==='vehicle-lift'){
  // Clear service access on both long sides of the represented lift.
  const tangent=item.w>=item.h?{x:0,y:1}:{x:1,y:0};
  const span=item.w>=item.h?item.h/2:item.w/2;
  return [-1,1].flatMap(sign=>[-.32,.32].map(frac=>({x:item.x+tangent.x*sign*(span+17)+(tangent.y?item.w*frac:0),y:item.y+tangent.y*sign*(span+17)+(tangent.x?item.h*frac:0)})));
 }
 const spread=Math.max(0,w-11);
 return [-.65,0,.65].map(t=>({x:item.x+f.x*(d+17)+side.x*spread*t,y:item.y+f.y*(d+17)+side.y*spread*t}));
}
export function industrialFixtureLegal(site:Geometry,room:Room,item:Obstacle,all:readonly Obstacle[]):boolean{
 if(site.industrialDesign!==1||!workRoom.has(room.purpose??'')&&!SERVICE_COUNTERS.has(item.fixture??''))return true;
 if(SERVICE_COUNTERS.has(item.fixture??'')){
  const a=counterApproachFor(room,item,all,site);
  if(!a.customerClear||!a.staffClear||!roomContainsPoint(room,a.customer)||!roomContainsPoint(room,a.staff))return false;
 }
 return industrialWorkPoints(item).every(p=>
  roomContainsRectangle(room,{...p,w:0,h:0},9)&&
  !(site.walls??[]).some(w=>pointToSegment(p,w)<10)&&
  !all.some(o=>o!==item&&overlapPoint(o,p,10)));
}
/** Reserve the throat of genuine wide loading/service openings, without
 * assuming a simulated vehicle can turn in the room. Every point lies on
 * actual room floor; serving hatches and windows are never access lanes. */
function industrialAccessCandidates(site:Geometry):{roomId:string;portalId:string;radius:number;from:Pt;to:Pt;available:boolean}[]{
 const results:{roomId:string;portalId:string;radius:number;from:Pt;to:Pt;available:boolean}[]=[];
 const portals=[...site.doors.filter(d=>d.kind==='shutter'||d.id==='SERVICE'),...(site.openings??[]).filter(o=>o.kind==='wide')];
 for(const d of portals){
  const len=Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y);if(len<30)continue;
  const p={x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2};
  const nx=-(d.b.y-d.a.y)/len,ny=(d.b.x-d.a.x)/len;
  const radius=d.id==='SERVICE'?15:Math.min(25,len/2-8);
  for(const room of site.rooms.filter(r=>workRoom.has(r.purpose??''))){
   for(const sign of [-1,1]){
    const point=(depth:number)=>({x:p.x+nx*sign*depth,y:p.y+ny*sign*depth});
    if(!roomContainsPoint(room,point(12))||roomContainsPoint(room,point(-12)))continue;
    const from=point(radius+1);
    const to=[72,58,44,32].map(point).find(q=>roomContainsRectangle(room,{...q,w:0,h:0},radius));
    const available=!!to&&roomContainsRectangle(room,{...from,w:0,h:0},radius);
    results.push({roomId:room.id,portalId:d.id,from,to:to??from,radius,available});
   }
  }
 }
 return results;
}
export function industrialAccessReservations(site:Geometry):CirculationReservation[]{
 if(site.industrialDesign!==1)return [];
 return industrialAccessCandidates(site).filter(l=>l.available).map(({roomId,from,to,radius})=>({roomId,from,to,radius,kind:'door-approach',humanPrimary:true}));
}
export function inspectIndustrialAccess(site:Geometry){
 const lanes=industrialAccessCandidates(site);
 return lanes.map(l=>{
  const room=site.rooms.find(r=>r.id===l.roomId)!;
  const n=Math.max(1,Math.ceil(Math.hypot(l.to.x-l.from.x,l.to.y-l.from.y)/4));
  const blocked=!l.available||Array.from({length:n+1},(_,i)=>({x:l.from.x+(l.to.x-l.from.x)*i/n,y:l.from.y+(l.to.y-l.from.y)*i/n})).some(p=>
   !roomContainsRectangle(room,{...p,w:0,h:0},l.radius)||
   (site.walls??[]).some(w=>pointToSegment(p,w)<l.radius)||
   (site.cover??[]).some(o=>overlapPoint(o,p,l.radius)));
  return {roomId:l.roomId,portalId:l.portalId,width:l.radius*2,length:Math.hypot(l.to.x-l.from.x,l.to.y-l.from.y),blocked};
 });
}
