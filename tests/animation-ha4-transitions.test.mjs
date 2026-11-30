import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleMomentumChoreography,sampleMovementImpulses}
 from '../src/breach-motion-transitions.ts';
import {sampleAuthoredTransitions} from '../src/breach-authored-transitions.ts';
import {ReplayMotionRecorder} from '../src/breach-replay-motion.ts';
import {LabDistanceMotionCache,sampleLabMomentumChoreography,sampleLabMovementImpulse}
 from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames}
 from '../src/breach-animation-quality.ts';
const foot=(phase='planted',progress=0,reason='locomotion')=>({
 phase,progress,reason,contact:phase!=='swinging',height:0,
 worldYaw:0,position:{x:0,y:0}});
const input=(extra={})=>({velocity:35,heading:0,travelYaw:0,turning:0,
 feet:[foot(),foot()],posture:'stand',injury:0,gait:'walk',...extra});
const cue=(age,duration,strength=1)=>({age,duration,strength});
test('HA4 impulse age sampling is seekable, bounded and does not change legacy envelope',()=>{
 const drive=[{at:.2,strength:.8},{at:.8,strength:.6}],brake=[{at:.5,strength:.7}];
 const before=JSON.stringify([drive,brake]);
 const a=sampleMomentumChoreography(drive,brake,.3);
 assert.ok(Math.abs(a.drive.age-.1)<1e-8);
 assert.equal(a.drive.strength,.8);assert.equal(a.brake,null);
 assert.deepEqual(sampleMomentumChoreography(drive,brake,.3,0,0),a);
 assert.deepEqual(sampleMomentumChoreography(drive,brake,2),{drive:null,brake:null});
 assert.deepEqual(sampleMomentumChoreography(drive,brake,NaN),{drive:null,brake:null});
 assert.equal(sampleMovementImpulses(drive,brake,.3).brake,0);
 assert.equal(JSON.stringify([drive,brake]),before);
});
test('HA4 commit, brake, restart, pivot, settle and action suppression',()=>{
 const start={drive:cue(.09,.26),brake:null};
 const brake={drive:null,brake:cue(.12,.38)};
 const a=sampleAuthoredTransitions(input({cues:start}));
 const b=sampleAuthoredTransitions(input({cues:brake}));
 assert.ok(a.torsoForward<0&&b.torsoForward>0);
 const side=sampleAuthoredTransitions(input({travelYaw:Math.PI/2,cues:start}));
 assert.ok(Math.abs(side.torsoForward)<1e-8&&side.torsoSide<0);
 const reverse=sampleAuthoredTransitions(input({travelYaw:Math.PI,cues:start}));
 assert.ok(reverse.torsoForward>0);
 const redirect=sampleAuthoredTransitions(input({cues:{...start,brake:brake.brake}}));
 assert.notDeepEqual(redirect,a);
 const settle=sampleAuthoredTransitions(input({velocity:0,blocked:true,
  feet:[foot('recovering',.5),foot()]}));
 assert.ok(settle.pelvisY<0);
 const turn=sampleAuthoredTransitions(input({velocity:0,heading:.5,pelvisYaw:0,
  turning:3,feet:[foot('swinging',.4,'turn'),foot()]}));
 assert.ok(Math.abs(turn.torsoYaw)>0);
 const legacyFoot={...foot('swinging',.4),reason:undefined};
 assert.deepEqual(sampleAuthoredTransitions(input({velocity:0,heading:.5,pelvisYaw:0,
  turning:3,feet:[legacyFoot,foot()]})),turn);
 const mirrored=sampleAuthoredTransitions(input({velocity:0,heading:-.5,pelvisYaw:0,
  turning:3,feet:[foot('swinging',.4,'turn'),foot()]}));
 assert.ok(Math.abs(turn.torsoYaw+mirrored.torsoYaw)<1e-8);
 for(const flags of [{suppressed:true},{aim:1},{blocked:true},
  {cues:{drive:cue(0,.26),brake:null}},
  {cues:{drive:cue(.26,.26),brake:null}}])
  assert.deepEqual(sampleAuthoredTransitions(input({cues:start,...flags})),{});
 assert.deepEqual(sampleAuthoredTransitions(input({velocity:0})),{});
});
test('HA4 recorder reads optional cues from same archive with backward seek and legacy parity',()=>{
 const footAt={at:0,from:{x:0,y:0},to:{x:0,y:0},fromYaw:0,toYaw:0,
  unload:0,swing:0,lift:0,landing:0,recovery:0};
 const archive={schemaVersion:1,actors:[{id:'rook',feet:[[footAt],[footAt]],
  travelYaw:0,travelYawEvents:[{at:0,yaw:0}],pelvisYawEvents:[{at:0,yaw:0}],
  accelEvents:[{at:0,acceleration:0},{at:.2,acceleration:200},
   {at:.5,acceleration:-180},{at:.7,acceleration:0}]}],doors:[]};
 const rec=new ReplayMotionRecorder();rec.loadArchive(archive);
 const initial=rec.toArchive();
 for(const time of [.3,.6,1.3,.3,.1,.7]){
  const legacy=rec.presentation(time,['rook'],false);
  const candidate=rec.presentation(time,['rook'],false,true);
  assert.equal(legacy.momentumChoreography,undefined);
  assert.deepEqual(candidate.momentum,legacy.momentum);
  assert.deepEqual(candidate.feet,legacy.feet);
  if(time===.3)assert.ok(candidate.momentumChoreography.rook.drive.age>0);
 }
 assert.deepEqual(rec.toArchive(),initial);
});
test('HA4 real rig paired transitions retain shoe anchors, reach and seek parity',()=>{
 const a=createOperatorRig('ha4-pair','blue',true),b=createOperatorRig('ha4-pair','blue',true);
 let changes=0;
 try{
  for(const track of ['accelerate','stop','restart','strafe-reverse','mixed',
   'turn-90','turn-180','pivot-reverse','walk','run','squeeze','crouch-walk']){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.1,.22,.55,.85,.95,1.25,1.4,1.65,1.8,2.1,2.5,3.2]){
    const {motion:m,feet,state}=cache.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
     posture:m.posture,injury:m.injury,weapon:'carbine',reload:0,
     reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,
     surrender:false,aiming:m.aim>.3,firing:false,aimBlend:m.aim,turning:m.turning,
     deterministic:true,replayFeet:feet,hybridSupport:true,
     gait:track==='run'?'run':track==='squeeze'?'squeeze':'walk',
     motionImpulse:sampleLabMovementImpulse(track,seconds),
     momentumChoreography:sampleLabMomentumChoreography(track,seconds),
     authoredLocomotionPreview:true,authoredLowerBodyPreview:true,
     poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
    const before=JSON.stringify(feet);
    poseOperator(a,p,0);poseOperator(b,{...p,authoredTransitionPreview:true},0);
    const base=captureAnimationQuality(a,seconds),candidate=captureAnimationQuality(b,seconds);
    assert.equal(candidate.slotCount,30);assert.equal(candidate.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe'])
     assert.ok(candidate.slots[id].slice(0,7).every((v,i)=>
      Math.abs(v-base.slots[id][i])<1e-6),track+' '+seconds+' '+id);
    assert.ok(candidate.unreachableLegs<=base.unreachableLegs);
    assert.ok(candidate.ankleGap<=base.ankleGap+.0001);
    if(compareAnimationFrames(base,candidate).maxVisibleRotationRadians>.002)changes++;
    poseOperator(b,{...p,authoredTransitionPreview:true},-1);
    assert.equal(compareAnimationFrames(candidate,captureAnimationQuality(b,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify(feet),before);
   }
  }
  assert.ok(changes>0);
 }finally{a.dispose();b.dispose();}
});
