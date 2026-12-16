/** P6.3 — A render-only scratch context owned by one operator.
 * Limb results retain stable identities; the solver overwrites them after
 * a complete pose, never while another rig is using them.
 */
import * as THREE from 'three';
import type {LimbSolution} from './breach-ik.ts';
import {createPelvisConstraintResult,type PelvisConstraintResult} from './breach-pelvis-reach.ts';

const solution=():LimbSolution=>({
  joint:new THREE.Vector3(),
  effector:new THREE.Vector3(),
  bendPlane:new THREE.Vector3(),
  angle:0,requestedReach:0,reached:false
});
/** B3 — lower-body component results are staged without touching leg
 * scene nodes. Stable values/proxies are owned by the existing pose scratch
 * (one per rig), not by a second animation or contact-history cache.
 */
export type LegPoseValues=[
 number,number,number,number,number,number,number,
 number,number,number,number
];
export type LegPoseTransform={
 position:THREE.Vector3;quaternion:THREE.Quaternion;scale:THREE.Vector3;
 visible:boolean;
};
export type LegPoseOutputSlot={id:string;values:LegPoseValues};
export type OperatorLegPoseScratch={
 initialized:boolean;
 transforms:LegPoseTransform[];
 outputs:LegPoseOutputSlot[];
 shoeRotation:[THREE.Euler,THREE.Euler];
};
function createOperatorLegPoseScratch():OperatorLegPoseScratch{
 const transforms:LegPoseTransform[]=[],outputs:LegPoseOutputSlot[]=[];
 for(let i=0;i<2;i++)
  for(const name of ['upper','lower','shoe','ankle']){
   const visible=name!=='ankle';
   transforms.push({position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),
    scale:new THREE.Vector3(1,1,1),visible});
   outputs.push({id:'leg-'+i+'-'+name,
    values:[0,0,0,0,0,0,1,1,1,1,visible?1:0]});
  }
 return {initialized:false,transforms,outputs,
  shoeRotation:[new THREE.Euler(),new THREE.Euler()]};
}
/** B4 — upper-body direct output, parallel to B3's eight leg slots.
 * Stable component transforms preserve the previous quaternion in the
 * degenerate arm-alignment case. No parallel arm IK state or action clock.
 */
export type ArmPoseTransform=LegPoseTransform;
export type ArmPoseOutputSlot=LegPoseOutputSlot;
export type OperatorArmPoseScratch={
 initialized:boolean;
 transforms:ArmPoseTransform[];
 outputs:ArmPoseOutputSlot[];
 handEuler:[THREE.Euler,THREE.Euler];
 rockQuaternion:THREE.Quaternion;
};
function createOperatorArmPoseScratch():OperatorArmPoseScratch{
 const transforms:ArmPoseTransform[]=[],outputs:ArmPoseOutputSlot[]=[];
 for(let i=0;i<2;i++)
  for(const name of ['upper','lower','hand']){
   transforms.push({position:new THREE.Vector3(),
    quaternion:new THREE.Quaternion(),scale:new THREE.Vector3(1,1,1),
    visible:true});
   outputs.push({id:'arm-'+i+'-'+name,
    values:[0,0,0,0,0,0,1,1,1,1,1]});
  }
 return {initialized:false,transforms,outputs,
  handEuler:[new THREE.Euler(),new THREE.Euler()],
  rockQuaternion:new THREE.Quaternion()};
}
/** B5 — one rig-local output for two firearm transforms and nine
 * attachment/sling transforms. No new scene nodes or render clocks.
 * These use the same 11-value B2/B3/B4 format.
 */
export type EquipmentPoseTransform=LegPoseTransform;
export type EquipmentPoseOutputSlot=LegPoseOutputSlot;
export const EQUIPMENT_ATTACHMENT_INDEX={
 inserted:0,hand:1,detached:2,control:3,medical:4,pack:5,
 sling0:6,sling1:7,sling2:8
} as const;
export type OperatorEquipmentPoseScratch={
 initialized:boolean;
 weapons:[EquipmentPoseTransform,EquipmentPoseTransform];
 attachments:EquipmentPoseTransform[];
 slingTargets:EquipmentPoseTransform[];
 dropRest:THREE.Vector3;
 weaponOutputs:EquipmentPoseOutputSlot[];
 attachmentOutputs:EquipmentPoseOutputSlot[];
 weaponEuler:THREE.Euler;
 packEuler:THREE.Euler;
 magHandEuler:THREE.Euler;
 detachedEuler:THREE.Euler;
 rotationZ:THREE.Quaternion;
 dropWorldMatrix:THREE.Matrix4;
 chestWorldInverse:THREE.Matrix4;
 slingRear:THREE.Vector3;
 slingFront:THREE.Vector3;
 slingPoints:[THREE.Vector3,THREE.Vector3];
};
function createOperatorEquipmentPoseScratch():OperatorEquipmentPoseScratch{
 const make=():EquipmentPoseTransform=>({
  position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),
  scale:new THREE.Vector3(1,1,1),visible:true});
 const weaponIds=['held-weapon','dropped-weapon'];
 const attachmentIds=['inserted-magazine','hand-magazine',
  'detached-magazine','reload-control','medical-item','backpack',
  'sling-0','sling-1','sling-2'];
 const output=(id:string):EquipmentPoseOutputSlot=>({
  id,values:[0,0,0,0,0,0,1,1,1,1,1]});
 const attachments=attachmentIds.map(()=>make());
 return {initialized:false,weapons:[make(),make()],
  attachments,slingTargets:attachments.slice(6),dropRest:new THREE.Vector3(),
  weaponOutputs:weaponIds.map(output),
  attachmentOutputs:attachmentIds.map(output),
  weaponEuler:new THREE.Euler(),packEuler:new THREE.Euler(),
  magHandEuler:new THREE.Euler(),detachedEuler:new THREE.Euler(),
  rotationZ:new THREE.Quaternion(),
  dropWorldMatrix:new THREE.Matrix4(),
  chestWorldInverse:new THREE.Matrix4(),
  slingRear:new THREE.Vector3(),slingFront:new THREE.Vector3(),
  slingPoints:[new THREE.Vector3(),new THREE.Vector3()]};
}
/** B6 — the canonical, non-rendered transform hierarchy for one rig.
 * Parent/world-space solvers operate on these five nodes, not on visible
 * meshes that are only published by the final B2 frame commit.
 * No geometry, scene attachment, separate pose clock or render traversal.
 */
