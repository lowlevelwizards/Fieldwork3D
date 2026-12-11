/** Stable owner IDs mapped onto a dense prefix of a fixed GPU instance
 * buffer. Hidden owners are not submitted to vertex/shadow passes.
 * O(1) swap-delete, no mesh/geometry allocation during disclosure changes.
 * Only use for opaque, order-independent batches with frustumCulled=false.
 */
import * as THREE from 'three';

const zero=new THREE.Matrix4().makeScale(0,0,0);
export class VisibleInstanceSlots{
 private readonly slotById:Int32Array;
 private readonly idBySlot:Int32Array;
 private readonly scratch=new THREE.Matrix4();
 private active=0;
 private readonly mesh:THREE.InstancedMesh;
 constructor(mesh:THREE.InstancedMesh,capacity:number){
  this.mesh=mesh;
  if(!Number.isInteger(capacity)||capacity<0||capacity>mesh.instanceMatrix.count)
   throw Error('Invalid visible instance capacity');
  this.slotById=new Int32Array(capacity);this.slotById.fill(-1);
  this.idBySlot=new Int32Array(capacity);this.idBySlot.fill(-1);
  mesh.count=0;mesh.visible=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 }
 set(id:number,matrix:THREE.Matrix4,visible:boolean):void{
  if(!Number.isInteger(id)||id<0||id>=this.slotById.length)
   throw Error('Unknown logical instance slot');
  const current=this.slotById[id];
  if(visible){
   const slot=current>=0?current:this.active++;
   this.slotById[id]=slot;this.idBySlot[slot]=id;
   this.mesh.setMatrixAt(slot,matrix);
  }else{
   if(current<0)return;
   const tail=--this.active;
   if(current!==tail){
    const moved=this.idBySlot[tail];
    this.mesh.getMatrixAt(tail,this.scratch);
    this.mesh.setMatrixAt(current,this.scratch);
    this.slotById[moved]=current;this.idBySlot[current]=moved;
   }
   // Defensive scrub for diagnostics/readback; count excludes this slot.
   this.mesh.setMatrixAt(tail,zero);
   this.slotById[id]=-1;this.idBySlot[tail]=-1;
  }
  this.mesh.count=this.active;
  this.mesh.visible=this.active>0;
  this.mesh.instanceMatrix.needsUpdate=true;
 }
}
