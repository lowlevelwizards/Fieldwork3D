/** Pure, rigid firearm/hand transition between coupled carry and handling.
 * Never blend hands in world space away from their weapon. Reconstruct
 * stock and both palm contacts through local weapon coordinates.
 * Callers supply a recorded/explicit transition phase in replay.
 */
import * as THREE from 'three';
import type {WeaponFit} from './breach-weapon-pose.ts';
import {smoothPosePhase} from './breach-animation-easing.ts';
export const lowReadyBlendPhase=smoothPosePhase;
export function interpolateWeaponCarry(
 from:WeaponFit,to:WeaponFit,progress:number,outboard=false,linear=false):WeaponFit{
 const t=linear?Math.max(0,Math.min(1,progress)):lowReadyBlendPhase(progress);
 if(t<=0)return from;
 if(t>=1)return to;
 const qa=new THREE.Quaternion().setFromEuler(from.rotation);
 const qb=new THREE.Quaternion().setFromEuler(to.rotation);
 const q=qa.clone().slerp(qb,t);
 const origin=from.origin.clone().lerp(to.origin,t);
 const inverseA=qa.clone().invert(),inverseB=qb.clone().invert();
 if(outboard){
  // Interpolate around a moving rear pivot instead of swinging that
  // end through the torso during a rotation of the root.
  const stock=from.stock.clone().lerp(to.stock,t);
  if(from.handling!=='short'&&to.handling==='short')
   stock.z=from.stock.z+(to.stock.z-from.stock.z)*lowReadyBlendPhase(t*2);
  else if(from.handling==='short'&&to.handling!=='short')
   stock.z=from.stock.z+(to.stock.z-from.stock.z)*lowReadyBlendPhase(t*2-1);
  const localStock=from.stock.clone().sub(from.origin).applyQuaternion(inverseA)
   .lerp(to.stock.clone().sub(to.origin).applyQuaternion(inverseB),t);
  origin.copy(stock).sub(localStock.applyQuaternion(q));
 }
 const rotation=new THREE.Euler().setFromQuaternion(q,'XYZ');
 const contact=(key:'stock'|'primary'|'support')=>{
  const localA=from[key].clone().sub(from.origin).applyQuaternion(inverseA);
  const localB=to[key].clone().sub(to.origin).applyQuaternion(inverseB);
  return localA.lerp(localB,t).applyQuaternion(q).add(origin);
 };
 return {...to,origin,rotation,
  stock:contact('stock'),primary:contact('primary'),
  support:contact('support'),
  twoHanded:from.twoHanded&&to.twoHanded,
  primaryReachable:from.primaryReachable&&to.primaryReachable,
  stockError:from.stockError+(to.stockError-from.stockError)*t,
  contactError:from.contactError+(to.contactError-from.contactError)*t};
}
