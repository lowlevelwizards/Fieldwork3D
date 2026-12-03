import test from 'node:test';
import assert from 'node:assert/strict';
import {refineIndustrialProgram} from '../src/worldgen/industrial-program.ts';
import {planIndustrialFurnishing} from '../src/worldgen/industrial-furnishing.ts';
import {industrialFixtureLegal,industrialAccessReservations,inspectIndustrialAccess,industrialWorkPoints} from '../src/worldgen/industrial-clearance.ts';
import {inspectIndustrialArchitecture} from '../src/worldgen/industrial-architecture-audit.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {roomContainsRectangle,roomContainsPoint} from '../src/worldgen/room-footprint.ts';
import {circulationReservations,overlapsCirculationReservation} from '../src/worldgen/circulation-reservations.ts';
const room=(id,purpose,x=100,y=100,w=240,h=220)=>({id,purpose,x,y,w,h,kind:'room',zoneId:id,tone:0});
const sample=(kind,rooms)=>({seed:1,archetype:kind,industrialDesign:1,spatialDesign:1,functionalProgram:1,architecturalTransitions:1,circulationDesign:1,rooms,walls:[],doors:[],openings:[],windows:[],cover:[],spawn:[{x:20,y:20}],enemies:[],entrance:{x:20,y:20},objective:{x:20,y:20},extract:{x:20,y:20},bounds:{minX:0,minY:0,maxX:900,maxY:900}});
test('industrial capacity preserves dedicated aisle, front, footprint and role counts',()=>{
 const p={kind:'warehouse',family:'test',widths:[124,65,125],depths:[124,120,110],front:{row:2,col:2},cells:[['storage','aisle','loading'],['packing','aisle','loading'],['office','aisle','service']]};
 const fixed=refineIndustrialProgram(p,'medium');
 assert.equal(fixed.widths[1],65);assert.equal(fixed.cells[2][2],'service');
 assert.deepEqual(fixed.cells.flat().sort(),p.cells.flat().sort());
 assert.ok(fixed.widths[0]>p.widths[0]);
 assert.deepEqual(refineIndustrialProgram(p,'medium'),fixed);
});
test('real shutter throat has a protected strip and reports obstruction',()=>{
 const s=sample('warehouse',[room('L','loading')]);
 s.doors=[{id:'SHUTTER',kind:'shutter',a:{x:170,y:100},b:{x:270,y:100},open:false,openedAt:-1}];
 const lanes=industrialAccessReservations(s);assert.equal(lanes.length,1);assert.equal(lanes[0].radius,25);
 assert.ok(circulationReservations(s).some(l=>l.radius===25));
 assert.equal(inspectIndustrialAccess(s)[0].blocked,false);
 const crate={x:220,y:150,w:30,h:24,fixture:'crate'};
 assert.equal(inspectIndustrialAccess({...s,cover:[crate]})[0].blocked,true);
 assert.ok(overlapsCirculationReservation(crate,lanes,'L'));
 assert.equal(industrialAccessReservations({...s,industrialDesign:undefined}).length,0);
 const narrow={...s,rooms:[room('L','loading',100,100,240,45)]};
 assert.equal(industrialAccessReservations(narrow).length,0);
 assert.equal(inspectIndustrialAccess(narrow)[0].blocked,true);
});
test('lift requires genuinely clear sides, not merely a fitting body',()=>{
 const s=sample('garage',[room('B','bay')]);
 const lift={x:220,y:210,w:72,h:52,fixture:'vehicle-lift',orientation:0};
 assert.ok(industrialFixtureLegal(s,s.rooms[0],lift,[lift]));
 const point=industrialWorkPoints(lift)[0],crate={...point,w:24,h:24,fixture:'crate'};
 assert.equal(industrialFixtureLegal(s,s.rooms[0],lift,[lift,crate]),false);
});
test('industrial work recipes create real primary objects with usable faces',()=>{
 for(const [kind,role,expected] of [
 ['garage','bay','vehicle-lift'],['garage','workshop','workbench'],['garage','parts','parts-counter|rack|shelf'],
 ['warehouse','storage','rack|shelf'],['warehouse','packing','packing-station|workbench'],['warehouse','loading','pallet|crate'],
 ['utility','equipment','generator|tank|control-panel'],['utility','control','control-panel'],['utility','maintenance','workbench']
 ]){
  const s=sample(kind,[room('R',role)]),cover=planIndustrialFurnishing(s,[]);
  assert.ok(cover.some(o=>expected.split('|').includes(o.fixture)),kind+' '+role);
  for(const o of cover){assert.ok(roomContainsRectangle(s.rooms[0],{x:o.x-o.w/2,y:o.y-o.h/2,w:o.w,h:o.h},8));assert.ok(industrialFixtureLegal(s,s.rooms[0],o,cover),o.fixture);}
  assert.deepEqual(cover,planIndustrialFurnishing(s,[]));
 }
});
test('industrial generation remains deterministic and reports policy adoption',()=>{
 let modern=0;
 for(const [archetype,seed] of [['garage',115],['warehouse',54],['utility',20]]){
  const options={archetype,vehiclePlacement:false,streetInfrastructure:false};
  const s=generateSite(seed,'medium',undefined,{},options);
  assert.deepEqual(auditSite(s).errors,[]);assert.deepEqual(s,generateSite(seed,'medium',undefined,{},options));
  const q=inspectIndustrialArchitecture(s);assert.ok(q.groups.length);
  if(s.industrialDesign===1){modern++;assert.ok(auditSite(s).industrialQuality);
   for(const d of s.doors.filter(d=>d.id==='SHUTTER')){
    const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,n=Math.hypot(dx,dy),p={x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2};
    const sides=[-1,1].map(sign=>s.rooms.some(r=>roomContainsPoint(r,{x:p.x-dy/n*17*sign,y:p.y+dx/n*17*sign})));
    assert.equal(sides.filter(Boolean).length,1,'loading shutter must be exterior');
   }
  }
  assert.equal(generateSite(seed,'medium',undefined,{}, {...options,industrialDesign:false}).industrialDesign,undefined);
 }
 assert.ok(modern>=2);
});
