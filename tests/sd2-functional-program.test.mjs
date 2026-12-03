import test from 'node:test';
import assert from 'node:assert/strict';
import {architecturalBlueprint} from '../src/worldgen/architectural-program.ts';
import {sizedBlueprint} from '../src/worldgen/size-blueprints.ts';
import {inspectBlueprintProgram,repairFunctionalProgram,inspectSiteProgram,kitchenCapacityTarget} from '../src/worldgen/functional-program.ts';
import {generateSite} from '../src/breach-site.ts';
const base={kind:'restaurant',family:'test split kitchen',widths:[160,160,160,160],depths:[150,150,150],front:{row:2,col:1},
 cells:[['kitchen','kitchen','pantry','service'],['dining','dining','service','kitchen'],['dining','dining','reception','restroom']]};
const fragmented=(issues,role)=>issues.some(i=>i.code==='fragmented-role'&&i.role===role);
test('separate kitchen islands are repaired without deleting the core kitchen or mutating geometry',()=>{
 const original=structuredClone(base);
 assert.ok(fragmented(inspectBlueprintProgram(base,'diner'),'kitchen'));
 const fixed=repairFunctionalProgram(base,'diner');
 assert.equal(fragmented(inspectBlueprintProgram(fixed,'diner'),'kitchen'),false);
 assert.ok(fixed.cells.flat().includes('kitchen'));
 assert.ok(fixed.cells.flat().includes('restroom'));
 assert.equal(fixed.cells[base.front.row][base.front.col],'dining');
 assert.deepEqual(fixed.widths,base.widths);assert.deepEqual(fixed.depths,base.depths);
 assert.deepEqual(base,original);
 assert.deepEqual(repairFunctionalProgram(base,'diner'),fixed);
});
test('subtype capacity targets are different and based on occupied area',()=>{
 assert.ok(kitchenCapacityTarget('cafe')<kitchenCapacityTarget('diner'));
 assert.ok(kitchenCapacityTarget('diner')<kitchenCapacityTarget('sit-down-restaurant'));
 const plan={...base,widths:[340,340,120,120],cells:[['kitchen','kitchen','service','pantry'],['kitchen','kitchen','service','restroom'],['dining','dining','dining','dining']]};
 assert.ok(inspectBlueprintProgram(plan,'cafe').some(i=>i.code==='capacity-balance'&&i.role==='kitchen'));
 const fixed=repairFunctionalProgram(plan,'cafe');
 const issue=p=>inspectBlueprintProgram(p,'cafe').find(i=>i.code==='capacity-balance'&&i.role==='kitchen');
 assert.ok(!issue(fixed)||issue(fixed).actual<=issue(plan).actual);
});
test('independent households and repeat bedrooms are not accidental duplicate departments',()=>{
 const plan={kind:'apartment',family:'units',widths:[130,130,130,130,130],depths:[150,150],front:{row:1,col:2},
 cells:[['kitchen','bedroom','hallway','bedroom','kitchen'],['living','bathroom','hallway','bathroom','living']],
 unitIds:[['A','A',null,'B','B'],['A','A',null,'B','B']]};
 assert.equal(fragmented(inspectBlueprintProgram(plan),'kitchen'),false);
 assert.strictEqual(repairFunctionalProgram(plan),plan);
 const garage={kind:'garage',family:'independent bays',widths:[130,80,130],depths:[150,150],front:{row:1,col:1},
 cells:[['bay','aisle','bay'],['parts','reception','workshop']]};
 assert.equal(fragmented(inspectBlueprintProgram(garage),'bay'),false);
});
test('all archetypes retain footprint, entrance, spine and private rooms through program repair',()=>{
 const kinds=['house','townhouse','apartment','retail','office','garage','warehouse','restaurant','motel','utility','clinic'];
 const immutable=new Set(['hallway','aisle','bedroom','bathroom','half-bath','restroom','guest','exam','treatment','studio']);
 for(const kind of kinds)for(const seed of [0,1,2,6,19]){
  const raw=architecturalBlueprint(kind,seed);
  const b=sizedBlueprint(kind,seed,'large',raw);
  const r=repairFunctionalProgram(b,'');
  assert.deepEqual(r.widths,b.widths);assert.deepEqual(r.depths,b.depths);
  assert.deepEqual(r.unitIds,b.unitIds);assert.deepEqual(r.front,b.front);
  for(let y=0;y<b.cells.length;y++)for(let x=0;x<b.cells[y].length;x++){
   const role=b.cells[y][x];
   if(role===null||immutable.has(role)||y===b.front.row&&x===b.front.col)
    assert.equal(r.cells[y][x],role,kind+' '+seed+' protected '+y+':'+x);
  }
 }
});
test('large restaurant witnesses use a coherent program and generation policy is explicit',()=>{
 for(const seed of [0,6,18]){
  const current=generateSite(seed,'large',undefined,{}, {archetype:'restaurant'});
  assert.equal(current.functionalProgram,1);
  assert.equal(fragmented(inspectSiteProgram(current),'kitchen'),false,'seed '+seed+' kitchen');
  assert.ok(current.rooms.some(r=>r.purpose==='kitchen'));
  assert.ok(current.rooms.some(r=>r.purpose==='dining'));
  const sd1=generateSite(seed,'large',undefined,{}, {archetype:'restaurant',functionalProgram:false});
  assert.equal(sd1.spatialDesign,1);
  assert.equal(sd1.functionalProgram,undefined);
 }
 const legacy=generateSite(27,'small',undefined,{}, {spatialDesign:false});
 assert.equal(legacy.spatialDesign,undefined);
 assert.equal(legacy.functionalProgram,undefined);
});
