/** Final presentation correction. Project cached artwork support points
 * against nearby solid faces after carry blending, before both arm solves. */
import {Box3,Euler,Quaternion,Ray,Vector3,type Object3D} from 'three';
import {doorLeafSegment,type Segment,type Door,type Obstacle} from './breach-core.ts';
import type {SessionWorldGeometry} from './breach-world-context.ts';
import type {HeldShotPose} from './breach-shot-pose.ts';
import type {WeaponFit} from './breach-weapon-pose.ts';
import {coverHeight} from './breach-cover-height.ts';
import {ARM_LIMITS} from './breach-ik.ts';
import {isFootstepObstacle} from './breach-traversal-surfaces.ts';

export type HeldFit=Pick<WeaponFit,'origin'|'rotation'|'stock'|'primary'|'support'>;
export type HeldFitConstraints<T extends HeldFit>=Readonly<{
 shoulders:readonly [Vector3,Vector3];
 seated:boolean;
 /** Optional solid correction of the whole item and its hand contacts. */
 clear?:(fit:T)=>T;
}>;

export function translateHeldFit<T extends HeldFit>(fit:T,delta:Vector3):T{
 return {...fit,origin:fit.origin.clone().add(delta),stock:fit.stock.clone().add(delta),
  primary:fit.primary.clone().add(delta),support:fit.support.clone().add(delta)};
}

/** The final wall projection can push even a low-ready stock behind
 * the shoulder. Keep the entire section alongside the ribs outboard.
 * Recheck world solids after moving the rigid item and both sockets.
 * This is a carry correction only, never a change to a recorded shot. */
export function clearCarriedStock(fit:WeaponFit,clear:(fit:WeaponFit)=>WeaponFit):WeaponFit{
 const corrected=clear(fit);
 const {stock}=corrected;
 if(stock.x>=3.4||stock.y>=8.5||(corrected===fit&&stock.x>=1&&fit.handling!=='short'))return corrected;
 const depth=4-stock.x;
 const axis=new Vector3(1,0,0).applyEuler(corrected.rotation);
 const inward=Math.max(0,-axis.z)*Math.min(42,depth/Math.max(.1,axis.x));
 const amount=Math.min(1,(3.4-stock.x)/2.4);
 const shift=(Math.min(13.5,7.65+inward)-stock.z)*amount;
 if(shift<=0)return corrected;
 return clear(translateHeldFit(corrected,new Vector3(0,0,shift)));
}

const HOLD_REACH=19.90;
const MIN_CARRY_REACH=20*Math.cos(ARM_LIMITS.maxBend*.5);
const CARRY_TORSO=new Box3(new Vector3(-5.1,-6,-5.15),new Vector3(5.45,6.3,5.15));
/** Keep an articulated stock outside the same torso used for validation.
 * A descending barrel needs room along its core as well as at the butt. */
export function seatCarry(fit:WeaponFit,armor:number,muzzle:Vector3){
 const front=CARRY_TORSO.max.x+armor*1.7;
 if(fit.stock.x>front||fit.stock.y>CARRY_TORSO.max.y)return fit;
 const outside=CARRY_TORSO.max.z+.1+armor*.7;
 const dx=front+.08-fit.stock.x;
 const axis=muzzle.clone().applyEuler(fit.rotation).add(fit.origin).sub(fit.stock).normalize();
 const depth=Math.min(dx/Math.max(.01,axis.x),
   (axis.y>0?CARRY_TORSO.max.y-fit.stock.y:Math.max(0,fit.stock.y-CARRY_TORSO.min.y))/Math.max(.01,Math.abs(axis.y)));
 const dz=outside-fit.stock.z+Math.max(0,-axis.z)*depth;
 if(dz<=0)return fit;
 return translateHeldFit(fit,dx<dz?new Vector3(dx,0,0):new Vector3(0,0,dz));
}

/** Reject a passive carry that was translated or pivoted through the ribs.
 * The shoulder seat may touch the body; the stock-to-muzzle core may not
 * cross it. This is presentation-only and never edits a recorded shot. */
