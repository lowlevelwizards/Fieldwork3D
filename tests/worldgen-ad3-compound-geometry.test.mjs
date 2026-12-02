import test from 'node:test';
import assert from 'node:assert/strict';
import {compoundRoomCells} from '../src/worldgen/compound-room-geometry.ts';
import {describeGeometry,describeRoomGeometry} from '../src/worldgen/geometry-diversity.ts';
import {roomSideContacts} from '../src/worldgen/independent-partitions.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
const cell=(row,col,role)=>({row,col,role,room:{id:'R'+(row*2+col+1),
 x:col*240,y:row*220,w:240,h:220,purpose:role,kind:'room',tone:0}});
test('an alcove occupies real floor area and forms a concave connected room',()=>{
 const cells=[cell(0,0,'living'),cell(0,1,'office'),cell(1,0,'reception'),cell(1,1,'lobby')];
 const next=compoundRoomCells(cells,{row:1,col:0},6);
 assert.ok(next);assert.equal(next.length,cells.length+1);
 assert.deepEqual(next,compoundRoomCells(cells,{row:1,col:0},6));
 assert.deepEqual(next.slice(2,4),cells.slice(2));
 const before=describeGeometry(cells.map(c=>c.room)),after=describeGeometry(next.map(c=>c.room));
 assert.equal(after.signature,before.signature);assert.equal(after.area,before.area);
 assert.equal(next.reduce((a,c)=>a+c.room.w*c.room.h,0),before.area);
 const annex=next.at(-1),group=next.filter(c=>c.role===annex.role).map(c=>c.room);
 assert.equal(describeGeometry(group).concaveCorners,1);
 const seam=['north','west','east','south'].flatMap(side=>roomSideContacts(next.map(c=>c.room),next.length-1,side))
  .find(s=>s.neighbor!==undefined&&next[s.neighbor].role===annex.role);
 assert.ok(seam&&seam.hi-seam.lo>=72);
 assert.equal(new Set(next.map(c=>c.room.id)).size,next.length);
});
test('unit-owned rooms and inadequate donor capacity are untouched',()=>{
 const cells=[cell(0,0,'living'),cell(0,1,'office'),cell(1,0,'reception'),cell(1,1,'lobby')];
 cells[0].room.unitId='U1';
 assert.equal(compoundRoomCells(cells,{row:1,col:0},6),null);
 const small=cells.map(c=>({...c,room:{...c.room,unitId:undefined,x:c.col*100,y:c.row*100,w:100,h:100}}));
 assert.equal(compoundRoomCells(small,{row:1,col:0},6),null);
});
test('compound geometry reaches the ordinary compiler as a shared functional zone',()=>{
 let count=0;
 for(const kind of ['house','townhouse','retail','office','garage','warehouse','restaurant','utility','clinic'])
  for(let seed=1;seed<81;seed+=5){
   const site=compileArchitecturalSite(kind,seed,'medium');
   if(!site.planFamily?.includes('compound alcove'))continue;
   count++;
   assert.ok(site.doors.some(d=>d.id==='FRONT'));
   const annex=site.rooms.at(-1);
   const group=site.rooms.filter(r=>r.zoneId===annex.zoneId);
   assert.ok(group.length>=2);
   assert.ok(describeGeometry(group).concaveCorners>=1);
   assert.ok(describeRoomGeometry(site.rooms).irregularRooms>=1);
   const again=compileArchitecturalSite(kind,seed,'medium');
   assert.deepEqual(site.rooms,again.rooms);assert.deepEqual(site.walls,again.walls);
   assert.deepEqual(site.doors,again.doors);
  }
 assert.ok(count>0,'at least one generated plan must exercise compound geometry');
});
