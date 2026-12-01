/** HA23: rigid torso rotates around its lower contact with the pelvis.
 * Preserve the existing rig hierarchy and bone lengths; no new scene nodes.
 * Legacy +X forward, Y up. The lower torso is six units below its origin.
 * The shared waist point remains at the actual pelvis center. */
import * as THREE from 'three';
export const WAIST_TO_CHEST=5.8;
export function attachChestAtWaist(hip:THREE.Object3D,chest:THREE.Object3D){
 chest.position.set(0,WAIST_TO_CHEST,0).applyEuler(chest.rotation).add(hip.position);
}
/** An authored reach supplies an angle, not a second body translation. */
export function doorLeanAngle(forward:number,weight:number){
 return -Math.atan2(Math.min(2.4,Math.max(0,forward-13)),WAIST_TO_CHEST)*Math.max(0,Math.min(1,weight));
}
/** Exact parent-frame world contact conversion, including pitch/roll and
 * waist-induced arc. Root motor and world handle remain unchanged. */
export function doorContactInChest(world:THREE.Vector3,root:THREE.Vector3,legacyRotation:THREE.Euler,chest:THREE.Object3D){
 return world.sub(root).applyQuaternion(new THREE.Quaternion().setFromEuler(legacyRotation).invert())
  .sub(chest.position).applyQuaternion(chest.quaternion.clone().invert());
}
