/** Package B4 — the only upper-body transform-output adapter.
 * Existing B1 action ownership, B3 IK math and V3/V4 pose choices remain
 * authoritative. This module owns neither contacts nor a render clock.
 * Arm meshes do not change until B2 commits all six staged slots together.
 */
import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {OperatorPoseScratch,OperatorArmPoseScratch}
 from './breach-operator-pose-scratch.ts';
import {alignSegmentComponents} from './breach-ik.ts';

const localZ=new THREE.Vector3(0,0,1);
const localX=new THREE.Vector3(1,0,0);
const localY=new THREE.Vector3(0,1,0);

/** Seed once from the rig for exact degenerate-alignment compatibility.
 * Subsequent frames reuse their own component transforms; commits never
 * copy from another actor, frame, or workbench.
 */
export function beginOperatorArmPose(r:OperatorRig,
 scratch:OperatorPoseScratch):OperatorArmPoseScratch{
 const output=scratch.armOutput;
 if(output.initialized)return output;
 for(let i=0;i<2;i++){
  const source=[r.arms[i].upper,r.arms[i].lower,r.arms[i].hand];
  for(let j=0;j<3;j++){
   const node=source[j],target=output.transforms[i*3+j];
   target.position.copy(node.position);
   target.quaternion.copy(node.quaternion);
   target.scale.copy(node.scale);
   target.visible=node.visible;
  }
  output.handEuler[i].copy(r.arms[i].hand.rotation);
 }
 output.initialized=true;
 return output;
}
/** One anatomically constrained pair of arm segments, using precisely the
 * B3 shared orientation math. No hidden second elbow/shoulder search.
 */
export function setOperatorArmSegments(scratch:OperatorPoseScratch,
 index:0|1,shoulder:THREE.Vector3,elbow:THREE.Vector3,
 wrist:THREE.Vector3,side:THREE.Vector3):void{
 const arm=scratch.armOutput.transforms,base=index*3;
 const upper=arm[base],lower=arm[base+1];
 alignSegmentComponents(upper.position,upper.quaternion,upper.scale,
  shoulder,elbow,side);
 alignSegmentComponents(lower.position,lower.quaternion,lower.scale,
  elbow,wrist,side);
}
/** The same hand placement and XYZ Euler order used by the historical rig.
 * The B1 decision still chooses which interaction owns the wrist.
 */
export function setOperatorHandPose(scratch:OperatorPoseScratch,
 index:0|1,wrist:THREE.Vector3,yaw:number):void{
 const hand=scratch.armOutput.transforms[index*3+2];
 hand.position.copy(wrist);
 const euler=scratch.armOutput.handEuler[index];
 euler.set(0,yaw,0);
 hand.quaternion.setFromEuler(euler);
}
/** AK rock-in must affect the same support palm that carries the magazine,
 * and must happen exactly once after its final IK wrist is selected.
 */
export function rotateOperatorSupportHand(scratch:OperatorPoseScratch,
 radians:number):void{
 if(!radians)return;
 const output=scratch.armOutput,hand=output.transforms[2];
 output.rockQuaternion.setFromAxisAngle(localZ,radians);
 hand.quaternion.multiply(output.rockQuaternion);
 output.handEuler[0].setFromQuaternion(hand.quaternion);
}
/** A3.10 palm rests ON the top-facing teammate shoulder rather than
 * presenting a sideways fist in the torso. The existing hand output is
 * rotated once, AFTER the same single arm IK solution has chosen its wrist.
 * This does not move the wrist, muzzle, stock or other operator.
 */
export function orientOperatorSupportPalmOnShoulder(
 scratch:OperatorPoseScratch,weight:number):void{
 const w=Math.max(0,Math.min(1,weight));
 if(!w)return;
 const output=scratch.armOutput,hand=output.transforms[2],q=output.rockQuaternion;
 hand.quaternion.multiply(q.setFromAxisAngle(localX,-.36*w));
 hand.quaternion.multiply(q.setFromAxisAngle(localZ,.24*w));
 output.handEuler[0].setFromQuaternion(hand.quaternion);
}
/** Lab-only sidearm palms: incline the trigger hand to the grip, and
 * rotate the support palm inward over its new forward hand-contact socket.
 * Does NOT alter any of the game's existing primary/secondary hand IK.
 */
export function orientLabPistolHand(scratch:OperatorPoseScratch,
 index:0|1,pitch:number,retention:boolean,weight=1):void{
 const output=scratch.armOutput;
 const hand=output.transforms[index*3+2];
 const q=output.rockQuaternion;
 const w=Math.max(0,Math.min(1,weight));
 const angle=(index===1?(.16+.34*pitch):
  (retention?.08:(.12+.30*pitch)))*w;
 hand.quaternion.multiply(q.setFromAxisAngle(localZ,angle));
 if(index===0)
  hand.quaternion.multiply(q.setFromAxisAngle(localY,
   (retention?-.15:-.27)*w));
 else hand.quaternion.multiply(q.setFromAxisAngle(localY,-.13*w));
 output.handEuler[index].setFromQuaternion(hand.quaternion);
}
export function operatorHandTransform(scratch:OperatorPoseScratch,
 index:0|1){
 return scratch.armOutput.transforms[index*3+2];
}
export function operatorHandEuler(scratch:OperatorPoseScratch,index:0|1){
 return scratch.armOutput.handEuler[index];
}
/** No per-frame return-value array: these six typed tuples belong to the
 * existing rig-local scratch and are consumed by the B2 direct publisher.
 */
export function finishOperatorArmPose(scratch:OperatorPoseScratch):
 OperatorArmPoseScratch['outputs']{
 const output=scratch.armOutput;
 if(!output.initialized)
  throw new Error('B4 upper-body pose committed without initialization');
 for(let i=0;i<output.transforms.length;i++){
  const t=output.transforms[i],v=output.outputs[i].values;
  v[0]=t.position.x;v[1]=t.position.y;v[2]=t.position.z;
  v[3]=t.quaternion.x;v[4]=t.quaternion.y;
  v[5]=t.quaternion.z;v[6]=t.quaternion.w;
  v[7]=t.scale.x;v[8]=t.scale.y;v[9]=t.scale.z;
  v[10]=t.visible?1:0;
 }
 return output.outputs;
}
