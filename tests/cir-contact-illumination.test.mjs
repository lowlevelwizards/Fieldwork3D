import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dispatchRecognition,advanceSight,confirmedSight,detectedSight} from '../src/breach-visual-perception.ts';
import {illuminationAt} from '../src/equipment-light-field.ts';
import {enableLocalIlluminationMaterial,LocalIlluminationReceiver} from '../src/rendering/breach-local-illumination.ts';

test('CIR recognition keeps the geometric visibility veto and remembers a recently identified person',()=>{
 const dt=1/60;
 assert.equal(dispatchRecognition(1,dt,1,false,1,true,true),0);
 assert.equal(dispatchRecognition(0,dt,.12,true,.4,false,false),advanceSight(0,dt,.12,true,.4));
 const recalled=dispatchRecognition(0,dt,.12,true,.4,true,false);
 assert.ok(detectedSight(recalled));
 assert.ok(!confirmedSight(recalled),'memory alone is not current confirmation');
 assert.ok(recalled>.7);
});
test('CIR recent visible shot cue improves recognition without changing quiet contacts',()=>{
 let quiet=0,reaction=0;
 for(let i=0;i<12;i++){
  quiet=dispatchRecognition(quiet,1/60,.12,true,.4,false,false);
  reaction=dispatchRecognition(reaction,1/60,.12,true,.4,false,true);
 }
 assert.ok(confirmedSight(reaction));
 assert.ok(!confirmedSight(quiet));
 assert.equal(dispatchRecognition(reaction,1/60,.12,false,.4,false,true),0);
});
test('CIR shared illumination sampler distinguishes occluded and exposed room points',()=>{
 const sources=[{id:'lamp',p:{x:10,y:10},range:100,intensity:.75}];
 const wall=[{a:{x:30,y:0},b:{x:30,y:90}}];
 assert.ok(illuminationAt({x:20,y:10},sources,wall,.002)>.5);
 assert.equal(illuminationAt({x:40,y:10},sources,wall,.002),.002);
});
test('CIR physical material receiver composes existing hooks without cloning materials',()=>{
 const renderer={};
 const receiver=new LocalIlluminationReceiver(renderer);
 try{
  for(const m of [new THREE.MeshStandardMaterial(),new THREE.MeshToonMaterial()]){
   let calls=0;m.onBeforeCompile=()=>{calls++;};
   const shader={fragmentShader:'#include <opaque_fragment>',vertexShader:'',uniforms:{}};
   assert.equal(enableLocalIlluminationMaterial(m),true);
   assert.equal(enableLocalIlluminationMaterial(m),false);
   m.onBeforeCompile(shader,renderer);
   assert.equal(calls,1);
   assert.equal(shader.uniforms.fwLocalIllumination.value,receiver.texture);
   assert.equal(shader.uniforms.fwLocalEnabled,receiver.enabled);
   assert.match(shader.fragmentShader,/fwLocalGain/);
   m.dispose();
  }
  assert.equal(enableLocalIlluminationMaterial(new THREE.MeshBasicMaterial()),false,'UI/effect material is not darkened');
 }finally{receiver.dispose();}
});
