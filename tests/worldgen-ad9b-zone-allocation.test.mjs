import test from 'node:test';
import assert from 'node:assert/strict';
import {rankZoneCells,zoneAllocationOrder,zoneHasSignature,rankZoneCellsForFixture} from '../src/worldgen/zone-furnishing-allocation.ts';
import {roomBoundarySegments} from '../src/worldgen/room-footprint.ts';
import {generateSite} from '../src/breach-site.ts';
const small={id:'R1',zoneId:'Z1',purpose:'living',kind:'room',tone:1,x:0,y:0,w:84,h:160};
const big={...small,id:'R2',x:84,w:220,h:200};
const unrelated={...small,id:'R3',zoneId:'Z2',x:400};
test('compound zones assign their main composition to the most usable cell without reordering unrelated zones',()=>{
 const rooms=[small,unrelated,big];
 assert.deepEqual(rankZoneCells([small,big]),[big,small]);
 assert.deepEqual(zoneAllocationOrder({rooms,planFamily:'compound alcove'}),[big,unrelated,small]);
 assert.deepEqual(zoneAllocationOrder({rooms,planFamily:'ordinary'}),rooms);
 const walls=roomBoundarySegments(big);
 assert.equal(rankZoneCellsForFixture({walls},[small,big],'sofa')[0],big);
});
test('signature furniture is unique within its own zone, not across a property',()=>{
 const sofa={fixture:'sofa',x:180,y:80,w:50,h:20};
 assert.equal(zoneHasSignature(small,[small,big],'sofa',[sofa]),true);
 assert.equal(zoneHasSignature(unrelated,[unrelated],'sofa',[sofa]),false);
 assert.equal(zoneHasSignature(small,[small,big],'chair',[{...sofa,fixture:'chair'}]),false);
});
test('seed 29 preserves the multi-cell kitchen appliance contract',()=>{
 const site=generateSite(29,'expanded');
 const zones=new Map();
 for(const r of site.rooms.filter(r=>r.purpose==='kitchen')){
  const key=r.zoneId??r.id;zones.set(key,[...(zones.get(key)??[]),r]);
 }
 for(const rooms of zones.values()){
  if(rooms.length<2)continue;
  const fridges=site.cover.filter(o=>o.fixture==='fridge'&&rooms.some(r=>
   o.x>r.x&&o.x<r.x+r.w&&o.y>r.y&&o.y<r.y+r.h));
  assert.ok(fridges.length<=1,'one refrigerator per shared kitchen');
 }
});
