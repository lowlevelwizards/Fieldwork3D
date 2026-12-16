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
