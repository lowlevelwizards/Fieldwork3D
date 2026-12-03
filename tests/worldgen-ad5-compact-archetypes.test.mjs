import test from 'node:test';
import assert from 'node:assert/strict';
import {compactArchetypeBlueprint} from '../src/worldgen/compact-archetype-blueprints.ts';
import {ARCHITECTURAL_FAMILIES,architecturalBlueprint,blueprintIssues} from '../src/worldgen/architectural-program.ts';
import {sizedBlueprint} from '../src/worldgen/size-blueprints.ts';
import {missingCriticalRoomContacts} from '../src/worldgen/spatial-program-fit.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {describeBlueprintGeometry} from '../src/worldgen/geometry-diversity.ts';
import {partitionMotelGuestUnits} from '../src/worldgen/motel-suites.ts';
test('all eleven compact archetypes have valid, distinct functional plans',()=>{
 for(const kind of ARCHITECTURAL_FAMILIES){
  const original=sizedBlueprint(kind,0,'small',architecturalBlueprint(kind,0));
  const p=compactArchetypeBlueprint(kind,6),mirror=compactArchetypeBlueprint(kind,13);
  assert.ok(p&&mirror,kind);
  assert.deepEqual(blueprintIssues(p),[],kind);
  assert.deepEqual(missingCriticalRoomContacts(p),[],kind);
  assert.deepEqual(p,compactArchetypeBlueprint(kind,6));
  assert.equal(describeBlueprintGeometry(p).signature,describeBlueprintGeometry(mirror).signature);
  assert.notDeepEqual(p.cells,original.cells,kind+' needs a real program change');
  const base=architecturalBlueprint(kind,6);
  assert.deepEqual(sizedBlueprint(kind,6,'small',base),p);
  assert.ok(!sizedBlueprint(kind,5,'small',base).family.startsWith('AD5 compact'));
  assert.ok(!sizedBlueprint(kind,6,'large',base).family.startsWith('AD5 compact'));
 }
});
test('compact programs reach the real compiler with usable frontage and stable geometry',()=>{
 for(const kind of ARCHITECTURAL_FAMILIES)for(const seed of [6,13]){
  const site=compileArchitecturalSite(kind,seed,'small');
  assert.ok(site.planFamily?.startsWith('AD5 compact'),kind+' '+seed);
  assert.ok(site.doors.some(d=>d.id==='FRONT'),kind+' frontage');
  const repeat=compileArchitecturalSite(kind,seed,'small');
  assert.deepEqual(site.rooms,repeat.rooms);assert.deepEqual(site.walls,repeat.walls);
  assert.deepEqual(site.doors,repeat.doors);
  if(kind==='apartment'){
   assert.equal(site.units?.length,1);
   assert.ok(site.rooms.every(r=>r.unitId==='APT-1'));
  }
  if(kind==='motel'){
   const divided=partitionMotelGuestUnits(site);
   assert.equal(divided.units?.length,4);
   for(const unit of divided.units){
    const rooms=divided.rooms.filter(r=>r.unitId===unit.id);
    assert.equal(rooms.filter(r=>r.purpose==='bathroom').length,1);
    assert.ok(rooms.some(r=>r.purpose==='guest'));
   }
  }
 }
});
