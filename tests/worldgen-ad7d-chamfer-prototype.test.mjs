import test from 'node:test';
import assert from 'node:assert/strict';
import {prototypeChamferRoom} from '../src/worldgen/prototype-chamfer-room.ts';
import {roomFloorArea,roomContainsPoint,validRoomPolygon} from '../src/worldgen/room-footprint.ts';
import {withTemporarySiteGeometry,passable,staticWallBlocksRay} from '../src/breach-core.ts';
import {insideSiteFootprint,exteriorBriefedAt} from '../src/breach-site-footprint.ts';
import {assessArchitecture} from '../src/worldgen/architecture-quality.ts';
const fixture=()=>({seed:5,name:'chamfer witness',archetype:'house',rooms:[{id:'R1',x:100,y:100,w:200,h:160,kind:'room',purpose:'living',tone:0}],walls:[
 {a:{x:100,y:100},b:{x:300,y:100}},
 {a:{x:300,y:100},b:{x:300,y:260}},
 {a:{x:300,y:260},b:{x:100,y:260}},
 {a:{x:100,y:260},b:{x:100,y:100}}],doors:[],cover:[],
 entrance:{x:200,y:290},extract:{x:200,y:300},objective:{x:200,y:180},spawn:[{x:200,y:290}],enemies:[]});
test('chamfer prototype replaces exposed corner with one physical diagonal and preserves floor ownership',()=>{
 for(const corner of [0,1,2,3]){
  const base=fixture(),next=prototypeChamferRoom(base,'R1',corner,40);
  assert.ok(next);
  assert.equal(next.walls.length,5);
  const r=next.rooms[0];
  assert.ok(validRoomPolygon(r));
  assert.equal(roomFloorArea(r),31200);
  const removed=[{x:100,y:100},{x:300,y:100},{x:300,y:260},{x:100,y:260}][corner];
  assert.equal(roomContainsPoint(r,removed),false);
  assert.equal(roomContainsPoint(r,base.objective),true);
  assert.equal(next.walls.filter(w=>w.a.x!==w.b.x&&w.a.y!==w.b.y).length,1);
  assert.deepEqual(next,prototypeChamferRoom(base,'R1',corner,40));
  assert.equal(base.rooms[0].polygon,undefined);
  assert.equal(assessArchitecture(next).nonrectangularZones,0); // below existing 3% significance threshold
 }
});
test('chamfer pilot rejects shared corner, short stub and furnished or protected room',()=>{
 const shared=fixture();shared.rooms.push({...shared.rooms[0],id:'R2',x:0,y:100,w:100});
 assert.equal(prototypeChamferRoom(shared,'R1',0,40),null);
 const short=fixture();short.walls[0].b.x=150;
 assert.equal(prototypeChamferRoom(short,'R1',0,40),null);
 const protectedRoom=fixture();protectedRoom.rooms[0].unitId='APT-1';
 assert.equal(prototypeChamferRoom(protectedRoom,'R1',0,40),null);
 const occupied=fixture();occupied.objective={x:105,y:105};
 assert.equal(prototypeChamferRoom(occupied,'R1',0,40),null);
 const furnished=fixture();furnished.cover.push({x:200,y:180,w:20,h:20});
 assert.equal(prototypeChamferRoom(furnished,'R1',0,40),null);
});

test('clipped corner is exterior ground, and the diagonal is the actual collision and sight boundary',()=>{
 const site=prototypeChamferRoom(fixture(),'R1',0,40);
 const restored=JSON.parse(JSON.stringify(site));
 assert.deepEqual(restored,site);
 assert.equal(insideSiteFootprint(restored,{x:110,y:110}),false);
 assert.equal(exteriorBriefedAt(restored,{x:110,y:110}),true);
 assert.equal(insideSiteFootprint(restored,{x:140,y:140}),true);
 withTemporarySiteGeometry(restored,()=>{
  assert.equal(passable({x:120,y:120}),false);
  assert.equal(staticWallBlocksRay({a:{x:110,y:110},b:{x:140,y:140}}),true);
  assert.equal(passable({x:140,y:140}),true);
 });
});
