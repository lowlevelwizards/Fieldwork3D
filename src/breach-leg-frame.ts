/** One coordinate contract for existing leg reach requests and IK.
 * This first migration deliberately preserves the legacy world-unit mapping
 * and armed X-origin calibration; scale/socket changes require paired evidence. */
import type {Vector3,Quaternion,Euler,Object3D} from 'three';
import {LEG_HIP_SIDE,LEG_ANKLE_HEIGHT,legMaximumLength,LEG_UPPER_LENGTH,LEG_LOWER_LENGTH} from './breach-leg-geometry.ts';
import {LEG_LIMITS} from './breach-ik.ts';
import type {FootTarget} from './breach-footsteps.ts';
type Point3={x:number;y:number;z:number};
export function legBodyInverse(out:Quaternion,euler:Euler,pitch:number,yaw:number,roll:number):Quaternion{
 return out.setFromEuler(euler.set(pitch,yaw,roll,'XYZ')).invert();
}
export function legPointToLocal(out:Vector3,world:Point3,root:Point3,inverse:Quaternion):Vector3{
 return out.set(world.x-root.x,world.y-root.y,world.z-root.z).applyQuaternion(inverse);
}
export function recordedAnkleLocal(out:Vector3,target:FootTarget,x:number,y:number,z:number,inverse:Quaternion):Vector3{
 return out.set(target.position.x-x,LEG_ANKLE_HEIGHT+target.height-y,target.position.y-z).applyQuaternion(inverse);
}
/** Recorded contacts are expressed in the tactical root's parent-local
 * scene coordinates. The usual unit-scale legacy frame keeps its calibrated
 * exact arithmetic. A scaled/offset staged rig uses the actual inverse
 * root and adapter transforms, including nonuniform scale; never invert
 * an unrelated presentation parent (which may itself be transformed). */
export function sampleStagedLegAnkles(out:[Vector3,Vector3],targets:readonly [FootTarget,FootTarget],
 root:Object3D,adapter:Object3D,legacyInverse:Quaternion,rootInverse:Quaternion,adapterInverse:Quaternion):void{
 const scale=root.scale,as=adapter.scale,ap=adapter.position;
 if(scale.x===1&&scale.y===1&&scale.z===1&&as.x===1&&as.y===1&&as.z===1&&ap.x===0&&ap.y===0&&ap.z===0){
  for(const i of [0,1] as const)recordedAnkleLocal(out[i],targets[i],root.position.x,root.position.y,root.position.z,legacyInverse);
  return;
 }
 rootInverse.copy(root.quaternion).invert();adapterInverse.copy(adapter.quaternion).invert();
 for(const i of [0,1] as const){
  const f=targets[i];
  out[i].set(f.position.x,LEG_ANKLE_HEIGHT+f.height,f.position.y)
   .sub(root.position).applyQuaternion(rootInverse).divide(scale)
   .sub(ap).applyQuaternion(adapterInverse).divide(as);
 }
}
export function legHipLocal(out:Vector3,hip:Point3,sign:number,useVisibleX:boolean):Vector3{
 return out.set(useVisibleX?hip.x:0,hip.y,hip.z+sign*LEG_HIP_SIDE);
}
export const LEG_MAX_REACH=legMaximumLength();
export const LEG_MIN_REACH=Math.sqrt(LEG_UPPER_LENGTH**2+LEG_LOWER_LENGTH**2+
 2*LEG_UPPER_LENGTH*LEG_LOWER_LENGTH*Math.cos(LEG_LIMITS.maxBend));
export type LegFrameWitness={
 foot:0|1;time:number;owner:'ordinary'|'kick'|'patient'|'down'|'transport'|'workbench';
 phase:FootTarget['phase'];contact:boolean;sourceAnchor:[number,number];displayAnchor:[number,number];
 root:[number,number,number];rootScale:[number,number,number];legacyAngles:[number,number,number];
 visibleHip:[number,number,number];hip:[number,number,number];ankle:[number,number,number];
 worldHip:[number,number,number];worldAnkle:[number,number,number];
 requestedReach:number;minimum:number;maximum:number;residual:number;reached:boolean;
 anatomicalFrame?:{soleRollFraction:number|null;kneeTransported:boolean};
};

/** Requested pose after existing layer boundaries, not a second pose writer. */
export type PelvisConstraintWitness={time:number;request:[number,number,number];resolved:[number,number,number];
 supportResidual:number;swingResidual:number;feasible:boolean;tested:number};
export type PelvisRequestWitness={
 stage:'posture-base'|'support-composed'|'physical-root'|'workbench'|'posture-expression'|'lower-expression'|'pre-ik'|'published';
 time:number;hip:[number,number,number];chest:[number,number,number];root:[number,number,number];
};
