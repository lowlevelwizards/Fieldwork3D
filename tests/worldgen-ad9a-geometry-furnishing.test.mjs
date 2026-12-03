import test from 'node:test';
import assert from 'node:assert/strict';
import {actualWallAnchors,prefersWallAnchor,geometryAwareRoom} from '../src/worldgen/geometry-furnishing-anchors.ts';
import {roomBoundarySegments,roomContainsRectangle} from '../src/worldgen/room-footprint.ts';
import {withinOptionalFurnitureBudget} from '../src/worldgen/furniture-density.ts';
import {fixtureServiceClear} from '../src/worldgen/fixture-service-clearance.ts';
const room={id:'R1',x:0,y:0,w:200,h:180,kind:'room',tone:1,purpose:'storage',
 polygon:[{x:0,y:0},{x:140,y:0},{x:200,y:60},{x:200,y:180},{x:0,y:180}]};
test('wall-supported candidates use real cardinal wall spans, never removed corners or open seams',()=>{
 const walls=roomBoundarySegments(room).filter(s=>!(s.a.y===180&&s.b.y===180));
 const anchors=actualWallAnchors(room,50,25,walls);
 assert.ok(anchors.length>0);
 assert.ok(anchors.every(a=>a.side!=='south'));
 assert.ok(anchors.every(a=>roomContainsRectangle(room,{x:a.position.x-25,y:a.position.y-12.5,w:50,h:25},9)));
 assert.deepEqual(anchors,actualWallAnchors(room,50,25,walls));
 assert.deepEqual(actualWallAnchors(room,50,25,[]),[]);
 assert.ok(prefersWallAnchor('shelf'));
 assert.equal(prefersWallAnchor('dining-table'),false);
 assert.equal(geometryAwareRoom({rooms:[room]},room),true);
});
test('optional furnishing budget uses the real clipped floor area',()=>{
 const rectangular={...room,polygon:undefined};
 // Storage occupancy .53: rectangular area 36000, clipped area 34200.
 assert.ok(withinOptionalFurnitureBudget(rectangular,[],18500));
 assert.equal(withinOptionalFurnitureBudget(room,[],18500),false);
});
test('a service approach in the clipped exterior is not an indoor working face',()=>{
 const fixture={fixture:'workbench',x:150,y:27,w:20,h:12,orientation:1};
 assert.ok(fixtureServiceClear({...room,polygon:undefined},fixture,[]));
 assert.equal(fixtureServiceClear(room,fixture,[]),false);
});
