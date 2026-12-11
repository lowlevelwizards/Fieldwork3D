import test from 'node:test';
import assert from 'node:assert/strict';
import {copyPoint} from '../src/breach-plan.ts';
test('CORE shallow point copy preserves enumerable metadata and independent identity',()=>{
 const data={x:-0,y:NaN,tag:'route',extra:{id:1}};
 const result=copyPoint(data);
 assert.deepEqual(result,data);assert.notEqual(result,data);
 assert.equal(result.extra,data.extra);assert.ok(Object.is(result.x,-0));assert.ok(Number.isNaN(result.y));
 result.x=10;assert.ok(Object.is(data.x,-0));
});
test('CORE point copy preserves array map call behavior',()=>{
 const points=[{x:1,y:2},{x:3,y:4}];const result=points.map(copyPoint);
 assert.deepEqual(result,points);assert.notEqual(result[0],points[0]);assert.notEqual(result[1],points[1]);
});
