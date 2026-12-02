/** AD8c: shared exterior space between two real buildings.
 * Derive the side lot from room geometry after cardinal orientation. No
 * collision or room is invented by a ground surface. Clear access strips
 * are shared by placement and final property validation.
 */
import type {Site,Room,ExteriorZone} from '../breach-site.ts';
import type {Pt} from '../breach-core.ts';
type Rect={x:number;y:number;w:number;h:number};
const extents=(rooms:readonly Room[])=>({
 l:Math.min(...rooms.map(r=>r.x)),r:Math.max(...rooms.map(r=>r.x+r.w)),
 t:Math.min(...rooms.map(r=>r.y)),b:Math.max(...rooms.map(r=>r.y+r.h))
});
const rect=(l:number,t:number,r:number,b:number):Rect=>({x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t});
const positive=(r:Rect)=>r.w>0&&r.h>0;
export const overlapsPropertyRect=(a:Rect,b:Rect,padding=0)=>
 Math.abs(a.x-b.x)<(a.w+b.w)/2+padding&&Math.abs(a.y-b.y)<(a.h+b.h)/2+padding;
const roomRect=(r:Room)=>rect(r.x,r.y,r.x+r.w,r.y+r.h);
export const isPropertyAccess=(z:ExteriorZone)=>z.id.startsWith('ad8-access-');
export const isSharedPropertyZone=(z:ExteriorZone)=>z.id.startsWith('ad8-shared-')||isPropertyAccess(z);
export function planSharedPropertyExterior(site:Site):ExteriorZone[]{
 const core=site.rooms.filter(r=>!r.structureId),secondary=site.rooms.filter(r=>r.structureId&&r.kind==='room');
 if(!core.length||secondary.length!==1)return [];
 const a=extents(core),b=extents(secondary),annex=secondary[0];
 const horizontal=a.r<=b.l||b.r<=a.l;
 const separated=horizontal||a.b<=b.t||b.b<=a.t;
 if(!separated)return [];
 const lo=horizontal?Math.min(a.r,b.r):Math.min(a.b,b.b);
 const hi=horizontal?Math.max(a.l,b.l):Math.max(a.t,b.t);
 const start=horizontal?Math.max(a.t,b.t):Math.max(a.l,b.l);
 const end=horizontal?Math.min(a.b,b.b):Math.min(a.r,b.r);
 if(hi-lo<72||end-start<72)return [];
 const local=(crossLo:number,alongLo:number,crossHi:number,alongHi:number)=>
  horizontal?rect(crossLo,alongLo,crossHi,alongHi):rect(alongLo,crossLo,alongHi,crossHi);
 const entry=site.entrySide??'south',front=entry==='south'||entry==='east';
 const kind:ExteriorZone['kind']=['house','townhouse'].includes(site.archetype??'house')?'garden':
  ['restaurant','office','clinic'].includes(site.archetype??'')?'patio':'service';
 const zones:ExteriorZone[]=[];
 const link=site.rooms.find(r=>r.id==='AD8-LINK-R1');
 // Do not pave underneath a connector. Make two separate open yards when
 // enough space exists on either side of it.
 const intervals=link?(horizontal?[[start,Math.min(end,link.y)],[Math.max(start,link.y+link.h),end]]:
  [[start,Math.min(end,link.x)],[Math.max(start,link.x+link.w),end]]):[[start,end]];
 for(const [s,e] of intervals){
  const z=local(lo+5,s+5,hi-5,e-5);
  if(z.w>=28&&z.h>=28&&!site.rooms.some(r=>overlapsPropertyRect(z,roomRect(r))))
   zones.push({id:'ad8-shared-'+zones.length,kind,...z});
 }
 // A detached access lane runs down the gap, with a short cross-axis
 // approach to the actual entrance. The connected variant has a separate
 // exterior service door facing the public side; its walkway is direct.
 const access:Rect[]=[];
 const door=site.doors.find(d=>d.id===(link?'AD8-ANNEX-SERVICE':'AD8-ANNEX-ENTRY'));
 if(!door)return [];
 const m:Pt={x:(door.a.x+door.b.x)/2,y:(door.a.y+door.b.y)/2};
 if(!link){
  const center=(lo+hi)/2,along=horizontal?m.y:m.x,cross=horizontal?m.x:m.y;
  const facade=horizontal?(front?Math.max(a.b,b.b):Math.min(a.t,b.t)):
   (front?Math.max(a.r,b.r):Math.min(a.l,b.l));
  access.push(local(center-20,Math.min(along,facade),center+20,Math.max(along,facade)));
  access.push(local(Math.min(center,cross),along-20,Math.max(center,cross),along+20));
 }else{
  const half=20,depth=44;
  const outside=entry==='south'?rect(m.x-half,m.y,m.x+half,m.y+depth):
   entry==='north'?rect(m.x-half,m.y-depth,m.x+half,m.y):
   entry==='east'?rect(m.x,m.y-half,m.x+depth,m.y+half):
   rect(m.x-depth,m.y-half,m.x,m.y+half);
  access.push(outside);
 }
 const bounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 if(access.some(z=>!positive(z)||z.x-z.w/2<bounds.minX||z.x+z.w/2>bounds.maxX||
   z.y-z.h/2<bounds.minY||z.y+z.h/2>bounds.maxY||
   site.rooms.some(r=>overlapsPropertyRect(z,roomRect(r)))))return [];
 for(const z of access)zones.push({id:'ad8-access-'+zones.length,kind:'driveway',...z});
 // Annex identity is physical; plan never changes rooms or walls.
 if(!annex.structureId)return [];
 return zones;
}
export function overlapsSharedAccess(zones:readonly ExteriorZone[],candidate:Rect,padding=8):boolean{
 return zones.some(z=>isPropertyAccess(z)&&overlapsPropertyRect(z,candidate,padding));
}