export function usablePassiveCarry(fit:WeaponFit,muzzle:Vector3,
 shoulders:readonly [Vector3,Vector3],armorPush=0):boolean{
 const torso=armorPush>0?CARRY_TORSO.clone():CARRY_TORSO;
 if(armorPush>0){
  torso.max.x+=armorPush*1.7;
  torso.max.z+=armorPush*.7;
  torso.min.z-=armorPush*.7;
 }
 const [left,right]=shoulders;
 if(fit.stock.x<-11.5||!fitsBothArms(fit,left,right)||
    fit.support.distanceTo(left)<MIN_CARRY_REACH||
    fit.primary.distanceTo(right)<MIN_CARRY_REACH||torso.containsPoint(fit.stock))return false;
 const delta=muzzle.clone().applyEuler(fit.rotation).add(fit.origin).sub(fit.stock);
 const length=delta.length();
 const hit=new Ray(fit.stock,delta.multiplyScalar(1/Math.max(length,1e-6)))
  .intersectBox(torso,delta.clone());
 return !hit||hit.distanceToSquared(fit.stock)>=length*length;
}

function fitsBothArms(fit:HeldFit,left:Vector3,right:Vector3):boolean{
 return fit.primary.distanceTo(right)<=HOLD_REACH&&fit.support.distanceTo(left)<=HOLD_REACH;
}

/** Bring the item inside the shared arm workspace before either hand IK.
 * Always leave the solid correction last, even for an invalid spawn. */
export function settleHeldFit<T extends HeldFit>(fit:T,limits:HeldFitConstraints<T>):T{
 const [left,right]=limits.shoulders;
 for(let i=0;i<6&&!fitsBothArms(fit,left,right);i++){
  const palm=i%2===0?fit.support:fit.primary,shoulder=i%2===0?left:right;
  const delta=palm.clone().sub(shoulder);
  if(delta.length()>HOLD_REACH)
   fit=translateHeldFit(fit,delta.setLength(HOLD_REACH-.01).add(shoulder).sub(palm));
 }
 return limits.clear?.(fit)??fit;
}

/** Apply follow-through to the same rigid item the hands will solve to.
 * Reduce the accent rather than breaking its shoulder seat or arm reach. */
export function pitchHeldFit<T extends HeldFit>(fit:T,pitch:number,limits:HeldFitConstraints<T>):T{
 const baseline=limits.clear?.(fit)??fit;
 if(!Number.isFinite(pitch)||pitch===0)return baseline;
 const [left,right]=limits.shoulders;
 const pivot=limits.seated?baseline.stock:baseline.primary;
 const q=new Quaternion().setFromEuler(baseline.rotation);
 const axis=new Vector3(0,0,1).applyQuaternion(q);
 for(const fraction of [1,.5,.25]){
  const turn=new Quaternion().setFromAxisAngle(axis,pitch*fraction);
  const point=(v:Vector3)=>v.clone().sub(pivot).applyQuaternion(turn).add(pivot);
  const candidate={...baseline,origin:point(baseline.origin),stock:point(baseline.stock),
   primary:point(baseline.primary),support:point(baseline.support),
   rotation:new Euler().setFromQuaternion(turn.multiply(q),'XYZ')};
  const safe=limits.clear?.(candidate)??candidate;
  if(fitsBothArms(safe,left,right)&&(!limits.seated||
    safe.stock.distanceTo(right)<=baseline.stock.distanceTo(right)+1e-6))return safe;
 }
 return baseline;
}

/** Fit one rigid visible weapon and both wrists to recorded presentation
 * evidence. Rotate about the existing seat (or dominant grip when there
 * is no stock), then take only as much muzzle correction as reach and
 * clearance allow. An impossible ray is still rendered as recorded. */
