import test from 'node:test';
import assert from 'node:assert/strict';
import {TacticalGeometryIndex,pointBounds,rayBounds} from '../src/breach-spatial-index.ts';
const p=(x,y)=>({x,y});
const box=(x,y,w=20,h=20)=>({x,y,w,h});
const collect=(query)=>{const result=[];query((item,i)=>{result.push(i);return false;});return result;};
test('C2: cover-only refresh is ordered exactly like a fresh full rebuild',()=>{
 const walls=[{a:p(-80,80),b:p(240,80)},{a:p(80,-80),b:p(80,240)}];
 const cover=[box(80,80,170,170),box(100,100),box(-80,-80)];
 const index=new TacticalGeometryIndex(walls,cover);
 const points=[p(-80,-80),p(0,0),p(80,80),p(160,160),p(240,240)];
 const before=collect(cb=>index.someWall(rayBounds(p(-100,-100),p(240,240)),cb));
 cover[0].x=400;cover.splice(1,1);cover.push(box(0,0,160,160));
 index.refreshCover(cover);
 const reference=new TacticalGeometryIndex(walls,cover);
 for(const point of points)for(const radius of [0,8,80,160]){
  const bounds=pointBounds(point,radius);
  assert.deepEqual(collect(cb=>index.someCover(bounds,cb)),collect(cb=>reference.someCover(bounds,cb)));
  assert.deepEqual(collect(cb=>index.someWall(bounds,cb)),collect(cb=>reference.someWall(bounds,cb)));
 }
 assert.deepEqual(collect(cb=>index.someWall(rayBounds(p(-100,-100),p(240,240)),cb)),before);
 index.refreshCover([]);assert.equal(index.someCover(pointBounds(p(0,0),1000),()=>true),false);
});
test('C2: nested same-domain queries preserve outer dedup and early stop',()=>{
 const walls=[{a:p(0,0),b:p(240,240)},{a:p(80,0),b:p(80,240)}];
 const index=new TacticalGeometryIndex(walls,[box(80,80,200,200),box(100,100)]);
 const bounds=pointBounds(p(80,80),200);
 for(const method of ['someWall','someCover']){
  const before=collect(cb=>index[method](bounds,cb)),outer=[];
  index[method](bounds,(_,i)=>{outer.push(i);assert.deepEqual(collect(cb=>index[method](bounds,cb)),before);return false;});
  assert.deepEqual(outer,before);
  assert.equal(index[method](bounds,()=>true),true);
  assert.throws(()=>index[method](bounds,()=>{index.refreshCover([]);return false;}),/Cannot refresh/);
  assert.equal(index.querying,false);
 }
});
