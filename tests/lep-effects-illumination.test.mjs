import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {TransientReceiverLight,registerTransientReceiverLight,unregisterTransientReceiverLight,bindTransientReceiverLight} from '../src/rendering/breach-transient-receiver-light.ts';
import {TransientLightPreview,TRANSIENT_LIGHT_LIMIT} from '../src/rendering/breach-transient-light-preview.ts';
import {enableLocalIlluminationMaterial,LocalIlluminationReceiver} from '../src/rendering/breach-local-illumination.ts';
import {enableWorldGraphicMaterial} from '../src/breach-graphic-world-lighting.ts';
import {makeStainMarkBatch,makeBloodDropletBatch} from '../src/rendering/breach-blood-preview.ts';
import {DustPuffBatch} from '../src/rendering/breach-dust-puffs.ts';
const p={x:80,y:100};
const wall={a:{x:100,y:0},b:{x:100,y:200}};
test('LEP3 modern mask caches geometry, not event age, including unobstructed sources',()=>{
 let queries=0;
 const world={someWallNearPoint:(p,r,match)=>{queries++;return match(wall);},someCoverNearPoint:()=>false};
 const receiver=new TransientReceiverLight();
 try{
  receiver.begin(true);receiver.offer(1,world,[],p,13,58,15,1,[],'a');receiver.finish();
  assert.equal(receiver.strengths[1].x,1);
  const count=queries,version=receiver.texture.version;
  receiver.begin(true);receiver.offer(1,world,[],p,13,58,15,.25,[],'a');receiver.finish();
  assert.equal(receiver.strengths[1].x,.25);assert.equal(queries,count);assert.equal(receiver.texture.version,version);
  receiver.begin(true);receiver.offer(1,world,[],p,13,58,15,1,[],'b');receiver.finish();
  assert.ok(queries>count);
  receiver.begin(true);receiver.offer(1,world,[],{x:100,y:100},13,58,0,1,[],'c');receiver.finish();
  assert.equal(receiver.strengths[1].x,0,'invalid mask must not reuse reach');
  const empty={someWallNearPoint:()=>false,someCoverNearPoint:()=>false};
  receiver.begin(true);receiver.offer(1,empty,[],p,13,58,58,1,[],'open');receiver.finish();
  assert.equal(receiver.strengths[1].x,1);assert.ok(receiver.texture.image.data.slice(64).every(x=>x===255));
  receiver.begin();assert.equal(receiver.strengths[1].x,0);
 }finally{receiver.dispose();}
});
test('LEP3 one modern contribution and two existing shadowless lights, legacy path retained',()=>{
 const root=new THREE.Scene(),renderer={},lights=new TransientLightPreview(root,renderer);
 const empty={someWallNearPoint:()=>false,someCoverNearPoint:()=>false};
 try{
  lights.begin();lights.offer('flash',1,80,13,100,0);lights.confine(empty,[],[],true,'open');
  assert.equal(root.children.length,TRANSIENT_LIGHT_LIMIT);
  assert.ok(root.children.every(x=>x.isPointLight&&!x.castShadow));
  assert.equal(lights.flash.intensity,0);
  const shader={fragmentShader:'',uniforms:{}};
  assert.ok(bindTransientReceiverLight(shader,renderer));assert.equal(shader.uniforms.fwTransientModern.value,1);
  assert.equal(shader.uniforms.fwTransientStrengths.value[1].x,1);
  lights.begin();lights.offer('flash',1,80,13,100,0);lights.confine(empty,[],[],false,'open');
  assert.ok(lights.flash.intensity>0);assert.equal(shader.uniforms.fwTransientModern.value,0);
 }finally{lights.dispose();}
 assert.equal(bindTransientReceiverLight({fragmentShader:'',uniforms:{}},renderer),false);
});
test('LEP4 Basic material is opt-in, atlas hooks compose, luminous tracer and markers remain unpatched',()=>{
 const renderer={},receiver=new LocalIlluminationReceiver(renderer),transient=new TransientReceiverLight();
 registerTransientReceiverLight(renderer,transient);
 const marks=makeStainMarkBatch(4),geom=new THREE.BoxGeometry(1,1,1),drops=makeBloodDropletBatch(geom,4),tracer=makeBloodDropletBatch(geom,4,'shot-tracer-batch');
 const marker=new THREE.MeshBasicMaterial(),standard=new THREE.MeshStandardMaterial();
 try{
  assert.equal(enableLocalIlluminationMaterial(marker),false);
  assert.equal(enableLocalIlluminationMaterial(marks.mesh.material,true),false,'one hook only');
  enableWorldGraphicMaterial(standard);enableLocalIlluminationMaterial(standard);
  const shader=()=>({vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <color_fragment>\n#include <lights_fragment_end>\n#include <opaque_fragment>',uniforms:{}});
  for(const material of [marks.mesh.material,drops.mesh.material,standard]){
   const s=shader();material.onBeforeCompile(s,renderer);
   assert.equal(s.uniforms.fwLocalIllumination.value,receiver.texture);
   assert.equal(s.uniforms.fwTransientReach.value,transient.texture);
   assert.ok(s.fragmentShader.lastIndexOf('outgoingLight+=diffuseColor.rgb')>s.fragmentShader.indexOf('outgoingLight*fwLocalGain'));
   assert.equal(s.fragmentShader.match(/uniform sampler2D fwTransientReach;/g).length,1);
  }
  const stain=shader();marks.mesh.material.onBeforeCompile(stain,renderer);
  assert.ok(stain.uniforms.fieldworkStainAtlas);assert.match(stain.vertexShader,/instanceMatrix\*fwPhysicalPosition/);
  for(const material of [marker,tracer.mesh.material]){
   const s=shader();material.onBeforeCompile(s,renderer);assert.equal(s.uniforms.fwLocalIllumination,undefined);
  }
  const dust=new DustPuffBatch();
  try{
   const material=dust.mesh.material,s={vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,uniforms:{}};
   material.onBeforeCompile(s,renderer);assert.equal(s.uniforms.fwLocalIllumination.value,receiver.texture);
   assert.match(s.fragmentShader,/gl_FragColor=vec4\(outgoingLight,alpha\)/);
  }finally{dust.dispose();}
 }finally{marks.dispose();drops.dispose();tracer.dispose();geom.dispose();marker.dispose();standard.dispose();receiver.dispose();unregisterTransientReceiverLight(renderer,transient);transient.dispose();}
});

test('LEP3 shader-only flash does one geometry query and reuses reach across age changes',()=>{
 const root=new THREE.Scene(),renderer={},lights=new TransientLightPreview(root,renderer);
 let wallQueries=0,coverQueries=0;
 const world={someWallNearPoint:()=>{wallQueries++;return false;},someCoverNearPoint:()=>{coverQueries++;return false;}};
 try{
  lights.begin();lights.offer('flash',1,80,13,100,0);lights.confine(world,[],[],true,'open');
  assert.equal(wallQueries,1);assert.equal(coverQueries,1);
  lights.begin();lights.offer('flash',1,80,13,100,.15);lights.confine(world,[],[],true,'open');
  assert.equal(wallQueries,1);assert.equal(coverQueries,1);
  lights.begin();lights.offer('flash',1,80,13,100,.10);lights.confine(world,[],[],true,'changed');
  assert.equal(wallQueries,2);assert.equal(coverQueries,2);
 }finally{lights.dispose();}
});
