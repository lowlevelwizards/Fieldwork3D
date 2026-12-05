import * as THREE from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {ShieldState} from './breach-shield-state.ts';
import {SHIELD_VISUAL_SIZE,createOperatorShield} from './operator-shield-visuals.ts';
import type {ShieldModel} from './equipment-shields.ts';
const models=new WeakMap<OperatorRig,Partial<Record<ShieldModel,THREE.Group>>>();
/** No per-frame mesh allocation, simulation writes or separate arm solver. */
export function presentOperatorShield(r:OperatorRig,state:ShieldState|undefined,held:boolean){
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
 if(held){
  if(mesh.parent!==r.chest)r.chest.add(mesh);
  const wrist=r.arms[0].hand.position;
  mesh.rotation.set(0,0,0);
  mesh.position.copy(wrist);
  // The model's authored grip, not the panel center, meets the solved palm.
  mesh.position.x+=SHIELD_VISUAL_SIZE[model].depth/2+1.8;
  mesh.position.y-=1;
 }else if(state.ground){
  if(mesh.parent!==r.root)r.root.add(mesh);
  r.root.updateWorldMatrix(true,false);
  mesh.position.copy(r.root.worldToLocal(new THREE.Vector3(state.ground.x,1,state.ground.y)));
  mesh.rotation.set(0,0,Math.PI/2);
 }
}