export function fitHeldShot<T extends HeldFit>(fit:T,chest:Object3D,shot:HeldShotPose,
 muzzle:Vector3,limits:HeldFitConstraints<T>):T{
 const {shoulders:[left,right],seated}=limits;
 const pivot=seated?fit.stock:fit.primary;
 const worldDirection=new Vector3(Math.cos(shot.yaw)*Math.cos(shot.pitch),
   Math.sin(shot.pitch),Math.sin(shot.yaw)*Math.cos(shot.pitch));
 const direction=worldDirection.applyQuaternion(chest.getWorldQuaternion(new Quaternion()).invert());
 const orientation=new Quaternion().setFromEuler(fit.rotation);
 const correction=new Quaternion().setFromUnitVectors(
   new Vector3(1,0,0).applyQuaternion(orientation),direction);
 const goal=chest.worldToLocal(new Vector3(shot.x,shot.y,shot.z));
 const reachable=(f:T)=>fitsBothArms(f,left,right);
 const baseline=settleHeldFit(fit,limits);
 // Clearance and reach outrank stock travel, which outranks exact tip
 // alignment. Only the existing seat gets a small translation allowance.
 const seatRadius=1+Math.max(baseline.stock.distanceTo(right),fit.stock.distanceTo(right));
 const usable=(f:T)=>reachable(f)&&(!seated||f.stock.distanceTo(right)<=seatRadius+1e-6);
 for(const fraction of [1,.75,.5,.25,0]){
   const turn=new Quaternion().slerp(correction,shot.weight*fraction);
   const q=turn.clone().multiply(orientation);
   const contact=(v:Vector3)=>v.clone().sub(pivot).applyQuaternion(turn).add(pivot);
   const rigid={...fit,origin:contact(fit.origin),primary:contact(fit.primary),
     support:contact(fit.support),stock:contact(fit.stock),
     rotation:new Euler().setFromQuaternion(q,'XYZ')};
   const tip=muzzle.clone().applyQuaternion(q).add(rigid.origin);
   const axis=new Vector3(1,0,0).applyQuaternion(q);
   const budget=6;
   const delta=goal.clone().sub(tip);
   const along=delta.dot(axis);
   // When the seat can't reach the recorded start, prioritize putting
   // the barrel on the visible ray over sliding the stock toward its tip.
   delta.addScaledVector(axis,-along).clampLength(0,budget);
   const longitudinal=Math.sqrt(Math.max(0,budget*budget-delta.lengthSq()));
   delta.addScaledVector(axis,Math.max(-longitudinal,Math.min(longitudinal,along)))
     .multiplyScalar(shot.weight);
   if(seated){
     // A grip can move farther if it brings the stock INTO its shoulder
     // seat instead of pulling it away. Keep the shift fully rigid.
     delta.add(rigid.stock).sub(right).clampLength(0,seatRadius)
       .add(right).sub(rigid.stock);
   }
   for(const share of [1,.5,0]){
     const candidate=settleHeldFit(translateHeldFit(rigid,delta.clone().multiplyScalar(share)),limits);
     if(usable(candidate))return candidate;
   }
 }
 return baseline;
}

export type PoseSolids={world:SessionWorldGeometry;doors:readonly Door[]};
/** Tactical rig coordinates, after chest finalization. The same shape
 * projection serves every handheld model, including a stockless sidearm. */
export function heldSolidCorrection<T extends HeldFit>(shape:readonly Vector3[],scale:number,
 solids:PoseSolids,x:number,z:number,chest:Object3D):(fit:T)=>T{
 let body:Quaternion|undefined,inverse:Quaternion|undefined;
 return fit=>{
  const {dx,dz}=itemCorrection(shape,scale,solids,x,z,()=>{
   body??=chest.getWorldQuaternion(new Quaternion());
   const base=chest.localToWorld(fit.origin.clone());base.x-=x;base.z-=z;
   return {base,rotation:body.clone().multiply(new Quaternion().setFromEuler(fit.rotation))};
  },true,56);
  return dx||dz?translateHeldFit(fit,new Vector3(dx,0,dz).applyQuaternion(inverse??=body!.clone().invert())):fit;
 };
}

