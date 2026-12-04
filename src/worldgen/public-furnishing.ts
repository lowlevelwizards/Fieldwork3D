import type {Site,Room} from '../breach-site.ts';
import type {Obstacle,Pt} from '../breach-core.ts';
import {planPrimaryCompositions,type PrimaryComposition} from './residential-furnishing.ts';
import {describeSpatialDesign} from './spatial-design.ts';
import {counterApproachFor,SERVICE_COUNTERS} from './service-counter-access.ts';
import {roomContainsPoint} from './room-footprint.ts';
import {isPublicArchitecture} from './public-program.ts';
type Recipe={required:number;items:readonly (readonly string[])[];perCell?:boolean};
const recipe=(required:number,items:readonly (readonly string[])[],perCell=false):Recipe=>({required,items,perCell});
const recipes:Record<string,Recipe>={
 guest:recipe(1,[['bed'],['nightstand'],['dresser','wardrobe']]),
 bathroom:recipe(3,[['shower','bathtub'],['toilet'],['sink']]),
 restroom:recipe(2,[['toilet'],['sink']]),
 reception:recipe(1,[['reception-desk','desk'],['office-chair']]),
 lobby:recipe(1,[['armchair','chair'],['coffee-table']]),
 waiting:recipe(1,[['chair','armchair'],['bench']],true),
 sales:recipe(1,[['gondola-shelf','wall-shelf','display-rack'],['retail-endcap','display-rack']],true),
 checkout:recipe(1,[['transaction-counter','checkout']]),
 stockroom:recipe(1,[['rack','shelf'],['box','crate']]),
 office:recipe(1,[['desk'],['office-chair'],['filing-cabinet']],true),
 cubicles:recipe(1,[['desk'],['office-chair'],['filing-cabinet']],true),
 meeting:recipe(1,[['meeting-table'],['chair','office-chair']]),
 break:recipe(1,[['dining-table','counter'],['chair'],['fridge']]),
 dining:recipe(1,[['dining-table'],['chair']],true),
 kitchen:recipe(4,[['prep-table','counter','kitchen-island'],['commercial-range','stove'],['dish-station','sink'],['fridge']]),
 pantry:recipe(1,[['shelf'],['box']]),
 service:recipe(1,[['rack','cart'],['utility-sink']]),
 laundry:recipe(1,[['laundry-machine'],['shelf'],['linen-cart']]),
 maintenance:recipe(1,[['workbench'],['shelf']]),
 exam:recipe(2,[['exam-bed'],['handwash-station','sink'],['instrument-cart','cabinet']],true),
 treatment:recipe(2,[['exam-bed'],['handwash-station','sink'],['instrument-cart','cabinet']],true),
 staff:recipe(1,[['desk','locker'],['office-chair']]),
 supply:recipe(1,[['shelf','cabinet'],['supply-cart','cart']])
};
const inside=(r:Room,p:Pt)=>p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h&&roomContainsPoint(r,p);
const face=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}] as const;
const related:Record<string,readonly string[]>={'office-chair':['desk','reception-desk','meeting-table'],'chair':['dining-table','meeting-table','desk'],'nightstand':['bed'],'instrument-cart':['exam-bed'],'coffee-table':['armchair','chair']};
export function publicPrimaryGroups(site:Site):PrimaryComposition[]{
 const byId=new Map(site.rooms.map(r=>[r.id,r]));
 return describeSpatialDesign(site).zones.flatMap(zone=>{
  const config=recipes[zone.role];if(!config)return [];
  const rooms=zone.roomIds.map(id=>byId.get(id)!).filter(r=>r?.kind==='room');
  if(!rooms.length)return [];
  return (config.perCell?rooms.map(r=>[r]):[rooms]).map(rooms=>({rooms,recipe:config.items,required:config.required}));
 });
}
export function publicFixtureLegal(site:Site,r:Room,o:Obstacle,all:readonly Obstacle[]):boolean{
 if(!SERVICE_COUNTERS.has(o.fixture??''))return true;
 const access=counterApproachFor(r,o,all,site);
 return access.customerClear&&access.staffClear&&roomContainsPoint(r,access.customer)&&roomContainsPoint(r,access.staff);
}
export function publicCompositionScore(role:string,o:Obstacle,r:Room,prior:readonly Obstacle[]):number{
 const edge=Math.min(o.x-o.w/2-r.x,r.x+r.w-o.x-o.w/2,o.y-o.h/2-r.y,r.y+r.h-o.y-o.h/2);
 const target=prior.filter(p=>related[o.fixture??'']?.includes(p.fixture??'')).sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y))[0];
 if(target){
  const dx=target.x-o.x,dy=target.y-o.y,d=Math.hypot(dx,dy),f=face[o.orientation??0];
  return Math.abs(d-42)*.35-18*(f.x*dx+f.y*dy)/Math.max(1,d);
 }
 if(o.fixture==='meeting-table'||o.fixture==='dining-table')return Math.hypot(o.x-r.x-r.w/2,o.y-r.y-r.h/2)*.15;
 if(role==='kitchen'&&prior.length)return edge*.55+Math.min(...prior.map(p=>Math.abs(Math.hypot(p.x-o.x,p.y-o.y)-49)))*.2;
 if(SERVICE_COUNTERS.has(o.fixture??''))return Math.hypot(o.x-r.x-r.w/2,o.y-r.y-r.h/2)*.1;
 return edge*.6;
}
export function planPublicFurnishing(site:Site,existing:readonly Obstacle[]):Obstacle[]{
 if(site.publicDesign!==1||!isPublicArchitecture(site.archetype))return [];
 return planPrimaryCompositions(site,existing,{groups:publicPrimaryGroups(site),score:publicCompositionScore,legal:(r,o,all)=>publicFixtureLegal(site,r,o,all)});
}
/** Don't duplicate one signature installation in the same actual planned
 * room/zone; repeated tables, seating and display banks remain legitimate. */
export function publicSignaturePresent(site:Site,room:Room,id:string,objects:readonly Obstacle[]):boolean{
 if(site.publicDesign!==1)return false;
 const role=room.purpose??'',config=recipes[role];
 if(!config||['chair','office-chair','bench','armchair','box','crate','display-rack','gondola-shelf','wall-shelf'].includes(id))return false;
 const group=config.items.find(g=>g.includes(id));if(!group)return false;
 const rooms=config.perCell?[room]:site.rooms.filter(r=>r.kind==='room'&&r.purpose===role&&r.zoneId===room.zoneId&&r.unitId===room.unitId&&r.structureId===room.structureId);
 return objects.some(o=>group.includes(o.fixture??'')&&rooms.some(r=>inside(r,o)));
}
