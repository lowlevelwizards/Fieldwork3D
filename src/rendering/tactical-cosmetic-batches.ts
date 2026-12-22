/** Tactical-only batching of already resolved clothing and gear.
 * Authoring meshes remain the authority for fit, pose, disclosure, replay
 * and lighting bake. Borrow their visibility only during the render pass.
 */
import * as THREE from 'three';
import type {OperatorRig} from '../breach-operator-rig.ts';
import {mergeRigidVisualGeometry} from '../operator-visual-mesh-merge.ts';

type Batch={mesh:THREE.Mesh;sources:THREE.Mesh[]};
type Cached={signature:string;batches:Batch[]};
const identity=new THREE.Matrix4();
const localTransform=(node:THREE.Object3D)=>
 node.matrixAutoUpdate?new THREE.Matrix4().compose(node.position,node.quaternion,node.scale):node.matrix;
function localKey(node:THREE.Object3D):string{
 return node.matrixAutoUpdate?
  [node.id,...node.position.toArray(),...node.quaternion.toArray(),...node.scale.toArray()].join(','):
  [node.id,...node.matrix.elements].join(',');
}
function disclosed(owner:THREE.Object3D):boolean{
 for(let n:THREE.Object3D|null=owner;n;n=n.parent)if(!n.visible)return false;
 return true;
}
/** Only existing authored cosmetic owners; never actor or limb roots,
 * carried/held objects, action sockets, weapons, or hidden alternatives. */
export function tacticalCosmeticOwners(rig:OperatorRig):THREE.Group[]{
 const v=rig.visualKit;
 const groups=[
  ...Object.values(v.fieldBlouses).map(x=>x.torso),
  ...Object.values(v.newUpper.cuts).map(x=>x.torso),
  ...Object.values(v.casualShirts.cuts).map(x=>x.torso),
  ...Object.values(v.wardrobeGear.armor),...Object.values(v.wardrobeGear.rig),
  ...Object.values(v.wardrobeGear.belt),...Object.values(v.wardrobeGear.waistRig),
  v.packPreview.active?.root,v.packPreview.harness
 ];
 return groups.filter((g):g is THREE.Group=>!!g&&disclosed(g));
}
function eligible(node:THREE.Object3D):node is THREE.Mesh{
 if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh||
    node instanceof THREE.SkinnedMesh||node.children.length||
    !node.geometry.getAttribute('position')?.count||
    node.geometry.drawRange.start!==0||node.geometry.drawRange.count!==Infinity||
    Object.keys(node.geometry.morphAttributes).length||
    node.customDepthMaterial||node.customDistanceMaterial||
    node.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||
    node.onAfterRender!==THREE.Object3D.prototype.onAfterRender||
    node.onBeforeShadow!==THREE.Object3D.prototype.onBeforeShadow||
    node.onAfterShadow!==THREE.Object3D.prototype.onAfterShadow||
    node.userData.fieldworkFloorSupport||
    node.userData.fieldworkWeaponPresentation||
    Array.isArray(node.material))return false;
 const m=node.material;
 // Do not transform hard-surface rim coordinates between local frames.
 // Fabric/matte shading, piece gradients and AO are already vertex data.
 return (m instanceof THREE.MeshStandardMaterial||m instanceof THREE.MeshToonMaterial)&&
  !m.transparent&&m.opacity===1&&m.depthTest&&m.depthWrite&&
  m.alphaTest===0&&!m.alphaHash&&!m.alphaMap&&
  m.blending===THREE.NormalBlending&&!m.userData.fieldworkRimUniform;
}
function geometryState(mesh:THREE.Mesh):string{
 const g=mesh.geometry;
 return [g.id,g.index?.id??0,g.index?.version??0,...Object.keys(g.attributes).sort().map(k=>{
  const a=g.getAttribute(k);
  return [k,a instanceof THREE.InterleavedBufferAttribute?a.data.uuid:a.id,
   a instanceof THREE.InterleavedBufferAttribute?a.data.version:a.version].join(':');
 })].join('/');
}
function submissionKey(mesh:THREE.Mesh):string{
 return [(mesh.material as THREE.Material).uuid,mesh.castShadow,mesh.receiveShadow,
  mesh.renderOrder,mesh.layers.mask,mesh.frustumCulled,
  Object.keys(mesh.geometry.attributes).sort().map(k=>{
   const a=mesh.geometry.getAttribute(k);
   return [k,a.itemSize,a.normalized,a.array.constructor.name].join(':');
  }).join(',')].join('/');
}
function ownerTransform(mesh:THREE.Mesh,owner:THREE.Group):THREE.Matrix4{
 const result=identity.clone();
 for(let n:THREE.Object3D|null=mesh;n&&n!==owner;n=n.parent)
  result.premultiply(localTransform(n));
 return result;
}
export class TacticalCosmeticBatches{
 private readonly cache=new Map<THREE.Group,Cached>();
 private retire(owner:THREE.Group):void{
  const existing=this.cache.get(owner);
  if(existing)for(const batch of existing.batches)batch.mesh.geometry.dispose();
  this.cache.delete(owner);
 }
 clear():void{for(const owner of this.cache.keys())this.retire(owner);}
 private prepare(owner:THREE.Group):Batch[]{
  // Cheap state fingerprint: inspect only the chosen cosmetic subtree.
  // Relative local transforms, not the animated root/chest/hip pose, decide
  // invalidation. A new visible pouch, geometry edit or shadow LOD cannot
  // leave an obsolete compiled image in this cache.
  const parts:THREE.Mesh[]=[];
  const keys:string[]=[];
  const visit=(node:THREE.Object3D)=>{
   if(!node.visible||node.userData.fieldworkWeaponPresentation===true)return;
   if(node!==owner)keys.push(localKey(node));
   if(eligible(node)){
    parts.push(node);keys.push(submissionKey(node),geometryState(node));
   }
   for(const child of node.children)visit(child);
  };
  visit(owner);
  const signature=keys.join('|'),prior=this.cache.get(owner);
  if(prior?.signature===signature)return prior.batches;
  this.retire(owner);
  const buckets=new Map<string,THREE.Mesh[]>();
  for(const part of parts){
   const key=submissionKey(part);
   const group=buckets.get(key)??[];group.push(part);buckets.set(key,group);
  }
  const batches:Batch[]=[];
  for(const sources of buckets.values()){
   if(sources.length<2)continue;
   const transforms=sources.map(s=>ownerTransform(s,owner));
   if(transforms.some(m=>m.determinant()<=0))continue;
   const geometry=mergeRigidVisualGeometry(sources,transforms);
   if(!geometry)continue;
   const first=sources[0],mesh=new THREE.Mesh(geometry,first.material);
   mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;
   mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;
   mesh.frustumCulled=first.frustumCulled;
   mesh.name='tactical-cosmetic-batch';
   batches.push({mesh,sources});
  }
  this.cache.set(owner,{signature,batches});return batches;
 }
 withBatches<T>(owners:readonly THREE.Group[],submit:()=>T):T{
  const active=new Set(owners),attached:Batch[]=[];
  // Retire previous kit variants and actors no longer disclosed.
  for(const owner of this.cache.keys())if(!active.has(owner))this.retire(owner);
  try{
   for(const owner of active){
    if(!disclosed(owner))continue;
    for(const batch of this.prepare(owner)){
     for(const source of batch.sources)source.visible=false;
     owner.add(batch.mesh);attached.push(batch);
    }
   }
   return submit();
  }finally{
   for(const batch of attached){
    batch.mesh.removeFromParent();
    for(const source of batch.sources)source.visible=true;
   }
  }
 }
}
