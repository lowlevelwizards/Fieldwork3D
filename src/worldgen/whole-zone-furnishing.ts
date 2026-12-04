import type {Site,Room} from '../breach-site.ts';
import type {Obstacle} from '../breach-core.ts';
import {installationValidator,installationAccessClear} from './installation-geometry.ts';
import {planSpecializedEssentials,planSpecializedCompanions,planSeamTables} from './specialized-installations.ts';
import {describeSpatialDesign} from './spatial-design.ts';
import {roomContainsPoint,roomFloorArea} from './room-footprint.ts';
import {roomSolidFootprint,withinOptionalFurnitureBudget} from './furniture-density.ts';
import {maxSolidOccupancy} from './functional-space.ts';
import {roomContractFor,ROOM_CONTRACTS} from './room-contracts.ts';
import {planPrimaryCompositions,residentialPrimaryGroups,residentialCompositionScore,type PrimaryComposition} from './residential-furnishing.ts';
import {publicPrimaryGroups,publicCompositionScore,publicFixtureLegal} from './public-furnishing.ts';
import {industrialPrimaryGroups,industrialCompositionScore} from './industrial-furnishing.ts';
import {industrialFixtureLegal} from './industrial-clearance.ts';
import {fixtureServiceClear} from './fixture-service-clearance.ts';
import {propDefinition} from './asset-catalog.ts';
import {circulationReservations,overlapsCirculationReservation} from './circulation-reservations.ts';
import {optionalOperationalFixtures} from './archetype-operational-variants.ts';
const inside=(r:Room,o:Obstacle)=>o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o);
type ZonePlan={id:string;spaceId:string;rooms:Room[];role:string;primary:PrimaryComposition[];companions:readonly (readonly string[])[]};
const repeatable=new Set(['chair','office-chair','bench','rack','shelf','gondola-shelf','wall-shelf','display-rack','pallet','crate','box','storage-tote','armchair']);
const singletonRoles=new Set(['living','kitchen','guest','bedroom','bathroom','restroom','half-bath','reception','checkout','control']);
const overlapsGroup=(a:readonly string[],b:readonly string[])=>a.some(id=>b.includes(id));
export function wholeZonePlan(site:Site,seed=site.seed):ZonePlan[]{
 const model=describeSpatialDesign(site),byId=new Map(site.rooms.map(r=>[r.id,r]));
 const authored=site.residentialDesign===1?residentialPrimaryGroups(site):site.publicDesign===1?publicPrimaryGroups(site):site.industrialDesign===1?industrialPrimaryGroups(site):[];
 return model.zones.flatMap(z=>{
  const rooms=z.roomIds.map(id=>byId.get(id)!).filter(r=>r?.kind==='room'&&!['aisle','hallway'].includes(r.purpose??''));
  if(!rooms.length)return [];
  const role=z.role,contract=roomContractFor(site,role)??ROOM_CONTRACTS.storage;
  const candidates=authored.filter(g=>g.rooms.some(r=>z.roomIds.includes(r.id))).map(g=>({...g,rooms:g.rooms.filter(r=>z.roomIds.includes(r.id))})).filter(g=>g.rooms.length);
  // Private and nonrepeated functions belong to an entire actual zone.
  // Workstations/repair bays remain independent when the recipe declares
  // per-cell activity. Every primary slot precedes optional placement.
  const primary:PrimaryComposition[]=candidates.length?candidates.map(g=>{
   const required=[...g.recipe.slice(0,g.required)];
   for(const req of contract.required)if(!required.some(a=>overlapsGroup(a,req)))required.push(req);
   return {...g,recipe:required,required:required.length};
  }):[{rooms,recipe:contract.required,required:contract.required.length}];
  const area=rooms.reduce((n,r)=>n+roomFloorArea(r),0);
  const companions:string[][]=[];
  const add=(g:readonly string[],repeat=false)=>{
   const solid=g.filter(id=>propDefinition(id)?.solid);
   if(!solid.length||!repeat&&companions.some(a=>overlapsGroup(a,solid)))return;
   companions.push(solid);
  };
  // Keep recipe relationships, plus role-appropriate expected furniture.
  for(const g of candidates)for(const a of g.recipe.slice(g.required)){
   const repeated=a.every(id=>repeatable.has(id));
   if(!repeated&&primary.some(p=>p.recipe.some(req=>overlapsGroup(req,a))))continue;
   add(a,repeated);
  }
  for(const id of contract.expected)if(!primary.some(p=>p.recipe.some(req=>req.includes(id))))add([id]);
  if(['dining','meeting','waiting','cubicles','office'].includes(role)){
   const n=Math.min(8,Math.max(primary.length,Math.floor(area/12000),1));
   const seat=role==='office'||role==='cubicles'?'office-chair':'chair';
   const requested=companions.filter(a=>a.includes(seat)).length;
   for(let i=requested;i<n;i++)add([seat],true);
  }
  if(['storage','stockroom','sales'].includes(role)&&area>=26000)add(role==='sales'?['gondola-shelf','display-rack']:['rack','shelf'],true);
  if(area>=20000)for(const id of contract.optional)add([id]);
  // Preserve subtype identity, but do not multiply optional props by
  // rectangular cell count. One representative request per zone.
  const representative=[...rooms].sort((a,b)=>roomFloorArea(b)-roomFloorArea(a)||a.id.localeCompare(b.id))[0];
  for(const item of optionalOperationalFixtures(site.archetype,representative,site.identity?.subtype,seed)){
   if(['bar-stool','diner-booth'].includes(item.id)||primary.some(p=>p.recipe.some(req=>req.includes(item.id))))continue;
   add([item.id]);
  }
  const max=Math.min(12,Math.max(2,primary.length+2,Math.ceil(area/8500)));
  return [{id:z.id,spaceId:z.spaceId,rooms,role,primary,companions:companions.slice(0,max)}];
 });
}
export function planWholeZoneFurnishing(site:Site,existing:readonly Obstacle[],seed=site.seed):Obstacle[]{
 const zones=wholeZonePlan(site,seed),byRoom=new Map(zones.flatMap(z=>z.rooms.map(r=>[r.id,z] as const)));
 const spaces=new Map<string,Room[]>();
 for(const z of zones)spaces.set(z.spaceId,[...(spaces.get(z.spaceId)??[]),...z.rooms]);
 const legal=(r:Room,o:Obstacle,all:readonly Obstacle[])=>fixtureServiceClear(r,o,all)&&publicFixtureLegal(site,r,o,all)&&industrialFixtureLegal(site,r,o,all)&&installationAccessClear(site,r,o,all);
 const protect=(r:Room,o:Obstacle,before:readonly Obstacle[],after:readonly Obstacle[])=>{
  const rooms=spaces.get(byRoom.get(r.id)?.spaceId??'')??[r];
  return before.every(p=>{
   if(Math.hypot(p.x-o.x,p.y-o.y)>Math.hypot(p.w,p.h)/2+Math.hypot(o.w,o.h)/2+45)return true;
   const owner=rooms.find(q=>inside(q,p));return !owner||!legal(owner,p,before)||legal(owner,p,after);
  });
 };
 const score=site.industrialDesign===1?industrialCompositionScore:site.publicDesign===1?publicCompositionScore:residentialCompositionScore;
 const budget=(r:Room,o:Obstacle,all:readonly Obstacle[])=>{
  const rooms=spaces.get(byRoom.get(r.id)?.spaceId??'')??[r];
  return withinOptionalFurnitureBudget(r,all,o.w*o.h)&&rooms.reduce((n,q)=>n+roomSolidFootprint(q,all),0)+o.w*o.h<=rooms.reduce((n,q)=>n+roomFloorArea(q)*maxSolidOccupancy(q),0);
 };
 const common={score,legal,protect,countedSlots:true,alternativePenalty:site.industrialDesign===1?65:0};
 const modern=site.specializedInstallations===1,valid=modern?installationValidator(site):undefined;
 const installations=valid?planSpecializedEssentials(site,zones,existing,valid):[];
 const essential=planPrimaryCompositions(site,[...existing,...installations],{...common,groups:zones.flatMap(z=>z.primary)});
 const seamTables=valid?planSeamTables(site,zones,[...existing,...installations,...essential],valid):[];
 const primary=[...installations,...essential,...seamTables];
 const companions=valid?planSpecializedCompanions(site,zones,[...existing,...primary],valid):[];
 // Companion requests share the entire actual zone, and count existing
 // matching furniture only once. No generic cell-by-cell filler afterward.
 const optional=planPrimaryCompositions(site,[...existing,...primary,...companions],{...common,optionalSkipCost:48,budget,groups:zones.filter(z=>z.companions.length).map(z=>({rooms:z.rooms,recipe:z.companions,required:0}))});
 return [...primary,...companions,...optional];
}
/** Validate additional authored installations against the same space budget
 * and all real working faces. An invalid optional installation is omitted. */
