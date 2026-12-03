import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSite} from '../src/breach-site.ts';
import {auditSite} from '../src/breach-site-audit.ts';
import {ARCHITECTURAL_FAMILIES} from '../src/worldgen/architectural-program.ts';
import {spatialMetrics,corpusCases,fingerprint,summarizeTimes} from '../scripts/sd0-spatial-metrics.mjs';
import {schematic} from '../scripts/audit-sd0-spatial.mjs';
const room=(id,x,purpose='kitchen',extra={})=>({id,x,y:0,w:100,h:100,kind:'room',tone:0,purpose,...extra});
const fixture=(x,id)=>({x,y:50,w:10,h:10,fixture:id});
const site=(rooms,cover=[],doors=[],openings=[])=>({rooms,cover,doors,openings,walls:[],seed:0,archetype:'house',scale:'medium'});
test('full corpus has stable unique 3300 keys and three sizes',()=>{
 const cases=corpusCases(ARCHITECTURAL_FAMILIES,['small','medium','large'],100);
 assert.equal(cases.length,3300);
 assert.equal(new Set(cases.map(c=>[c.kind,c.scale,c.seed].join(':'))).size,3300);
 assert.equal(corpusCases(ARCHITECTURAL_FAMILIES,['small','medium','large'],3).length,99);
 assert.throws(()=>corpusCases(['house'],['medium'],0));
 assert.throws(()=>corpusCases(['house'],['medium'],101));
});
test('connected zone cells do not become two kitchens; duplicate fixtures are advisory',()=>{
 const a=room('a',0,'kitchen',{zoneId:'shared'}),b=room('b',100,'kitchen',{zoneId:'shared'});
 const m=spatialMetrics(site([a,b],[fixture(50,'fridge'),fixture(150,'fridge')]));
 assert.equal(m.cells,2);assert.equal(m.existingZones,1);
 assert.equal(m.adjacent[0].transition,'same-zone');
 assert.equal(m.observations.filter(o=>o.code==='fragmented-role').length,0);
 assert.deepEqual(m.observations[0].fixtures,['fridge']);
});
test('split kitchen within same unit is reported, separate units and structures are not',()=>{
 const a=room('a',0),b=room('b',200),c=room('c',400,'kitchen',{unitId:'u2'});
 const m=spatialMetrics(site([a,b,c]));
 assert.deepEqual(m.observations[0].roomIds,['a','b']);
 assert.equal(m.observations.length,1);
 const split=spatialMetrics(site([{...a,unitId:'u1'},c,{...b,structureId:'ANNEX'}]));
 assert.equal(split.observations.length,0);
});
test('physical adjacent transitions distinguish door and wide opening; corner is not adjacency',()=>{
 const a=room('a',0,'living'),b=room('b',100,'dining'),c={...room('c',100,'study'),y:100};
 const door={id:'d',a:{x:100,y:25},b:{x:100,y:75}};
 const opening={id:'o',a:{x:120,y:100},b:{x:180,y:100}};
 const m=spatialMetrics(site([a,b,c],[],[door],[opening]));
 assert.deepEqual(m.adjacent.map(p=>p.transition),['door','opening']);
});
test('polygon floor area and exclusion of bounding-box-only fixtures',()=>{
 const r=room('a',0,'living',{polygon:[{x:0,y:0},{x:100,y:0},{x:0,y:100}]});
 const m=spatialMetrics(site([r],[{...fixture(90,'sofa'),y:90}]));
 assert.equal(m.floorAreaM2,12.5);
 assert.equal(m.perRoom[0].fixtureCount,0);
});
test('performance distribution is stable and empty samples explicit',()=>{
 assert.deepEqual(summarizeTimes([1,4,2,3]),{count:4,median:2,p95:4,max:4});
 assert.equal(summarizeTimes([]),null);
});
test('production witness is deterministic, audited without mutating geometry, and exportable',()=>{
 const build=()=>generateSite(1,'small',undefined,{}, {archetype:'house'});
 const a=build(),b=build(),before=fingerprint(a);
 assert.equal(before,fingerprint(b));
 const m=spatialMetrics(a),audit=auditSite(a);
 assert.ok(m.floorAreaM2>0);
 assert.equal(m.cells,a.rooms.length);
 assert.ok(Array.isArray(audit.errors));
 assert.ok(schematic(a).startsWith('<svg '));
 assert.equal(fingerprint(a),before);
});
