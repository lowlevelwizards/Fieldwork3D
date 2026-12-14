/** C1: compact game prop follows the final committed wrist. One lazy mesh
 * group per rig; it owns no simulation or extra light source. */
import * as THREE from 'three';
import type {OperatorRig} from '../breach-operator-rig.ts';
const models=new WeakMap<OperatorRig,THREE.Group>();
export function presentHandheldFlashlight(r:OperatorRig,held:boolean):void{
 let model=models.get(r);
 if(!model&&!held)return;
 if(!model){
  model=new THREE.Group();model.name='fieldwork-handheld-flashlight';
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,4.8,8),r.weaponDark);
  barrel.rotation.z=Math.PI/2;model.add(barrel);
  const bezel=new THREE.Mesh(new THREE.CylinderGeometry(1.04,1.04,.85,8),r.weaponSteel);
  bezel.rotation.z=Math.PI/2;bezel.position.x=2.55;model.add(bezel);
  const lens=new THREE.Mesh(new THREE.CylinderGeometry(.77,.77,.18,8),r.weaponSteel);
  lens.rotation.z=Math.PI/2;lens.position.x=3.08;model.add(lens);
  r.arms[0].hand.add(model);model.position.set(0,-1.65,0);model.scale.setScalar(2);
  models.set(r,model);
 }
 model.visible=held;
}
