import test from 'node:test';
import assert from 'node:assert/strict';
import {addDetachedStructure,detachedStructuresReachable} from '../src/worldgen/detached-structures.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {orientArchitecturalSite} from '../src/worldgen/site-orientation.ts';
import {insideSiteFootprint} from '../src/breach-site-footprint.ts';
import {generateSite} from '../src/breach-site.ts';
test('secondary structures retain the entire primary architecture, independent exterior entrance and real outdoor gap',()=>{
 let count=0;
 for(const kind of ['house','townhouse','retail','office','garage','warehouse','restaurant','utility','clinic'])for(const seed of [10,11,12]){
  const base=compileArchitecturalSite(kind,seed,'medium'),next=addDetachedStructure(base,seed);
  if(!next)continue;
  count++;
  assert.deepEqual(next.rooms.slice(0,-1),base.rooms);
  assert.deepEqual(next.walls.slice(0,base.walls.length),base.walls);
  assert.deepEqual(next.doors.slice(0,-1),base.doors);
  assert.deepEqual(next.spawn,base.spawn);assert.deepEqual(next.objective,base.objective);
  const annex=next.rooms.at(-1),door=next.doors.at(-1);
  assert.equal(annex.structureId,'ANNEX-1');
  assert.equal(door.id,'AD8-ANNEX-ENTRY');
  assert.equal(Math.hypot(door.b.x-door.a.x,door.b.y-door.a.y),42);
  assert.equal(next.roomCount,base.roomCount+1);
  const center={x:annex.x+annex.w/2,y:annex.y+annex.h/2};
  assert.ok(insideSiteFootprint(next,center));
  const west=annex.x<Math.min(...base.rooms.map(r=>r.x));
  const gap={x:door.a.x+(west?52:-52),y:(door.a.y+door.b.y)/2};
  assert.equal(insideSiteFootprint(next,gap),false);
  assert.deepEqual(next,addDetachedStructure(base,seed));
  for(const turn of [0,11,22,33]){
   const rotated=orientArchitecturalSite(next,turn);
   assert.equal(rotated.rooms.at(-1).structureId,'ANNEX-1');
   assert.ok(rotated.rooms.every(r=>r.x>=rotated.bounds.minX&&r.y>=rotated.bounds.minY&&r.x+r.w<=rotated.bounds.maxX&&r.y+r.h<=rotated.bounds.maxY));
  }
 }
 assert.ok(count>0);
});
test('unit programs are excluded from detached additions',()=>{
 for(const kind of ['apartment','motel'])
  assert.equal(addDetachedStructure(compileArchitecturalSite(kind,11,'medium'),11),null);
});
test('full generated detached property is deterministic and physically reachable when accepted',()=>{
 let accepted=0,fallbacks=0;
 for(const kind of ['house','warehouse','office'])for(const seed of [11,30]){
  const options={archetype:kind,vehiclePlacement:false,detachedStructures:true};
  const site=generateSite(seed,'medium',undefined,{},options);
  const repeat=generateSite(seed,'medium',undefined,{},options);
  assert.deepEqual(site.rooms,repeat.rooms);assert.deepEqual(site.doors,repeat.doors);
  assert.ok(site.doors.some(d=>d.id==='FRONT'));
  if(site.rooms.some(r=>r.structureId)){
   accepted++;assert.ok(detachedStructuresReachable(site));
   assert.equal(site.doors.filter(d=>d.id==='AD8-ANNEX-ENTRY').length,1);
  }else fallbacks++;
 }
 console.log('AD8a property acceptance', {accepted,fallbacks});
 assert.equal(accepted+fallbacks,6);
});
test('annex opt-out and protected Small defaults are respected, while explicit Small options can fit',()=>{
 const opts={archetype:'house',vehiclePlacement:false};
 for(const scale of ['small','medium','large']){
  const disabled=generateSite(11,scale,undefined,{}, {...opts,detachedStructures:false,propertyPlanV1:'side-outbuilding'});
  assert.ok(disabled.rooms.every(r=>!r.structureId),scale+' explicitly disabled');
 }
 assert.ok(generateSite(11,'small',undefined,{},opts).rooms.every(r=>!r.structureId),'Small default stays compact');
 const enabled=generateSite(11,'small',undefined,{}, {...opts,detachedStructures:true});
 assert.ok(enabled.rooms.some(r=>r.structureId),'Small can opt in');
 assert.ok(detachedStructuresReachable(enabled));
});
