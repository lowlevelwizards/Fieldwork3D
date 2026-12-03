import test from 'node:test';
import assert from 'node:assert/strict';
import {describeGeometry,describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
const rect=(x,y,w=100,h=100)=>({x,y,w,h});
test('physical silhouettes ignore subdivision, translation and reflection',()=>{
 const square=describeGeometry([rect(0,0,200,200)]);
 assert.equal(square.signature,describeGeometry([rect(80,90),rect(180,90),rect(80,190),rect(180,190)]).signature);
 const l=[rect(0,0),rect(0,100),rect(100,100)];
 const mirrored=l.map(r=>({...r,x:300-r.x-r.w}));
 assert.equal(describeGeometry(l).signature,describeGeometry(mirrored).signature);
 assert.notEqual(describeGeometry(l).shape,square.shape);
 assert.equal(describeGeometry(l).concaveCorners,1);
 assert.equal(describeGeometry(l).fill,75);
});
test('enclosed courts are distinguished from open notches',()=>{
 const ring=Array.from({length:9},(_,i)=>i).filter(i=>i!==4)
  .map(i=>rect(i%3*100,Math.floor(i/3)*100));
 assert.equal(describeGeometry(ring).courtyards,1);
 assert.equal(describeGeometry(ring.filter(r=>!(r.x===100&&r.y===0))).courtyards,0);
 assert.equal(describeGeometry(ring).area,80000);
});
test('connected functional room pieces count as one geometry profile',()=>{
 const rooms=[rect(0,0),rect(0,100),rect(100,100)].map((r,i)=>({...r,id:'R'+i,zoneId:'living',kind:'room',tone:0}));
 const p=describeRoomGeometry(rooms);
 assert.equal(p.roomCount,1);assert.equal(p.irregularRooms,1);
 assert.equal(p.distinctRoomShapes,1);
});
