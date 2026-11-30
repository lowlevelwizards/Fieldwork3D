import test from 'node:test';
import assert from 'node:assert/strict';
import {locomotionFamilyWeights,sampleAuthoredLocomotion}
 from '../src/breach-authored-locomotion.ts';
import {LabDistanceMotionCache,sampleLabMovementImpulse,sampleLabTrack}
 from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames}
 from '../src/breach-animation-quality.ts';

const foot=(phase='planted',progress=0)=>({
 phase,progress,position:{x:0,y:0},height:0,worldYaw:0,contact:phase!=='swinging'
});
const input=(overrides={})=>({velocity:44,heading:0,travelYaw:0,
 gait:'walk',posture:'stand',injury:0,
 feet:[foot('landing',.45),foot()],...overrides});

test('HA2 distinct profiles blend continuously and preserve authoritative contacts',()=>{
 const cases=[
  ['relaxed',{unarmed:true,velocity:30}],
  ['controlled',{velocity:30}],
  ['urgent',{velocity:62}],
  ['run',{velocity:78,gait:'run'}],
  ['cautious',{gait:'pie'}],
  ['crouch',{posture:'crouch'}],
  ['strafe',{travelYaw:Math.PI/2}],
  ['reverse',{travelYaw:Math.PI}],
  ['squeeze',{gait:'squeeze'}],
  ['loaded',{load:1}],
  ['injured',{injury:2}]
 ];
 const signatures=new Set();
 for(const [name,overrides] of cases){
  const p=input(overrides),before=JSON.stringify(p);
  const weights=locomotionFamilyWeights(p);
  assert.ok(weights[name]>.5,name);
  assert.ok(Math.abs(Object.values(weights).reduce((a,b)=>a+b,0)-1)<1e-8);
  const pose=sampleAuthoredLocomotion(p);
  assert.ok(Object.values(pose).every(Number.isFinite));
  signatures.add(JSON.stringify(pose));
  assert.equal(JSON.stringify(p),before);
 }
 assert.equal(signatures.size,cases.length);
 const p=input(),a=sampleAuthoredLocomotion({...p,travelYaw:.8});
 const b=sampleAuthoredLocomotion({...p,travelYaw:.80001});
 for(const key of Object.keys(a))assert.ok(Math.abs(a[key]-b[key])<.001);
});

test('HA2 phase boundary, mirror, suppression, aim and rewind semantics',()=>{
 const p=input(),a=sampleAuthoredLocomotion(p);
 const b=sampleAuthoredLocomotion({...p,feet:[p.feet[1],p.feet[0]]});
 for(const key of ['pelvisY','torsoForward','chestLift','headPitchCounter'])
  assert.equal(a[key],b[key]);
 for(const key of ['torsoSide','torsoYaw','headCounter'])
  assert.equal(a[key],-b[key]);
 assert.equal(a.kneeLeftOutward,b.kneeRightOutward);
 for(const flags of [{blocked:true},{suppressed:true},{velocity:0},
  {feet:[foot(),foot()]},{feet:[foot('landing',0),foot()]},
  {feet:[foot('landing',1),foot()]},{velocity:NaN}])
  assert.deepEqual(sampleAuthoredLocomotion({...p,...flags}),{});
 const aim=sampleAuthoredLocomotion({...p,aim:1});
 for(const k of ['torsoForward','torsoSide','torsoYaw','chestLift',
  'headPitchCounter','headCounter'])assert.ok(Math.abs(aim[k])===0);
 sampleAuthoredLocomotion({...p,feet:[foot('swinging',.8),foot()]});
 assert.deepEqual(sampleAuthoredLocomotion(p),a);
});

