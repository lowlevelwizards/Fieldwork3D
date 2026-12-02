import test from 'node:test';
import assert from 'node:assert/strict';
import {roomBoundary,roomBoundarySegments,roomContainsPoint,roomContainsRectangle,
 roomFloorArea,roomFloorTriangles,polygonSignedArea,validRoomPolygon,transformRoomFootprint}
 from '../src/worldgen/room-footprint.ts';
import {insideSiteFootprint,exteriorBriefedAt,accessibleExteriorWall} from '../src/breach-site-footprint.ts';
import {orientArchitecturalSite} from '../src/worldgen/site-orientation.ts';
const p=(x,y)=>({x,y});
const room={id:'R1',x:80,y:80,w:200,h:180,kind:'room',tone:0,purpose:'living',
 polygon:[p(80,80),p(220,80),p(280,140),p(280,260),p(80,260)]};
const fixture=()=>({seed:7,name:'polygon fixture',rooms:[room],walls:roomBoundarySegments(room),
 doors:[],cover:[],spawn:[p(200,300)],entrance:p(200,300),extract:p(200,340),
 enemies:[],objective:p(180,180),roomCount:1,layout:'corridor',
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
test('convex chamfer has exact containment, area, perimeter and matching triangles',()=>{
 assert.ok(validRoomPolygon(room));
 assert.equal(roomFloorArea(room),200*180-60*60/2);
 assert.equal(roomBoundarySegments(room).length,5);
 assert.equal(roomContainsPoint(room,p(270,90)),false);
 assert.equal(roomContainsPoint(room,p(240,100)),true);
 assert.equal(roomContainsPoint(room,p(240,101)),true);
 assert.equal(roomContainsRectangle(room,{x:240,y:85,w:30,h:30}),false);
 assert.equal(roomContainsRectangle(room,{x:100,y:100,w:30,h:30},10),true);
 const triangles=roomFloorTriangles(room);
 assert.equal(triangles.length,3);
 assert.equal(triangles.reduce((sum,t)=>sum+Math.abs(polygonSignedArea(t)),0),roomFloorArea(room));
 const reversed={...room,polygon:[...room.polygon].reverse()};
 assert.ok(validRoomPolygon(reversed));
 assert.equal(roomContainsPoint(reversed,p(270,90)),false);
 assert.equal(roomFloorArea(reversed),roomFloorArea(room));
});
test('invalid, self-crossing, concave and out-of-bounds polygons are rejected',()=>{
 for(const polygon of [
  [p(80,80),p(280,260),p(280,80),p(80,260)],
  [p(80,80),p(280,80),p(180,140),p(280,260),p(80,260)],
  [p(80,80),p(280,80),p(280,80),p(280,260),p(80,260)],
  [p(80,80),p(300,80),p(280,260),p(80,260)],
  [p(80,80),p(180,80),p(280,80),p(280,260),p(80,260)]])
  assert.equal(validRoomPolygon({...room,polygon}),false);
});
test('footprint classification does not disclose interior or hide clipped exterior',()=>{
 const site=fixture();
 assert.equal(insideSiteFootprint(site,p(180,180)),true);
 assert.equal(exteriorBriefedAt(site,p(180,180)),false);
 assert.equal(insideSiteFootprint(site,p(270,90)),false);
 assert.equal(exteriorBriefedAt(site,p(270,90)),true);
 assert.equal(accessibleExteriorWall(site,site.walls[1]),true);
});
test('cardinal orientation transforms polygon and wall together, preserving area and containment',()=>{
 const site=fixture();
 for(const seed of [0,11,22,33]){
  const rotated=orientArchitecturalSite(site,seed),r=rotated.rooms[0];
  assert.ok(validRoomPolygon(r));assert.equal(roomFloorArea(r),roomFloorArea(room));
  assert.deepEqual(roomBoundarySegments(r),rotated.walls);
  assert.ok(insideSiteFootprint(rotated,rotated.objective));
 }
 const translated=transformRoomFootprint(room,p=>({x:p.x+100,y:p.y-10}));
 assert.equal(roomFloorArea(translated),roomFloorArea(room));
});
test('rectangle fallback preserves historical snapshots and boundary behavior',()=>{
 const {polygon,...rect}=room;
 assert.ok(validRoomPolygon(rect));assert.equal(roomFloorArea(rect),36000);
 assert.equal(roomBoundary(rect).length,4);
 assert.equal(roomContainsPoint(rect,p(270,90)),true);
 assert.equal(roomContainsPoint(rect,p(280,260)),true);
 assert.equal(roomContainsPoint(rect,p(281,260)),false);
 const shifted=transformRoomFootprint(rect,p=>({x:p.x+10,y:p.y+20}));
 assert.deepEqual(shifted,{...rect,x:90,y:100});
 assert.ok(!Object.hasOwn(shifted,'polygon'));
});
