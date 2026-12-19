import {isPropertyAccess,overlapsSharedAccess,planSharedPropertyExterior} from './shared-property-exterior.ts';
import {ordinaryDoorOpeningWidth} from '../breach-door-proportions.ts';
/** AD8a: bounded secondary structures on the same tactical property.
 * Detached buildings are physical rooms with independent exterior access,
 * not large outdoor cover objects. Preserve the original core and FRONT.
 * No second street, duplicate spawn or fabricated interior corridor.
 */
import type {Site,Room,BuildingArchetype} from '../breach-site.ts';
import {withTemporarySiteGeometry,passable,route,type Pt,type Segment,type Door} from '../breach-core.ts';
const programs:Partial<Record<BuildingArchetype,{role:string;w:number;h:number;label:string}>>={
 house:{role:'garage-storage',w:176,h:150,label:'detached garage'},
 townhouse:{role:'storage',w:136,h:128,label:'garden store'},
 retail:{role:'stockroom',w:154,h:140,label:'stock annex'},
 office:{role:'storage',w:144,h:132,label:'records annex'},
 garage:{role:'workshop',w:176,h:156,label:'detached workshop'},
 warehouse:{role:'storage',w:184,h:160,label:'outbuilding'},
 restaurant:{role:'storage',w:144,h:132,label:'service store'},
 utility:{role:'maintenance',w:160,h:144,label:'maintenance annex'},
 clinic:{role:'supply',w:144,h:132,label:'supply annex'}
};
const p=(x:number,y:number):Pt=>({x,y});
export function addDetachedStructure(site:Site,seed:number,compactHouse=false):Site|null{
 const spec=compactHouse&&site.archetype==='house'?
  {role:'storage',w:130,h:122,label:'detached garden shed'}:programs[site.archetype??'house'];
 if(!spec||!site.rooms.length||site.rooms.some(r=>r.unitId||r.polygon||r.structureId)||
   site.cover.length||site.windows?.length)return null;
 const minX=Math.min(...site.rooms.map(r=>r.x)),maxX=Math.max(...site.rooms.map(r=>r.x+r.w));
 const minY=Math.min(...site.rooms.map(r=>r.y)),maxY=Math.max(...site.rooms.map(r=>r.y+r.h));
 const area=site.rooms.reduce((sum,r)=>sum+r.w*r.h,0);
 if(spec.w*spec.h>area*.36||maxY-minY<spec.h+24)return null;
 // Side lot: stay behind the original south-facing front facade and
 // preserve its approach. Rotation later transforms all physical geometry.
 const gap=104,west=(seed>>>0)%2===1;
 const x=west?minX-gap-spec.w:maxX+gap;
 const y=minY+Math.round((maxY-minY-spec.h)*.30);
 const w=spec.w,h=spec.h;
 const room:Room={id:'AD8-ANNEX-R1',zoneId:'AD8-ANNEX-R1',structureId:'ANNEX-1',
  x,y,w,h,kind:'room',tone:1,purpose:spec.role};
 const mid=y+h/2,edge=west?x+w:x,half=ordinaryDoorOpeningWidth('AD8-ANNEX-ENTRY')/2;
 const a=p(edge,mid-half),b=p(edge,mid+half);
 const walls:Segment[]=[
  {a:p(x,y),b:p(x+w,y)},{a:p(x,y+h),b:p(x+w,y+h)},
  {a:p(west?x:x+w,y),b:p(west?x:x+w,y+h)},
  {a:p(edge,y),b:a},{a:b,b:p(edge,y+h)}
 ];
 const door:Door={id:'AD8-ANNEX-ENTRY',a,b,kind:'hinged',hinge:'a',open:false,openedAt:-1};
 const bounds=site.bounds??{minX:0,minY:0,maxX:640,maxY:740};
 return {...site,rooms:[...site.rooms,room],walls:[...site.walls,...walls],
  doors:[...site.doors,door],roomCount:site.roomCount+1,
  planFamily:(site.planFamily??site.name)+' / '+spec.label,
  bounds:{...bounds,minX:Math.min(bounds.minX,x-80),maxX:Math.max(bounds.maxX,x+w+84)}};
}
/** Verify each secondary room has at least one real operator-sized
 * reachable interior point after furnishing and exterior placement.
 * Only runs for the bounded secondary-building cohort. */
export function detachedStructuresReachable(site:Site):boolean{
 const secondary=site.rooms.filter(r=>r.structureId);
 if(!secondary.length)return true;
 const origin=site.spawn[0];if(!origin)return false;
 const expected=planSharedPropertyExterior(site);
 const zones=site.exteriorZones??[];
 const access=zones.filter(isPropertyAccess);
 // A finished secondary property must preserve its authored clear path,
 // even after parking/frontage retrofits. Never silently drop the path.
 if(!expected.some(isPropertyAccess)||!access.length||
   expected.filter(isPropertyAccess).some(e=>!access.some(z=>z.id===e.id&&z.x===e.x&&z.y===e.y&&z.w===e.w&&z.h===e.h))||
   site.cover.some(o=>overlapsSharedAccess(access,o,0)))return false;
 return withTemporarySiteGeometry(site,()=>{
  // Reserve the centerline against physical walls as well as cover.
  if(access.some(z=>[.18,.5,.82].some(t=>!passable(p(
    z.w>=z.h?z.x+(t-.5)*z.w:z.x,
    z.w>=z.h?z.y:z.y+(t-.5)*z.h)))))return false;
  // Verify every new portal independently, not just one fortunate route
  // into the secondary building. Both standing approaches must be clear.
  const doors=site.doors.filter(d=>d.id.startsWith('AD8-'));
  if(!doors.length||!doors.every(d=>{
   const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,len=Math.hypot(dx,dy);
   if(Math.abs(len-ordinaryDoorOpeningWidth(d.id))>.01)return false;
   const m=p((d.a.x+d.b.x)/2,(d.a.y+d.b.y)/2);
   const a=p(m.x-dy/len*20,m.y+dx/len*20),b=p(m.x+dy/len*20,m.y-dx/len*20);
   return passable(m)&&passable(a)&&passable(b);
  }))return false;
  return passable(origin)&&secondary.every(r=>{
  const points=[.28,.5,.72].flatMap(v=>[.28,.5,.72].map(u=>p(r.x+r.w*u,r.y+r.h*v)));
  return points.some(q=>passable(q)&&route(origin,q).length>0);
  });
 });
}
