import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion,Euler,Group} from 'three';
import {legBodyInverse,legPointToLocal,recordedAnkleLocal,legHipLocal,LEG_MIN_REACH,LEG_MAX_REACH} from '../src/breach-leg-frame.ts';
import {LEG_ANKLE_HEIGHT,LEG_HIP_SIDE} from '../src/breach-leg-geometry.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,a+' != '+b);
const tuple=(a,b)=>a.forEach((v,i)=>near(v,b[i]));
test('C4 shared local contract preserves old pitch/yaw/roll calculation and calibrated hip X',()=>{
 const root=new Vector3(100,3.5,120),target={position:{x:104,y:115},height:1.7,worldYaw:0,phase:'swinging',contact:false};
 const world=new Vector3(target.position.x,LEG_ANKLE_HEIGHT+target.height,target.position.y);
 for(const angles of [[0,0,0],[.13,2.8,-.25],[-.2,-3.1,.18]]){
  const old=new Quaternion().setFromEuler(new Euler(...angles,'XYZ')).invert();
  const inverse=legBodyInverse(new Quaternion(),new Euler(),...angles);
  const expected=world.clone().sub(root).applyQuaternion(old);
  tuple(legPointToLocal(new Vector3(),world,root,inverse).toArray(),expected.toArray());
  tuple(recordedAnkleLocal(new Vector3(),target,root.x,root.y,root.z,inverse).toArray(),expected.toArray());
 }
 const hip=new Vector3(-.85,19,1.1);
 tuple(legHipLocal(new Vector3(),hip,-1,false).toArray(),[0,19,1.1-LEG_HIP_SIDE]);
 tuple(legHipLocal(new Vector3(),hip,1,true).toArray(),[-.85,19,1.1+LEG_HIP_SIDE]);
 assert.ok(LEG_MIN_REACH>0&&LEG_MAX_REACH>LEG_MIN_REACH);
});
test('C4 actual deterministic rig witness matches published leg origin and ankle, observer does not alter pose',()=>{
 const rig=createOperatorRig('c4-frame','blue',true);
 const group=new Group();group.add(rig.root);group.position.set(10,2,-4);
 const feet=[{position:{x:100,y:94},height:0,worldYaw:0,phase:'planted',contact:true},
  {position:{x:100,y:106},height:0,worldYaw:0,phase:'planted',contact:true}];
 const pose={x:100,z:100,heading:0,velocity:0,seconds:2,stride:0,posture:'stand',injury:0,weapon:'carbine',
  reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,firing:false,
  turning:0,deterministic:true,poseDiagnostics:false,pelvisYaw:0,replayFeet:feet};
 const sample=()=>{
  rig.root.updateMatrixWorld(true);
  return {hip:rig.hip.position.toArray(),root:rig.root.quaternion.toArray(),feet:rig.feet.map(f=>f.shoe.getWorldPosition(new Vector3()).toArray()),gaps:[...rig.legGap]};
 };
 try{
  rig.root.position.set(pose.x,0,pose.z);poseOperator(rig,pose,1/60);const before=sample();
  const legs=[],layers=[];
  rig.root.position.set(pose.x,0,pose.z);
  poseOperator(rig,{...pose,observeLegFrame:w=>legs.push(w),observePelvisRequest:w=>layers.push(w)},1/60);
  const after=sample();assert.deepEqual(after,before);
  assert.equal(legs.length,2);assert.equal(layers.length,8);
  assert.equal(layers.at(-1).stage,'published');
  tuple(layers.at(-1).hip,rig.hip.position.toArray());
  for(const w of legs){
   const f=rig.feet[w.foot];
   tuple(w.worldHip,f.upper.localToWorld(new Vector3(0,-.5,0)).toArray());
   tuple(w.worldAnkle,f.shoe.getWorldPosition(new Vector3()).toArray());
   near(w.requestedReach,new Vector3(...w.hip).distanceTo(new Vector3(...w.ankle)));
   near(w.residual,rig.legGap[w.foot]);assert.equal(w.owner,'ordinary');
  }
 }finally{rig.dispose();}
});

