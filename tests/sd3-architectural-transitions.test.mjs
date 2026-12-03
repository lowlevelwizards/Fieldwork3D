import test from 'node:test';
import assert from 'node:assert/strict';
import {boundaryPolicy,describeBoundaries} from '../src/worldgen/architectural-boundaries.ts';
import {addPartialBoundaries} from '../src/worldgen/partial-boundaries.ts';
import {addOpenPlanTransitions} from '../src/worldgen/open-plan.ts';
import {addServiceHatches,enforceServiceHatchBarriers} from '../src/worldgen/service-hatches.ts';
import {addInteriorGlazing} from '../src/worldgen/interior-glazing.ts';
import {synchronizeWindowBarriers} from '../src/worldgen/window-collider-sync.ts';
import {auditWindowGeometryContract} from '../src/worldgen/window-geometry-contract.ts';
import {circulationReservations} from '../src/worldgen/circulation-reservations.ts';
import {describeSpatialDesign} from '../src/worldgen/spatial-design.ts';
import {alignServiceBoundaries,inspectCounterInterfaces} from '../src/worldgen/service-counter-boundaries.ts';
import {missingPhysicalWorkflowLinks} from '../src/worldgen/workflow-door-audit.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {passable,withTemporarySiteGeometry} from '../src/breach-core.ts';
const segment=(x,y,x2,y2)=>({a:{x,y},b:{x:x2,y:y2}});
const room=(id,x,purpose,extra={})=>({id,x,y:100,w:200,h:220,purpose,kind:'room',tone:0,zoneId:id,...extra});
const divider=segment(300,100,300,320);
const outer=[segment(100,100,500,100),segment(500,100,500,320),segment(500,320,100,320),segment(100,320,100,100)];
function fixture(a='living',b='dining',kind='house',walls=[]){
 return {seed:1,name:'SD3 test',archetype:kind,scale:'medium',layout:'corridor',
  rooms:[room('A',100,a),room('B',300,b)],roomCount:2,spatialDesign:1,functionalProgram:1,architecturalTransitions:1,
  walls:[...outer,...walls],doors:[],openings:[],windows:[],cover:[],
  spawn:[{x:140,y:160}],enemies:[],entrance:{x:140,y:160},objective:{x:470,y:260},extract:{x:140,y:160},
  bounds:{minX:0,minY:0,maxX:640,maxY:740}};
}
test('privacy and ownership are not interchangeable with shared public activity',()=>{
 const a=room('A',100,'living'),b=room('B',300,'dining');
 assert.equal(boundaryPolicy('house',a,b).passage,'arch');
 assert.equal(boundaryPolicy('house',a,{...b,unitId:'another'}).passage,null);
 assert.equal(boundaryPolicy('house',a,{...b,purpose:'bedroom'}).glazing,false);
 assert.equal(boundaryPolicy('clinic',{...a,purpose:'waiting'},{...b,purpose:'exam'}).passage,null);
 assert.equal(boundaryPolicy('restaurant',{...a,purpose:'kitchen'},b).serving,true);
});
test('real wall and open seam have distinct classifications',()=>{
 const open=fixture(),closed=fixture('living','dining','house',[divider]);
 assert.deepEqual(describeBoundaries(open)[0].pieces.map(p=>p.kind),['open']);
 assert.deepEqual(describeBoundaries(closed)[0].pieces.map(p=>p.kind),['wall']);
 assert.equal(describeSpatialDesign(open).spaces.length,1);
 assert.equal(describeSpatialDesign(closed).spaces.length,2);
});
test('contextual arch preserves host wall stubs and genuine walkable aperture',()=>{
 const site=fixture('living','dining','house',[segment(300,100,300,178),segment(300,226,300,320)]);
 site.doors=[{id:'D1',...segment(300,178,300,226),open:false,openedAt:-1}];
 const options=Array.from({length:12},(_,seed)=>addOpenPlanTransitions(site,seed));
 const result=options.find(s=>s.openings.some(o=>o.kind==='arch'));
 assert.ok(result);
 assert.equal(result.doors.length,0);
 const boundary=describeBoundaries(result)[0];
 assert.deepEqual(boundary.pieces.map(p=>p.kind),['wall','arch','wall']);
 assert.ok(boundary.maxOpenWidth>=60);
 assert.equal(site.doors.length,1);
 const protectedSite={...site,rooms:[site.rooms[0],{...site.rooms[1],purpose:'bedroom'}]};
 assert.ok(Array.from({length:12},(_,seed)=>addOpenPlanTransitions(protectedSite,seed)).every(s=>s.doors.length===1));
});
test('partial divider is physical, retains a wide free lane, and is not a new enclosure',()=>{
 const site=fixture();
 const next=Array.from({length:12},(_,seed)=>addPartialBoundaries(site,seed)).find(s=>s.cover.some(o=>o.fixture==='half-wall'));
 assert.ok(next);
 const low=next.cover.find(o=>o.fixture==='half-wall');
 const boundary=describeBoundaries(next)[0];
 assert.ok(boundary.pieces.some(p=>p.kind==='partial'&&!p.walkable));
 assert.ok(boundary.maxOpenWidth>=72);
 assert.equal(describeSpatialDesign(next).spaces.length,1);
 withTemporarySiteGeometry(next,()=>{
  assert.equal(passable(low),false);
  assert.equal(passable({x:300,y:210}),true);
 });
 assert.deepEqual(site.cover,[]);
});
test('serving hatch is visually open but has a real non-walking barrier',()=>{
 const site=fixture('kitchen','dining','restaurant',[divider]);
 const installed=addServiceHatches(site,0);
 assert.equal(installed.openings.length,1);
 const next=enforceServiceHatchBarriers(synchronizeWindowBarriers(installed));
 assert.equal(next.cover.filter(o=>o.fixture==='window-sill').length,1);
 assert.deepEqual(auditWindowGeometryContract(next),[]);
 assert.ok(describeBoundaries(next)[0].pieces.some(p=>p.kind==='serving'&&!p.walkable));
 assert.equal(circulationReservations(next).length,0);
 const p=next.cover[0];withTemporarySiteGeometry(next,()=>assert.equal(passable(p),false));
});
test('interior glazing uses existing physical aperture ownership and never unifies enclosed space',()=>{
 const site=fixture('lobby','meeting','office',[divider]);
 const next=synchronizeWindowBarriers(addInteriorGlazing(site,0));
 assert.equal(next.windows.length,1);
 assert.equal(next.windows[0].sillHeight,0);
 assert.deepEqual(auditWindowGeometryContract(next),[]);
 assert.ok(describeBoundaries(next)[0].pieces.some(p=>p.kind==='glazing'&&!p.walkable&&p.transparent));
 assert.equal(describeSpatialDesign(next).spaces.length,2);
 const other={...site,rooms:[site.rooms[0],{...site.rooms[1],unitId:'PRIVATE'}]};
 assert.equal(addInteriorGlazing(other,0).windows.length,0);
});
test('existing transaction counter aligns toward sales while retaining two working faces',()=>{
 const site=fixture('checkout','sales','retail');
 const cover=[{x:170,y:210,w:48,h:24,fixture:'transaction-counter',low:true,orientation:0}];
 const next={...site,cover:alignServiceBoundaries(site,cover)};
 assert.equal(next.cover.length,1);
 const reports=inspectCounterInterfaces(next);
 assert.equal(reports.length,1);
 assert.ok(reports[0].customerClear&&reports[0].staffClear);
 assert.equal(next.cover[0].orientation,1);
 assert.equal(cover[0].orientation,0);
});
test('new generation defaults on, produces valid audit evidence, and SD2 control remains available',()=>{
 let boundaries=0;
 for(const [kind,seed] of [['house',0],['retail',2],['restaurant',6],['office',3],['clinic',2],['garage',0]]){
  const site=generateSite(seed,'medium',undefined,{}, {archetype:kind});
  assert.equal(site.architecturalTransitions,1);
  assert.deepEqual(auditWindowGeometryContract(site),[]);
  const audit=auditSite(site);
  assert.ok(audit.architecturalBoundaries);
  boundaries+=audit.architecturalBoundaries.length;
  const control=generateSite(seed,'medium',undefined,{}, {archetype:kind,architecturalTransitions:false});
  assert.equal(control.functionalProgram,1);
  assert.equal(control.architecturalTransitions,undefined);
 }
 assert.ok(boundaries>0);
});
