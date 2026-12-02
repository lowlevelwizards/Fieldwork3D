import test from 'node:test';
import assert from 'node:assert/strict';
import {roomSideContacts,staggerRoomPartition} from '../src/worldgen/independent-partitions.ts';
import {describeGeometry} from '../src/worldgen/geometry-diversity.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
const cell=(row,col,role)=>({row,col,role,room:{id:'R'+row+col,
 x:col*200,y:row*160,w:200,h:160,purpose:role,kind:'room',tone:0}});
test('partial shared contacts are ordered and preserve the entire wall span',()=>{
 const a=cell(0,0,'office').room,b=cell(1,0,'storage').room,c=cell(1,1,'meeting').room;
 b.w=170;c.x=170;c.w=230;
 assert.deepEqual(roomSideContacts([a,b,c],0,'south'),[
  {lo:0,hi:170,neighbor:1},{lo:170,hi:200,neighbor:2}]);
 assert.deepEqual(roomSideContacts([a,b,c],0,'north'),[{lo:0,hi:200}]);
});
test('staggered partitions keep footprint and room identities while changing actual proportions',()=>{
 const roles=[['storage','meeting'],['office','break'],['reception','lobby']];
 const cells=roles.flatMap((row,r)=>row.map((role,c)=>cell(r,c,role)));
 const original=cells.map(c=>c.room);
 const next=staggerRoomPartition(cells,{row:2,col:0},4);
 assert.ok(next);assert.deepEqual(next,staggerRoomPartition(cells,{row:2,col:0},4));
 assert.deepEqual(next.map(r=>r.id),original.map(r=>r.id));
 assert.deepEqual(describeGeometry(next),describeGeometry(original));
 assert.notDeepEqual(next,original);
 assert.deepEqual(next.slice(-2),original.slice(-2));
 for(let i=0;i<next.length;i++)for(const side of ['north','west','east','south']){
  const spans=roomSideContacts(next,i,side);
  const expected=side==='north'||side==='south'?next[i].w:next[i].h;
  assert.equal(spans.reduce((sum,c)=>sum+c.hi-c.lo,0),expected);
 }
});
test('compiled staggered rooms retain real frontage and deterministic physical geometry',()=>{
 let count=0;
 for(const kind of ['house','townhouse','retail','office','garage','warehouse','restaurant','utility','clinic'])
  for(const seed of [4,9,14,19,24,29]){
   const site=compileArchitecturalSite(kind,seed,'medium');
   assert.ok(site.doors.some(d=>d.id==='FRONT'));
   if(!site.planFamily?.includes('staggered partitions'))continue;
   count++;
   const repeat=compileArchitecturalSite(kind,seed,'medium');
   assert.deepEqual(site.rooms,repeat.rooms);
   assert.deepEqual(site.walls,repeat.walls);
   assert.deepEqual(site.doors,repeat.doors);
  }
 assert.ok(count>0,'at least one real compiler plan exercises staggered partitions');
});
