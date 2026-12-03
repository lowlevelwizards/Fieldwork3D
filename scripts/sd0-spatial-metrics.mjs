/** Offline only; consumes actual generated geometry, never mutates it. */
import {roomBoundary,roomContainsPoint,roomFloorArea} from '../src/worldgen/room-footprint.ts';
import {createHash} from 'node:crypto';
const continuous=new Set(['kitchen','living','dining','sales','checkout','stockroom','waiting','reception','cubicles','equipment']);
const signature=new Set(['fridge','stove','commercial-range','dish-station','sink','prep-table']);
const structural=new Set(['window-sill','glass-barrier','glass-pane']);
const round=n=>Math.round(n*100)/100;
const area=r=>roomFloorArea(r)/400;
const zone=r=>r.zoneId??r.id;
const scope=r=>JSON.stringify([r.structureId??'PRIMARY',r.unitId??'SHARED']);
const group=(items,key)=>{const m=new Map();for(const item of items){const k=key(item);if(!m.has(k))m.set(k,[]);m.get(k).push(item);}return m;};
const edgeContact=(a,b)=>{
 // Actual polygon edges, not bounding boxes; collinear shared positive span.
 const ap=roomBoundary(a),bp=roomBoundary(b);
 for(let i=0;i<ap.length;i++)for(let j=0;j<bp.length;j++){
  const p=ap[i],q=ap[(i+1)%ap.length],u=bp[j],v=bp[(j+1)%bp.length];
  const dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy);if(L<1e-6)continue;
  const cross=w=>Math.abs(dx*(w.y-p.y)-dy*(w.x-p.x))/L;
  if(cross(u)>1e-5||cross(v)>1e-5)continue;
  const project=w=>((w.x-p.x)*dx+(w.y-p.y)*dy)/L;
  const x=project(u),y=project(v);
  if(Math.min(L,Math.max(x,y))-Math.max(0,Math.min(x,y))>1e-5)return true;
 }
 return false;
};
export function spatialMetrics(site){
 const rooms=site.rooms,fixtures=site.cover.filter(o=>o.fixture&&!structural.has(o.fixture));
 const ownership=group(rooms,r=>scope(r));
 const scopedRoles=[],observations=[];
 for(const [key,owned] of ownership){
  for(const [role,cells] of group(owned,r=>r.purpose??'unknown')){
   const zones=[...group(cells,zone)].map(([id,rs])=>({
    id,roomIds:rs.map(r=>r.id),areaM2:round(rs.reduce((s,r)=>s+area(r),0)),
    fixtures:fixtures.filter(o=>rs.some(r=>roomContainsPoint(r,o))).map(o=>o.fixture)
   }));
   const row={scope:JSON.parse(key),role,zones};scopedRoles.push(row);
   if(continuous.has(role)&&zones.length>1)
    observations.push({code:'fragmented-role',scope:row.scope,role,zones:zones.map(z=>z.id),roomIds:cells.map(r=>r.id)});
   if(role==='kitchen')for(const z of zones){
    const duplicates=[...signature].filter(id=>z.fixtures.filter(f=>f===id).length>1);
    if(duplicates.length)observations.push({code:'duplicate-kitchen-fixtures',scope:row.scope,zone:z.id,roomIds:z.roomIds,fixtures:duplicates});
   }
  }
 }
 const adjacent=[];
 for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++){
  const a=rooms[i],b=rooms[j];if(!edgeContact(a,b))continue;
  const touches=d=>{const p={x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2};return roomContainsPoint(a,p)&&roomContainsPoint(b,p);};
  const doorIds=site.doors.filter(touches).map(d=>d.id);
  const openingIds=(site.openings??[]).filter(touches).map(d=>d.id);
  const sameZone=scope(a)===scope(b)&&zone(a)===zone(b);
  adjacent.push({a:a.id,b:b.id,roles:[a.purpose,b.purpose],differentRoles:a.purpose!==b.purpose,
   sameZone,doorIds,openingIds,transition:doorIds.length?'door':openingIds.length?'opening':sameZone?'same-zone':'unclassified'});
 }
 const floorArea=rooms.reduce((s,r)=>s+area(r),0);
 const perRoom=rooms.map(r=>{
  const inside=fixtures.filter(o=>roomContainsPoint(r,o));
  return {id:r.id,scope:JSON.parse(scope(r)),zone:zone(r),role:r.purpose,areaM2:round(area(r)),
   aspectRatio:round(Math.max(r.w,r.h)/Math.min(r.w,r.h)),fixtureCount:inside.length,
   fixtureAreaRatio:round(inside.reduce((s,o)=>s+o.w*o.h,0)/roomFloorArea(r)),
   fixtures:inside.map(o=>o.fixture)};
 });
 return {cells:rooms.length,existingZones:new Set(rooms.map(r=>JSON.stringify([scope(r),zone(r)]))).size,
  floorAreaM2:round(floorArea),hallAreaRatio:round(rooms.filter(r=>r.kind==='hall').reduce((s,r)=>s+area(r),0)/Math.max(1,floorArea)),
  doorCount:site.doors.length,doorsPer100M2:round(site.doors.length*100/Math.max(1,floorArea)),
  openPassages:(site.openings??[]).length,fixtureCount:fixtures.length,dressingCount:(site.dressing??[]).length,
  condition:site.condition??site.identity?.condition??null,scopedRoles,adjacent,perRoom,observations};
}
export const fingerprint=site=>createHash('sha256').update(JSON.stringify(site)).digest('hex');
export function summarizeTimes(values){
 const a=[...values].sort((x,y)=>x-y);if(!a.length)return null;
 const percentile=p=>round(a[Math.max(0,Math.ceil(p*a.length)-1)]);
 return {count:a.length,median:percentile(.5),p95:percentile(.95),max:percentile(1)};
}
export function corpusCases(kinds,scales,samples){
 if(!Number.isInteger(samples)||samples<1||samples>100)throw Error('samples must be 1–100');
 return kinds.flatMap(kind=>scales.flatMap(scale=>Array.from({length:samples},(_,seed)=>({kind,scale,seed}))));
}
