/** AD7d pilot: clip one genuinely exposed room corner. This is an explicit
 * prototype, not a normal generator hook. Keep both wall stubs intact,
 * preserve doors/windows, and never alter another room's floor ownership.
 */
import type {Site,Room} from '../breach-site.ts';
import type {Pt,Segment} from '../breach-core.ts';
import {roomBoundary,roomContainsPoint,roomContainsRectangle,validRoomPolygon} from './room-footprint.ts';
const eq=(a:Pt,b:Pt)=>a.x===b.x&&a.y===b.y;
const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
const along=(a:Pt,b:Pt,n:number):Pt=>({x:a.x+(b.x-a.x)*n/dist(a,b),y:a.y+(b.y-a.y)*n/dist(a,b)});
const overlapBox=(r:Room,left:number,top:number,right:number,bottom:number)=>
 r.x<=right&&r.x+r.w>=left&&r.y<=bottom&&r.y+r.h>=top;
export function prototypeChamferRoom(site:Site,roomId:string,corner:0|1|2|3,cut=40):Site|null{
 const room=site.rooms.find(r=>r.id===roomId);
 if(!room||room.polygon||room.unitId||room.kind!=='room'||
   !Number.isFinite(cut)||cut<24||cut>64||Math.min(room.w,room.h)<cut*2+32)return null;
 const points=roomBoundary(room),p=points[corner],prev=points[(corner+3)%4],next=points[(corner+1)%4];
 const a=along(p,prev,cut),b=along(p,next,cut);
 const left=Math.min(p.x,a.x,b.x),right=Math.max(p.x,a.x,b.x);
 const top=Math.min(p.y,a.y,b.y),bottom=Math.max(p.y,a.y,b.y);
 // Conservative exclusion: even another room touching this corner's box
 // prevents clipping. Never create an accidental internal wedge or opening.
 if(site.rooms.some(r=>r!==room&&overlapBox(r,left,top,right,bottom)))return null;
 const adjoining=(direction:Pt)=>site.walls.map((w,i)=>({w,i})).filter(({w})=>{
  const other=eq(w.a,p)?w.b:eq(w.b,p)?w.a:null;
  if(!other||dist(other,p)<cut+26)return false;
  return (other.x-p.x)*(direction.y-p.y)===(other.y-p.y)*(direction.x-p.x)&&
   (other.x-p.x)*(direction.x-p.x)+(other.y-p.y)*(direction.y-p.y)>0;
 });
 const first=adjoining(prev),second=adjoining(next);
 if(first.length!==1||second.length!==1||first[0].i===second[0].i)return null;
 const polygon=points.flatMap((v,i)=>i===corner?[a,b]:[{...v}]);
 const clipped:Room={...room,polygon};
 if(!validRoomPolygon(clipped))return null;
 // Refuse geometry with any existing fixture or landmark in the cut zone.
 // Exact room containment, not the bounding box, is authoritative.
 const landmarks=[site.entrance,site.extract,site.objective,...site.spawn,...site.enemies];
 if(landmarks.some(v=>roomContainsPoint(room,v)&&!roomContainsRectangle(clipped,{x:v.x,y:v.y,w:0,h:0},12)))return null;
 if(site.cover.some(o=>overlapBox(room,o.x-o.w/2,o.y-o.h/2,o.x+o.w/2,o.y+o.h/2)&&
   !roomContainsRectangle(clipped,{x:o.x-o.w/2,y:o.y-o.h/2,w:o.w,h:o.h},2)))return null;
 // This pilot accepts only an unfurnished window-free geometry snapshot.
 // Later generation must separately validate all derived scene metadata.
 if(site.windows?.length||site.cover.length||site.dressing?.length)return null;
 const trim=(w:Segment,to:Pt):Segment=>eq(w.a,p)?{...w,a:to}:{...w,b:to};
 const walls=site.walls.map((w,i)=>i===first[0].i?trim(w,a):i===second[0].i?trim(w,b):w);
 walls.push({a,b});
 return {...site,rooms:site.rooms.map(r=>r===room?clipped:r),walls};
}

/** Deterministic, bounded opt-in pilot selection. No RNG stream is consumed. */
export function selectChamferPrototype(site:Site,seed:number,domestic=false):Site|null{
 if(site.archetype==='apartment'||site.archetype==='motel')return null;
 const roles=new Set(['living','sales','dining','lobby','reception','waiting','cubicles','storage',...(domestic?['bedroom','study']:[])]);
 const candidates=site.rooms.flatMap((room,index)=>roles.has(room.purpose??'')?
  ([0,1,2,3] as const).map(corner=>({room,corner,rank:(Math.imul(seed^0x67ab31,index*97+corner*73+1)>>>0)%997})):[]);
 candidates.sort((a,b)=>a.rank-b.rank);
 for(const {room,corner} of candidates.slice(0,32)){
  const cut=Math.min(48,Math.floor((Math.min(room.w,room.h)-32)/2));
  const next=prototypeChamferRoom(site,room.id,corner,cut);
  if(next)return {...next,planFamily:(site.planFamily??site.name)+' / chamfer pilot'};
 }
 return null;
}
/** Conservative post-furnishing guard. Reject any cover whose AABB crosses
 * the clipped room boundary, including a prop entirely in its missing corner.
 * Other rooms and exterior structures remain unchanged. */
export function chamferPlacementValid(site:Site):boolean{
 const polygons=site.rooms.filter(r=>r.polygon);
 return polygons.length===1&&polygons.every(room=>{
  if(!validRoomPolygon(room))return false;
  if(site.cover.some(o=>{
   const x=o.x-o.w/2,y=o.y-o.h/2;
   if(x>=room.x+room.w||y>=room.y+room.h||x+o.w<=room.x||y+o.h<=room.y)return false;
   // Window barriers intentionally cross their own orthogonal aperture.
   if(o.fixture==='window-sill'||o.fixture==='glass-barrier')return false;
   return !roomContainsRectangle(room,{x,y,w:o.w,h:o.h});
  }))return false;
  return [site.objective,...site.enemies].every(p=>
   !overlapBox(room,p.x,p.y,p.x,p.y)||roomContainsPoint(room,p));
 });
}
