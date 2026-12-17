import test from 'node:test';
import assert from 'node:assert/strict';
import {interpolateGaitFeet} from '../src/breach-lab-tracks.ts';

test('a planted shoe never slides between distinct recorded anchors',()=>{
 const foot={position:{x:10,y:20},height:0,worldYaw:0,phase:'planted',contact:true,pitch:0};
 const next={...foot,position:{x:12,y:21},worldYaw:.4};
 for(const alpha of [0,.25,.5,.75,.99]){
  const [sample]=interpolateGaitFeet([foot,foot],[next,next],alpha);
  assert.deepEqual(sample.position,foot.position);
  assert.equal(sample.worldYaw,foot.worldYaw);
 }
});