export function wholeZoneAdditionLegal(site:Site,room:Room,existing:readonly Obstacle[],added:readonly Obstacle[]):boolean{
 if(site.wholeZoneFurnishing!==1)return true;
 const lanes=circulationReservations(site),all=[...existing,...added];
 if(added.some(o=>overlapsCirculationReservation(o,lanes,room.id)))return false;
 if(!withinOptionalFurnitureBudget(room,existing,added.reduce((n,o)=>n+o.w*o.h,0)))return false;
 const legal=(r:Room,o:Obstacle,items:readonly Obstacle[])=>fixtureServiceClear(r,o,items)&&publicFixtureLegal(site,r,o,items)&&industrialFixtureLegal(site,r,o,items)&&installationAccessClear(site,r,o,items);
 return added.every(o=>legal(room,o,all))&&existing.every(o=>{
  const r=site.rooms.find(r=>inside(r,o));return !r||!legal(r,o,existing)||legal(r,o,all);
 });
}
export function inspectWholeZoneFurnishing(site:Site){
 const zones=wholeZonePlan(site).map(z=>{
  const items=site.cover.filter(o=>z.rooms.some(r=>inside(r,o)));
  const missing=z.primary.flatMap(g=>g.recipe.slice(0,g.required).filter(a=>!items.some(o=>a.includes(o.fixture??'')&&g.rooms.some(r=>inside(r,o)))).map(a=>a.join('|')));
  const blocked=items.filter(o=>{const r=z.rooms.find(r=>inside(r,o))!;return !fixtureServiceClear(r,o,site.cover)||!publicFixtureLegal(site,r,o,site.cover)||!industrialFixtureLegal({...site,industrialDesign:site.industrialDesign},r,o,site.cover);}).length;
  const duplicates=singletonRoles.has(z.role)?z.primary.flatMap(g=>g.recipe.slice(0,g.required).filter(a=>!a.some(id=>repeatable.has(id))).map(a=>Math.max(0,items.filter(o=>a.includes(o.fixture??'')).length-1))).reduce((n,v)=>n+v,0):0;
  const area=z.rooms.reduce((n,r)=>n+roomFloorArea(r),0);
  const occupied=z.rooms.reduce((n,r)=>n+roomSolidFootprint(r,site.cover),0);
  return {id:z.id,spaceId:z.spaceId,role:z.role,roomIds:z.rooms.map(r=>r.id),missing,blocked,duplicates,occupancy:area?occupied/area:0,objects:items.length};
 });
 return {zones,missing:zones.reduce((n,z)=>n+z.missing.length,0),blocked:zones.reduce((n,z)=>n+z.blocked,0),duplicates:zones.reduce((n,z)=>n+z.duplicates,0)};
}
