/** EIC8: generated-site census, separate from fast blueprint contracts.
 * Reports actual coverage and placement timing; no invented pass thresholds. */
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {attachElectricalHardware} from '../src/worldgen/electrical-hardware.ts';
import {sitePowerControls} from '../src/equipment-site-power-controls.ts';
import {siteLightingTopology,planSiteLighting} from '../src/equipment-site-lighting.ts';
import {createSitePowerState} from '../src/equipment-site-power.ts';
import {pointToSegment} from '../src/breach-core.ts';
import {roomContainsPoint} from '../src/worldgen/room-footprint.ts';
import {electricalScope} from '../src/worldgen/electrical-scope.ts';
const kinds=['house','townhouse','apartment','retail','office','garage','warehouse','restaurant','motel','utility','clinic'];
const rows=[];
const seeds=process.argv.includes('--extended')?[17,83,147]:[17];
for(const archetype of kinds)for(const scale of ['small','medium','large'])for(const seed of seeds){
 const started=performance.now();
 const base=generateSite(seed,scale,undefined,{}, {archetype,electricalInfrastructure:false});
 const generatedMs=performance.now()-started;
 const electricalStarted=performance.now();
 const site=attachElectricalHardware(base);
 const controls=sitePowerControls(site),fixtures=siteLightingTopology(site);
 const electricalMs=performance.now()-electricalStarted;
 assert.equal(site.electricalLayout,1);
 assert.equal(site.walls,base.walls);
 assert.equal(site.cover,base.cover);
 assert.equal(site.rooms,base.rooms);
 assert.deepEqual(site.doors.map(({powerCircuit,...d})=>d),base.doors);
 assert.equal(fixtures.filter(f=>f.id==='light:'+f.roomId).length,site.rooms.filter(r=>r.w>=16&&r.h>=16).length);
 const bindings=new Set(controls.map(c=>c.sourceDetailId));
 for(const detail of site.wallDetails.filter(d=>d.id.startsWith('eic:'))){
  assert.ok(site.walls.some(w=>pointToSegment(detail,w)<6),'unmounted '+detail.id);
  if(['light-switch','breaker-panel','electrical-box'].includes(detail.kind))assert.ok(bindings.has(detail.id),'unbound electrical device '+detail.id);
  if(!detail.exterior)assert.ok(roomContainsPoint(site.rooms.find(r=>r.id===detail.roomId),detail));
 }
 const power=createSitePowerState(site,'night');
 const before=planSiteLighting(site,'night',power);
 power.circuits['mains:0']=false;power.circuits['mains:1']=false;
 const after=planSiteLighting(site,'night',power);
 const street=p=>p.fixtures.filter(f=>f.kind==='street').map(f=>f.id).sort();
 assert.deepEqual(street(before),street(after),'public lighting follows property supply');
 const lit=new Set(fixtures.filter(f=>!f.emergencyOnly&&!f.propertyExterior&&f.kind!=='street').map(f=>f.roomId));
 const switched=new Set(controls.filter(c=>c.kind==='switch').map(c=>c.roomId));
 rows.push({archetype,scale,seed,rooms:site.rooms.length,litRooms:lit.size,
  switchedRooms:switched.size,scopes:new Set(site.rooms.map(electricalScope)).size,
  panels:site.wallDetails.filter(d=>d.kind==='breaker-panel').length,
  electricalBoxes:site.wallDetails.filter(d=>d.kind==='electrical-box').length,
  emergency:fixtures.filter(f=>f.emergencyOnly).length,
  sources:fixtures.length,exterior:site.wallDetails.filter(d=>d.exterior).length,
  generatedMs:Math.round(generatedMs),electricalMs:Math.round(electricalMs)});
}
console.table(rows);
console.log('EIC census',JSON.stringify({sites:rows.length,rooms:rows.reduce((n,r)=>n+r.rooms,0),litRooms:rows.reduce((n,r)=>n+r.litRooms,0),switchedRooms:rows.reduce((n,r)=>n+r.switchedRooms,0),maxElectricalMs:Math.max(...rows.map(r=>r.electricalMs)),rows}));
