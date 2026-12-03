import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileFurnishingFlow} from '../src/worldgen/furnishing-flow-reconciliation.ts';
import {auditTacticalMobility} from '../src/worldgen/tactical-mobility-audit.ts';
import {assessRoomContracts} from '../src/worldgen/room-contracts.ts';
import {generateSite} from '../src/breach-site.ts';
const base=()=>({seed:1,name:'flow witness',archetype:'house',layout:'corridor',roomCount:1,
 rooms:[{id:'R1',kind:'room',purpose:'storage',x:100,y:100,w:240,h:220,tone:0}],
 walls:[{a:{x:100,y:100},b:{x:340,y:100}},{a:{x:100,y:100},b:{x:100,y:320}},
 {a:{x:340,y:100},b:{x:340,y:320}},{a:{x:100,y:320},b:{x:199,y:320}},
 {a:{x:241,y:320},b:{x:340,y:320}}],
 doors:[{id:'FRONT',a:{x:199,y:320},b:{x:241,y:320},open:false,openedAt:-1}],
 cover:[{fixture:'shelf',x:150,y:130,w:47,h:20},{fixture:'crate',x:220,y:277,w:36,h:34}],
 spawn:[{x:220,y:380}],enemies:[],objective:{x:220,y:170},extract:{x:220,y:400},entrance:{x:220,y:380},
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
const count=s=>{const a=auditTacticalMobility(s);return a.blockedApproaches+a.blockedFlow+a.pinchedThresholds;};
test('bounded flow repair never deletes assets or changes required equipment and cannot worsen blocked routes',()=>{
 const site=base(),before=structuredClone(site),result=reconcileFurnishingFlow(site);
 assert.deepEqual(site,before);
 assert.deepEqual(result.site.walls,site.walls);assert.deepEqual(result.site.doors,site.doors);
 assert.deepEqual(result.site.cover.map(o=>o.fixture),site.cover.map(o=>o.fixture));
 assert.deepEqual(assessRoomContracts(result.site),assessRoomContracts(site));
 assert.ok(count(result.site)<=count(site));
 assert.equal(result.remaining,count(result.site));
 assert.deepEqual(reconcileFurnishingFlow(site),result);
 console.log('AD9e local recovery',{before:count(site),after:count(result.site),moved:result.moved});
});
test('final generated retail witness reports exact remaining doorway failures',()=>{
 const site=generateSite(113,'medium');
 const a=auditTacticalMobility(site);
 console.log('AD9e retail 113',{family:site.planFamily,blockedApproaches:a.blockedApproaches,blockedFlow:a.blockedFlow,
  issues:a.issues.filter(i=>i.kind==='blocked-flow'||i.kind==='blocked-approach')});
 assert.ok(site.rooms.length>0);
});
