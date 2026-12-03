import test from 'node:test';
import assert from 'node:assert/strict';
import {addAngledInteriorPartition} from '../src/worldgen/angled-interior-partitions.ts';
import {insideSiteFootprint} from '../src/breach-site-footprint.ts';
import {withTemporarySiteGeometry,passable,route,staticWallBlocksRay} from '../src/breach-core.ts';
import {generateSite} from '../src/breach-site.ts';
const pt=(x,y)=>({x,y});
const fixture=()=>({
 seed:7,name:'test',planFamily:'fixture',archetype:'house',scale:'medium',
 rooms:[{id:'R1',x:80,y:80,w:240,h:240,purpose:'living',kind:'room',tone:0}],
 walls:[{a:pt(80,80),b:pt(320,80)},{a:pt(80,80),b:pt(80,320)},
  {a:pt(320,80),b:pt(320,320)},{a:pt(80,320),b:pt(180,320)},
  {a:pt(222,320),b:pt(320,320)}],
 doors:[{id:'FRONT',a:pt(180,320),b:pt(222,320),open:false,openedAt:-1}],
 cover:[],spawn:[pt(200,375)],entrance:pt(200,375),extract:pt(200,430),
 objective:pt(200,200),enemies:[],roomCount:1,layout:'corridor',
 bounds:{minX:0,minY:0,maxX:640,maxY:740}
});
test('diagonal divider is a real collision and sight surface without changing floor ownership',()=>{
 const old=fixture(),next=addAngledInteriorPartition(old,7);
 assert.notEqual(next,old);assert.equal(next.walls.length,old.walls.length+1);
 assert.deepEqual(next,addAngledInteriorPartition(old,7));
 assert.deepEqual(next.rooms,old.rooms);assert.deepEqual(next.doors,old.doors);
 assert.deepEqual(next.cover,old.cover);assert.deepEqual(next.objective,old.objective);
 const w=next.walls.at(-1),dx=w.b.x-w.a.x,dy=w.b.y-w.a.y,len=Math.hypot(dx,dy);
 assert.ok(dx&&dy);
 const mid=pt(w.a.x+dx*.65,w.a.y+dy*.65);
 const a=pt(mid.x-dy/len*20,mid.y+dx/len*20),b=pt(mid.x+dy/len*20,mid.y-dx/len*20);
 assert.equal(insideSiteFootprint(next,mid),true);
 withTemporarySiteGeometry(next,()=>{
  assert.equal(passable(mid),false);assert.equal(staticWallBlocksRay({a,b}),true);
  assert.ok(passable(a)&&passable(b));assert.ok(route(a,b).length);
 });
});
test('unit-owned rooms and rooms filled by existing fixtures do not receive a divider',()=>{
 const owned=fixture();owned.rooms[0].unitId='U1';
 assert.strictEqual(addAngledInteriorPartition(owned,7),owned);
 const filled=fixture();filled.cover=[{x:200,y:200,w:240,h:240,fixture:'shelf'}];
 assert.strictEqual(addAngledInteriorPartition(filled,7),filled);
});
test('normal generation retains deterministic walls and primary entry on eligible seeds',()=>{
 for(const seed of [7,24,41]){
  const site=generateSite(seed,'medium',undefined,{}, {archetype:'office',vehiclePlacement:false});
  const again=generateSite(seed,'medium',undefined,{}, {archetype:'office',vehiclePlacement:false});
  assert.deepEqual(site.walls,again.walls);
  assert.ok(site.doors.some(d=>d.id==='FRONT'));
  if(site.planFamily?.includes('angled divider'))
   assert.ok(site.walls.some(w=>w.a.x!==w.b.x&&w.a.y!==w.b.y));
 }
});
