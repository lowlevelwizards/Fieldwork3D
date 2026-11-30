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

import {feasiblePelvisFraction} from '../src/breach-pelvis-reach.ts';
import {LEG_HIP_SIDE,LEG_UPPER_LENGTH,LEG_LOWER_LENGTH,legMaximumLength} from '../src/breach-leg-geometry.ts';
import {LEG_LIMITS} from '../src/breach-ik.ts';
import {feasiblePostureOffset,feasibleWorkbenchHipOffset} from '../src/breach-authored-posture.ts';
const reachMin=Math.sqrt(LEG_UPPER_LENGTH**2+LEG_LOWER_LENGTH**2+2*LEG_UPPER_LENGTH*LEG_LOWER_LENGTH*Math.cos(LEG_LIMITS.maxBend));
const reachMax=legMaximumLength();
const gap=(hip,ankle,i)=>{const d=Math.hypot(hip.x-ankle.x,hip.y-ankle.y,hip.z+(i===0?-1:1)*LEG_HIP_SIDE-ankle.z);return Math.max(0,reachMin-d,d-reachMax);};
test('HA17 continuous pelvis limit avoids half-step jumps while preserving both ankle reach bounds',()=>{
 const ankles=[{x:0,y:0,z:-LEG_HIP_SIDE},{x:0,y:0,z:LEG_HIP_SIDE}];
 let last;
 for(let i=0;i<=200;i++){
  const hip={x:0,y:reachMax-1.5+i*.01,z:0};
  const dy=feasiblePostureOffset(hip,ankles,1);
  assert.ok(dy>=0&&dy<=1);
  if(last!==undefined)assert.ok(Math.abs(dy-last)<=.010001);
  for(let j=0;j<2;j++)assert.ok(gap({...hip,y:hip.y+dy},ankles[j],j)<=gap(hip,ankles[j],j)+1e-8);
  last=dy;
 }
 assert.equal(feasiblePelvisFraction({x:0,y:reachMax+1,z:0},ankles,{x:0,y:1,z:0}),0);
 assert.equal(feasiblePelvisFraction({x:0,y:reachMin-1,z:0},ankles,{x:0,y:-1,z:0}),0);
 const hip={x:1,y:18,z:.3},offset={x:4,y:5,z:2};
 const q=feasibleWorkbenchHipOffset(hip,ankles,offset);
 assert.ok(q.x>0&&q.x<offset.x);
 assert.ok(Math.abs(q.x/offset.x-q.y/offset.y)<1e-10);
 for(let j=0;j<2;j++)assert.ok(gap({x:hip.x+q.x,y:hip.y+q.y,z:hip.z+q.z},ankles[j],j)<=gap(hip,ankles[j],j)+1e-8);
});

import {LabDistanceMotionCache,recordedFeet} from '../src/breach-lab-tracks.ts';
test('HA17 fractional Lab samples follow real step clock rather than holding the previous phase',()=>{
 const film=new LabDistanceMotionCache('run');
 const before=JSON.stringify(film.frames);
 let corrected=0;
 for(let i=0;i<film.targets.length-1;i++){
  const t=(i+.5)/60,s=film.sample(t);
  const old=recordedFeet(film.targets,t);
  for(let j=0;j<2;j++){
   const a=film.targets[i][j],b=film.targets[i+1][j],f=s.feet[j];
   if(a.contact&&b.contact&&a.position.x===b.position.x&&a.position.y===b.position.y){
    assert.deepEqual(f.position,a.position);
   }
   if(a.phase!==b.phase&&Math.abs(f.progress-old[j].progress)>1e-5)corrected++;
  }
  const same=film.sample(i/60);
  assert.deepEqual(same.feet,film.targets[i]);
 }
 assert.ok(corrected>0,'phase boundaries must no longer all sample-and-hold');
 assert.equal(JSON.stringify(film.frames),before);
 const first=film.sample(.825);film.sample(3.1);assert.deepEqual(film.sample(.825),first);
});

import {validatedReplayFeet} from '../src/breach-footsteps.ts';
test('HA17 fresh run begins early enough to keep the first supporting boot inside replay guard',()=>{
 const film=new LabDistanceMotionCache('run');
 const first=film.frames.find(s=>s.stepsTaken>0);
 assert.ok(first&&first.lastStepAt<=2/60);
 for(let k=0;k<=60;k++){
  const time=k/120,{motion:m,feet,state}=film.sample(time);
  const p={...input,time,position:{x:m.x,y:m.z},rootYaw:-m.heading,facingYaw:m.heading,
   travelYaw:m.travelYaw,speed:m.speed,turning:m.turning};
  assert.deepEqual(validatedReplayFeet(p,feet),feet,'unexpected fresh-run anchor substitution at '+time);
  assert.ok(feet.some(f=>f.contact),'must retain a supporting foot');
 }
});
