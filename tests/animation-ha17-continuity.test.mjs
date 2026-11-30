import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSnapshot,interpolatedPoseScalar} from '../src/breach-frame-interpolation.ts';
import {createFootstepScheduler} from '../src/breach-footsteps.ts';
import {beginHybridContact,advanceHybridContact,hybridFootTarget,hybridSwingLift} from '../src/breach-hybrid-contact.ts';
import {sampleFootEvents,ReplayMotionRecorder,visualCueBlend} from '../src/breach-replay-motion.ts';
const actor={id:'rook',p:{x:0,y:0},heading:0,weaponYaw:0,velocity:10,stride:2,turning:0,aim:0};
test('HA17 scalar presentation uses the same fixed-step interpolation as root',()=>{
 const previous=renderSnapshot([actor]),now={...actor,velocity:40,stride:6};
 for(const [alpha,velocity] of [[0,10],[.5,25],[1,40]])assert.equal(interpolatedPoseScalar(now,{previous,alpha},'velocity'),velocity);
 assert.equal(interpolatedPoseScalar(now,{previous,alpha:.5},'stride'),4);
 assert.equal(interpolatedPoseScalar(now,null,'velocity'),40);
 assert.equal(actor.velocity,10);
});
const input={time:0,position:{x:0,y:0},rootYaw:0,facingYaw:0,travelYaw:0,speed:75,turning:0,posture:'stand',injury:0,down:false,gait:'run'};
test('HA17 active swing lift is stable across gait/posture changes and recorded playback',()=>{
 const foot=createFootstepScheduler().feet[0];foot.swingTo={x:6,y:0};foot.reason='turn';
 beginHybridContact(foot,input);
 assert.equal(foot.swingLift,hybridSwingLift(input));
 const event={at:0,from:{...foot.swingFrom},to:{...foot.swingTo},fromYaw:0,toYaw:0,
  unload:foot.phaseDuration,swing:foot.swingDuration,lift:foot.swingLift,landing:foot.landingDuration,recovery:foot.recoveryDuration,reason:foot.reason};
 const time=event.unload+event.swing*.5;advanceHybridContact(foot,time);
 const a=hybridFootTarget(foot,{...input,time}),b=hybridFootTarget(foot,{...input,time,gait:'squeeze',posture:'crouch'});
 assert.deepEqual(a,b);const recorded=sampleFootEvents([event],time);
 assert.ok(Math.abs(recorded.height-a.height)<1e-9);assert.deepEqual(recorded.position,a.position);assert.equal(recorded.reason,'turn');
 assert.equal(sampleFootEvents([{...event,reason:undefined}],time).reason,undefined);
});
test('HA17 sparse visual cues are continuous at fixed-tick boundaries; raw archive untouched',()=>{
 const a={at:0},b={at:1};
 assert.equal(visualCueBlend(a,b,.5),0);assert.ok(Math.abs(visualCueBlend(a,b,1-1/120)-.5)<1e-9);
 assert.equal(visualCueBlend(a,b,1),1);assert.equal(visualCueBlend(a,{at:0},0),0);
 const mark={at:0,from:{x:0,y:0},to:{x:0,y:0},fromYaw:0,toYaw:0,unload:0,swing:0,lift:0,landing:0,recovery:0};
 const data={schemaVersion:1,actors:[{id:'rook',feet:[[mark],[mark]],travelYaw:0,
 travelYawEvents:[{at:0,yaw:Math.PI-.1},{at:1,yaw:-Math.PI+.1}],
 pelvisYawEvents:[{at:0,yaw:0}],accelEvents:[{at:0,acceleration:0},{at:1,acceleration:120}]}],doors:[]};
 const rec=new ReplayMotionRecorder();rec.loadArchive(data);
 const sample=rec.presentation(1-1/120,['rook'],false,false,true);
 assert.equal(sample.acceleration.rook,0);assert.ok(Math.abs(sample.visualAcceleration.rook-60)<1e-8);
 assert.ok(Math.abs(sample.visualTravelYaw.rook-Math.PI)<1e-8);
 assert.deepEqual(rec.presentation(1-1/120,['rook'],false,false,true),sample);
 assert.deepEqual(rec.toArchive(),data);
});
