import test from 'node:test';import assert from 'node:assert/strict';
import {lazyStudioChoices} from '../src/studio/lazy-choices.ts';
import {studioDetailedSources} from '../src/studio/detailed-gear.ts';
import {initialRoster} from '../src/breach-roster.ts';
test('lazy options quote only requested category and cache only within that snapshot',()=>{
 const r=initialRoster(),m=r.members[0],calls=[];
 const quote=(slot,id)=>{calls.push([slot,id]);return false;};
 const sources=studioDetailedSources(r,m,quote);
 assert.equal(calls.length,0);
 const heads=[...sources.get('head').options];
 assert.ok(calls.length>0);assert.ok(calls.every(([slot])=>slot==='head'));
 assert.equal(heads.find(o=>o.value===sources.get('head').value).disabled,false);
 const count=calls.length;assert.deepEqual([...sources.get('head').options],heads);assert.equal(calls.length,count);
 const fresh=studioDetailedSources(r,m,quote);assert.equal(calls.length,count);
 [...fresh.get('head').options];assert.equal(calls.length,count*2);
});
test('empty and nonempty lazy iterables are computed once',()=>{
 for(const items of [[],[1,2]]){let n=0;const source=lazyStudioChoices(()=>{n++;return items;});assert.equal(n,0);assert.deepEqual([...source],items);assert.deepEqual([...source],items);assert.equal(n,1);}
});
