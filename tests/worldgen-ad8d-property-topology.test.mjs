import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {describeProperty,auditPropertyPopulation} from '../src/worldgen/property-topology.ts';
import {isPropertyAccess} from '../src/worldgen/shared-property-exterior.ts';
test('property identity distinguishes interior link and outdoor-only access',()=>{
 let accepted=0,detached=0,connected=0,annexOccupied=0;
 for(const kind of ['house','office','warehouse'])for(const link of [false,true]){
  const site=generateSite(link?12:11,'medium',undefined,{mission:'clear',premise:'routine',civilianPolicy:'on'},{
   archetype:kind,vehiclePlacement:false,detachedStructures:!link,connectedAnnexes:link});
  const profile=describeProperty(site);
  if(profile.structures.length===1)continue;
  accepted++;
  assert.equal(profile.structures.length,2);
  assert.equal(profile.connected,link);
  assert.equal(profile.links.length,link?1:0);
  const secondary=profile.structures.find(s=>s.id==='ANNEX-1');
  assert.ok(secondary.floorArea>0);
  assert.ok(secondary.exteriorEntrances.includes(link?'AD8-ANNEX-SERVICE':'AD8-ANNEX-ENTRY'));
  assert.ok(profile.accessStrips>0);
  assert.equal(profile.structures.reduce((n,s)=>n+s.occupants,0)+profile.exteriorOccupants,
   site.encounter.actors.length+(site.encounter.neutrals??[]).length);
  assert.deepEqual(auditPropertyPopulation(site),[]);
  assert.deepEqual(describeProperty(JSON.parse(JSON.stringify(site))),profile);
  if(secondary.occupants)annexOccupied++;
  if(link)connected++;else detached++;
  const path=site.exteriorZones.find(isPropertyAccess);
  const corrupt={...site,encounter:{...site.encounter,actors:[...site.encounter.actors,{
   id:'test-path-occupant',position:{x:path.x,y:path.y},zoneId:'exterior:'+path.id}]}};
  assert.ok(auditPropertyPopulation(corrupt).some(s=>s.includes('reserved access')));
 }
 console.log('AD8d property population coverage',{accepted,detached,connected,annexOccupied});
 assert.ok(detached>0&&connected>0,'must witness both actual property types');
});
test('ordinary sites retain a single identity and no additional population audit',()=>{
 const site=generateSite(11,'small',undefined,{}, {archetype:'house',vehiclePlacement:false});
 assert.equal(describeProperty(site).structures.length,1);
 assert.deepEqual(auditPropertyPopulation(site),[]);
});
