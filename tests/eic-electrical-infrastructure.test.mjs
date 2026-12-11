import test from 'node:test';
import assert from 'node:assert/strict';
import {attachElectricalHardware} from '../src/worldgen/electrical-hardware.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {generateSite} from '../src/breach-site.ts';
import {siteLightingTopology,planSiteLighting} from '../src/equipment-site-lighting.ts';
import {createSitePowerState,copySitePowerState} from '../src/equipment-site-power.ts';
import {sitePowerControls,powerControlAt} from '../src/equipment-site-power-controls.ts';
import {pointToSegment} from '../src/breach-core.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
const kinds=['house','townhouse','apartment','retail','office','garage','warehouse','restaurant','motel','utility','clinic'];
test('EIC: all archetypes at three scales preserve geometry, stable hardware and bounded lighting',()=>{
 for(const kind of kinds)for(const scale of ['small','medium','large']){
  const base=compileArchitecturalSite(kind,42,scale);
  const site=attachElectricalHardware({...base,archetype:kind});
  assert.equal(site.electricalLayout,1,kind);
  assert.deepEqual(site,attachElectricalHardware({...base,archetype:kind}),kind);
  assert.equal(attachElectricalHardware(site),site);
  for(const field of ['walls','doors','rooms','cover'])assert.equal(site[field],base[field]);
  const controls=sitePowerControls(site),topology=siteLightingTopology(site);
  assert.ok(topology.length<=32);
  assert.equal(new Set(controls.map(c=>c.id)).size,controls.length);
  for(const c of controls){
   assert.equal(powerControlAt(site,c.id),c);
   assert.ok(c.sourceDetailId);
   const d=site.wallDetails.find(d=>d.id===c.sourceDetailId);
   assert.ok(d&&!d.exterior);
   assert.ok(site.walls.some(w=>pointToSegment(d,w)<6));
   assert.ok(roomContainsPoint(site.rooms.find(r=>r.id===d.roomId),d));
   if(c.kind==='switch')assert.ok(topology.some(f=>f.id===c.fixtureId&&!f.emergencyOnly&&!f.switchId));
  }
 }
});
test('EIC: generated final site owns opt-in layout and old generation remains unversioned',()=>{
 const a=generateSite(42,'small',undefined,{}, {archetype:'house',vehiclePlacement:false,electricalInfrastructure:true});
 assert.equal(a.electricalLayout,1);
 assert.ok(a.wallDetails.some(d=>d.kind==='light-switch'));
 assert.ok(a.wallDetails.some(d=>d.kind==='breaker-panel'));
 const b=generateSite(42,'small',undefined,{}, {archetype:'house',vehiclePlacement:false,electricalInfrastructure:false});
 assert.equal(b.electricalLayout,undefined);
 assert.deepEqual(a.walls,b.walls);
 assert.deepEqual(a.cover,b.cover);
});
test('EIC: emergency and public light states are not ordinary room switch states',()=>{
 const site=attachElectricalHardware({...compileArchitecturalSite('clinic',42,'medium'),archetype:'clinic'});
 const state=createSitePowerState(site,'night');
 state.circuits['mains:0']=false;state.circuits['mains:1']=false;
 state.circuits['backup:emergency']=true;
 for(const key of Object.keys(state.switches))state.switches[key]=false;
 const backup=siteLightingTopology(site).filter(f=>f.emergencyOnly);
 assert.ok(backup.length);
 const program=planSiteLighting(site,'night',state);
 assert.ok(backup.every(f=>program.fixtures.some(l=>l.id===f.id&&l.power==='backup')));
 assert.equal(copySitePowerState(state).publicLighting,true);
 const restored=createSitePowerState(site,'night');
 const group=siteLightingTopology(site).find(f=>f.switchId);
 if(group){
  restored.switches[group.switchId]=false;
  assert.ok(!planSiteLighting(site,'night',restored).fixtures.some(f=>f.id===group.id));
 }
});
