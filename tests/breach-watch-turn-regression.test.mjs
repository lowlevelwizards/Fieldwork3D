import test from 'node:test';
import assert from 'node:assert/strict';
import {createFootstepScheduler,resetFootsteps} from '../src/breach-footsteps.ts';
import {createDistanceGait,advanceDistanceGait} from '../src/breach-distance-gait.ts';
import {sideOffset} from '../src/breach-locomotion.ts';
import {authoredHeadYaw} from '../src/breach-turn-hierarchy.ts';

const input=(time,heading)=>({time,position:{x:80,y:80},rootYaw:-heading,
  travelYaw:0,speed:0,turning:0,posture:'stand',injury:0,down:false});

test('reset places each foot in the world-facing frame at arbitrary headings',()=>{
  for(const heading of [Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI*.8]){
    for(const explicit of [false,true]){
      const s=createFootstepScheduler();
      resetFootsteps(s,{...input(0,heading),...(explicit?{facingYaw:heading}:{})});
      assert.ok(sideOffset(s.lastPosition,s.feet[0].plantedAt,heading)<-5);
      assert.ok(sideOffset(s.lastPosition,s.feet[1].plantedAt,heading)>5);
    }
  }
});

test('stationary watch turns replant without moving planted contacts',()=>{
  const s=createDistanceGait();
  let previous;
  for(let i=0;i<240;i++){
    const heading=Math.min(Math.PI,i/60*7.5);
    const feet=advanceDistanceGait(s,{...input(i/60,heading),facingYaw:heading});
    assert.ok(sideOffset(feet[0].position,feet[1].position,-s.pelvisYaw)>0);
    if(previous)for(let j=0;j<2;j++){
      if(previous[j].contact&&feet[j].contact)
        assert.deepEqual(feet[j].position,previous[j].position);
    }
    previous=feet;
  }
  assert.ok(s.stepsTaken>0);
  assert.ok(Math.abs(Math.sin((s.pelvisYaw+Math.PI)/2))<.08);
});

test('authored gaze is relative to the resolved chest while the pelvis turns',()=>{
  assert.equal(authoredHeadYaw(0,-.3,1),-.7);
  assert.ok(Math.abs(authoredHeadYaw(-.4,-.2,1)+.4)<1e-8);
  assert.ok(Math.abs(authoredHeadYaw(0,.2,-.4)-.2)<1e-8);
});
