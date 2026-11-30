import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePostureWeight,postureWeights,samplePostureTransition,feasiblePostureOffset}
 from '../src/breach-authored-posture.ts';
import {LabDistanceMotionCache,sampleLabPostureWeight,sampleLabPostureAction}
 from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames}
 from '../src/breach-animation-quality.ts';
import {MissionRecorder} from '../src/breach-replay.ts';
import {newSession} from '../src/breach-game.ts';
const frames=[[0,'stand'],[1,'crouch'],[1.2,'stand'],[2,'crouch']]
 .map(([t,posture])=>({t,actors:[{id:'a',posture}]}));
test('HA5 causal stance filtering is smooth across interruptions and seek independent',()=>{
 const sample=t=>samplePostureWeight(frames,'a',t);
 assert.equal(sample(0),0);assert.equal(sample(1),0);
 assert.ok(sample(1.1)>0&&sample(1.1)<1);
 assert.ok(Math.abs(sample(1.2-1e-6)-sample(1.2+1e-6))<.00002);
 assert.equal(sample(1.7),0);assert.equal(sample(2.5),1);
 const a=sample(1.15);sample(3);assert.equal(sample(1.15),a);
 assert.equal(samplePostureWeight(frames,'absent',1),undefined);
 assert.equal(samplePostureWeight(frames,'a',-1),undefined);
 assert.deepEqual(postureWeights(frames,['a','absent'],2.5),{a:1});
});
test('HA5 exact endpoints, protected actions, direction and kneel/interaction accents',()=>{
 const base={posture:'crouch',weight:.5,restRise:3};
 const down=samplePostureTransition(base);
 const up=samplePostureTransition({...base,posture:'stand'});
 assert.ok(down.hipY>0&&up.hipY<0);
 assert.ok(down.coupled&&up.coupled);
 for(const flags of [{aim:1},{exclusiveAction:true},{down:true},{weight:1}])
  assert.equal(samplePostureTransition({...base,...flags}).hipY,0);
 for(const flags of [{surrender:true,kneel:.5},{surrender:true,custody:.5},
  {interaction:.5},{coverDrop:2.5}]){
  const request=samplePostureTransition({...base,...flags});
  assert.ok(request.hipY<0);assert.equal(request.coupled,false);
  assert.equal(request.torsoLean,0);
 }
});
test('HA5 signed correction preserves reach in both legs',()=>{
 const hip={x:0,y:19,z:0},ankles=[{x:0,y:1.45,z:-4.8},{x:0,y:1.45,z:4.8}];
 assert.equal(feasiblePostureOffset(hip,ankles,1),1);
 assert.equal(feasiblePostureOffset(hip,ankles,-1),-1);
 assert.ok(feasiblePostureOffset(hip,ankles,20)<5);
 assert.ok(feasiblePostureOffset(hip,ankles,-20)>-10);
 assert.equal(feasiblePostureOffset(hip,ankles,NaN),0);
});
test('HA5 live and replay presentation share recorded stance without altering film',()=>{
 const s=newSession(0,212),a=s.operators[0],rec=new MissionRecorder();
 for(let i=0;i<=40;i++){
  s.seconds=i/20;a.posture=i>=10&&i<24?'crouch':'stand';
  rec.capture(s,true);
 }
 const before=JSON.stringify(rec.frames);
 for(const t of [.5,.6,1.25,1.6,.6]){
  const live=rec.presentation(t,[a.id],false,false,true);
  const film=rec.sample(t,false,true);
  assert.ok(Math.abs(live.postureWeights[a.id]-film.presentation.postureWeights[a.id])<1e-7);
  assert.equal(rec.presentation(t,[a.id],false).postureWeights,undefined);
 }
 assert.equal(JSON.stringify(rec.frames),before);
});
test('HA5 real rig posture tracks preserve shoes, reach, fixed outputs and seek',()=>{
 const a=createOperatorRig('ha5-pair','blue',true),b=createOperatorRig('ha5-pair','blue',true);
 let changed=0;
 try{
  for(const track of ['posture-cycle','posture-moving','posture-interrupt',
    'posture-kneel','posture-escort','posture-medical','posture-cover']){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.6,.76,.85,1.02,1.15,1.4,2.1,2.45,2.6,3]){
    const {motion:m,feet,state}=cache.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
     posture:m.posture,injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,
     lastThrowAt:-100,lastDoorAt:-100,down:false,aiming:false,firing:false,
     aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,
     hybridSupport:true,gait:'walk',...sampleLabPostureAction(track,seconds),
     authoredLocomotionPreview:true,authoredPostureWeight:sampleLabPostureWeight(track,seconds),
     poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
    const before=JSON.stringify(feet);
    poseOperator(a,p,0);poseOperator(b,{...p,authoredPosturePreview:true},0);
    const base=captureAnimationQuality(a,seconds),candidate=captureAnimationQuality(b,seconds);
    assert.equal(candidate.slotCount,30);assert.equal(candidate.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe'])
     assert.ok(candidate.slots[id].slice(0,7).every((v,i)=>Math.abs(v-base.slots[id][i])<1e-6),track+' '+seconds+' '+id);
    assert.ok(candidate.unreachableLegs<=base.unreachableLegs,track+' reach '+seconds);
    assert.ok(candidate.ankleGap<=base.ankleGap+.0001,track+' gap '+seconds);
    if(compareAnimationFrames(base,candidate).maxVisibleRotationRadians>.002)changed++;
    poseOperator(b,{...p,authoredPosturePreview:true},-1);
    assert.equal(compareAnimationFrames(candidate,captureAnimationQuality(b,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify(feet),before);
   }
  }
  assert.ok(changed>0);
 }finally{a.dispose();b.dispose();}
});
