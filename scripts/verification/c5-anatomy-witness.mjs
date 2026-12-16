/** C5.0 QA only. Read the already-published scene; never pose it again.
 * All positions are tactical world units. Segment-local +Y goes from
 * proximal (-.5) to distal (+.5). Legacy chest, boots and weapon use +X.
 */
import {Vector3,Quaternion} from 'three';
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const round=n=>{
 if(!Number.isFinite(n))throw Error('C5 nonfinite published anatomy');
 return Number(n.toFixed(6));
};
const xyz=p=>p.toArray().map(round);
const distance=(a,b)=>round(a.distanceTo(b));
const point=(node,y)=>node.localToWorld(v(0,y,0));
const direction=(node,x,y,z)=>v(x,y,z).transformDirection(node.matrixWorld);
const frame=(node,forward=[1,0,0])=>({
 position:xyz(node.getWorldPosition(v())),
 quaternion:node.getWorldQuaternion(new Quaternion()).normalize().toArray().map(round),
 forward:xyz(direction(node,...forward)),up:xyz(direction(node,0,1,0)),
 visible:node.visible
});
const segment=node=>({
 ...frame(node),from:xyz(point(node,-.5)),to:xyz(point(node,.5)),
 length:distance(point(node,-.5),point(node,.5)),localLength:round(node.scale.y)
});
const yaw=d=>Math.atan2(d[2],d[0]);
const angle=(from,to)=>round(Math.atan2(Math.sin(to-from),Math.cos(to-from)));
const flexion=(a,b,c)=>{
 const ab=b.clone().sub(a),bc=c.clone().sub(b);
 return ab.lengthSq()>1e-12&&bc.lengthSq()>1e-12?round(ab.angleTo(bc)):null;
};
function kneeWitness(foot,legacy,index){
 const hip=point(foot.upper,-.5),knee=point(foot.upper,.5),ankle=point(foot.lower,.5);
 const axis=ankle.clone().sub(hip),preferred=direction(legacy,4.5,0,index===0?-1.1:1.1);
 const forward=direction(legacy,1,0,0),outward=direction(legacy,0,0,index===0?-1:1);
 const project=d=>d.addScaledVector(axis,-d.dot(axis));
 let pole=null;
 if(axis.lengthSq()>1e-12){
  axis.normalize();
  const actual=project(knee.clone().sub(hip)),reference=project(preferred.clone());
  if(actual.lengthSq()>1e-12&&reference.lengthSq()>1e-12){
   actual.normalize();reference.normalize();
   pole={direction:xyz(actual),forward:round(actual.dot(forward)),
    outward:round(actual.dot(outward)),nominalAgreement:round(actual.dot(reference)),
    signedAngle:round(Math.atan2(axis.dot(reference.clone().cross(actual)),reference.dot(actual)))};
  }
 }
 return {hip:xyz(hip),knee:xyz(knee),effector:xyz(ankle),
  upper:segment(foot.upper),lower:segment(foot.lower),shoe:frame(foot.shoe),
  ankleCuff:foot.ankleLink.visible?segment(foot.ankleLink):null,
  kneeSeam:distance(knee,point(foot.lower,-.5)),
  effectorToShoe:distance(ankle,foot.shoe.getWorldPosition(v())),
  flexion:flexion(hip,knee,ankle),pole,
  // The current solver stores the actual local bend, not its authored request.
  actualLocalBend:xyz(foot.bend)};
}
function armWitness(arm){
 const shoulder=point(arm.upper,-.5),elbow=point(arm.upper,.5),wrist=point(arm.lower,.5);
 return {shoulder:xyz(shoulder),elbow:xyz(elbow),effector:xyz(wrist),
  upper:segment(arm.upper),lower:segment(arm.lower),hand:frame(arm.hand),
  elbowSeam:distance(elbow,point(arm.lower,-.5)),
  effectorToHand:distance(wrist,arm.hand.getWorldPosition(v())),
  flexion:flexion(shoulder,elbow,wrist),actualLocalBend:xyz(arm.bend)};
}
export function captureAnatomy(rig,pose,quality){
 const root=frame(rig.root,[0,0,-1]),legacy=frame(rig.legacyFrame),
  hip=frame(rig.hip),chest=frame(rig.chest),head=frame(rig.head),
  weapon=frame(rig.weapon);
 const chestYaw=yaw(chest.forward),weaponYaw=yaw(weapon.forward);
 return {root,legacy,hip,chest,head,weapon,
  // Heading comparisons do not conflate intentionally aimed and passive carry.
  context:{aiming:!!pose.aiming,aimBlend:round(pose.aimBlend??0),firing:!!pose.firing,
   down:!!pose.down,surrender:!!pose.surrender,weapon:pose.weapon??null,
   travelYaw:round(pose.travelYaw),intentHeading:round(pose.shotHeading),
   weaponVisible:rig.weapon.visible},
  headingResidual:{chestFromRoot:angle(yaw(root.forward),chestYaw),
   headFromChest:angle(chestYaw,yaw(head.forward)),
   weaponFromChest:weapon.visible?angle(chestYaw,weaponYaw):null,
   weaponFromIntent:weapon.visible?angle(pose.shotHeading,weaponYaw):null},
  legs:rig.feet.map((foot,i)=>kneeWitness(foot,rig.legacyFrame,i)),
  arms:rig.arms.map(armWitness),
  contacts:{gripError:round(quality.gripError),stockResidual:round(quality.stockError),
   eyeResidual:round(quality.eyeError),resolvedGrip:quality.gripWitness??null}};
}
