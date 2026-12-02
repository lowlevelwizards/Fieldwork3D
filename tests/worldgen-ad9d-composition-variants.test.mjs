import test from 'node:test';
import assert from 'node:assert/strict';
import {eligibleCompositions,selectRoomComposition} from '../src/worldgen/room-composition-variants.ts';
import {roomBoundarySegments} from '../src/worldgen/room-footprint.ts';
import {ROOM_CONTRACTS} from '../src/worldgen/room-contracts.ts';
import {propDefinition} from '../src/worldgen/asset-catalog.ts';
import {furnishRooms} from '../src/worldgen/room-furnishing.ts';
const room=(purpose)=>({id:'R1',zoneId:'ZONE-1',purpose,kind:'room',tone:0,x:80,y:80,w:240,h:200,structureId:'ANNEX-1'});
const fixture=(purpose)=>{
 const r=room(purpose);
 return {seed:1,name:'composition witness',rooms:[r],walls:roomBoundarySegments(r),doors:[],cover:[],
  spawn:[{x:40,y:340}],enemies:[],objective:{x:40,y:360},extract:{x:40,y:380},entrance:{x:40,y:340},
  roomCount:1,layout:'corridor',archetype:'house',bounds:{minX:0,minY:0,maxX:640,maxY:740}};
};
test('eligible recipes preserve functional requirements and use actual solid assets',()=>{
 for(const purpose of ['living','sales','office','cubicles','storage','stockroom','workshop','waiting']){
  const site=fixture(purpose),r=site.rooms[0],choices=eligibleCompositions(site,r);
  assert.ok(choices.length>=2,purpose);
  for(const choice of choices){
   assert.ok(choice.items.every(i=>propDefinition(i.id)?.solid));
   assert.ok(ROOM_CONTRACTS[purpose].required.every(g=>choice.items.some(i=>g.includes(i.id))));
  }
  const selected=new Set(Array.from({length:16},(_,seed)=>selectRoomComposition(site,r,seed)?.id));
  assert.ok(selected.size>=2,purpose+' recipe variation');
  assert.deepEqual(selectRoomComposition(site,r,3),selectRoomComposition(site,r,3));
 }
});
test('compact and ordinary rooms retain existing composition policy',()=>{
 const site=fixture('living'),r=site.rooms[0];
 assert.equal(selectRoomComposition(site,{...r,w:85,h:90},3),undefined);
 const ordinary={...r,structureId:undefined};
 assert.equal(selectRoomComposition({...site,rooms:[ordinary]},ordinary,3),undefined);
});
test('alternative compositions produce real distinct furnishings through the placement pipeline',()=>{
 const base=fixture('living'),signatures=new Set();
 for(let seed=0;seed<12;seed++){
  const site=furnishRooms(base,seed);
  const props=site.cover;
  assert.ok(props.some(o=>['sofa','armchair'].includes(o.fixture)));
  assert.ok(props.every(o=>o.x-o.w/2>=80&&o.x+o.w/2<=320&&o.y-o.h/2>=80&&o.y+o.h/2<=280));
  signatures.add(props.map(o=>o.fixture).sort().join('|'));
  assert.deepEqual(furnishRooms(base,seed),site);
 }
 assert.ok(signatures.size>=2,'actual furnishing output must vary, not just recipe labels');
 console.log('AD9d actual living-room fixture mixes',signatures.size);
});
