import {Mesh,Vector3,type Object3D} from 'three';
import {updateVisibleRigidWorldMatrices} from './rendering/tactical-visible-rig-matrices.ts';
import type {OperatorRig} from './breach-operator-rig.ts';
import type {TransportPatientPose} from './breach-transport-patient-pose.ts';

// The tactical room deck is y=0 and its finish sits at y=.04. A small
// separation keeps the supported garment from depth fighting the finish.
const bodyFloor=.06;
const dropPosition=new Vector3();

// A fitted garment or snug piece of equipment can sit on the deck, but
// a protruding pack or pouch must not jack the entire skeleton into the air.
const kitSupportAllowance=.65;
type BodyContact={anatomy:number;silhouette:number};
const contact:BodyContact={anatomy:Infinity,silhouette:Infinity};

function sampleFloorContact(node:Object3D,rig:OperatorRig,supportedBranch=false):void{
 if(!node.visible||node===rig.weapon||node===rig.droppedGun)return;
 const branch=supportedBranch||node.userData.fieldworkFloorSupport==='branch';
 const anatomy=branch||node.userData.fieldworkFloorSupport===true;
 if(node instanceof Mesh){
  const geometry=node.geometry;
  const positions=geometry.getAttribute('position');
  if(positions?.count){
   // Project the actual mesh, not an actor-radius guess or a world AABB.
   // The bounds only reject meshes that cannot own the lowest point.
   geometry.boundingBox??geometry.computeBoundingBox();
   const {min,max}=geometry.boundingBox!;
   const m=node.matrixWorld.elements;
   const x=m[1],y=m[5],z=m[9],origin=m[13];
   const cutoff=anatomy?Math.max(contact.anatomy,contact.silhouette):contact.silhouette;
   if(origin+x*(x<0?max.x:min.x)+y*(y<0?max.y:min.y)+z*(z<0?max.z:min.z)<cutoff)
    for(let i=0;i<positions.count;i++){
     const height=origin+x*positions.getX(i)+y*positions.getY(i)+z*positions.getZ(i);
     if(anatomy&&height<contact.anatomy)contact.anatomy=height;
     if(height<contact.silhouette)contact.silhouette=height;
    }
  }
 }
 for(const child of node.children)sampleFloorContact(child,rig,branch);
}

/** Scene-only floor placement after the existing pose and wall solver.
 * Horizontal pivot, authored fall, attachments and simulation stay intact.
 * An attached patient still belongs to the transport solver; blend in the
 * floor only during put-down so the release matches the detached frame. */
export function placeGroundedBodyOnFloor(rig:OperatorRig,patient?:TransportPatientPose,fallProgress=1):number{
 const release=patient?.release??1;
 if(release<=.35||!rig.root.visible)return 0;
 const t=Math.min(1,(release-.35)/.65);
 // Floor contact only samples currently displayed anatomy and clothing.
 updateVisibleRigidWorldMatrices(rig.root,true);
 contact.anatomy=contact.silhouette=Infinity;
 sampleFloorContact(rig.root,rig);
 if(!Number.isFinite(contact.silhouette))return 0;
 const stable=Math.min(1,Math.max(0,(fallProgress-.55)/.45));
 const settle=stable*stable*(3-2*stable);
 const supported=Math.max(contact.silhouette,contact.anatomy-kitSupportAllowance);
 const lowest=Number.isFinite(supported)?
  contact.silhouette+(supported-contact.silhouette)*settle:contact.silhouette;
 const gap=bodyFloor-lowest;
 // During the fall only prevent penetration. Settle both directions at
 // landing so an authored vertical offset cannot leave a body hanging.
 const lift=(gap<0?gap*settle:gap)*t*t*(3-2*t);
 if(Math.abs(lift)<=1e-5)return 0;
 // A legacy portrait/lab drop can share the rig parent. Its world position
 // is not anatomy and must not move with the support adjustment.
 const placedDrop=rig.droppedGun.visible&&rig.droppedGun.parent;
 if(placedDrop)rig.droppedGun.getWorldPosition(dropPosition);
 rig.root.position.y+=lift;
 if(placedDrop)rig.droppedGun.position.copy(placedDrop.worldToLocal(dropPosition));
 return lift;
}
