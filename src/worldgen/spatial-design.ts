/** SD1 geometry-derived semantic model. No mutation or cached stale geometry. */
import type {Room,Site,BuildingArchetype} from '../breach-site.ts';
import type {Pt,Segment} from '../breach-core.ts';
import {roomBoundarySegments,roomFloorArea} from './room-footprint.ts';
import {windowApertureSegment} from './window-geometry-contract.ts';
import {functionalSpacePlan} from './functional-space.ts';
type Geometry=Pick<Site,'rooms'|'walls'|'doors'|'openings'|'archetype'>&Partial<Pick<Site,'windows'|'architecturalTransitions'>>;
const EPS=.05;
const length=(s:Segment)=>Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y);
const pair=(a:string,b:string)=>[a,b].sort().join('|');
const ownership=(r:Room)=>[r.structureId??'PRIMARY',r.unitId??'SHARED'] as const;
const sameOwner=(a:Room,b:Room)=>JSON.stringify(ownership(a))===JSON.stringify(ownership(b));
const sharedSpan=(s:Segment,t:Segment):Segment|null=>{
 const len=length(s);if(len<EPS)return null;
 const dx=(s.b.x-s.a.x)/len,dy=(s.b.y-s.a.y)/len;
 const distance=(p:Pt)=>Math.abs(dx*(p.y-s.a.y)-dy*(p.x-s.a.x));
 if(distance(t.a)>EPS||distance(t.b)>EPS)return null;
 const project=(p:Pt)=>(p.x-s.a.x)*dx+(p.y-s.a.y)*dy;
 const a=project(t.a),b=project(t.b),lo=Math.max(0,Math.min(a,b)),hi=Math.min(len,Math.max(a,b));
 if(hi-lo<=EPS)return null;
 const at=(n:number):Pt=>({x:s.a.x+dx*n,y:s.a.y+dy*n});
 return {a:at(lo),b:at(hi)};
};
export type SpaceSeam={roomA:string;roomB:string;span:Segment};
export function openSpaceSeams(site:Geometry):SpaceSeam[]{
 const blocked=[...site.walls,...site.doors,...(site.openings??[]),
  ...(site.architecturalTransitions===1?(site.windows??[]).map(windowApertureSegment):[])];
 const seams:SpaceSeam[]=[];
 for(let i=0;i<site.rooms.length;i++)for(let j=i+1;j<site.rooms.length;j++){
  const a=site.rooms[i],b=site.rooms[j];
  if(!sameOwner(a,b))continue;
  if(a.x+a.w<b.x-EPS||b.x+b.w<a.x-EPS||a.y+a.h<b.y-EPS||b.y+b.h<a.y-EPS)continue;
  for(const x of roomBoundarySegments(a))for(const y of roomBoundarySegments(b)){
   const span=sharedSpan(x,y);
   if(!span||length(span)<48-EPS||blocked.some(w=>sharedSpan(span,w)))continue;
   seams.push({roomA:a.id,roomB:b.id,span});
  }
 }
 return seams;
}
const openPairs:Partial<Record<BuildingArchetype,readonly string[]>>={
 house:['dining|living','dining|kitchen','kitchen|living'],
 townhouse:['dining|living','dining|kitchen','kitchen|living'],
 apartment:['dining|living','dining|kitchen','kitchen|living'],
 retail:['checkout|sales'],
 office:['lobby|reception','reception|waiting','lobby|waiting'],
 clinic:['reception|waiting','lobby|reception','lobby|waiting'],
 restaurant:['dining|reception','checkout|dining'],
 motel:['lobby|reception','reception|waiting']
};
/** Conservative first mixed-use cohort: preserve enclosed alternatives.
 * No new privacy or cross-ownership exception. Whole seam, not a fake arch. */