export function itemCorrection(shape:readonly Vector3[],scale:number,solids:PoseSolids,
 x:number,z:number,transform:()=>{base:Vector3;rotation:Quaternion},preciseSolids=false,reach=44){
 const p={x,y:z};
 let dx=0,dz=0;
 // Construct the transform lazily. Empty rooms need no support projections.
 let base:Vector3,orientation:Quaternion,axis:Vector3,up:Vector3;
 function face(px:number,pz:number,width:number,height=Infinity,cover?:Obstacle,edge?:Segment){
  const gap=Math.hypot(px-x,pz-z);
  if(gap>reach||gap<.001)return;
  if(!base){
   const model=transform();
   base=model.base;
   orientation=model.rotation.invert();
   axis=new Vector3();
   up=new Vector3(0,1,0).applyQuaternion(orientation);up.x*=scale;
  }
  if(preciseSolids&&cover&&separatedFromCover(cover,height))return;
  // A finite jamb can overlap the radial guard plane without touching
  // the artwork. Check separation against the padded edge and the held
  // object's horizontal axes before applying the existing correction.
  if(preciseSolids&&edge&&separatedFromEdge(edge,width+.15))return;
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
 // The near face normal points from the body, not from the gun. A
 // compact shot can pass beside a prop that still overlaps that projection.
 // Before pushing the rig away, accept a separating axis over the same
 // existing artwork support cloud. Walls and doors retain their old guard.
 function separatedFromEdge(edge:Segment,pad:number):boolean{
  const tx=edge.b.x-edge.a.x,tz=edge.b.y-edge.a.y;
  const length=Math.hypot(tx,tz),ux=tx/length,uz=tz/length;
  const half=length*.5;
  const cx=edge.a.x+tx*.5-x-base.x-dx,cz=edge.a.y+tz*.5-z-base.z-dz;
  const separated=(ax:number,az:number)=>{
   axis.set(ax,0,az).applyQuaternion(orientation);axis.x*=scale;
   let min=Infinity,max=-Infinity;
   for(const v of shape){const d=axis.dot(v);min=Math.min(min,d);max=Math.max(max,d);}
   const along=Math.abs(ax*ux+az*uz),across=Math.abs(az*ux-ax*uz);
   const center=cx*ax+cz*az,extent=(half+pad)*along+pad*across;
   return max<center-extent||min>center+extent;
  };
  // Unnormalized artwork axes work too: both intervals scale equally.
  if(separated(ux,uz)||separated(-uz,ux))return true;
  const forward=new Vector3(1,0,0).applyQuaternion(orientation.clone().invert());
  return separated(forward.x,forward.z)||separated(-forward.z,forward.x);
 }
 function separatedFromCover(c:Obstacle,height:number):boolean{
  const forward=new Vector3(1,0,0).applyQuaternion(orientation.clone().invert());
  const q=new Vector3();
  for(const [ux,uz] of [[1,0],[0,1],[forward.x,forward.z],[-forward.z,forward.x]]){
   const length=Math.hypot(ux,uz);
   if(length<.001)continue;
   const ax=ux/length,az=uz/length;
   q.set(ax,0,az).applyQuaternion(orientation);q.x*=scale;
   let min=Infinity,max=-Infinity;
   for(const v of shape){
    if(base.y+up.dot(v)>height+1)continue;
    const d=q.dot(v);min=Math.min(min,d);max=Math.max(max,d);
   }
   const center=(c.x-x-base.x-dx)*ax+(c.y-z-base.z-dz)*az;
   const extent=(Math.abs(ax)*c.w+Math.abs(az)*c.h)/2+.15;
   if(min>center+extent||max<center-extent)return true;
  }
  return false;
 }
 function segment(edge:Segment,width:number){
  const {a,b}=edge;
  const u=b.x-a.x,v=b.y-a.y,length=u*u+v*v;
  if(length<.001)return;
  const t=Math.min(1,Math.max(0,((x-a.x)*u+(z-a.y)*v)/length));
  face(a.x+u*t,a.y+v*t,width,Infinity,undefined,edge);
 }
 solids.world.someWallNearPoint(p,reach,w=>{segment(w,4.5);return false;});
 solids.world.someCoverNearPoint(p,reach,c=>{
  if(isFootstepObstacle(c))face(Math.max(c.x-c.w/2,Math.min(c.x+c.w/2,x)),
   Math.max(c.y-c.h/2,Math.min(c.y+c.h/2,z)),0,coverHeight(c),c);
  return false;
 });
 for(const d of solids.doors){
  const radius=reach+Math.abs(d.a.x-d.b.x)+Math.abs(d.a.y-d.b.y);
  if(Math.abs(d.a.x-x)<=radius&&Math.abs(d.a.y-z)<=radius)segment(doorLeafSegment(d),2);
 }
 return {dx,dz};
}
