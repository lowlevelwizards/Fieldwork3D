/** Final presentation correction. Project cached artwork support points
 * against nearby solid faces after carry blending, before both arm solves. */
import {Euler,Quaternion,Vector3,type Object3D} from 'three';
import {doorLeafSegment,type Segment,type Door} from './breach-core.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
import type {WeaponFit} from './breach-weapon-pose.ts';
import {coverHeight} from './breach-cover-height.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';

export type PoseSolids={world:SessionWorldGeometry;doors:readonly Door[]};
export function clearHeldFit(fit:WeaponFit,shape:readonly Vector3[],scale:number,
 solids:PoseSolids,x:number,z:number,pitch:number,yaw:number,roll:number,
 chest:Object3D,elevation:number):WeaponFit{
 if(!shape?.length)return fit;
 let body:Quaternion;
 const {dx,dz}=itemCorrection(shape,scale,solids,x,z,()=>{
  const root=new Quaternion().setFromEuler(new Euler(pitch,yaw,roll));
  body=root.clone().multiply(chest.quaternion);
  const base=fit.origin.clone().applyQuaternion(body).add(chest.position.clone().applyQuaternion(root));
  base.y+=elevation;
  return {base,rotation:body.clone().multiply(new Quaternion().setFromEuler(fit.rotation))};
 });
 if(!dx&&!dz)return fit;
 // Keep the accommodation within the arms' workspace even in invalid spawns.
 const delta=new Vector3(dx,0,dz).clampLength(0,9).applyQuaternion(body!.invert());
 return {...fit,origin:fit.origin.clone().add(delta),stock:fit.stock.clone().add(delta),
  primary:fit.primary.clone().add(delta),support:fit.support.clone().add(delta)};
}

export function itemCorrection(shape:readonly Vector3[],scale:number,solids:PoseSolids,
 x:number,z:number,transform:()=>{base:Vector3;rotation:Quaternion}){
 const p={x,y:z},reach=44;
 let dx=0,dz=0;
 // Construct the transform lazily. Empty rooms need no support projections.
 let base:Vector3,orientation:Quaternion,axis:Vector3,up:Vector3;
 function face(px:number,pz:number,width:number,height=Infinity){
  const gap=Math.hypot(px-x,pz-z);
  if(gap>reach||gap<.001)return;
  if(!base){
   const model=transform();
   base=model.base;
   orientation=model.rotation.invert();
   axis=new Vector3();
   up=new Vector3(0,1,0).applyQuaternion(orientation);up.x*=scale;
  }
  const nx=(px-x)/gap,nz=(pz-z)/gap;
  axis.set(nx,0,nz).applyQuaternion(orientation);axis.x*=scale;
  let extent=-Infinity;
  for(const v of shape){
   if(height!==Infinity&&base.y+up.dot(v)>height+1)continue;
   extent=Math.max(extent,axis.dot(v));
  }
  const overlap=extent+(base.x+dx)*nx+(base.z+dz)*nz+width+.15-gap;
  if(overlap>0){dx-=nx*overlap;dz-=nz*overlap;}
 }
 function segment({a,b}:Segment,width:number){
  const u=b.x-a.x,v=b.y-a.y,length=u*u+v*v;
  if(length<.001)return;
  const t=Math.min(1,Math.max(0,((x-a.x)*u+(z-a.y)*v)/length));
  face(a.x+u*t,a.y+v*t,width);
 }
 solids.world.someWallNearPoint(p,reach,w=>{segment(w,4.5);return false;});
 solids.world.someCoverNearPoint(p,reach,c=>{
  if(isFootstepObstacle(c))face(Math.max(c.x-c.w/2,Math.min(c.x+c.w/2,x)),
   Math.max(c.y-c.h/2,Math.min(c.y+c.h/2,z)),0,coverHeight(c));
  return false;
 });
 for(const d of solids.doors){
  const radius=reach+Math.abs(d.a.x-d.b.x)+Math.abs(d.a.y-d.b.y);
  if(Math.abs(d.a.x-x)<=radius&&Math.abs(d.a.y-z)<=radius)segment(doorLeafSegment(d),2);
 }
 return {dx,dz};
}