export function permitsMixedUseSeam(kind:BuildingArchetype,a:Room,b:Room,span:number,seed:number):boolean{
 return sameOwner(a,b)&&a.kind==='room'&&b.kind==='room'&&
  span>=96&&(seed>>>0)%3!==1&&
  (openPairs[kind]??[]).includes(pair(a.purpose??'',b.purpose??''));
}
const continuous=new Set(['living','dining','kitchen','sales','checkout','stockroom','waiting','reception','lobby','cubicles','equipment','aisle','loading','packing','bay','workshop','parts','pantry','service','control','maintenance']);
function departmentRole(kind:BuildingArchetype|undefined,role:string){
 if(['house','townhouse','apartment'].includes(kind??'')&&['living','dining','kitchen','pantry'].includes(role))return 'household-common';
 if(kind==='restaurant'&&['kitchen','pantry','service'].includes(role))return 'food-production';
 if(kind==='restaurant'&&['dining','reception','checkout'].includes(role))return 'customer-area';
 if(kind==='retail'&&['sales','checkout'].includes(role))return 'sales-floor';
 if(['office','clinic','motel','garage'].includes(kind??'')&&['lobby','reception','waiting'].includes(role))return 'public-frontage';
 if(kind==='warehouse'&&['storage','aisle','loading','packing'].includes(role))return 'logistics';
 if(kind==='garage'&&['bay','workshop','parts','aisle'].includes(role))return 'vehicle-service';
 if(kind==='utility'&&['equipment','service','control','maintenance'].includes(role))return 'plant-operations';
 return continuous.has(role)?role:null;
}
export type SpatialZone={id:string;legacyZoneId:string;role:string;spaceId:string;roomIds:string[];
 activities:readonly string[];essentialActivities:readonly string[];departmentId:string};
export type PhysicalSpace={id:string;structureId:string;unitId:string;roomIds:string[];zoneIds:string[];floorArea:number};
export type SpatialDepartment={id:string;role:string;structureId:string;unitId:string;zoneIds:string[];spaceIds:string[];repeatedRoles:string[]};
export type SpatialDesign={version:1;spaces:PhysicalSpace[];zones:SpatialZone[];departments:SpatialDepartment[];seams:SpaceSeam[]};
export function describeSpatialDesign(site:Geometry):SpatialDesign{
 const rooms=[...site.rooms].sort((a,b)=>a.id.localeCompare(b.id));
 const seams=openSpaceSeams(site);
 const parent=new Map(rooms.map(r=>[r.id,r.id]));
 const root=(id:string):string=>{let p=id;while(parent.get(p)!==p)p=parent.get(p)!;return p;};
 for(const seam of seams){
  const a=root(seam.roomA),b=root(seam.roomB);
  if(a!==b)parent.set(a.localeCompare(b)<0?b:a,a.localeCompare(b)<0?a:b);
 }
 const spaces:PhysicalSpace[]=[],zones:SpatialZone[]=[],departments:SpatialDepartment[]=[];
 const grouped=new Map<string,Room[]>();
 for(const r of rooms){const key=root(r.id);grouped.set(key,[...(grouped.get(key)??[]),r]);}
 const byDepartment=new Map<string,SpatialDepartment>();
 for(const [key,cells] of grouped){
  const [structureId,unitId]=ownership(cells[0]);
  const space:PhysicalSpace={id:'space:'+key,structureId,unitId,roomIds:cells.map(r=>r.id),zoneIds:[],floorArea:cells.reduce((s,r)=>s+roomFloorArea(r),0)};
  const zoneGroups=new Map<string,Room[]>();
  for(const r of cells){
   const k=JSON.stringify([r.zoneId??r.id,r.purpose??'untyped']);
   zoneGroups.set(k,[...(zoneGroups.get(k)??[]),r]);
  }
  for(const group of zoneGroups.values()){
   const first=group[0],plan=functionalSpacePlan(first),role=plan.purpose;
   const id='zone:'+first.id,category=departmentRole(site.archetype,role);
   const departmentId='department:'+JSON.stringify([structureId,unitId,category??id]);
   const z:SpatialZone={id,legacyZoneId:plan.zoneId,role,spaceId:space.id,roomIds:group.map(r=>r.id),
    activities:plan.activities,essentialActivities:plan.essentialActivities,departmentId};
   zones.push(z);space.zoneIds.push(id);
   let department=byDepartment.get(departmentId);
   if(!department){
    department={id:departmentId,role:category??role,structureId,unitId,zoneIds:[],spaceIds:[],repeatedRoles:[]};
    byDepartment.set(departmentId,department);departments.push(department);
   }
   if(department.zoneIds.some(zid=>zones.find(other=>other.id===zid)?.role===role)&&!department.repeatedRoles.includes(role))department.repeatedRoles.push(role);
   department.zoneIds.push(id);
   if(!department.spaceIds.includes(space.id))department.spaceIds.push(space.id);
  }
  spaces.push(space);
 }
 return {version:1,spaces,zones,departments,seams};
}