const poseAt=(cache,track,seconds)=>{
 const {motion:m,feet,state}=cache.sample(seconds);
 return {x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
  pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
  posture:m.posture,injury:m.injury,weapon:'carbine',
  reload:m.reload,reloadDuration:1.8,lastThrowAt:m.throwAt,lastDoorAt:m.doorAt,
  down:m.down,surrender:false,aiming:m.aim>.3,firing:false,aimBlend:m.aim,
  turning:m.turning,deterministic:true,replayFeet:feet,
  gait:track==='run'?'run':track==='pie'?'pie':track==='squeeze'?'squeeze':'walk',
  acceleration:(m.speed-sampleLabTrack(track,Math.max(0,seconds-1/60)).speed)*60,
  motionImpulse:sampleLabMovementImpulse(track,seconds),
  poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
};
test('HA2 real rig A/B: fixed contacts, 30 outputs, replay seek and measurable expression',()=>{
 const tracks=['walk','run','back','strafe-left','strafe-right','pie',
  'crouch-walk','squeeze','wounded','stop','restart'];
 let changed=0;
 const baseline=createOperatorRig('ha2-pair','blue',true);
 const candidate=createOperatorRig('ha2-pair','blue',true);
 try{
  for(const track of tracks){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.15,.32,.55,.85,1.15,1.45,1.85,2.25,2.75,3.25]){
    const p=poseAt(cache,track,seconds),before=JSON.stringify(p.replayFeet);
    poseOperator(baseline,p,0);
    const a=captureAnimationQuality(baseline,seconds);
    poseOperator(candidate,{...p,authoredLocomotionPreview:true},0);
    const b=captureAnimationQuality(candidate,seconds);
    assert.equal(b.slotCount,30);assert.equal(b.invalidSlots,0);
    for(const id of ['leg-0-shoe','leg-1-shoe']){
     assert.ok(b.slots[id].slice(0,7).every((v,i)=>
      Math.abs(v-a.slots[id][i])<1e-6),track+' '+seconds+' '+id);
    }
    assert.ok(b.ankleGap<=a.ankleGap+.10,track+' '+seconds+' ankle gap');
    assert.ok(b.unreachableLegs<=a.unreachableLegs,track+' '+seconds+' reach');
    if(compareAnimationFrames(a,b).maxVisibleRotationRadians>.002)changed++;
    poseOperator(candidate,{...p,authoredLocomotionPreview:true},0);
    assert.equal(compareAnimationFrames(b,captureAnimationQuality(candidate,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify(p.replayFeet),before);
   }
  }
  assert.ok(changed>10,'candidate should visibly change the rig');
  const cache=new LabDistanceMotionCache('walk'),p=poseAt(cache,'walk',.55);
  poseOperator(candidate,{...p,authoredLocomotionPreview:true},0);
  const first=captureAnimationQuality(candidate,p.seconds);
  poseOperator(candidate,{...poseAt(cache,'walk',2.1),authoredLocomotionPreview:true},0);
  poseOperator(candidate,{...p,authoredLocomotionPreview:true},-1);
  assert.equal(compareAnimationFrames(first,captureAnimationQuality(candidate,p.seconds)).frozenDrift,false);
 }finally{baseline.dispose();candidate.dispose();}
});

test('HA2 action ownership and opt-in isolation',()=>{
 const a=createOperatorRig('ha2-action','blue',true),
 b=createOperatorRig('ha2-action','blue',true);
 try{
  const p=poseAt(new LabDistanceMotionCache('walk'),'walk',.55);
  for(const action of [{firing:true},{reload:1},{treatmentActive:true},
   {lastThrowAt:.3},{blocked:true},{down:true},{surrender:true}]){
   const q={...p,...action};
   poseOperator(a,q,0);poseOperator(b,{...q,authoredLocomotionPreview:true},0);
   const diff=compareAnimationFrames(captureAnimationQuality(a,q.seconds),
    captureAnimationQuality(b,q.seconds));
   assert.ok(diff.maxVisibleTranslation<1e-5);
   assert.ok(diff.maxVisibleRotationRadians<1e-4);
  }
 }finally{a.dispose();b.dispose();}
});
