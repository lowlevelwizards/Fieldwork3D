import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {polygonRoomGeometry} from '../src/rendering/polygon-room-geometry.ts';
import {floorMaskGeometry} from '../src/rendering/floor-surface-atlas.ts';
import {roomFloorArea,roomContainsPoint} from '../src/worldgen/room-footprint.ts';
const room={id:'R1',x:80,y:80,w:200,h:180,kind:'room',tone:0,
 polygon:[{x:80,y:80},{x:220,y:80},{x:280,y:140},{x:280,y:260},{x:80,y:260}]};
function verify(g,expectedHeight){
 const pos=g.getAttribute('position'),normal=g.getAttribute('normal');
 let topArea=0,bottomArea=0;
 for(let i=0;i<pos.count;i+=3){
  const p=[0,1,2].map(j=>({x:pos.getX(i+j),y:pos.getY(i+j),z:pos.getZ(i+j)}));
  for(const a of p)assert.ok(roomContainsPoint(room,{x:a.x+180,y:a.z+170}));
  const area=Math.abs((p[1].x-p[0].x)*(p[2].z-p[0].z)-(p[1].z-p[0].z)*(p[2].x-p[0].x))/2;
  if(normal.getY(i)>.9)topArea+=area;
  else if(normal.getY(i)<-.9)bottomArea+=area;
 }
 assert.equal(topArea,roomFloorArea(room));
 assert.equal(bottomArea,expectedHeight?topArea:0);
 assert.ok(Math.abs(g.boundingBox.max.y-g.boundingBox.min.y-expectedHeight)<1e-5);
}
test('floor and roof slabs have the same exact polygonal footprint and outward top faces',()=>{
 for(const thickness of [1.6,2]){
  const g=polygonRoomGeometry(room,thickness);verify(g,thickness);g.dispose();
 }
 const reverse={...room,polygon:[...room.polygon].reverse()};
 const g=polygonRoomGeometry(reverse,2);verify(g,2);g.dispose();
});
test('weathering overlay has clipped triangles and normalized UVs',()=>{
 const g=polygonRoomGeometry(room,0,'normalized');verify(g,0);
 const uv=g.getAttribute('uv');
 for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1);
 g.dispose();
});
test('compiled floor atlas UVs remain inside their assigned slot on clipped slab',()=>{
 const texture=new THREE.DataTexture(new Uint8Array(64*128*4),64,128);
 const g=floorMaskGeometry(room.w,1.6,room.h,{room,texture,row:64});
 verify(g,1.6);
 const uv=g.getAttribute('fwFloorMaskUV'),n=g.getAttribute('normal');
 for(let i=0;i<uv.count;i++){
  assert.ok(uv.getX(i)>0&&uv.getX(i)<1);
  assert.ok(uv.getY(i)>.5&&uv.getY(i)<1);
  assert.equal(uv.getZ(i),n.getY(i)>.5?1:0);
 }
 g.dispose();texture.dispose();
});
