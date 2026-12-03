import test from 'node:test';
import assert from 'node:assert/strict';
import {circulationBlueprint,circulationHubRole} from '../src/worldgen/circulation-blueprints.ts';
import {blueprintIssues} from '../src/worldgen/architectural-program.ts';
import {missingCriticalRoomContacts} from '../src/worldgen/spatial-program-fit.ts';
import {compileArchitecturalSite} from '../src/worldgen/architectural-compiler.ts';
import {describeGeometry} from '../src/worldgen/geometry-diversity.ts';
const kinds=['house','townhouse','office','clinic','utility','retail','restaurant'];
test('physical circulation families preserve valid programs and real orthogonal geometry',()=>{
 const patterns=new Set();
 for(const kind of kinds)for(const seed of [3,8,13,18]){
  const p=circulationBlueprint(kind,seed);
  assert.ok(p,kind+' '+seed);
  assert.deepEqual(p,circulationBlueprint(kind,seed));
  assert.deepEqual(blueprintIssues(p),[]);
  assert.deepEqual(missingCriticalRoomContacts(p),[]);
  assert.ok(p.cells[p.front.row][p.front.col]);
  patterns.add(p.family.split(' / ')[0]);
  if(p.family.startsWith('circulation offset')){
   const cols=p.cells.map(row=>row.map((v,i)=>v==='hallway'?i:-1).filter(i=>i>=0));
   assert.notEqual(cols[0][0],cols.at(-1)[0]);
   assert.ok(cols.some(c=>c.length>=3));
  }
  if(p.family.startsWith('circulation branch'))
   assert.ok(p.cells.some(row=>row.filter(v=>v==='hallway').length>=3));
  if(p.family.startsWith('circulation hub'))assert.ok(circulationHubRole(p));
 }
 assert.equal(patterns.size,3);
 assert.equal(circulationBlueprint('apartment',3),null);
 assert.equal(circulationBlueprint('motel',3),null);
});
test('actual compiler produces connected hall geometry and hub doors',()=>{
 for(const kind of kinds)for(const seed of [3,8]){
  const site=compileArchitecturalSite(kind,seed,'medium');
  const plan=circulationBlueprint(kind,seed);
  assert.ok(site.planFamily?.startsWith('circulation '),kind+' '+seed);
  assert.ok(site.doors.some(d=>d.id==='FRONT'));
  const hall=site.rooms.filter(r=>r.purpose==='hallway');
  if(plan.family.startsWith('circulation offset')||plan.family.startsWith('circulation branch')){
   assert.ok(hall.length>=3);
   assert.ok(describeGeometry(hall).concaveCorners>=1);
   assert.equal(new Set(hall.map(r=>r.zoneId)).size,1);
  }else{
   const role=circulationHubRole(plan);
   const hub=site.rooms.filter(r=>r.purpose===role);
   const touched=new Set();
   for(const d of site.doors.filter(d=>d.id.startsWith('D')||d.id.startsWith('INTER-'))){
    const x=(d.a.x+d.b.x)/2,y=(d.a.y+d.b.y)/2;
    const rooms=site.rooms.filter(r=>x>=r.x-.01&&x<=r.x+r.w+.01&&y>=r.y-.01&&y<=r.y+r.h+.01);
    if(rooms.some(r=>hub.includes(r)))for(const r of rooms)if(!hub.includes(r))touched.add(r.id);
   }
   assert.ok(touched.size>=2,kind+' hub must serve multiple rooms');
  }
  const repeat=compileArchitecturalSite(kind,seed,'medium');
  assert.deepEqual(site.rooms,repeat.rooms);
  assert.deepEqual(site.doors,repeat.doors);
 }
});
test('small, standard and large maps do not receive new circulation families yet',()=>{
 for(const scale of ['small','standard','large']){
  const site=compileArchitecturalSite('house',3,scale);
  assert.ok(!site.planFamily?.startsWith('circulation '));
 }
});
