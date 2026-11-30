import test from 'node:test';
import assert from 'node:assert/strict';
import {authoredIdleAt,idleStyle} from '../src/breach-authored-idle.ts';
import {LabDistanceMotionCache} from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../src/breach-animation-quality.ts';
const states=[{}, {precontact:'relaxed'}, {precontact:'watch'}, {tension:1},
 {recovery:.8},{injury:2}];
test('HA8 distinct idle profiles, repeatable seeds and bounded motion',()=>{
 assert.deepEqual(states.map(idleStyle),['neutral','relaxed','attentive','tense','recovering','injured']);
 const signatures=new Set();
 for(const state of states){
  const p={speed:0,grounded:true,...state};
  const series=[];
  for(let i=0;i<180;i++){
   const t=i/8,a=authoredIdleAt(t,1234,p);
   assert.ok(Math.abs(a.breathe)<=.16&&Math.abs(a.glance)<=.073&&Math.abs(a.sway)<=.02);
   assert.ok(a.supportWeight>=0&&a.supportWeight<=.23);
   series.push(a);
   authoredIdleAt(t+10,723,p);
   assert.deepEqual(authoredIdleAt(t,1234,p),a);
  }
  signatures.add(JSON.stringify(series.map(a=>[a.breathe,a.glance,a.sway])));
 }
 assert.equal(signatures.size,6);
 assert.notDeepEqual(authoredIdleAt(3.5,2,{speed:0}),authoredIdleAt(3.5,3,{speed:0}));
});
test('HA8 authored gaze windows and breath are continuous, idle suppressed by action',()=>{
 const p={speed:0,grounded:true,precontact:'relaxed'};
 let prev=authoredIdleAt(0,128,p);
 let quiet=0,active=0;
 for(let i=1;i<=3000;i++){
  const a=authoredIdleAt(i/100,128,p);
  assert.ok(Math.abs(a.breathe-prev.breathe)<.006);
  assert.ok(Math.abs(a.glance-prev.glance)<.006);
  if(a.glance===0)quiet++;else active++;
  prev=a;
 }
 assert.ok(quiet>active&&active>0);
 for(const flags of [{aiming:true},{firing:true},{reloading:true},{down:true},
  {surrender:true},{interacting:true},{exclusiveAction:true},{speed:8},{turning:2}]){
  const v=authoredIdleAt(2,128,{...p,...flags});
  for(const k of ['breathe','glance','sway','weight','headDip','supportWeight'])assert.equal(v[k],0);
 }
 assert.equal(authoredIdleAt(3,128,{...p,grounded:false}).supportWeight,0);
});
test('HA8 real idle rig keeps recorded shoes and deterministic seek, with action parity',()=>{
 const a=createOperatorRig('ha8-pair','blue',true),b=createOperatorRig('ha8-pair','blue',true);
 try{
  let changes=0;
  const cache=new LabDistanceMotionCache('idle');
  for(const seconds of [.3,1.1,2.3,3.5,1.1]){
   const {motion:m,feet,state}=cache.sample(seconds);
   const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,
    velocity:0,seconds,stride:0,posture:'stand',injury:0,weapon:'carbine',
    reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,
    down:false,surrender:false,aiming:false,firing:false,turning:0,
    deterministic:true,replayFeet:feet,appearanceSeed:82,precontact:'relaxed',
    poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
   const before=JSON.stringify(feet);
   poseOperator(a,p,0);poseOperator(b,{...p,authoredIdlePreview:true},0);
   const x=captureAnimationQuality(a,seconds),y=captureAnimationQuality(b,seconds);
   assert.equal(y.slotCount,30);assert.equal(y.invalidSlots,0);
   for(const id of ['leg-0-shoe','leg-1-shoe'])
    assert.ok(x.slots[id].every((v,i)=>Math.abs(v-y.slots[id][i])<1e-6));
   assert.ok(y.unreachableLegs<=x.unreachableLegs);
   assert.ok(y.ankleGap<=x.ankleGap+.0001);
   if(compareAnimationFrames(x,y).maxVisibleRotationRadians>.001)changes++;
   poseOperator(b,{...p,authoredIdlePreview:true},-1);
   assert.equal(compareAnimationFrames(y,captureAnimationQuality(b,seconds)).frozenDrift,false);
   assert.equal(JSON.stringify(feet),before);
   const shot={...p,aiming:true,aimBlend:1,firing:true};
   poseOperator(a,shot,0);poseOperator(b,{...shot,authoredIdlePreview:true},0);
   assert.equal(compareAnimationFrames(captureAnimationQuality(a,seconds),
    captureAnimationQuality(b,seconds)).frozenDrift,false);
  }
  assert.ok(changes>0);
 }finally{a.dispose();b.dispose();}
});