export type OperatorFramePoseScratch={
 initialized:boolean;
 root:THREE.Object3D;
 legacyFrame:THREE.Object3D;
 hip:THREE.Object3D;
 chest:THREE.Object3D;
 head:THREE.Object3D;
 rigView:object|null;
 frameOutputs:LegPoseOutputSlot[];
 bodyOutputs:LegPoseOutputSlot[];
};
function createOperatorFramePoseScratch():OperatorFramePoseScratch{
 const root=new THREE.Object3D(),legacyFrame=new THREE.Object3D();
 const hip=new THREE.Object3D(),chest=new THREE.Object3D();
 const head=new THREE.Object3D();
 root.add(legacyFrame);
 legacyFrame.add(hip,chest);
 chest.add(head);
 const output=(id:string):LegPoseOutputSlot=>({
  id,values:[0,0,0,0,0,0,1,1,1,1,1]});
 return {initialized:false,root,legacyFrame,hip,chest,head,
  rigView:null,
  frameOutputs:['root','legacy-frame'].map(output),
  bodyOutputs:['pelvis','chest','head'].map(output)};
}
export type OperatorPoseScratch={
  legOutput:OperatorLegPoseScratch;
  armOutput:OperatorArmPoseScratch;
  equipmentOutput:OperatorEquipmentPoseScratch;
  frameOutput:OperatorFramePoseScratch;
  bodyEuler:THREE.Euler;
  bodyInverse:THREE.Quaternion;
  legRootInverse:THREE.Quaternion;
  legAdapterInverse:THREE.Quaternion;
  finalPelvis:PelvisConstraintResult;
  pelvisRequest:THREE.Vector3;
  /** B8: same-frame V3 torso assist, reused per rig. */
  v3LeanOffset:THREE.Vector3;
  v3LeanRotation:THREE.Quaternion;
  /** B8: reused XYZ quaternion interpolation for Lab hip and chest. */
  poseBlendFrom:THREE.Quaternion;
  poseBlendTo:THREE.Quaternion;
  legs:[LimbSolution,LimbSolution];
  arms:[LimbSolution,LimbSolution];
  armRetry:[LimbSolution,LimbSolution];
  armFallback:[LimbSolution,LimbSolution];
  hips:[THREE.Vector3,THREE.Vector3];
  targets:[THREE.Vector3,THREE.Vector3];
  relative:[THREE.Vector3,THREE.Vector3];
  legPoles:[THREE.Vector3,THREE.Vector3];
  sides:[THREE.Vector3,THREE.Vector3];
  rootPoint:THREE.Vector3;
  kickContact:THREE.Vector3;
  held:THREE.Vector3;origin:THREE.Vector3;
  orientation:THREE.Quaternion;inverse:THREE.Quaternion;
  flat:THREE.Quaternion;vertical:THREE.Vector3;
  slingDelta:THREE.Vector3;
};
export function createOperatorPoseScratch():OperatorPoseScratch{
  return {
    legOutput:createOperatorLegPoseScratch(),
    armOutput:createOperatorArmPoseScratch(),
    equipmentOutput:createOperatorEquipmentPoseScratch(),
    frameOutput:createOperatorFramePoseScratch(),
    bodyEuler:new THREE.Euler(),bodyInverse:new THREE.Quaternion(),
    legRootInverse:new THREE.Quaternion(),legAdapterInverse:new THREE.Quaternion(),
    finalPelvis:createPelvisConstraintResult(),pelvisRequest:new THREE.Vector3(),
    v3LeanOffset:new THREE.Vector3(),
    v3LeanRotation:new THREE.Quaternion(),
    poseBlendFrom:new THREE.Quaternion(),
    poseBlendTo:new THREE.Quaternion(),
    legs:[solution(),solution()],
    arms:[solution(),solution()],
    armRetry:[solution(),solution()],
    armFallback:[solution(),solution()],
    hips:[new THREE.Vector3(),new THREE.Vector3()],
    targets:[new THREE.Vector3(),new THREE.Vector3()],
    relative:[new THREE.Vector3(),new THREE.Vector3()],
    legPoles:[new THREE.Vector3(4.5,0,-1.1),
      new THREE.Vector3(4.5,0,1.1)],
    sides:[new THREE.Vector3(0,0,-1),new THREE.Vector3(0,0,1)],
    rootPoint:new THREE.Vector3(),
    kickContact:new THREE.Vector3(),
    held:new THREE.Vector3(),origin:new THREE.Vector3(),
    orientation:new THREE.Quaternion(),inverse:new THREE.Quaternion(),
    flat:new THREE.Quaternion(),vertical:new THREE.Vector3(0,1,0),
    slingDelta:new THREE.Vector3()
  };
}
