import test from 'node:test';
import assert from 'node:assert/strict';
import {createDistanceGait,advanceDistanceGait} from '../src/breach-distance-gait.ts';
import {hybridPhaseDurations,hybridSwingLift} from '../src/breach-hybrid-contact.ts';
import {bootOutlineClearance} from '../src/breach-gait-geometry.ts';
import {supportedPivotYaw} from '../src/breach-directional-gait.ts';
const input=(time,x,y,travelYaw=0,speed=30,extra={})=>({time,position:{x,y},rootYaw:0,facingYaw:0,travelYaw,speed,turning:0,posture:'stand',injury:0,down:false,gait:'walk',footAllowed:()=>true,...extra});
test('real displacements drive steps; duplicate samples and stale motor velocity cannot',()=>{
 const s=createDistanceGait();advanceDistanceGait(s,input(0,0,0));
 for(let i=1;i<=60;i++)advanceDistanceGait(s,input(i/60,0,0,0,53));
 assert.equal(s.stepsTaken,0);
 assert.equal(s.accumulated,0);
 for(let i=0;i<20;i++)advanceDistanceGait(s,input(1,i/4,0,0,53));
 assert.equal(s.accumulated,0);
});
test('slow and injured gait uses softer lower lift; faster travel shortens swing within bounds',()=>{
 const slow=input(0,0,0,0,12),fast=input(0,0,0,0,53);
 assert.ok(hybridSwingLift(slow)<hybridSwingLift(fast));
 assert.ok(hybridSwingLift({...fast,injury:2})<hybridSwingLift(fast));
 assert.ok(hybridPhaseDurations(fast).swing<hybridPhaseDurations(slow).swing);
 assert.ok(hybridPhaseDurations(fast).swing>=.14);
});
test('directional matrix maintains support, finite yaw and fixed planted anchors',()=>{
 for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI]){
  const s=createDistanceGait();let previous=null,steps=0;
  for(let n=0;n<240;n++){
   const t=n/60,d=Math.min(t,3)*27;
   const feet=advanceDistanceGait(s,input(t,Math.cos(yaw)*d,Math.sin(yaw)*d,yaw,t<3?27:0));
   assert.ok(feet.some(f=>f.contact));
   assert.ok(feet.every(f=>Number.isFinite(f.worldYaw)&&Number.isFinite(f.height)));
   if(previous)for(let i=0;i<2;i++)if(previous[i].contact&&feet[i].contact)
    assert.deepEqual(feet[i].position,previous[i].position,'no planted-foot slide');
   if(feet.every(f=>f.contact))assert.ok(bootOutlineClearance(...feet)>=-.03);
   previous=feet;steps=s.stepsTaken;
  }
  assert.ok(steps>4,'direction '+yaw+' never walks');
 }
});
test('pelvis support eases without branch-cut jumps',()=>{
 let yaw=3.10;
 for(let i=0;i<80;i++){
  const next=supportedPivotYaw(yaw,-3.10,3.13,-3.13,true);
  assert.ok(Math.abs(next-yaw)<=.0851);
  yaw=next;
 }
 assert.ok(Math.abs(Math.atan2(Math.sin(yaw+3.10),Math.cos(yaw+3.10)))<.1);
});

test('stationary corrective yaw cannot be overridden by reach-based settling',async()=>{
 const {decideHybridStep}=await import('../src/breach-hybrid-step-planner.ts');
 const s=createDistanceGait();
 s.lastStepAt=0;s.lastStepFoot=1;
 s.feet[0].worldYaw=-1;s.feet[0].plantedAt={x:0,y:-3};
 s.feet[1].worldYaw=-Math.PI;s.feet[1].plantedAt={x:0,y:9};
 const result=decideHybridStep(s,input(2,0,0,Math.PI,0,{gait:'squeeze',rootYaw:-Math.PI,facingYaw:Math.PI}),0,0);
 assert.equal(result?.reason,'turn');assert.equal(result?.index,0);
});
