import type {Site,Room} from '../breach-site.ts';
import type {Obstacle} from '../breach-core.ts';
import {roomContainsPoint,roomFloorArea} from './room-footprint.ts';
import {residentialZones} from './residential-furnishing.ts';
import {isResidential} from './residential-program.ts';
import {fixtureServiceClear,requiresServiceApproach} from './fixture-service-clearance.ts';
import {roomContractFor} from './room-contracts.ts';
import {describeSpatialDesign} from './spatial-design.ts';
const contains=(r:Room,o:Obstacle)=>o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o);
const owner=(r:Room)=>JSON.stringify([r.structureId??'PRIMARY',r.unitId??'HOME']);
export function inspectResidential(site:Site){
 if(!isResidential(site.archetype))return undefined;
 const model=describeSpatialDesign(site);
 const rooms=site.rooms.filter(r=>r.kind==='room'&&(site.archetype!=='apartment'||r.unitId));
 const households=[...new Set(rooms.map(owner))].map(id=>{
  const local=rooms.filter(r=>owner(r)===id),roles=new Set(local.map(r=>r.purpose));
  const zones=residentialZones({rooms:local}).map(group=>{
   const role=group[0].purpose??'',fixtures=site.cover.filter(o=>group.some(r=>contains(r,o)));
   const required=roomContractFor(site,role)?.required??[];
   const missing=required.filter(g=>!fixtures.some(o=>g.includes(o.fixture??''))).map(g=>g.join('|'));
   const blocked=fixtures.filter(o=>requiresServiceApproach(o.fixture)&&!fixtureServiceClear(group.find(r=>contains(r,o))!,o,site.cover)).map(o=>o.fixture!);
   const duplicate=role==='kitchen'?['fridge','stove','sink'].filter(id=>fixtures.filter(o=>o.fixture===id).length>1):[];
   const key=role==='bedroom'?'bed':role==='living'?'sofa':role==='dining'?'dining-table':'';
   const main=fixtures.find(o=>o.fixture===key||key==='sofa'&&o.fixture==='armchair');
   const companions=role==='bedroom'?['nightstand','dresser','wardrobe']:role==='living'?['tv-stand','coffee-table']:role==='dining'?['chair']:[];
   const related=!!main&&fixtures.some(o=>companions.includes(o.fixture??'')&&Math.hypot(main.x-o.x,main.y-o.y)<110);
   return {role,roomIds:group.map(r=>r.id),floorArea:group.reduce((n,r)=>n+roomFloorArea(r),0),missing,blocked,duplicate,related};
  });
  const missingFunctions=[['living','studio'],['bedroom','studio'],['kitchen'],['bathroom']].filter(g=>!g.some(r=>roles.has(r))).map(g=>g.join('|'));
  const kitchens=model.zones.filter(z=>z.role==='kitchen'&&z.roomIds.some(r=>local.some(l=>l.id===r)));
  return {id,missingFunctions,kitchenSpaces:new Set(kitchens.map(z=>z.spaceId)).size,zones};
 });
 return {households,complete:households.every(h=>!h.missingFunctions.length&&h.kitchenSpaces<=1&&h.zones.every(z=>!z.missing.length&&!z.blocked.length&&!z.duplicate.length))};
}