import {constrainFinalPelvis,createPelvisConstraintResult} from '../src/breach-pelvis-reach.ts';
test('C4 final bounded pelvis fits a previously unreachable ordinary supporting ankle without editing either anchor',()=>{
 const hip={x:0,y:22,z:0},ankles=[{x:10,y:1.45,z:-4.8},{x:1,y:1.45,z:4.8}];
 const before=structuredClone({hip,ankles}),out=createPelvisConstraintResult();
 const a=constrainFinalPelvis(hip,ankles,true,false,17.35,2.4,1.2,out);
 assert.equal(a.feasible,true);assert.ok(a.y<0&&a.y>=-2.4);
 assert.ok(Math.abs(a.z)<=1.2);assert.ok(a.tested<=45);
 assert.deepEqual({hip,ankles},before);
 const next=structuredClone(a);constrainFinalPelvis(hip,ankles,true,false,17.35,2.4,1.2,out);assert.deepEqual(out,next);
 const reachable=constrainFinalPelvis({x:0,y:20,z:0},ankles,true,false,17.35,2.4,1.2,out);
 assert.equal(reachable.tested,0);assert.equal(reachable.y,0);assert.equal(reachable.z,0);
});
test('C4 empty bounded reach envelope reports residual without deep dip or worsening either leg',()=>{
 const hip={x:0,y:21,z:0},ankles=[{x:23,y:1.45,z:-4.8},{x:0,y:1.45,z:4.8}];
 const out=constrainFinalPelvis(hip,ankles,true,true,17.35,2.4,1.2,createPelvisConstraintResult());
 assert.equal(out.feasible,false);assert.ok(out.supportResidual>0);
 assert.ok(out.y>=-2.4&&out.y<=0&&hip.y+out.y>=17.35);
 assert.ok(Math.hypot(23,hip.y+out.y-1.45,out.z)<=Math.hypot(23,hip.y-1.45)+1e-7);
});
test('C4 actual recorded rig uses one final constraint, preserves source ankle and repeat seek',()=>{
 const rig=createOperatorRig('c4-resolved','blue',true);
 const pose={x:100,z:100,heading:0,velocity:36,seconds:2,stride:0,posture:'stand',injury:0,weapon:'carbine',
 reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,firing:false,
 turning:0,deterministic:true,poseDiagnostics:false,pelvisYaw:0,hybridSupport:true,contactTimeline:'historical',
 replayFeet:[{position:{x:112,y:95.2},height:0,worldYaw:0,phase:'planted',contact:true},
 {position:{x:101,y:104.8},height:0,worldYaw:0,phase:'planted',contact:true}]};
 const before=structuredClone(pose.replayFeet);
 const sample=(p,expected)=>{
  const witnesses=[],legs=[];
  rig.root.position.set(p.x,0,p.z);
  poseOperator(rig,{...p,observePelvisConstraint:w=>witnesses.push(w),observeLegFrame:w=>legs.push(w)},1/60);
  assert.equal(witnesses.length,expected);assert.deepEqual(pose.replayFeet,before);
  if(expected){
   tuple(witnesses[0].resolved,rig.hip.position.toArray());
   near(witnesses[0].supportResidual,legs.filter(l=>l.contact).reduce((n,l)=>n+l.residual,0),1e-4);
   for(const l of legs)tuple(l.worldAnkle,[l.sourceAnchor[0],1.45,l.sourceAnchor[1]]);
  }
  return {witnesses,legs,hip:rig.hip.position.toArray()};
 };
 try{
  const initial=sample(pose,1);
  assert.deepEqual(sample({...pose,contactTimeline:'live'},1),initial);
  sample({...pose,contactTimeline:undefined},0);
  sample({...pose,seconds:2.5,aiming:true,aimBlend:1},0);
  sample({...pose,seconds:3,down:true,downProgress:1},0);
  sample({...pose,seconds:.5},1);
  assert.deepEqual(sample(pose,1),initial);
 }finally{rig.dispose();}
});

