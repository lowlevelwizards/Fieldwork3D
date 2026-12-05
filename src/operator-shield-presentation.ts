import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import {shieldImpactAccent,type ShieldState} from './breach-shield-state.ts';
import {SHIELD_PROFILES} from './equipment-shields.ts';
import {createOperatorShield} from './operator-shield-visuals.ts';
import type {ShieldModel} from './equipment-shields.ts';
const models=new WeakMap<OperatorRig,Partial<Record<ShieldModel,THREE.Group>>>();
const gripOffset=new THREE.Vector3();
/** No per-frame mesh allocation, simulation writes or separate arm solver. */
export function presentOperatorShield(r:OperatorRig,state:ShieldState|undefined,held:boolean,seconds=0){
 let cache=models.get(r);
 if(cache)for(const mesh of Object.values(cache))mesh.visible=false;
 if(!state||(!held&&!state.ground))return;
 if(!cache){cache={};models.set(r,cache);}
 const model=state.issue.model;
 let mesh=cache[model];
 if(!mesh){
  mesh=createOperatorShield(model,r.weaponDark,r.weaponSteel,r.weaponLensMaterial);
  cache[model]=mesh;r.chest.add(mesh);
 }
 mesh.visible=true;
 const wear=1-state.issue.condition/SHIELD_PROFILES[model].integrity;
 for(let i=0;i<3;i++){const mark=mesh.getObjectByName('condition-mark-'+i);if(mark)mark.visible=wear>(i/3);}

 if(held){
  if(mesh.parent!==r.chest)r.chest.add(mesh);
  const wrist=r.arms[0].hand.position;
  mesh.rotation.set(0,0,-shieldImpactAccent(state,seconds)*.08);
  // Rotate the exact authored grip around the finished palm, not around the panel center.
  mesh.position.copy(wrist).sub(gripOffset.fromArray(mesh.userData.supportGrip as number[]).applyQuaternion(mesh.quaternion));
 }else if(state.ground){
  if(mesh.parent!==r.root)r.root.add(mesh);
  r.root.updateWorldMatrix(true,false);
  mesh.position.copy(r.root.worldToLocal(new THREE.Vector3(state.ground.x,1,state.ground.y)));
  mesh.rotation.set(0,0,Math.PI/2);
 }
}
