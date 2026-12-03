import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {generateSite} from '../src/breach-site.ts';
import {auditTacticalMobility} from '../src/worldgen/tactical-mobility-audit.ts';
import {newSession} from '../src/breach-game.ts';
import {withTemporarySiteGeometry,passable,route,activateSite} from '../src/breach-core.ts';
import {unreachablePartitionRooms} from '../src/worldgen/site-physical-integrity.ts';
test('AD10c targeted intel and independent partition regressions remain reachable',()=>{
 try{
  const site=generateSite(26,'small',undefined,{mission:'intel',premise:'routine',civilianPolicy:'on'},{archetype:'townhouse'});
  const s=newSession(0,26,'floor-plan','small','intel',site,{enableCivilians:true});
  withTemporarySiteGeometry(site,()=>{
   assert.ok(passable(s.scenario.objective));
   assert.ok(route(site.spawn[0],s.scenario.objective).length);
  });
  const restaurant=generateSite(94,'medium',undefined,{mission:'hold',premise:'routine',civilianPolicy:'on'},{archetype:'restaurant'});
  assert.deepEqual(unreachablePartitionRooms(restaurant),[]);
 }finally{activateSite(null);}
});
test('AD10e localized mobility checks produce identical findings to full geometry scans',()=>{
 const cases=[['house',11,'medium'],['office',12,'medium'],['retail',113,'medium'],['garage',115,'medium'],['restaurant',94,'medium'],['townhouse',26,'small'],['warehouse',116,'large'],['clinic',120,'large']];
 const sites=cases.map(([archetype,seed,scale])=>generateSite(seed,scale,undefined,{}, {archetype}));
 let full=0,local=0;
 for(const site of sites){
  const start=performance.now(),a=auditTacticalMobility(site,site.doors.length,false);
  full+=performance.now()-start;
  const next=performance.now(),b=auditTacticalMobility(site,site.doors.length,true);
  local+=performance.now()-next;
  assert.deepEqual(b,a,site.archetype+':'+site.seed);
 }
 console.log('AD10e mobility scan timing',JSON.stringify({sites:sites.length,fullMs:full,localizedMs:local}));
});
test('AD10e long diagonal blockers are not lost by localized broadphase',()=>{
 const site={doors:[{id:'D1',a:{x:200,y:200},b:{x:242,y:200},open:false,openedAt:-1}],
  walls:[{a:{x:0,y:240},b:{x:1000,y:240}},{a:{x:0,y:0},b:{x:400,y:400}}],
  cover:[{x:700,y:220,w:960,h:20},{x:2000,y:2000,w:30,h:30}]};
 assert.deepEqual(auditTacticalMobility(site,32,true),auditTacticalMobility(site,32,false));
});
