import type {Site,Room} from '../breach-site.ts';
import type {Obstacle,Pt} from '../breach-core.ts';
import {planPrimaryCompositions,type PrimaryComposition} from './residential-furnishing.ts';
import {describeSpatialDesign} from './spatial-design.ts';
import {roomContainsPoint,roomFloorArea} from './room-footprint.ts';
import {industrialFixtureLegal} from './industrial-clearance.ts';
import {isIndustrialArchitecture} from './industrial-program.ts';
type Recipe={items:readonly (readonly string[])[];required:number;perCell?:boolean};
const recipe=(required:number,items:readonly (readonly string[])[],perCell=false):Recipe=>({items,required,perCell});
const recipes:Record<string,Recipe>={
 bay:recipe(1,[['vehicle-lift','workbench'],['tool-chest','tool-rack']],true),
 workshop:recipe(1,[['workbench'],['tool-chest','tool-rack'],['compressor']],true),
 parts:recipe(1,[['parts-counter','rack','shelf'],['parts-bin','rack','shelf']]),
 storage:recipe(1,[['rack','shelf'],['crate','storage-tote']],true),
 packing:recipe(1,[['packing-station','workbench'],['box','storage-tote'],['cart']],true),
 loading:recipe(1,[['pallet','crate'],['rack','shelf']],true),
 equipment:recipe(1,[['generator','tank','control-panel'],['control-panel','cable-reel']],true),
 control:recipe(1,[['control-panel'],['desk'],['office-chair']]),
 maintenance:recipe(1,[['workbench'],['tool-rack','shelf']]),
 service:recipe(1,[['rack','cart','workbench'],['utility-sink']]),
 waiting:recipe(1,[['chair','armchair'],['bench']]),
 reception:recipe(1,[['reception-desk','desk'],['office-chair']]),
 office:recipe(1,[['desk'],['office-chair'],['filing-cabinet']],true),
 restroom:recipe(2,[['toilet'],['sink']]),
 bathroom:recipe(3,[['shower','bathtub'],['toilet'],['sink']]),
 break:recipe(1,[['dining-table','counter'],['chair']])
};
const inside=(r:Room,o:Obstacle)=>o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o);
const facing:readonly Pt[]=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}];
export function industrialPrimaryGroups(site:Site):PrimaryComposition[]{
 const byId=new Map(site.rooms.map(r=>[r.id,r]));
 return describeSpatialDesign(site).zones.flatMap(z=>{
  const r=recipes[z.role];if(!r)return [];
  const rooms=z.roomIds.map(id=>byId.get(id)!).filter(q=>q?.kind==='room'&&q.purpose!=='aisle');
  if(!rooms.length)return [];
  return (r.perCell?rooms.map(q=>[q]):[rooms]).map(rooms=>{
   let items=r.items;
   // Compact bays can support bench work, not a fictitiously tiny lift.
   if(z.role==='bay'&&Math.min(rooms[0].w,rooms[0].h)<145)items=[['workbench','vehicle-lift'],...r.items.slice(1)];
   // A broad storage cell can support a second storage bank. Keep it
   // optional; the solver may choose a crate/staging area instead.
   if(z.role==='storage'&&roomFloorArea(rooms[0])>=26000)items=[['rack','shelf'],['shelf','rack'],['crate','storage-tote']];
   return {rooms,recipe:items,required:r.required};
  });
 });
}
const related:Record<string,readonly string[]>={'tool-chest':['vehicle-lift','workbench'],'tool-rack':['workbench','vehicle-lift'],'parts-bin':['parts-counter','rack','shelf'],'box':['packing-station','workbench'],'storage-tote':['packing-station','rack'],'office-chair':['desk','reception-desk','control-panel'],'control-panel':['generator','tank']};
export function industrialCompositionScore(_role:string,o:Obstacle,r:Room,prior:readonly Obstacle[]):number{
 const edge=Math.min(o.x-o.w/2-r.x,r.x+r.w-o.x-o.w/2,o.y-o.h/2-r.y,r.y+r.h-o.y-o.h/2);
 const center={x:r.x+r.w/2,y:r.y+r.h/2},f=facing[o.orientation??0];
 const dist=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.y-b.y);
 const target=prior.filter(p=>related[o.fixture??'']?.includes(p.fixture??'')).sort((a,b)=>dist(a,o)-dist(b,o))[0];
 if(target)return Math.abs(dist(target,o)-55)*.35+edge*.15;
 if(o.fixture==='vehicle-lift')return dist(center,o)*.25+Number(r.w>r.h?o.w<o.h:o.h<o.w)*6;
 // Storage faces the clear middle, repeated banks align parallel to it.
 if(['rack','shelf','tool-rack'].includes(o.fixture??''))return edge*.7-10*(f.x*(center.x-o.x)+f.y*(center.y-o.y))/Math.max(1,dist(center,o));
 return edge*.55;
}
export function planIndustrialFurnishing(site:Site,existing:readonly Obstacle[]):Obstacle[]{
 if(site.industrialDesign!==1||!isIndustrialArchitecture(site.archetype))return [];
 return planPrimaryCompositions(site,existing,{groups:industrialPrimaryGroups(site),alternativePenalty:65,score:industrialCompositionScore,legal:(r,o,all)=>industrialFixtureLegal(site,r,o,all)});
}
export function industrialSignaturePresent(site:Site,room:Room,id:string,objects:readonly Obstacle[]):boolean{
 if(site.industrialDesign!==1)return false;
 const config=recipes[room.purpose??''];
 if(!config||['rack','shelf','crate','box','storage-tote','chair','bench','office-chair','pallet'].includes(id))return false;
 const group=config.items.find(g=>g.includes(id));if(!group)return false;
 const rooms=config.perCell?[room]:site.rooms.filter(r=>r.kind==='room'&&r.purpose===room.purpose&&r.zoneId===room.zoneId&&r.unitId===room.unitId&&r.structureId===room.structureId);
 return objects.some(o=>group.includes(o.fixture??'')&&rooms.some(r=>inside(r,o)));
}
