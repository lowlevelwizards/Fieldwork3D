/** Explicit full pipeline witnesses. Run separately from ordinary generation
 * and record both accepted pilots and orthogonal fallbacks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {chamferPlacementValid,selectChamferPrototype} from '../src/worldgen/prototype-chamfer-room.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
import {validRoomPolygon} from '../src/worldgen/room-footprint.ts';
test('bounded selection can find exposed corners on authored plans',()=>{
 let selected=0;
 for(const kind of ['house','office','retail','restaurant'])for(const seed of [0,1,2,3,4,5,6,7]){
  const base=compileArchitecturalSite(kind,seed,'medium');
  const next=selectChamferPrototype(base,seed);
  if(!next)continue;
  selected++;
  assert.equal(next.rooms.filter(r=>r.polygon).length,1);
  assert.deepEqual(next.doors,base.doors);
  assert.deepEqual(next.openings,base.openings);
  assert.deepEqual(next,selectChamferPrototype(base,seed));
  const profile=describeRoomGeometry(next.rooms);
  assert.equal(profile.polygonRooms,1);
  assert.equal(profile.diagonalEdges,1);
  assert.ok(profile.clippedArea>0);
  assert.equal(profile.actualFloorArea,profile.footprint.area-profile.clippedArea);
 }
 assert.ok(selected>0,'pilot selector must find at least one genuine exterior corner');
});
test('explicit full-generation pilot accepts only validated polygon placements and retains deterministic fallback',()=>{
 let accepted=0,fallbacks=0;
 for(const kind of ['house','office','retail'])for(const seed of [6,13,24]){
  const opts={archetype:kind,vehiclePlacement:false,chamferPilot:true};
  const site=generateSite(seed,'medium',undefined,{},opts);
  const repeat=generateSite(seed,'medium',undefined,{},opts);
  assert.deepEqual(site.rooms,repeat.rooms);
  assert.deepEqual(site.walls,repeat.walls);
  assert.ok(site.doors.some(d=>d.id==='FRONT'));
  if(site.rooms.some(r=>r.polygon)){
   accepted++;
   assert.ok(chamferPlacementValid(site));
   assert.ok(site.rooms.every(validRoomPolygon));
   assert.deepEqual(JSON.parse(JSON.stringify(site.rooms)),site.rooms.map(r=>JSON.parse(JSON.stringify(r))));
  }else fallbacks++;
 }
 console.log('AD7e pilot acceptance', {accepted,fallbacks});
 assert.equal(accepted+fallbacks,9);
});
test('default cohort enables polygon generation and explicit false preserves rectangular rooms',()=>{
 const opts={archetype:'house',vehiclePlacement:false};
 let accepted=0;
 for(const archetype of ['house','office','retail']){
  const options={...opts,archetype};
  const a=generateSite(13,'medium',undefined,{},options);
  const b=generateSite(13,'medium',undefined,{}, {...options,chamferPilot:false});
  assert.ok(b.rooms.every(r=>!r.polygon));
  assert.deepEqual(a,generateSite(13,'medium',undefined,{}, {...options,chamferPilot:true}));
  if(a.rooms.some(r=>r.polygon))accepted++;
 }
 assert.ok(accepted>0,'default cohort must actually generate a polygon');
});
