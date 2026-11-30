import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {traumaExpression} from '../src/breach-authored-trauma.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
const foot=(phase='planted',progress=0)=>({phase,progress,contact:phase!=='swinging',
 position:{x:0,y:0},height:0,worldYaw:0});
const input={injury:2,region:'leg',age:.25,severity:2,heading:0,hitYaw:Math.PI/2,
 speed:20,feet:[foot('swinging',.5),foot()],down:false,downProgress:0};
test('HA10 wound expression is bounded, contact-conditioned and directionally mirrored',()=>{
 const a=traumaExpression(input);
 assert.ok(a.kneeForward[0]>0);assert.equal(a.kneeForward[1],0);
 const b=traumaExpression({...input,hitYaw:-Math.PI/2,feet:[input.feet[1],input.feet[0]]});
 assert.ok(Math.abs(a.kneeForward[0]-b.kneeForward[1])<1e-10);
 assert.ok(Math.abs(a.headRoll+b.headRoll)<1e-10);
 assert.equal(a.compression,0);
 const standing=traumaExpression({...input,feet:[foot(),foot()]});
 assert.ok(standing.compression>0&&standing.compression<=.36);
 assert.ok(standing.supportWeight>0);
 for(const flags of [{firing:true},{exclusive:true},{transport:true},{surrender:true},{aim:1}]){
  const p=traumaExpression({...input,...flags});
  assert.equal(p.compression,0);assert.equal(p.guard,0);
  assert.equal(p.headPitch,0);assert.deepEqual(p.kneeForward,[0,0]);
 }
 assert.equal(traumaExpression({...input,region:'arm',age:0}).guard,0);
 assert.equal(traumaExpression({...input,region:'arm',age:1.1}).guard,0);
 assert.ok(traumaExpression({...input,region:'arm',age:.55}).guard>.9);
 assert.deepEqual(traumaExpression(input),a);
});
test('HA10 fall accents stay inside recorded fall interval and clearance',()=>{
 for(const fall of ['forward','back','left','right','slump']){
  const p={...input,down:true,fall,downProgress:.5};
  const a=traumaExpression(p);
  assert.ok(Math.abs(a.fallHeadPitch)<=.075);
  assert.ok(Math.abs(a.fallChestRoll)<=.075);
  assert.equal(traumaExpression({...p,clearance:0}).fallHeadPitch,0);
  for(const downProgress of [0,1]){
   const b=traumaExpression({...p,downProgress});
   assert.ok(Math.abs(b.fallHeadPitch)<1e-10);
   assert.ok(Math.abs(b.fallChestRoll)<1e-10);
  }
  assert.equal(traumaExpression({...p,transport:true}).fallHeadPitch,0);
 }
});
const base={x:0,z:0,heading:0,velocity:0,seconds:1,stride:0,
 posture:'stand',injury:0,weapon:'carbine',reload:0,reloadDuration:1.8,
 lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,
 firing:false,turning:0,deterministic:true,poseV3Preview:true,poseV4ReloadPreview:true,
 poseDiagnostics:false};
test('HA10 real rig wounds and falls retain action ownership and deterministic seek',()=>{
 const a=createOperatorRig('ha10-pair','blue',true),b=createOperatorRig('ha10-pair','blue',true);
 let changed=0;
 try{
  for(const track of ['wounded','wounded-arm','wounded-leg','wounded-head',
    'down-forward','down-back','down-left','down-right','down-slump']){
   const cache=new LabDistanceMotionCache(track);
   for(const seconds of [.2,.76,.9,1.05,1.4,2.1,.9]){
    const {motion:m,feet,state}=cache.sample(seconds);
    const p={...base,x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,
     posture:m.posture,injury:m.injury,down:m.down,replayFeet:feet,
     hitRegion:track==='wounded-arm'?'arm':track==='wounded-leg'?'leg':track==='wounded-head'?'head':'torso',
     hitYaw:Math.PI/2,hitSeverity:2,hitAge:seconds-.7,
     downProgress:m.down?Math.min(1,(seconds-.45)/.58):0,
     downPose:track.startsWith('down-')?track.slice(5):'forward'};
    const before=JSON.stringify(feet);
    poseOperator(a,p,0);poseOperator(b,{...p,authoredTraumaPreview:true},0);
    const x=captureAnimationQuality(a,seconds),y=captureAnimationQuality(b,seconds);
    assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
    if(!p.down){
     for(const id of ['leg-0-shoe','leg-1-shoe'])
      assert.ok(y.slots[id].every((v,i)=>Math.abs(v-x.slots[id][i])<1e-6));
     assert.ok(y.unreachableLegs<=x.unreachableLegs);
     assert.ok(y.ankleGap<=x.ankleGap+.0001);
    }
    if(compareAnimationFrames(x,y).maxVisibleRotationRadians>.001)changed++;
    poseOperator(b,{...p,authoredTraumaPreview:true},-1);
    assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,seconds)).frozenDrift,false);
    assert.equal(JSON.stringify(feet),before);
   }
  }
  assert.ok(changed>0);
  const shot={...base,injury:2,hitAge:.25,hitRegion:'arm',aiming:true,aimBlend:1,firing:true};
  poseOperator(a,shot,0);poseOperator(b,{...shot,authoredTraumaPreview:true},0);
  assert.equal(compareAnimationFrames(captureAnimationQuality(a,1),
    captureAnimationQuality(b,1)).frozenDrift,false);
 }finally{a.dispose();b.dispose();}
});
test('HA10 pre-IK flash root keeps shoes near the unflashed recorded contact locations',()=>{
 const r=createOperatorRig('ha10-flash','blue',true);
 try{
  const {feet,state}=new LabDistanceMotionCache('idle').sample(.85);
  const p={...base,seconds:.85,replayFeet:feet,pelvisYaw:state.pelvisYaw};
  const shoes=()=>{r.root.updateMatrixWorld(true);return r.feet.map(f=>f.shoe.getWorldPosition(new THREE.Vector3()));};
  poseOperator(r,p,0);const rest=shoes();
  poseOperator(r,{...p,flashActive:true},0);const old=shoes();
  poseOperator(r,{...p,flashActive:true,authoredTraumaPreview:true},0);const next=shoes();
  const error=positions=>positions.reduce((n,v,i)=>n+v.distanceTo(rest[i]),0);
  assert.ok(error(next)<=error(old)+1e-5);
  assert.ok(error(next)<.001);
 }finally{r.dispose();}
});
