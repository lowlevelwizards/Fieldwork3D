/** Renderer-only matrix updates for the rigid operator presentation tree.
 * A rig retains dormant wardrobe/accessory alternatives for fast selection;
 * Three's normal world update walks them even when no pass can draw them.
 * Keep all authoring/pose queries on the normal Three API. Only tactical
 * submission opts into skipping invisible branches, using Three's own
 * single-node world update (no second transform math or scene graph). */
import {Object3D} from 'three';

let drawDepth=0;
const installed=new WeakSet<Object3D>();
function visibleChildren(root:Object3D):void{
 for(const child of root.children){
  if(!child.visible)continue;
  // Preserve specialized Three/user update implementations as-is, rather
  // than assuming future custom nodes have ordinary rigid transforms.
  if(child.updateMatrixWorld!==Object3D.prototype.updateMatrixWorld||
     child.updateWorldMatrix!==Object3D.prototype.updateWorldMatrix){
   child.updateMatrixWorld(true);continue;
  }
  child.updateWorldMatrix(false,false);
  visibleChildren(child);
 }
}
/** Exact world matrices for the currently visible rigid hierarchy. Explicit
 * hidden socket queries still use getWorldPosition/updateWorldMatrix. */
export function updateVisibleRigidWorldMatrices(root:Object3D,parents=false):void{
 if(!root.visible)return;
 root.updateWorldMatrix(parents,false);
 visibleChildren(root);
}
export function installTacticalVisibleRigMatrices(root:Object3D):void{
 if(installed.has(root))return;
 installed.add(root);
 const native=root.updateMatrixWorld;
 root.updateMatrixWorld=function(force?:boolean){
  if(!drawDepth){native.call(this,force);return;}
  // The owning Scene already updated ancestors before visiting this root.
  updateVisibleRigidWorldMatrices(this);
 };
}
export function withTacticalVisibleRigMatrices<T>(submit:()=>T):T{
 drawDepth++;
 try{return submit();}finally{drawDepth--;}
}
