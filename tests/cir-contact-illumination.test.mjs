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

import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
import {newSession,team,enemies} from '../src/breach-game.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {localIlluminationField,actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {advanceActorSightProgress} from '../src/breach-visual-acquisition.ts';
import {createCombatFiringPipeline} from '../src/breach-firing-pipeline.ts';
test('CIR room-aware field samples exactly the same positions as actor perception',()=>{
 const s=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite('linear'));
 s.lightingMode='night';
 s.sitePower=environmentPower(s.site,{mode:'night',power:'supplied'});
 const before=localIlluminationField(s),levels=actorLightingLevels(s);
 assert.ok(before);
 for(const actor of s.operators.filter(a=>a.health>0))
  assert.equal(before.sample(actor.p),levels.get(actor.id));
 assert.equal(localIlluminationField(s),before);
 s.illuminationRevision++;
 assert.notEqual(localIlluminationField(s),before);
});
test('CIR recognition in a real Dispatch session stays observer-local',()=>{
 const s=newSession();
 s.manualCloseout=true;s.seconds=5;s.lightingMode='night';
 if(s.site)s.sitePower=environmentPower(s.site,{mode:'night',power:'supplied'});
 const [a,b]=team(s),target=enemies(s)[0];assert.ok(a&&b&&target);
 for(const actor of [a,b])actor.awareness.visualProgress[target.id]=0;
 target.lastShotAt=s.seconds;
 const geometry=(observer,subject)=>observer===a&&subject===target;
 for(let i=0;i<12;i++){
  advanceActorSightProgress(s,1/60,geometry);s.seconds+=1/60;
 }
 assert.ok(confirmedSight(a.awareness.visualProgress[target.id]));
 assert.equal(b.awareness.visualProgress[target.id],0);
 advanceActorSightProgress(s,1/60,()=>false);
 assert.equal(a.awareness.visualProgress[target.id],0);
});
test('CIR selected engagement reason distinguishes detection from confirmation',()=>{
 const s=newSession(),a=team(s)[0],target=enemies(s)[0];
 s.manualCloseout=true;s.started=true;s.seconds=3;a.firePolicy='engage';
 a.plan=[];a.pace='walk';a.flashUntil=-100;a.health=4;a.magazine=10;
 a.awareness.visualProgress[target.id]=.3;
 const run=createCombatFiringPipeline({team,enemies,inSight:()=>false,
  personDetected:(observer,subject)=>observer===a&&subject===target,
  isSeen:()=>false,liveVisibility:()=>true,unobstructed:()=>true,
  beginReload(){},advanceReload(){},notify(){},hear(){},battleEvent(){}});
 run.fire(s,a,1/60);
 assert.equal(a.engagementStatus.label,'IDENTIFYING');
 assert.equal(s.shots.length,0);
});

test('directional light origin has no arbitrary heading exclusion',()=>{
 const p={x:10,y:20};
 const source={id:'ir',p,range:120,intensity:.72,heading:Math.PI,halfAngle:.48};
 assert.equal(illuminationAt(p,[source],[],0),.72);
 assert.equal(illuminationAt({x:20,y:20},[source],[],0),0);
});
