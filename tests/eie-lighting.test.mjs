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

import {resolvedLightingProgram,resolvedLightingGeometry,resolvedStaticLighting} from '../src/equipment-lighting-program-cache.ts';
import {fixtureLightingVisuals} from '../src/equipment-lighting-visuals.ts';
import {buildIlluminationBlockers} from '../src/equipment-light-field.ts';
import {windowCoveringSightSegments} from '../src/breach-window-covering-optics.ts';
import {l1BaselineSite} from '../scripts/audit-l1-lighting-baseline.mjs';
test('EIE9 shared static program is stable across clock buckets and invalidates by actual power and geometry',()=>{
 const site=l1BaselineSite('linear'),s=newSession(0,undefined,'floor-plan','small','hold',site);
 try{
  s.lightingMode='day';s.sitePower=environmentPower(site,{mode:'day',power:'supplied'});
  const first=resolvedStaticLighting(s),program=resolvedLightingProgram(s),geometry=resolvedLightingGeometry(s);
  const visuals=fixtureLightingVisuals(s),field=localIlluminationField(s);
  assert.equal(first.electrical,program);assert.equal(first.geometry,geometry);
  assert.equal(first.key,field.staticKey);
  assert.deepEqual(geometry.blockers,buildIlluminationBlockers(site.walls,s.doors,s.coverState,windowCoveringSightSegments(s)));
  for(let i=0;i<64;i++){s.seconds+=.125;localIlluminationField(s);assert.equal(resolvedStaticLighting(s),first);assert.equal(fixtureLightingVisuals(s),visuals);}
  assert.equal(setSiteFixtureSwitch(s,program.program.fixtures[0].id,false),true);
  const cut=resolvedStaticLighting(s);assert.notEqual(cut,first);assert.notEqual(cut.electrical,program);assert.equal(cut.geometry,geometry);
  assert.notEqual(fixtureLightingVisuals(s),visuals);
  const door=s.doors[0];assert.ok(door);
  door.openFraction=.251;const moved=resolvedStaticLighting(s);
  door.openFraction=.2511;const next=resolvedStaticLighting(s);
  assert.notEqual(next.geometry,moved.geometry,'exact interpolation has no rounded alias');
  assert.equal(next.electrical,cut.electrical);
  s.objectRevision++;
  assert.notEqual(resolvedStaticLighting(s).geometry,next.geometry);
  const other=newSession(0,undefined,'floor-plan','small','hold',l1BaselineSite('linear'));
  assert.notEqual(resolvedStaticLighting(other),resolvedStaticLighting(s));
 }finally{activateSite(null);}
});
test('EIE9 receiver upload budget and reset retain region/texture lifetime',()=>{
 const site=fixture(),s=newSession(0,912,'floor-plan','small','hold',site);
 const renderer={},receiver=new LocalIlluminationReceiver(renderer);
 try{
  s.lightingMode='day';s.sitePower=environmentPower(site,{mode:'day',power:'supplied'});
  receiver.update(s);const lightVersion=receiver.texture.version,regionVersion=receiver.regions.version;
  for(let i=0;i<32;i++){s.seconds+=.125;receiver.update(s);}
  assert.equal(receiver.texture.version,lightVersion,'no upload for identical light field');
  assert.equal(receiver.regions.version,regionVersion,'no rebuild for stationary site');
  setSiteFixtureSwitch(s,'light:a',false);receiver.update(s);
  assert.ok(receiver.texture.version>lightVersion);assert.equal(receiver.regions.version,regionVersion);
  receiver.reset();receiver.update(s);assert.ok(receiver.regions.version>regionVersion);
  receiver.dispose();
  const material=new THREE.MeshStandardMaterial();
  enableLocalIlluminationMaterial(material);
  const shader={fragmentShader:'#include <opaque_fragment>',vertexShader:'',uniforms:{}};
  material.onBeforeCompile(shader,renderer);
  assert.equal(shader.uniforms.fwLocalIllumination,undefined,'disposed receiver cannot be rebound');
  material.dispose();
 }finally{receiver.dispose();activateSite(null);}
});
