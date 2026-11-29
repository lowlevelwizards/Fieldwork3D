import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {studioFullViewDistance,STUDIO_OVERVIEW_PITCH} from '../src/studio/full-view-fit.ts';
test('full-character fit contains all eight box corners at portrait, landscape and desktop aspect ratios',()=>{
 for(const aspect of [.42,.7,1,1.6,3.2])for(const az of [-1.57,0,.72,1.57,3.14]){
  const size=[42,56,23],center=new THREE.Vector3(11,28,-5),d=studioFullViewDistance(...size,az,28,aspect);
  const camera=new THREE.PerspectiveCamera(28,aspect,.1,700),r=d*Math.cos(STUDIO_OVERVIEW_PITCH);
  camera.position.set(center.x+r*Math.cos(az),center.y+d*Math.sin(STUDIO_OVERVIEW_PITCH),center.z+r*Math.sin(az));camera.lookAt(center);camera.updateMatrixWorld(true);
  for(let i=0;i<8;i++){const v=new THREE.Vector3(...size.map((x,k)=>(i&(1<<k)?x:-x)/2)).add(center).project(camera);assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1,JSON.stringify({aspect,az,v}));}
 }
});
