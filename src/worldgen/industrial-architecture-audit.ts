import type {Site,Room} from '../breach-site.ts';
import type {Obstacle} from '../breach-core.ts';
import {roomContainsPoint} from './room-footprint.ts';
import {industrialPrimaryGroups} from './industrial-furnishing.ts';
import {industrialFixtureLegal,inspectIndustrialAccess} from './industrial-clearance.ts';
import {fixtureServiceClear} from './fixture-service-clearance.ts';
import {isIndustrialArchitecture} from './industrial-program.ts';
import {walkingNetwork,networkRoute} from './circulation-network.ts';
const inside=(r:Room,o:Obstacle)=>o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h&&roomContainsPoint(r,o);
export function inspectIndustrialArchitecture(site:Site){
 if(!isIndustrialArchitecture(site.archetype))return undefined;
 const policy={...site,industrialDesign:1 as const};
 const groups=industrialPrimaryGroups(policy).map(g=>{
  const role=g.rooms[0].purpose??'',items=site.cover.filter(o=>g.rooms.some(r=>inside(r,o)));
  const missing=g.recipe.slice(0,g.required).filter(a=>!items.some(o=>a.includes(o.fixture??''))).map(a=>a.join('|'));
  const blocked=items.filter(o=>{const r=g.rooms.find(r=>inside(r,o))!;return !fixtureServiceClear(r,o,site.cover)||!industrialFixtureLegal(policy,r,o,site.cover);}).map(o=>o.fixture??'');
  const primary=items.filter(o=>g.recipe[0].includes(o.fixture??''));
  const support=g.recipe[1]??[];
  const related=primary.some(a=>items.some(b=>a!==b&&support.includes(b.fixture??'')&&Math.hypot(a.x-b.x,a.y-b.y)<100));
  return {role,roomIds:g.rooms.map(r=>r.id),missing,blocked,related,primary:primary.map(o=>o.fixture)};
 });
 const lanes=inspectIndustrialAccess(policy);
 const network=walkingNetwork(site);
 const pairs=site.archetype==='garage'?[['parts','bay'],['workshop','bay']]:site.archetype==='warehouse'?[['loading','packing'],['packing','storage']]:[['maintenance','equipment'],['equipment','control']];
 const workflows=pairs.map(([a,b])=>{
  const sources=site.rooms.filter(r=>r.purpose===a),targets=site.rooms.filter(r=>r.purpose===b);
  const routes=sources.flatMap(s=>targets.map(t=>networkRoute(network,s.id,t.id)).filter(r=>r!==null));
  const shortest=routes.sort((a,b)=>a!.cost-b!.cost)[0];
  return {from:a,to:b,connected:!!shortest,privateTransit:shortest?.privateTransit??[],length:shortest?.length};
 });
 return {groups,lanes,workflows,usableWorkCells:groups.filter(g=>!g.missing.length&&!g.blocked.length).length};
}
