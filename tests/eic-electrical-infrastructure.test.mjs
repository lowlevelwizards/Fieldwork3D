import test from 'node:test';
import assert from 'node:assert/strict';
import {attachElectricalHardware} from '../src/worldgen/electrical-hardware.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {generateSite} from '../src/breach-site.ts';
import {siteLightingTopology,planSiteLighting} from '../src/equipment-site-lighting.ts';
import {createSitePowerState,copySitePowerState,setSiteCircuitPower,setSiteFixtureSwitch} from '../src/equipment-site-power.ts';
import {electricalDevices,electricalDeviceState} from '../src/ui/electrical-presentation.ts';
import {automaticDoorPowered} from '../src/breach-door-operating-modes.ts';
import {sitePowerControls,powerControlAt,plannedPowerControlState} from '../src/equipment-site-power-controls.ts';
import {illuminationAt,indexIlluminationSources} from '../src/equipment-light-field.ts';
import {pointToSegment,passable,route,withTemporarySiteGeometry} from '../src/breach-core.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
const kinds=['house','townhouse','apartment','retail','office','garage','warehouse','restaurant','motel','utility','clinic'];
test('EIC: all archetypes at three scales preserve geometry, stable hardware and bounded lighting',()=>{
 for(const kind of kinds)for(const scale of ['small','medium','large']){
  const base=compileArchitecturalSite(kind,42,scale);
  const site=attachElectricalHardware({...base,archetype:kind});
  assert.equal(site.electricalLayout,1,kind);
  assert.deepEqual(site,attachElectricalHardware({...base,archetype:kind}),kind);
  assert.equal(attachElectricalHardware(site),site);
  for(const field of ['walls','rooms','cover'])assert.equal(site[field],base[field]);
  assert.deepEqual(site.doors.map(({powerCircuit,...d})=>d),base.doors);
  const controls=sitePowerControls(site),topology=siteLightingTopology(site);
  assert.equal(topology.filter(f=>f.id==='light:'+f.roomId).length,site.rooms.filter(r=>r.w>=16&&r.h>=16).length);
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

test('EIC: units and detached rooms have independent supply, panel identities and mixed presentation',()=>{
 const base=compileArchitecturalSite('apartment',42,'medium');
 const site=attachElectricalHardware({...base,archetype:'apartment',rooms:base.rooms.map((r,i)=>({...r,unitId:i===0?'a':i===1?'b':undefined}))});
 const fixtures=siteLightingTopology(site);
 const a=fixtures.find(f=>f.mainCircuit==='zone:unit:a'),b=fixtures.find(f=>f.mainCircuit==='zone:unit:b');
 assert.ok(a&&b);
 const power=createSitePowerState(site,'night');
 power.circuits['zone:unit:a']=false;
 const active=planSiteLighting(site,'night',power).fixtures;
 assert.equal(active.some(f=>f.id===a.id),false);
 if(!b.failed)assert.ok(active.some(f=>f.id===b.id));
 assert.equal(automaticDoorPowered({site,sitePower:power},{powerCircuit:'zone:unit:a'}),false);
 assert.equal(automaticDoorPowered({site,sitePower:power},{powerCircuit:'zone:unit:b'}),true);
 for(const device of electricalDevices(site))assert.ok(device.controls.every(c=>c.sourceDetailId===device.id));
 const panel=electricalDevices(site).find(d=>d.controls.length>1);
 if(panel){power.circuits['mains:1']=false;assert.equal(electricalDeviceState(panel,{site,sitePower:power}),'mixed');}
});

test('EIC: logical coverage exceeds old pool and indexed samples retain exact results',()=>{
 const base=compileArchitecturalSite('house',42,'small');
 const rooms=Array.from({length:48},(_,i)=>({...base.rooms[0],id:'test:'+i,x:i*110,y:0,w:100,h:100,unitId:undefined,structureId:undefined,polygon:undefined}));
 const site={...base,rooms,condition:'occupied',electricalLayout:1};
 const topology=siteLightingTopology(site),power=createSitePowerState(site,'night');
 assert.equal(topology.filter(f=>f.id==='light:'+f.roomId).length,48);
 const program=planSiteLighting(site,'night',power),near=indexIlluminationSources(program.sources);
 for(let i=0;i<48;i++){
  const point={x:i*110+50,y:50};
  assert.equal(illuminationAt(point,near(point),[],0),illuminationAt(point,program.sources,[],0));
  assert.ok(illuminationAt(point,near(point),[],0)>0);
 }
 power.switches['light:test:47']=false;
 assert.ok(!planSiteLighting(site,'night',power).fixtures.some(f=>f.id==='light:test:47'));
});

test('EIC: planned states project shared fixture identities without touching live power',()=>{
 const base=compileArchitecturalSite('house',42,'medium');
 const site=attachElectricalHardware({...base,archetype:'house'});
 const control=sitePowerControls(site).find(c=>c.kind==='switch');
 assert.ok(control);
 const power=createSitePowerState(site,'night');
 const orders=[{id:1,kind:'interact',objectId:control.id,interaction:'power-off'},{id:2,kind:'interact',objectId:control.id,interaction:'power-on'}];
 assert.equal(plannedPowerControlState(site,power,control,orders,1),false);
 assert.equal(plannedPowerControlState(site,power,control,orders),true);
 assert.equal(power.switches[control.fixtureId],true);
});

test('ELP: generated devices have a physical approach and bind to real state',()=>{
 for(const archetype of ['house','motel','apartment','warehouse']){
  const site=generateSite(42,'small',undefined,{}, {archetype,vehiclePlacement:false,electricalInfrastructure:true});
  const controls=sitePowerControls(site),power=createSitePowerState(site,'night');
  const session={site,sitePower:power,lightingMode:'night'};
  assert.ok(controls.length,archetype);
  assert.equal(new Set(controls.map(c=>c.id)).size,controls.length);
  for(const d of site.wallDetails.filter(d=>['light-switch','breaker-panel','electrical-box'].includes(d.kind))){
   assert.ok(controls.some(c=>c.sourceDetailId===d.id),d.id);
   assert.ok(site.walls.some(w=>pointToSegment(d,w)<6),d.id);
   const stand={x:d.x+Math.sin(d.angle)*20,y:d.y+Math.cos(d.angle)*20};
   assert.ok(withTemporarySiteGeometry(site,()=>passable(stand)&&(!site.spawn[0]||!!route(site.spawn[0],stand).length)),d.id);
   if(d.kind==='light-switch'){
    const room=site.rooms.find(r=>r.id===d.roomId);
    const portals=[...site.doors,...(site.openings??[])].filter(p=>{
     const x=(p.a.x+p.b.x)/2,y=(p.a.y+p.b.y)/2,dx=p.b.x-p.a.x,dy=p.b.y-p.a.y,l=Math.hypot(dx,dy)||1;
     return roomContainsPoint(room,{x:x-dy/l*7,y:y+dx/l*7})!==roomContainsPoint(room,{x:x+dy/l*7,y:y-dx/l*7});
    });
    if(portals.length)assert.ok(portals.some(p=>Math.min(Math.hypot(d.x-p.a.x,d.y-p.a.y),Math.hypot(d.x-p.b.x,d.y-p.b.y))<=32.001),d.id);
   }
  }
  for(const control of controls){
   const key=control.kind==='breaker'?control.circuit:control.fixtureId;
   const read=()=>control.kind==='breaker'?session.sitePower.circuits[key]:session.sitePower.switches[key];
   const set=control.kind==='breaker'?setSiteCircuitPower:setSiteFixtureSwitch;
   const prior=read();assert.equal(typeof prior,'boolean',control.id);
   assert.equal(set(session,key,!prior),true,control.id);
   assert.equal(read(),!prior);
   assert.equal(set(session,key,prior),true);
  }
 }
});
test('ELP: an electrical box binds to its scoped circuit',()=>{
 const base=compileArchitecturalSite('house',42,'small');
 const room={...base.rooms[0],unitId:'test-unit'};
 const box={id:'test-box',kind:'electrical-box',roomId:room.id,x:room.x+10,y:room.y+10,angle:0,height:21,width:16,depth:16};
 const site={...base,electricalLayout:1,rooms:[room,...base.rooms.slice(1)],wallDetails:[box]};
 assert.equal(sitePowerControls(site).find(c=>c.sourceDetailId==='test-box')?.circuit,'zone:unit:test-unit');
});

 test('EIC: an unpowered room switch cannot change state or revision',()=>{
 const site=attachElectricalHardware({...compileArchitecturalSite('house',42,'small'),archetype:'house'});
 const fixture=siteLightingTopology(site).find(f=>!f.emergencyOnly&&!f.switchId&&!f.propertyExterior&&f.kind!=='street');
 assert.ok(fixture);
 const session={site,sitePower:createSitePowerState(site,'night'),lightingMode:'night'};
 const device=electricalDevices(site).find(d=>d.kind==='switch'&&d.controls[0].fixtureId===fixture.id);
 assert.equal(setSiteFixtureSwitch(session,fixture.id,false),true);
 assert.equal(setSiteCircuitPower(session,fixture.mainCircuit,false),true);
 const revision=session.sitePower.revision;
 assert.equal(setSiteFixtureSwitch(session,fixture.id,true),false);
 assert.equal(session.sitePower.switches[fixture.id],false);
 assert.equal(session.sitePower.revision,revision);
 if(device)assert.equal(electricalDeviceState(device,session),'unpowered');
 assert.equal(setSiteCircuitPower(session,fixture.mainCircuit,true),true);
 assert.equal(setSiteFixtureSwitch(session,fixture.id,true),true);
});
