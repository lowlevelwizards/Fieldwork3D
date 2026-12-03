import test from 'node:test';
import assert from 'node:assert/strict';
import {refineResidentialProgram} from '../src/worldgen/residential-program.ts';
import {planResidentialFurnishing} from '../src/worldgen/residential-furnishing.ts';
import {inspectResidential} from '../src/worldgen/residential-audit.ts';
import {generateSite} from '../src/breach-site.ts';
import {roomContainsRectangle} from '../src/worldgen/room-footprint.ts';
import {fixtureServiceClear} from '../src/worldgen/fixture-service-clearance.ts';
const plan={kind:'house',family:'fixture',widths:[145,70,122,140],depths:[120,120,140],front:{row:2,col:1},
 cells:[['bedroom','hallway','bathroom','kitchen'],['living','hallway','kitchen','living'],['living','foyer','living','living']]};
test('residential repair retains private functions, access and footprint, while consolidating redundant kitchens',()=>{
 const fixed=refineResidentialProgram(plan,'large');
 assert.equal(fixed.cells[0][0],'bedroom');assert.equal(fixed.cells[0][2],'bathroom');
 assert.equal(fixed.cells[2][1],'foyer');assert.equal(fixed.widths[1],70);
 assert.equal(fixed.cells.flat().filter(r=>r==='kitchen').length,1);
 assert.ok(fixed.cells.flat().includes('dining')||fixed.cells.flat().includes('pantry'));
 assert.deepEqual(refineResidentialProgram(plan,'large'),fixed);
 assert.equal(plan.cells.flat().filter(r=>r==='kitchen').length,2);
});
test('apartment entries and unit ownership remain unchanged',()=>{
 const b={kind:'apartment',family:'two homes',widths:[140,140,70,140,140],depths:[145,145,145],front:{row:2,col:2},
 cells:[['bedroom','bathroom','hallway','bathroom','bedroom'],['kitchen','living','hallway','living','kitchen'],['living','living','lobby','living','living']],
 unitIds:[['A','A',null,'B','B'],['A','A',null,'B','B'],['A','A',null,'B','B']]};
 const r=refineResidentialProgram(b,'medium');assert.deepEqual(r.unitIds,b.unitIds);
 for(const y of [1,2]){assert.equal(r.cells[y][1],'living');assert.equal(r.cells[y][3],'living');}
 assert.equal(r.cells.flat().filter(x=>x==='kitchen').length,2);
});
const sample=(role,w=240,h=210)=>({seed:0,archetype:'house',residentialDesign:1,rooms:[{id:'R1',purpose:role,kind:'room',x:100,y:100,w,h}],walls:[],doors:[],openings:[],cover:[],spawn:[{x:10,y:10}],enemies:[],entrance:{x:10,y:10},objective:{x:10,y:10},extract:{x:10,y:10}});
test('primary kitchen installs real usable work faces without overlaps',()=>{
 const s=sample('kitchen'),items=planResidentialFurnishing(s,[]);
 assert.deepEqual(items.map(o=>o.fixture).sort(),['counter','fridge','sink','stove']);
 for(const [i,o] of items.entries()){
  assert.ok(roomContainsRectangle(s.rooms[0],{x:o.x-o.w/2,y:o.y-o.h/2,w:o.w,h:o.h},8));
  assert.ok(fixtureServiceClear(s.rooms[0],o,items));
  assert.ok(items.every((p,j)=>i===j||Math.abs(p.x-o.x)>=(p.w+o.w)/2||Math.abs(p.y-o.y)>=(p.h+o.h)/2));
 }
 assert.deepEqual(planResidentialFurnishing(s,[]),items);
});
test('sleeping and sanitary rooms receive their defining fixtures before optional pieces',()=>{
 const bedroom=planResidentialFurnishing(sample('bedroom'),[]);
 assert.ok(bedroom.some(o=>o.fixture==='bed'));
 const s=sample('bathroom'),bath=planResidentialFurnishing(s,[]);
 assert.ok(bath.some(o=>o.fixture==='shower'||o.fixture==='bathtub'));
 assert.ok(bath.some(o=>o.fixture==='toilet'));assert.ok(bath.some(o=>o.fixture==='sink'));
 assert.ok(bath.every(o=>fixtureServiceClear(s.rooms[0],o,bath)));
});
test('residential report never counts a bed from a different household',()=>{
 const s=sample('bedroom');s.archetype='apartment';
 s.rooms=[{...s.rooms[0],unitId:'A',zoneId:'shared-id'},{...s.rooms[0],id:'R2',x:400,unitId:'B',zoneId:'shared-id'}];
 s.cover=[{x:170,y:150,w:42,h:65,fixture:'bed'}];
 const report=inspectResidential(s);assert.equal(report.households.length,2);
 assert.ok(report.households[1].zones[0].missing.includes('bed'));
});
test('new residential generation enables SD5 but other buildings and SD4 control retain policy',()=>{
 for(const [archetype,seed] of [['house',47],['townhouse',84],['apartment',26]]){
  const s=generateSite(seed,'medium',undefined,{}, {archetype});
  assert.equal(s.residentialDesign,1);assert.ok(inspectResidential(s).households.length);
  const old=generateSite(seed,'medium',undefined,{}, {archetype,residentialDesign:false});
  assert.equal(old.residentialDesign,undefined);assert.equal(old.circulationDesign,1);
 }
 assert.equal(generateSite(6,'small',undefined,{}, {archetype:'restaurant'}).residentialDesign,undefined);
});
