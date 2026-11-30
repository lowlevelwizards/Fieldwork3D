import test from 'node:test';
import assert from 'node:assert/strict';
import {lowerBodyExpression,feasibleLowerBodyShift}
 from '../src/breach-lower-body-expression.ts';
import {LabDistanceMotionCache,sampleLabMovementImpulse}
 from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames}
 from '../src/breach-animation-quality.ts';
const foot=(phase='planted',progress=0,contact=true)=>({
 phase,progress,contact,position:{x:0,y:0},height:0,worldYaw:0});
const input=(extra={})=>({feet:[foot('landing',.5),foot()],
 velocity:48,gait:'walk',posture:'stand',injury:0,...extra});
test('HA3 grounded roll unchanged; swing pitch and support are phase conditioned',()=>{
 const p=input(),before=JSON.stringify(p),landing=lowerBodyExpression(p);
 assert.ok(landing.compression>0);
 assert.deepEqual(landing.pitch,[0,0]);
 assert.ok(landing.kneeForward[0]>landing.kneeForward[1]);
 assert.ok(lowerBodyExpression({...p,gait:'run'}).compression>landing.compression);
 assert.ok(lowerBodyExpression({...p,gait:'squeeze'}).compression<landing.compression);
 const swing=lowerBodyExpression({...p,feet:[foot('swinging',.25,false),foot()]});
 assert.ok(Math.abs(swing.pitch[0])>.001);
 assert.equal(swing.pitch[1],0);
 for(const t of [0,1]){
  const v=lowerBodyExpression({...p,feet:[foot('swinging',t,false),foot()]});
  assert.ok(Math.abs(v.pitch[0])<1e-8);
 }
 assert.equal(lowerBodyExpression({...p,aim:1}).compression,0);
 assert.equal(lowerBodyExpression({...p,blocked:true}).supportWeight,0);
 assert.equal(lowerBodyExpression({...p,suppressed:true}).compression,0);
 assert.equal(JSON.stringify(p),before);
});
test('HA3 support correction respects both leg reach limits, idle and mirrored stance',()=>{
 const feet=[foot(),foot()];
 const e=lowerBodyExpression(input({feet,velocity:0}));
 assert.equal(e.compression,0);assert.ok(e.supportWeight>0);
 const hip={x:0,y:19,z:0},ankles=[{x:0,y:1.45,z:-4},{x:0,y:1.45,z:8}];
 const shift=feasibleLowerBodyShift(hip,ankles,feet,e);
 assert.ok(shift.z>0&&shift.z<=.45);assert.equal(Math.abs(shift.y),0);
 const reverse=feasibleLowerBodyShift(hip,
  [{x:0,y:1.45,z:-8},{x:0,y:1.45,z:4}],feet,e);
 assert.ok(Math.abs(reverse.z+shift.z)<1e-8);
 const extreme={x:0,y:8,z:0};
 const close=[{x:0,y:1.45,z:-4.8},{x:0,y:1.45,z:4.8}];
 const q=feasibleLowerBodyShift(extreme,close,feet,
  {...e,compression:.36});
 assert.equal(Math.abs(q.y),0);
});
test('HA3 real rig A/B preserves grounded shoe pose and all ankle positions',()=>{
 const a=createOperatorRig('ha3-pair','blue',true),
 b=createOperatorRig('ha3-pair','blue',true);
 let changed=0;
 try{
  for(const track of ['idle','walk','run','back','strafe-left','strafe-right',
   'pie','squeeze','crouch-walk','wounded','pivot-reverse','stop']){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.15,.33,.55,.85,1.15,1.45,1.85,2.25,2.75,3.25]){
    const {motion:m,feet,state}=cache.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
     posture:m.posture,injury:m.injury,weapon:'carbine',reload:0,
     reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,
     surrender:false,aiming:m.aim>.3,firing:false,aimBlend:m.aim,turning:m.turning,
     deterministic:true,replayFeet:feet,hybridSupport:true,
     gait:track==='run'?'run':track==='pie'?'pie':track==='squeeze'?'squeeze':'walk',
     motionImpulse:sampleLabMovementImpulse(track,seconds),
     authoredLocomotionPreview:true,poseV3Preview:true,poseV4ReloadPreview:true,
     poseDiagnostics:false};
    const before=JSON.stringify(feet);
    poseOperator(a,p,0);poseOperator(b,{...p,authoredLowerBodyPreview:true},0);
    const baseline=captureAnimationQuality(a,seconds),candidate=captureAnimationQuality(b,seconds);
    assert.equal(candidate.slotCount,30);
    assert.equal(candidate.invalidSlots,0);
    for(const i of [0,1]){
     const id='leg-'+i+'-shoe',n=feet[i].contact?7:3;
     assert.ok(candidate.slots[id].slice(0,n).every((v,k)=>
      Math.abs(v-baseline.slots[id][k])<1e-6),track+' '+seconds+' '+id);
    }
    assert.ok(candidate.ankleGap<=baseline.ankleGap+.0001,track+' '+seconds+' reach');
    assert.ok(candidate.unreachableLegs<=baseline.unreachableLegs,track+' '+seconds+' leg count');
    if(compareAnimationFrames(baseline,candidate).maxVisibleRotationRadians>.0001)changed++;
    poseOperator(b,{...p,authoredLowerBodyPreview:true},0);
    assert.equal(compareAnimationFrames(candidate,captureAnimationQuality(b,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify(feet),before);
   }
  }
  assert.ok(changed>0);
 }finally{a.dispose();b.dispose();}
});
