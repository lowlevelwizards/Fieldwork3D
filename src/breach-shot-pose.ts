import {Euler,Quaternion,Vector3,type Object3D} from 'three';
import type {ShotEvent} from './breach-game.ts';
import type {WeaponFit} from './breach-weapon-pose.ts';

export type PrimaryShotPose=Readonly<{
 x:number;y:number;z:number;yaw:number;pitch:number;weight:number;
}>;

/** No new clock: use the same disclosed event and age as the muzzle flash.
 * Keep the ignition frame exact, then release back to normal recoil/carry. */
export function primaryShotPose(shot:ShotEvent,duration:number):PrimaryShotPose|undefined{
 const {start,age,shotYaw:yaw,muzzleHeight:y,rayPitch:pitch}=shot;
 if(shot.secondaryWeapon||yaw===undefined||pitch===undefined||y===undefined||
    ![start.x,start.y,age,yaw,y,pitch,duration].every(Number.isFinite)||
    Math.abs(pitch)>Math.PI/2||age<0||age>=duration)return undefined;
 const hold=Math.min(1/60,duration/2);
 const t=Math.max(0,(age-hold)/(duration-hold));
 return {x:start.x,y,z:start.y,yaw,pitch,weight:1-t*t*(3-2*t)};
}

/** Fit the actual visible gun to the existing game ray in chest space.
 * Reproject rigid contact points before arm IK, never by moving only a mesh. */
export function alignPrimaryShotFit(fit:WeaponFit,chest:Object3D,shot:PrimaryShotPose,
 muzzleX:number,muzzleY:number,maxShift=6):WeaponFit{
 const along=new Vector3(Math.cos(shot.yaw)*Math.cos(shot.pitch),
   Math.sin(shot.pitch),Math.sin(shot.yaw)*Math.cos(shot.pitch));
 const localDirection=along.applyQuaternion(chest.getWorldQuaternion(new Quaternion()).invert());
 const orientation=new Quaternion().setFromEuler(fit.rotation);
 const oldDirection=new Vector3(1,0,0).applyQuaternion(orientation);
 const correction=new Quaternion().setFromUnitVectors(oldDirection,localDirection);
 const blended=new Quaternion().slerp(correction,shot.weight);
 const rotation=blended.clone().multiply(orientation);
 const muzzle=new Vector3(muzzleX,muzzleY,0);
 const baselineMuzzle=muzzle.clone().applyQuaternion(orientation).add(fit.origin);
 const desiredMuzzle=chest.worldToLocal(new Vector3(shot.x,shot.y,shot.z));
 // If the operator has moved since the recorded shot, don't detach the
 // gun from their current workspace just to chase an old world position.
 const muzzleTarget=desiredMuzzle.sub(baselineMuzzle).clampLength(0,maxShift)
   .multiplyScalar(shot.weight).add(baselineMuzzle);
 const origin=muzzleTarget.sub(muzzle.applyQuaternion(rotation));
 const contact=(p:Vector3)=>p.clone().sub(fit.origin).applyQuaternion(blended).add(origin);
 return {...fit,origin,rotation:new Euler().setFromQuaternion(rotation,'XYZ'),
   stock:contact(fit.stock),primary:contact(fit.primary),support:contact(fit.support)};
}
