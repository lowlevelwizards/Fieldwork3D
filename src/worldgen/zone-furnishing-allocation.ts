/** AD9b: allocate furniture across a functional zone, not its rectangular
 * decomposition. A narrow alcove is supplementary space, not a second
 * kitchen or living room. No mutation, no new RNG lane, no asset scaling.
 */
import type {Site,Room} from '../breach-site.ts';
import type {Obstacle} from '../breach-core.ts';
import {roomFloorArea,roomContainsPoint} from './room-footprint.ts';
import {actualWallAnchors} from './geometry-furnishing-anchors.ts';
import {propDefinition} from './asset-catalog.ts';
const signature:Readonly<Record<string,readonly string[]>>={
 living:['sofa','tv-stand'],kitchen:['fridge','stove','commercial-range','dish-station','prep-table'],
 bay:['vehicle-lift'],reception:['reception-desk'],dining:['bar-counter']
};
export function zoneSignatureFixture(purpose:string,fixture:string):boolean{
 return signature[purpose]?.includes(fixture)??false;
}
export function zoneHasSignature(room:Room,zoneRooms:readonly Room[],fixture:string,objects:readonly Obstacle[]):boolean{
 return zoneRooms.length>1&&zoneSignatureFixture(room.purpose??'',fixture)&&
 objects.some(o=>o.fixture===fixture&&zoneRooms.some(r=>o.x>r.x&&o.x<r.x+r.w&&
 o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o)));
}
/** Largest usable cell is primary. Secondary cells are ranked by actual
 * usable dimensions, then floor area, stable id as final tiebreaker.
 * Narrow strips can still contain useful shelving or seating. */
export function rankZoneCells(rooms:readonly Room[]):Room[]{
 return [...rooms].sort((a,b)=>{
  const score=(r:Room)=>roomFloorArea(r)*Math.min(1,Math.min(r.w,r.h)/120);
  return score(b)-score(a)||a.id.localeCompare(b.id);
 });
}
export function isGeometryAllocationZone(site:Pick<Site,'planFamily'>,rooms:readonly Room[]):boolean{
 return rooms.length>1&&(!!site.planFamily?.includes('compound alcove')||
  !!site.planFamily?.includes('staggered partitions')||rooms.some(r=>r.polygon));
}
export function zoneAllocationOrder(site:Pick<Site,'rooms'|'planFamily'>):Room[]{
 const groups=new Map<string,Room[]>();
 for(const r of site.rooms){
  const id=r.zoneId??r.id;groups.set(id,[...(groups.get(id)??[]),r]);
 }
 const ranked=new Map<string,Room[]>();
 for(const [id,rooms] of groups)if(isGeometryAllocationZone(site,rooms))
  ranked.set(id,rankZoneCells(rooms));
 // Preserve inter-zone processing order; only change which cell receives
 // the primary composition when its zone is actually irregular.
 return site.rooms.map(r=>ranked.get(r.zoneId??r.id)?.shift()??r);
}
/** Rank recovery candidates by usable real wall capacity and floor area.
 * A required fixture may still fall back to every other cell if blocked.
 */
export function rankZoneCellsForFixture(site:Pick<Site,'walls'>,rooms:readonly Room[],fixture:string):Room[]{
 const asset=propDefinition(fixture);
 if(!asset)return rankZoneCells(rooms);
 const score=(r:Room)=>{
  const fits=asset.width<=r.w-18&&asset.depth<=r.h-18;
  return (fits?1e6:0)+actualWallAnchors(r,asset.width,asset.depth,site.walls).length*1000+roomFloorArea(r);
 };
 return [...rooms].sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
}
