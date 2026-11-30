import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {smoothPosePhase} from '../src/breach-animation-easing.ts';
import {smoothHandling} from '../src/breach-handling-transition.ts';
import {lowReadyBlendPhase} from '../src/breach-low-ready-transition.ts';
import {movementImpulseSample,movementImpulseCue} from '../src/breach-motion-transitions.ts';
test('HA15 same easing implementation, exact legacy math including malformed phase',()=>{
 assert.equal(smoothHandling,smoothPosePhase);assert.equal(lowReadyBlendPhase,smoothPosePhase);
 for(const n of [-Infinity,-2,0,.01,.3,.5,.99,1,2,Infinity,NaN]){
  const t=Math.max(0,Math.min(1,n));
  assert.equal(smoothPosePhase(n),t*t*(3-2*t));
 }
});
test('HA15 shared event index keeps right-biased equal times and distinct envelope/cue policy',()=>{
 const events=[{at:0,strength:.2},{at:.2,strength:.3},{at:.2,strength:.8}];
 const cue=movementImpulseCue(events,.2,.26);
 assert.deepEqual(cue,{age:0,strength:.8,duration:.26});
 assert.equal(movementImpulseSample(events,.2,.26),.8);
 assert.equal(movementImpulseSample(events,.2,.26,2),.8);
 assert.equal(movementImpulseCue(events,NaN,.26),null);
 assert.ok(Number.isNaN(movementImpulseSample(events,NaN,.26)));
 const src=readFileSync(new URL('../src/breach-motion-transitions.ts',import.meta.url),'utf8');
 assert.equal((src.match(/while\(lo<hi\)/g)??[]).length,1);
});
