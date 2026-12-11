/** Cosmetic region marks: no new hitbox/raycast, only existing posed garment
 * receivers. Unknown sides/unsupported artwork fail closed. The actual mark
 * is submitted by the existing shared impact batch, not a new actor mesh. */
import * as THREE from 'three';
import type {OperatorRig} from '../breach-operator-rig.ts';
import type {ImpactMark} from '../breach-game.ts';
import type {SurfaceMarkPose} from '../breach-impact-surface.ts';
const visibleWithin=(mesh:THREE.Object3D,root:THREE.Object3D)=>{
 for(let n:THREE.Object3D|null=mesh;n;n=n.parent){if(!n.visible)return false;if(n===root)return true;}return false;
};
type Receiver={mesh:THREE.Mesh;face:number;axis:'x'|'z'};
type RigCache={appearance:unknown;receivers:Map<string,Receiver|null>};
export class ActorMarkPoseResolver{
 private readonly cache=new WeakMap<OperatorRig,RigCache>();
 private readonly point=new THREE.Vector3();
 private readonly normal=new THREE.Vector3();
 private readonly size=new THREE.Vector3();
 private readonly normalMatrix=new THREE.Matrix3();
 private readonly inverse=new THREE.Matrix4();
 private readonly local=new THREE.Vector3();
 private bounds(mesh:THREE.Mesh){if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();return mesh.geometry.boundingBox;}
 private select(rig:OperatorRig,mark:ImpactMark):Receiver|null{
  const face=mark.actorMarkFace==='front'?1:mark.actorMarkFace==='back'?-1:0;
  if(!face)return null;
  if(mark.actorMarkRegion==='arm'||mark.actorMarkRegion==='leg'){
   if(mark.actorMarkSide!=='left'&&mark.actorMarkSide!=='right'||mark.actorMarkArmor)return null;
   const index=mark.actorMarkSide==='left'?0:1;
   const mesh=mark.actorMarkRegion==='arm'?rig.arms[index].upper:rig.feet[index].upper;
   return visibleWithin(mesh,rig.root)?{mesh,face,axis:'x'}:null;
  }
  if(mark.actorMarkRegion!=='torso')return null;
  // Only box receivers whose geometry is an actual visible shell. Do not
  // infer a flat receiving surface from an arbitrary merged gear mesh.
  const candidates:THREE.Mesh[]=[];
  if(mark.actorMarkArmor){
   for(const mesh of rig.armorPanels)if(visibleWithin(mesh,rig.root))candidates.push(mesh);
   for(const group of Object.values(rig.visualKit.wardrobeGear.armor)){
    if(!visibleWithin(group,rig.root))continue;
    group.traverse(node=>{if(node instanceof THREE.Mesh&&node.geometry instanceof THREE.BoxGeometry&&visibleWithin(node,rig.root))candidates.push(node);});
   }
  }else rig.chest.traverse(node=>{
   if(node instanceof THREE.Mesh&&node.userData.armorContactShell&&visibleWithin(node,rig.root))candidates.push(node);
  });
  rig.chest.updateWorldMatrix(true,false);this.inverse.copy(rig.chest.matrixWorld).invert();
  let best:THREE.Mesh|null=null,depth=-Infinity;
  for(const mesh of candidates){
   const b=this.bounds(mesh);if(!b||b.isEmpty())continue;
   mesh.updateWorldMatrix(true,false);
   b.getCenter(this.local);this.local.x=face>0?b.max.x:b.min.x;
   this.local.applyMatrix4(mesh.matrixWorld).applyMatrix4(this.inverse);
   // Broad chest panel, rather than collar, strap or extremity.
   if(Math.abs(this.local.z)>4||Math.abs(this.local.y)>5)continue;
   if(b.max.y-b.min.y<2||b.max.z-b.min.z<2)continue;
   const d=this.local.x*face;if(d>depth){best=mesh;depth=d;}
  }
  return best?{mesh:best,face,axis:'x'}:null;
 }
 resolve(rig:OperatorRig,mark:ImpactMark):SurfaceMarkPose|null{
  if(!mark.actorMarkId||!rig.root.visible)return null;
  const appearance=rig.root.userData.fieldworkLightingAppearanceKey;
  let cached=this.cache.get(rig);
  if(!cached||cached.appearance!==appearance){cached={appearance,receivers:new Map()};this.cache.set(rig,cached);}
  const key=[mark.actorMarkRegion,mark.actorMarkSide,mark.actorMarkFace,!!mark.actorMarkArmor].join('/');
  if(!cached.receivers.has(key))cached.receivers.set(key,this.select(rig,mark));
  const selected=cached.receivers.get(key);if(!selected||!visibleWithin(selected.mesh,rig.root))return null;
  const {mesh,face,axis}=selected,b=this.bounds(mesh);if(!b||b.isEmpty())return null;
  mesh.updateWorldMatrix(true,false);
  b.getCenter(this.point);this.point[axis]=face>0?b.max[axis]:b.min[axis];
  this.point.applyMatrix4(mesh.matrixWorld);
  this.normal.set(axis==='x'?face:0,0,axis==='z'?face:0).applyNormalMatrix(this.normalMatrix.getNormalMatrix(mesh.matrixWorld));
  this.point.addScaledVector(this.normal,.13);
  b.getSize(this.size);
  const e=mesh.matrixWorld.elements;
  const worldHeight=this.size.y*Math.hypot(e[4],e[5],e[6]);
  const worldWidth=this.size.z*Math.hypot(e[8],e[9],e[10]);
  const radius=Math.min(mark.impactArt==='shotgun'?3.0:1.85,worldHeight*.36,worldWidth*.38);
  if(radius<.5||!Number.isFinite(radius))return null;
  return {x:this.point.x,y:this.point.y,z:this.point.z,nx:this.normal.x,ny:this.normal.y,nz:this.normal.z,radius};
 }
}
