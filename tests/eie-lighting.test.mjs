import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newSession} from '../src/breach-game.ts';
import {activateSite} from '../src/breach-core.ts';
import {environmentPower} from '../src/equipment-operation-environment.ts';
import {setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {planSiteLighting,siteLightingTopology,poweredFixtureProfile} from '../src/equipment-site-lighting.ts';
import {ambientForPoint,roomFixtureAmbient} from '../src/equipment-room-daylight.ts';
import {localIlluminationField,actorLightingLevels} from '../src/equipment-sight-lighting.ts';
import {illuminationRegion,exteriorWallNormal,configureWallIllumination,enableLocalIlluminationMaterial,LocalIlluminationReceiver,LOCAL_LIGHT_GRID,LOCAL_REGION_GRID} from '../src/rendering/breach-local-illumination.ts';
const p=(x,y)=>({x,y});
const wall=(x1,y1,x2,y2)=>({a:p(x1,y1),b:p(x2,y2)});
const fixture=()=>({seed:912,name:'EIE adjoining rooms',layout:'corridor',archetype:'house',condition:'occupied',conditionLevel:12,
 rooms:[{id:'a',kind:'room',purpose:'living',tone:1,x:80,y:80,w:160,h:160},{id:'b',kind:'room',purpose:'storage',tone:1,x:240,y:80,w:160,h:160}],
 roomCount:2,walls:[wall(80,80,400,80),wall(80,240,400,240),wall(80,80,80,240),wall(240,80,240,240),wall(400,80,400,240)],
 cover:[],doors:[],windows:[],enemies:[p(300,160)],spawn:[p(100,160),p(120,160),p(140,160),p(160,160)],entrance:p(60,160),objective:p(320,160),extract:p(460,160),bounds:{minX:0,minY:0,maxX:480,maxY:320}});
test('EIE6 modern room reflection stays local and follows actual switch state',()=>{
 const site=fixture(),s=newSession(0,912,'floor-plan','small','hold',site);
 try{
  s.lightingMode='day';s.sitePower=environmentPower(site,{mode:'day',power:'supplied'});
  assert.ok(setSiteFixtureSwitch(s,'light:b',false));
  const lit=localIlluminationField(s),program=planSiteLighting(site,'day',s.sitePower);
  assert.ok(lit.sample(p(100,100))>.22);
  assert.ok(lit.sample(p(260,100))<.02);
  assert.equal(lit.sample(p(40,160)),.85);
  assert.ok(ambientForPoint(s,p(100,100),.85,roomFixtureAmbient(program))>.2);
  for(const a of s.operators.filter(x=>x.health>0))assert.equal(lit.sample(a.p),actorLightingLevels(s).get(a.id));
  const key=lit.staticKey;
  s.seconds+=.5;
  assert.equal(localIlluminationField(s).staticKey,key);
  assert.ok(setSiteFixtureSwitch(s,'light:a',false));
  const dark=localIlluminationField(s);
  assert.notEqual(dark.staticKey,key);
  assert.ok(dark.sample(p(100,100))<.02);
  assert.equal(dark.sample(p(40,160)),.85);
 }finally{activateSite(null);}
});
test('EIE8 profiles are deterministic, condition-sensitive and keep legacy authoring',()=>{
 const site=fixture(),topology=siteLightingTopology(site)[0];
 const good=poweredFixtureProfile(site,topology);
 const worn=poweredFixtureProfile({...site,conditionLevel:95},topology);
 const office=poweredFixtureProfile({...site,archetype:'office'},topology);
 assert.deepEqual(good,poweredFixtureProfile(site,topology));
 assert.ok(good.indirect>worn.indirect&&good.intensity>worn.intensity);
 assert.ok(office.kelvin>good.kelvin);
 assert.equal(planSiteLighting(site,'day').fixtures[0].indirect,undefined);
 assert.equal(planSiteLighting(site,'day').fixtures[0].intensity,topology.intensity);
});
test('EIE7 wall normals and polygon region ids are surface-specific',()=>{
 const site=fixture();
 assert.deepEqual(exteriorWallNormal(site,wall(80,80,80,240)),p(-1,0));
 assert.deepEqual(exteriorWallNormal(site,wall(80,240,80,80)),p(-1,0));
 assert.equal(exteriorWallNormal(site,wall(240,80,240,240)),null);
 assert.equal(illuminationRegion(site,p(120,120)),1);
 assert.equal(illuminationRegion(site,p(280,120)),2);
 assert.equal(illuminationRegion(site,p(40,40)),0);
 const polygon={...site,rooms:[{...site.rooms[0],polygon:[p(80,80),p(240,80),p(80,240)]}]};
 assert.equal(illuminationRegion(polygon,p(220,220)),0);
});
test('EIE7 shared receiver uses bounded data textures, existing hooks, and no material clones',()=>{
 const renderer={},receiver=new LocalIlluminationReceiver(renderer),m=new THREE.MeshStandardMaterial();
 try{
  configureWallIllumination(m,fixture(),wall(80,80,80,240),true);
  assert.equal(enableLocalIlluminationMaterial(m),true);
  const shader={fragmentShader:'#include <opaque_fragment>',vertexShader:'',uniforms:{}};
  m.onBeforeCompile(shader,renderer);
  assert.equal(shader.uniforms.fwLocalIllumination.value,receiver.texture);
  assert.equal(shader.uniforms.fwLocalRegions.value,receiver.regions);
  assert.equal(receiver.texture.image.data.length,LOCAL_LIGHT_GRID**2*4);
  assert.equal(receiver.regions.image.data.length,LOCAL_REGION_GRID**2);
  assert.equal(shader.uniforms.fwWallSurface.value.x,-1);
  assert.match(shader.fragmentShader,/fwRegionSample/);
  assert.match(shader.fragmentShader,/fwOutsideWall/);
  assert.match(shader.fragmentShader,/abs\(a\.b-region\)/);
 }finally{receiver.dispose();m.dispose();}
});
