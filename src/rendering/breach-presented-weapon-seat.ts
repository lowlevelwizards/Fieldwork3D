/** Presentation-only socket query. Recorded shots and game knowledge never
 * consume mesh transforms or renderer time. */
import {Vector3,type Object3D} from 'three';
export function presentedWeaponSeat(weapon:Object3D,socket:{x:number;y:number;z:number}){
 const point=weapon.localToWorld(new Vector3(socket.x,socket.y,socket.z));
 const axis=new Vector3(1,0,0).transformDirection(weapon.matrixWorld);
 return {x:point.x,y:point.y,z:point.z,yaw:Math.atan2(axis.z,axis.x),
  pitch:Math.atan2(axis.y,Math.hypot(axis.x,axis.z))};
}