test('C4 deterministic final pelvis is sample-time driven at 30/60/120Hz, pause and seek',()=>{
 const feet=[{position:{x:100,y:94},height:0,worldYaw:0,phase:'planted',contact:true},
 {position:{x:109,y:106},height:0,worldYaw:0,phase:'planted',contact:true}];
 const original=structuredClone(feet);
 const run=hz=>{
  const rig=createOperatorRig('c4-cadence','blue',true),samples=[];
  const at=t=>{
   const p={x:100+6*t,z:100,heading:0,velocity:6,seconds:t,stride:6*t,posture:'stand',injury:0,weapon:'carbine',
    reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,
    aiming:false,firing:false,turning:0,deterministic:true,poseDiagnostics:false,pelvisYaw:0,hybridSupport:true,contactTimeline:'historical',replayFeet:feet};
   rig.root.position.set(p.x,0,p.z);poseOperator(rig,p,1/hz);
   rig.root.updateMatrixWorld(true);
   return {hip:rig.hip.position.toArray(),feet:rig.feet.map(f=>f.shoe.getWorldPosition(new Vector3()).toArray()),gaps:[...rig.legGap]};
  };
  try{
   for(let i=0;i<=hz;i++){const s=at(i/hz);if(i%(hz/2)===0)samples.push(s);}
   const paused=at(.5);assert.deepEqual(at(.5),paused);at(0);assert.deepEqual(at(.5),paused);
   assert.deepEqual(feet,original);assert.equal(rig.footsteps.initialized,false);
   return samples;
  }finally{rig.dispose();}
 };
 const baseline=run(60);
 for(const hz of [30,120]){
  const actual=run(hz);
  for(let i=0;i<baseline.length;i++){
   tuple(actual[i].hip,baseline[i].hip);
   tuple(actual[i].gaps,baseline[i].gaps);
   for(let j=0;j<2;j++)tuple(actual[i].feet[j],baseline[i].feet[j]);
  }
 }
});
test('C4 bounded final constraint explicitly leaves invalid recorded source and action-owned poses to their existing owners',()=>{
 const rig=createOperatorRig('c4-owners','blue',true);
 const feet=[{position:{x:112,y:95.2},height:0,worldYaw:0,phase:'planted',contact:true},
 {position:{x:101,y:104.8},height:0,worldYaw:0,phase:'planted',contact:true}];
 const base={x:100,z:100,heading:0,velocity:24,seconds:2,stride:2,posture:'stand',injury:0,weapon:'carbine',
 reload:0,reloadDuration:1.8,lastDoorAt:-100,lastThrowAt:-100,down:false,surrender:false,aiming:false,firing:false,
 turning:0,deterministic:true,poseDiagnostics:false,pelvisYaw:0,hybridSupport:true,contactTimeline:'historical',replayFeet:feet};
 const cases=[
  {label:'standalone/Lab film',contactTimeline:undefined},
  {label:'reload',reload:1},{label:'kick',lastDoorAt:1.7,doorMethod:'kick',kickFoot:1},
  {label:'traversal',traversalProgress:.5},{label:'surrender',surrender:true,downProgress:1},
  {label:'fire',firing:true},{label:'seat',labSeat:{height:12,backward:2,weight:1},velocity:0},
  {label:'restraint',restrained:true},{label:'invalid source',replayFeet:[{...feet[0],position:{x:180,y:100}},feet[1]]}
 ];
 try{
  for(const {label,...pose} of cases){
   const w=[];const sample={...base,...pose,observePelvisConstraint:e=>w.push(e)};
   const before=structuredClone(sample.replayFeet);
   rig.root.position.set(base.x,0,base.z);poseOperator(rig,sample,1/60);
   assert.equal(w.length,0,label+' was incorrectly claimed by ordinary pelvis constraint');
   assert.deepEqual(sample.replayFeet,before);
   assert.ok(rig.legGap.every(Number.isFinite),label+' invalid anatomy');
  }
 }finally{rig.dispose();}
});

import {sampleStagedLegAnkles} from '../src/breach-leg-frame.ts';
import {canonicalRootOrientation} from '../src/operator-axis-convention.ts';
test('C4 staged ankle conversion handles pitch, roll, nonuniform scale and adapter offset in tactical parent coordinates',()=>{
 const parent=new Group(),root=new Group(),adapter=new Group();
 parent.add(root);root.add(adapter);
 parent.position.set(10,-4,3);parent.rotation.y=.4;parent.scale.set(1.1,1.1,1.1);
 root.position.set(100,2,120);
 root.quaternion.copy(canonicalRootOrientation(.15,-.7,-.1));
 adapter.rotation.y=Math.PI/2;
 const inverse=legBodyInverse(new Quaternion(),new Euler(),.15,-.7,-.1);
 const targets=[{position:{x:106,y:114},height:.3,worldYaw:0,phase:'planted',contact:true},
  {position:{x:97,y:127},height:2.1,worldYaw:0,phase:'swinging',contact:false}];
 const out=[new Vector3(),new Vector3()];
 for(const scaled of [false,true]){
  if(scaled){root.scale.set(1.2,.9,1.1);adapter.scale.set(.9,1.3,1);adapter.position.set(.25,-.4,.2);}
  parent.updateMatrixWorld(true);
  sampleStagedLegAnkles(out,targets,root,adapter,inverse,new Quaternion(),new Quaternion());
  for(let i=0;i<2;i++){
   const p=parent.worldToLocal(adapter.localToWorld(out[i].clone()));
   tuple(p.toArray(),[targets[i].position.x,LEG_ANKLE_HEIGHT+targets[i].height,targets[i].position.y]);
  }
 }
});

import {resolvePoseLocomotionFrame} from '../src/breach-pose-locomotion-frame.ts';
test('C4 deterministic travel fallback never depends on render history; recorded direction wins',()=>{
 const p={x:100,z:100,heading:.6,velocity:36,down:false,posture:'stand',deterministic:true};
 const histories=[undefined,null,{x:99,z:100},{x:101,z:100},{x:100,z:100},{x:100,z:99}];
 const expected=resolvePoseLocomotionFrame(p,undefined);
 assert.equal(expected.direction,p.heading);
 for(const prior of histories){
  assert.deepEqual(resolvePoseLocomotionFrame(p,prior),expected);
  for(const yaw of [p.heading+Math.PI,p.heading-Math.PI/2]){
   const explicit={...p,travelYaw:yaw};
   assert.equal(resolvePoseLocomotionFrame(explicit,prior).direction,yaw);
   assert.equal(resolvePoseLocomotionFrame(explicit,prior).hipTarget,p.heading);
  }
 }
 assert.equal(resolvePoseLocomotionFrame({...p,deterministic:false},{x:101,z:100}).direction,Math.PI);
});
