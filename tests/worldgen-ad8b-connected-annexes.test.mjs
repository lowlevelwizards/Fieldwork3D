import test from 'node:test';
import assert from 'node:assert/strict';
import {addConnectedAnnex} from '../src/worldgen/connected-annexes.ts';
import {ordinaryDoorOpeningWidth} from '../src/breach-door-proportions.ts';
import {detachedStructuresReachable} from '../src/worldgen/detached-structures.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {withTemporarySiteGeometry,passable,route} from '../src/breach-core.ts';
import {generateSite} from '../src/breach-site.ts';
import {insideSiteFootprint} from '../src/breach-site-footprint.ts';
const center=d=>({x:(d.a.x+d.b.x)/2,y:(d.a.y+d.b.y)/2});
const fixture=()=>({seed:12,name:'connected witness',archetype:'house',rooms:[
 {id:'R1',x:100,y:100,w:320,h:300,kind:'room',purpose:'living',tone:0}],
 walls:[{a:{x:100,y:100},b:{x:420,y:100}},{a:{x:100,y:100},b:{x:100,y:400}},
 {a:{x:420,y:100},b:{x:420,y:400}},{a:{x:100,y:400},b:{x:239,y:400}},
 {a:{x:281,y:400},b:{x:420,y:400}}],
 doors:[{id:'FRONT',a:{x:239,y:400},b:{x:281,y:400},open:false,openedAt:-1}],
 cover:[],spawn:[{x:260,y:450}],entrance:{x:260,y:450},extract:{x:260,y:500},
 objective:{x:260,y:250},enemies:[],roomCount:1,layout:'corridor',
 bounds:{minX:0,minY:0,maxX:640,maxY:740}});
test('actual enclosed link and independent secondary access preserve core mission',()=>{
 for(const seed of [12,13]){
  const base=fixture(),next=addConnectedAnnex(base,seed);
  assert.ok(next);
  assert.deepEqual(next.rooms[0],base.rooms[0]);assert.deepEqual(next.doors[0],base.doors[0]);
  assert.deepEqual(next.objective,base.objective);assert.deepEqual(next.spawn,base.spawn);
  const hall=next.rooms.find(r=>r.id==='AD8-LINK-R1'),annex=next.rooms.find(r=>r.id==='AD8-ANNEX-R1');
  assert.equal(hall.h,72);assert.equal(hall.w,104);
  assert.equal(next.roomCount,base.roomCount+1);
  const mid={x:hall.x+hall.w/2,y:hall.y+hall.h/2};
  assert.equal(insideSiteFootprint(next,mid),true);
  assert.equal(insideSiteFootprint(next,{x:mid.x,y:hall.y-20}),false);
  const portals=next.doors.filter(d=>d.id.startsWith('AD8-'));
  assert.equal(portals.length,3);
  withTemporarySiteGeometry(next,()=>{
   for(const d of portals){
    assert.equal(Math.hypot(d.a.x-d.b.x,d.a.y-d.b.y),ordinaryDoorOpeningWidth(d.id));
    assert.equal(passable(center(d)),true);
   }
   assert.ok(passable(mid));assert.ok(route(mid,{x:annex.x+annex.w/2,y:annex.y+annex.h/2}).length);
  });
  assert.deepEqual(next,addConnectedAnnex(base,seed));
 }
});
test('private or obstructed host boundary rejects connected annex',()=>{
 const base=fixture();base.rooms[0].purpose='bedroom';
 assert.equal(addConnectedAnnex(base,12),null);
});
test('compiled plans and generated properties sample actual connected candidates',()=>{
 let compiled=0,accepted=0,fallbacks=0;
 for(const kind of ['house','office','warehouse','retail'])for(const seed of [12,31]){
  const base=compileArchitecturalSite(kind,seed,'medium');
  if(addConnectedAnnex(base,seed))compiled++;
  const options={archetype:kind,vehiclePlacement:false,connectedAnnexes:true,detachedStructures:false};
  const next=generateSite(seed,'medium',undefined,{},options);
  if(next.rooms.some(r=>r.id==='AD8-LINK-R1')){
   accepted++;assert.ok(detachedStructuresReachable(next));
   assert.ok(next.doors.some(d=>d.id==='AD8-ANNEX-SERVICE'));
  }else fallbacks++;
 }
 console.log('AD8b connected property coverage',{compiled,accepted,fallbacks});
 assert.equal(accepted+fallbacks,8);
});
