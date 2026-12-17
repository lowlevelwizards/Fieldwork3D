import test from 'node:test';
import assert from 'node:assert/strict';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';

// Compare the same display timestamps after different render schedules.
// Rendering must never advance the fixed-step contact scheduler.
test('locomotion playback is independent of display cadence and seeking',()=>{
 for(const track of ['accelerate','stop','strafe-reverse','turn-180','squeeze']){
  const cache=new LabDistanceMotionCache(track);
  const times=[0,.125,.5,1,1.5,2,2.5,3,3.5,4];
  const reference=times.map(t=>cache.sample(t));
  for(const rate of [30,60,120,47]){
   for(let frame=0;frame<=rate*4;frame++)cache.sample(frame/rate);
   for(let i=times.length-1;i>=0;i--){
    const sample=cache.sample(times[i]);
    assert.deepEqual(sample.feet,reference[i].feet,`${track} ${rate} ${times[i]}`);
    assert.equal(sample.state.pelvisYaw,reference[i].state.pelvisYaw);
    for(const foot of sample.feet){
     assert.ok(Number.isFinite(foot.position.x)&&Number.isFinite(foot.position.y));
     assert.ok(foot.height>=-1e-8);
    }
   }
  }
 }
});
