/** AD8d: derive property-level identity and connections from authoritative
 * rooms and portal endpoints, not from decorative exterior structures.
 * Never join disconnected buildings by a fabricated indoor graph edge.
 */
import type {Site,Room} from '../breach-site.ts';
import {type Pt,withTemporarySiteGeometry,passable,route} from '../breach-core.ts';
import {roomContainsPoint,roomFloorArea} from './room-footprint.ts';
import {isPropertyAccess,overlapsPropertyRect} from './shared-property-exterior.ts';
export const PRIMARY_STRUCTURE='PRIMARY';
export const structureOf=(r:Room)=>r.structureId??PRIMARY_STRUCTURE;
export function roomAtPropertyPoint(site:Site,p:Pt):Room|undefined{
 return site.rooms.find(r=>roomContainsPoint(r,p));
}
export function describeProperty(site:Site){
 const groups=new Map<string,Room[]>();
 for(const room of site.rooms){
  const id=structureOf(room);groups.set(id,[...(groups.get(id)??[]),room]);
 }
 const exteriorEntrances=new Map<string,string[]>(),links:string[]=[];
 for(const d of [...site.doors,...(site.openings??[])]){
  const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,len=Math.hypot(dx,dy);
  if(!len)continue;
  const x=(d.a.x+d.b.x)/2,y=(d.a.y+d.b.y)/2;
  const a=roomAtPropertyPoint(site,{x:x-dy/len*12,y:y+dx/len*12});
  const b=roomAtPropertyPoint(site,{x:x+dy/len*12,y:y-dx/len*12});
  if(a&&b&&structureOf(a)!==structureOf(b))links.push(d.id);
  else if(!!a!==!!b){
   const id=structureOf((a??b)!);
   exteriorEntrances.set(id,[...(exteriorEntrances.get(id)??[]),d.id]);
  }
 }
 const actors=[...(site.encounter?.actors??[]),...(site.encounter?.neutrals??[])];
 const counts=new Map<string,number>();
 for(const actor of actors){
  const r=roomAtPropertyPoint(site,actor.position);
  const id=r?structureOf(r):'EXTERIOR';
  counts.set(id,(counts.get(id)??0)+1);
 }
 const structures=[...groups].map(([id,rooms])=>({id,
  kind:id===PRIMARY_STRUCTURE?'primary':rooms.find(r=>r.kind==='room')?.purpose??'annex',
  roomIds:rooms.map(r=>r.id),floorArea:rooms.reduce((sum,r)=>sum+roomFloorArea(r),0),
  exteriorEntrances:exteriorEntrances.get(id)??[],occupants:counts.get(id)??0}));
 return {structures,links,connected:links.length>0,
  exteriorOccupants:counts.get('EXTERIOR')??0,
  sharedYards:(site.exteriorZones??[]).filter(z=>z.id.startsWith('ad8-shared-')).length,
  accessStrips:(site.exteriorZones??[]).filter(isPropertyAccess).length};
}
/** Bounded final population audit only for secondary properties. Preserve
 * the mission budget and all existing placement constraints. A valid annex
 * can be empty; never manufacture a minimum occupant count. */
export function auditPropertyPopulation(site:Site):string[]{
 if(!site.rooms.some(r=>r.structureId))return [];
 const issues:string[]=[],start=site.spawn[0];
 const access=(site.exteriorZones??[]).filter(isPropertyAccess);
 const actors=[...(site.encounter?.actors??[]),...(site.encounter?.neutrals??[])];
 if(!start)return ['missing property insertion'];
 const ids=new Set<string>();
 withTemporarySiteGeometry(site,()=>{
  for(const actor of actors){
   if(ids.has(actor.id))issues.push('duplicate occupant '+actor.id);
   ids.add(actor.id);
   const r=roomAtPropertyPoint(site,actor.position);
   if(actor.roomId&&r?.id!==actor.roomId)issues.push('room mismatch '+actor.id);
   if(!r&&actor.roomId===undefined&&!actor.zoneId?.startsWith('exterior:'))
    issues.push('unassigned exterior occupant '+actor.id);
   if(!passable(actor.position)||!route(start,actor.position).length)
    issues.push('unreachable occupant '+actor.id);
   if(access.some(z=>overlapsPropertyRect(z,{...actor.position,w:16,h:16})))
    issues.push('occupant in reserved access '+actor.id);
   for(const p of actor.routine??[]){
    if(!passable(p)||roomAtPropertyPoint(site,p)?.id!==r?.id)
     issues.push('invalid local routine '+actor.id);
   }
  }
 });
 return issues;
}
