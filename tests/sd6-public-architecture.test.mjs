import test from 'node:test';
import assert from 'node:assert/strict';
import {partitionMotelGuestUnits} from '../src/worldgen/motel-suites.ts';
import {refinePublicProgram} from '../src/worldgen/public-program.ts';
import {planPublicFurnishing} from '../src/worldgen/public-furnishing.ts';
import {inspectPublicArchitecture} from '../src/worldgen/public-architecture-audit.ts';
import {fixtureServiceClear} from '../src/worldgen/fixture-service-clearance.ts';
import {counterApproachFor} from '../src/worldgen/service-counter-access.ts';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {walkingNetwork} from '../src/worldgen/circulation-network.ts';
import {roomContainsRectangle} from '../src/worldgen/room-footprint.ts';
const seg=(x,y,xx,yy)=>({a:{x,y},b:{x:xx,y:yy}});
const room=(id,purpose,x=100,y=100,w=240,h=220)=>({id,purpose,x,y,w,h,kind:'room',zoneId:id,tone:0});
const sample=(kind,rooms)=>({seed:1,archetype:kind,publicDesign:1,spatialDesign:1,functionalProgram:1,architecturalTransitions:1,circulationDesign:1,rooms,walls:[],doors:[],openings:[],windows:[],cover:[],spawn:[{x:20,y:20}],enemies:[],entrance:{x:20,y:20},objective:{x:20,y:20},extract:{x:20,y:20},bounds:{minX:0,minY:0,maxX:900,maxY:900}});
test('motel capacity is reserved before geometry and shared gallery is not widened',()=>{
 const p={kind:'motel',family:'test',widths:[130,66,135],depths:[145,66,120],front:{row:2,col:0},cells:[['guest','hallway','guest'],['hallway','hallway','hallway'],['reception','laundry','maintenance']]};
 const result=refinePublicProgram(p,'medium');
 assert.ok(result.depths[0]>=225);assert.equal(result.widths[1],66);
 assert.equal(result.cells[0][0],'guest');assert.equal(result.cells[2][0],'reception');
});
test('suite partition preserves gallery entry and gives bathroom only a private door',()=>{
 const s=sample('motel',[room('R1','guest',100,100,150,230),{...room('H','hallway',100,330,150,70),kind:'hall'}]);
 s.walls=[seg(100,100,250,100),seg(100,100,100,330),seg(250,100,250,330),seg(100,330,151,330),seg(199,330,250,330)];
 s.doors=[{id:'D1',...seg(151,330,199,330),open:false,openedAt:-1}];
 const out=partitionMotelGuestUnits(s);
 const bath=out.rooms.find(r=>r.purpose==='bathroom');
 assert.ok(bath.w>=110&&bath.h>=110);
 assert.deepEqual(out.doors[0],s.doors[0]);assert.equal(out.units.length,1);
 const audit=inspectPublicArchitecture(out);
 assert.equal(audit.bathPublicLinks.length,0);assert.equal(audit.crossSuiteLinks.length,0);
 assert.ok(audit.suites[0].structuralComplete);
 assert.ok(walkingNetwork(out).links.some(l=>l.id==='BATH-R1'));
});
test('primary public groups use actual fixture footprints and working faces',()=>{
 for(const [kind,role,expected] of [
  ['motel','guest',['bed']],['motel','bathroom',['shower|bathtub','toilet','sink']],
  ['retail','checkout',['transaction-counter|checkout']],['retail','sales',['gondola-shelf|wall-shelf|display-rack']],
  ['office','office',['desk','office-chair']],['office','meeting',['meeting-table','chair|office-chair']],
  ['restaurant','kitchen',['prep-table|counter|kitchen-island','commercial-range|stove','dish-station|sink','fridge']],
  ['restaurant','dining',['dining-table','chair']],['clinic','exam',['exam-bed','handwash-station|sink']]
 ]){
  const s=sample(kind,[room('R',role)]),cover=planPublicFurnishing(s,[]);
  for(const group of expected)assert.ok(cover.some(o=>group.split('|').includes(o.fixture)),kind+' '+role+' missing '+group);
  for(const o of cover){
   assert.ok(roomContainsRectangle(s.rooms[0],{x:o.x-o.w/2,y:o.y-o.h/2,w:o.w,h:o.h},8));
   assert.ok(fixtureServiceClear(s.rooms[0],o,cover));
   if(o.fixture==='transaction-counter'){const a=counterApproachFor(s.rooms[0],o,cover,s);assert.ok(a.customerClear&&a.staffClear);}
  }
  assert.deepEqual(planPublicFurnishing(s,[]),cover);
 }
});
test('new public generation preserves deterministic geometry, ownership and explicit SD5 controls',()=>{
 let modern=0;
 for(const [archetype,seed] of [['motel',43],['retail',41],['office',40],['restaurant',6],['clinic',25]]){
  const options={archetype,vehiclePlacement:false,streetInfrastructure:false};
  const s=generateSite(seed,'medium',undefined,{},options);
  const a=auditSite(s);assert.deepEqual(a.errors,[]);
  assert.deepEqual(generateSite(seed,'medium',undefined,{},options),s);
  const q=inspectPublicArchitecture(s);assert.ok(q.groups.length);
  if(s.publicDesign===1){modern++;assert.equal(q.crossSuiteLinks.length,0);assert.equal(q.bathPublicLinks.length,0);}
  const control=generateSite(seed,'medium',undefined,{}, {...options,publicDesign:false});
  assert.equal(control.publicDesign,undefined);
 }
 assert.ok(modern>=3,'public policy should survive ordinary physical candidate selection');
});
