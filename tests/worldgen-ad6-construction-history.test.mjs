import test from 'node:test';
import assert from 'node:assert/strict';
import {evolveConstruction} from '../src/worldgen/construction-history.ts';
import {architecturalBlueprint,ARCHITECTURAL_FAMILIES,blueprintIssues} from '../src/worldgen/architectural-program.ts';
import {missingCriticalRoomContacts} from '../src/worldgen/spatial-program-fit.ts';
import {describeBlueprintGeometry} from '../src/worldgen/geometry-diversity.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
test('historic additions preserve original occupied cells and create a real asymmetric footprint',()=>{
 const plan={kind:'house',family:'fixture',widths:[180,180],depths:[150,150],front:{row:1,col:0},
  cells:[['living','living'],['foyer','dining']]};
 const next=evolveConstruction(plan,0);
 assert.notEqual(next,plan);
 assert.match(next.family,/historic addition study/);
 const before=describeBlueprintGeometry(plan),after=describeBlueprintGeometry(next);
 assert.ok(after.area>before.area);assert.ok(after.area<=before.area*1.28);
 assert.notEqual(after.shape,before.shape);
 const dr=next.front.row-plan.front.row,dc=next.front.col-plan.front.col;
 for(let r=0;r<plan.cells.length;r++)for(let c=0;c<plan.widths.length;c++)
  assert.equal(next.cells[r+dr][c+dc],plan.cells[r][c]);
 assert.deepEqual(evolveConstruction(plan,0),next);
});
test('conversions retain the footprint and do not delete the last original room function',()=>{
 const plan={kind:'office',family:'fixture',widths:[200,200],depths:[170,170],front:{row:1,col:0},
  cells:[['office','office'],['reception','lobby']]};
 const next=evolveConstruction(plan,1);
 assert.match(next.family,/historic conversion meeting/);
 assert.deepEqual(describeBlueprintGeometry(next),describeBlueprintGeometry(plan));
 assert.ok(next.cells.flat().includes('office'));
 assert.ok(next.cells.flat().includes('meeting'));
 assert.deepEqual(next.front,plan.front);
});
test('bounded history candidates respect critical contacts, unit ownership and original entrances',()=>{
 let changed=0;
 for(const kind of ARCHITECTURAL_FAMILIES)for(let seed=0;seed<22;seed++){
  const plan=architecturalBlueprint(kind,seed),next=evolveConstruction(plan,seed);
  if(kind==='apartment'||kind==='motel')assert.strictEqual(next,plan);
  if(next===plan)continue;
  changed++;
  assert.deepEqual(next,evolveConstruction(plan,seed));
  assert.equal(next.cells[next.front.row][next.front.col],plan.cells[plan.front.row][plan.front.col]);
  assert.ok(!next.cells[next.front.row+1]?.[next.front.col]);
  assert.ok(blueprintIssues(next).every(x=>blueprintIssues(plan).includes(x)));
  const prior=missingCriticalRoomContacts(plan).map(p=>p.a+'|'+p.b);
  assert.ok(missingCriticalRoomContacts(next).every(p=>prior.includes(p.a+'|'+p.b)));
 }
 assert.ok(changed>0);
});
test('history reaches ordinary compiler without changing protected scales',()=>{
 let count=0;
 for(const kind of ARCHITECTURAL_FAMILIES)for(const seed of [0,5,10,15,20,25]){
  const site=compileArchitecturalSite(kind,seed,'medium');
  if(!site.planFamily?.includes('historic '))continue;
  count++;
  assert.ok(site.doors.some(d=>d.id==='FRONT'));
  const repeat=compileArchitecturalSite(kind,seed,'medium');
  assert.deepEqual(site.rooms,repeat.rooms);
  assert.deepEqual(site.walls,repeat.walls);
  assert.deepEqual(site.doors,repeat.doors);
 }
 assert.ok(count>0);
 for(const scale of ['small','standard','large'])
  assert.ok(!compileArchitecturalSite('house',10,scale).planFamily?.includes(' / historic '));
});
