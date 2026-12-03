import test from 'node:test';
import assert from 'node:assert/strict';
import {architecturalBlueprint,ARCHITECTURAL_FAMILIES,blueprintIssues} from '../src/worldgen/architectural-program.ts';
import {synthesizeOuterWing} from '../src/worldgen/outer-wing-synthesis.ts';
import {describeBlueprintGeometry} from '../src/worldgen/geometry-diversity.ts';
import {missingCriticalRoomContacts} from '../src/worldgen/spatial-program-fit.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
test('outer-wing candidates change true silhouettes without adding or losing usable floor area',()=>{
 let changed=0;
 for(const kind of ARCHITECTURAL_FAMILIES)for(let seed=0;seed<24;seed++){
  const base=architecturalBlueprint(kind,seed),next=synthesizeOuterWing(base,seed);
  assert.deepEqual(next,synthesizeOuterWing(base,seed));
  if(kind==='apartment'||kind==='motel')assert.strictEqual(next,base);
  if(next===base)continue;
  changed++;
  assert.deepEqual(next.cells.flat().filter(Boolean).sort(),base.cells.flat().filter(Boolean).sort());
  const before=describeBlueprintGeometry(base),after=describeBlueprintGeometry(next);
  assert.equal(after.area,before.area);assert.notEqual(after.shape,before.shape);
  assert.equal(next.cells[next.front.row][next.front.col],base.cells[base.front.row][base.front.col]);
  assert.ok(!next.cells[next.front.row+1]?.[next.front.col]);
  assert.ok(blueprintIssues(next).every(v=>blueprintIssues(base).includes(v)));
  const old=missingCriticalRoomContacts(base).map(p=>p.a+':'+p.b);
  assert.ok(missingCriticalRoomContacts(next).every(p=>old.includes(p.a+':'+p.b)));
 }
 assert.ok(changed>0,'grammar must create at least one actual wing');
});
test('owned units remain unchanged',()=>{
 const base={...architecturalBlueprint('house',2),unitIds:[['U']]};
 assert.strictEqual(synthesizeOuterWing(base,2),base);
});
test('selected normal-generation plans retain the authoritative compiler and front entrance',()=>{
 let wing=0;
 for(const kind of ['house','retail','office','garage','warehouse','restaurant','utility','clinic'])
  for(const seed of [2,7,12,17,22]){
   const site=compileArchitecturalSite(kind,seed,'medium');
   if(site.planFamily?.includes('outer wing'))wing++;
   assert.ok(site.rooms.length>0);
   assert.ok(site.doors.some(d=>d.id==='FRONT'));
  }
 assert.ok(wing>0,'at least one outer wing must reach the compiler');
});
