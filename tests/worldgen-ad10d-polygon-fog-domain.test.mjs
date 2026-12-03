import test from 'node:test';
import assert from 'node:assert/strict';
import {exteriorKnownFogPaths} from '../src/breach-fog-domain.ts';
import {buildExteriorKnownFogGeometry} from '../src/rendering/breach-fog-mesh-composition.ts';
import {roomFloorArea,polygonSignedArea} from '../src/worldgen/room-footprint.ts';
test('AD10f fog mesh and canvas share the actual chamfer footprint',()=>{
 const room={id:'R1',kind:'room',x:100,y:100,w:200,h:160,polygon:[{x:140,y:100},{x:300,y:100},{x:300,y:260},{x:100,y:260},{x:100,y:140}]};
 const site={rooms:[room],bounds:{minX:0,minY:0,maxX:640,maxY:740}};
 const paths=exteriorKnownFogPaths(site);
 assert.equal(paths.length,1);
 assert.equal(polygonSignedArea(paths[0]),roomFloorArea(room));
 const mesh=buildExteriorKnownFogGeometry(site);
 try{
  assert.equal(mesh.getAttribute('position').count,5);
  const n=mesh.getAttribute('normal');
  for(let i=0;i<n.count;i++)assert.ok(n.getY(i)>.99);
 }finally{mesh.dispose();}
});
