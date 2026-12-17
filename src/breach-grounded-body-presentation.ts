import {Mesh,Vector3,type Object3D} from 'three';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {TransportPatientPose} from './breach-transport-patient-pose.ts';

// The tactical room deck is y=0 and its finish sits at y=.04. A small
// separation keeps the supported garment from depth fighting the finish.
const bodyFloor=.06;
const dropPosition=new Vector3();

function lowestVisibleBodyVertex(node:Object3D,rig:OperatorRig,lowest:number):number{
 if(!node.visible||node===rig.weapon||node===rig.droppedGun)return lowest;
 if(node instanceof Mesh){
  const geometry=node.geometry;
  const positions=geometry.getAttribute('position');
  if(positions?.count){
   // Project the actual mesh, not an actor-radius guess or a world AABB.
   // The bounds only reject meshes that cannot own the lowest point.
   geometry.boundingBox??geometry.computeBoundingBox();
   const bounds=geometry.boundingBox!;
   const {min,max}=bounds;
   const m=node.matrixWorld.elements;
   const x=m[1],y=m[5],z=m[9],origin=m[13];
   if(origin+x*(x<0?max.x:min.x)+y*(y<0?max.y:min.y)+z*(z<0?max.z:min.z)<lowest)
    for(let i=0;i<positions.count;i++){
     const height=origin+x*positions.getX(i)+y*positions.getY(i)+z*positions.getZ(i);
     if(height<lowest)lowest=height;
    }
  }
 }
 for(const child of node.children)lowest=lowestVisibleBodyVertex(child,rig,lowest);
 return lowest;
}

/** Scene-only floor placement after the existing pose and wall solver.
 * Horizontal pivot, authored fall, attachments and simulation stay intact.
 * An attached patient still belongs to the transport solver; blend in the
 * floor only during put-down so the release matches the detached frame. */
export function placeGroundedBodyOnFloor(rig:OperatorRig,patient?:TransportPatientPose):number{
 const release=patient?.release??1;
 if(release<=.35||!rig.root.visible)return 0;
 const t=Math.min(1,(release-.35)/.65);
 rig.root.updateWorldMatrix(true,true);
 const lowest=lowestVisibleBodyVertex(rig.root,rig,bodyFloor);
 const lift=(bodyFloor-lowest)*t*t*(3-2*t);
 if(lift<=1e-5)return 0;
 // A legacy portrait/lab drop can share the rig parent. Its world position
 // is not anatomy and must not move with the support adjustment.
 const placedDrop=rig.droppedGun.visible&&rig.droppedGun.parent;
 if(placedDrop)rig.droppedGun.getWorldPosition(dropPosition);
 rig.root.position.y+=lift;
 if(placedDrop)rig.droppedGun.position.copy(placedDrop.worldToLocal(dropPosition));
 return lift;
}
