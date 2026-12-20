import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,Vector3} from 'three';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {placeGroundedBodyOnFloor} from '../src/breach-grounded-body-presentation.ts';
import {createA3Session,DEFAULT_A3_CONFIG} from '../src/a3-physicality-scenarios.ts';
import {sessionWorldGeometry} from '../src/breach-world-context.ts';
import {readTransportPatientPose} from '../src/breach-transport-patient-pose.ts';

const base={x:153,z:223,heading:0,velocity:0,seconds:2,stride:0,posture:'stand',
 injury:3,weapon:'carbine',reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,
 down:true,downProgress:1,surrender:false,aiming:false,firing:false,turning:0,deterministic:true};
const point=new Vector3();
function minBodyVertex(rig,onlyAnatomy=false){
 let floor=Infinity;
 rig.root.updateWorldMatrix(true,true);
 function visit(node,supportedBranch=false){
  if(!node.visible||node===rig.weapon||node===rig.droppedGun)return;
  const branch=supportedBranch||node.userData.fieldworkFloorSupport==='branch';
  if(node instanceof Mesh&&(!onlyAnatomy||branch||node.userData.fieldworkFloorSupport===true)){
   const positions=node.geometry.getAttribute('position');
   if(positions)for(let i=0;i<positions.count;i++){
    point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);
    floor=Math.min(floor,point.y);
   }
  }
  node.children.forEach(child=>visit(child,branch));
 }
 visit(rig.root);
 return floor;
}
function pose(rig,options={}){
 rig.root.position.set(base.x,0,base.z);
 poseOperator(rig,{...base,...options},0);
}
test('all fall families stay above the room deck; horizontal placement and dropped gun stay fixed',()=>{
 const rig=createOperatorRig('ground-support','blue',true);
 let observedClipping=false;
 try{
  for(const downPose of ['forward','back','left','right','slump'])for(const heading of [0,1.8])for(const downProgress of [.25,.63,1]){
   pose(rig,{heading,downPose,downProgress,downClearance:downPose==='slump'?.15:1});
   const rotation=rig.root.quaternion.clone();
   const drop=rig.droppedGun.getWorldPosition(new Vector3());
   observedClipping||=minBodyVertex(rig)<-.2;
   placeGroundedBodyOnFloor(rig,undefined,downProgress);
   assert.ok(minBodyVertex(rig,true)>=.0599,downPose+' '+heading+' '+downProgress);
   if(downProgress<=.55)assert.ok(minBodyVertex(rig)>=.0599,'no clipping during initial impact');
   assert.equal(rig.root.position.x,base.x);
   assert.equal(rig.root.position.z,base.z);
   assert.ok(rig.root.quaternion.equals(rotation));
   if(rig.droppedGun.visible)
    assert.ok(drop.distanceTo(rig.droppedGun.getWorldPosition(new Vector3()))<1e-5);
  }
  assert.ok(observedClipping,'an uncorrected pose must reproduce the bug');
 }finally{rig.dispose();}
});
test('active drag/carry are untouched and finished put-down matches a detached wall-side body',()=>{
 const rig=createOperatorRig('ground-transport','blue',true);
 const session=createA3Session({...DEFAULT_A3_CONFIG,scenario:'brace-wall',operators:1});
 const poseSolids={world:sessionWorldGeometry(session),doors:session.doors};
 const patient={id:'p',p:{x:base.x,y:base.z},health:0,heading:base.heading,carriedById:'c'};
 const carrier={id:'c',p:{x:130,y:223},health:4,heading:0,carryingId:'p'};
 try{
  for(const transportMode of ['drag','carry']){
   let transportPatient=readTransportPatientPose({...patient,transportMode},[carrier]);
   pose(rig,{transportPatient,poseSolids,worldWeaponReleased:true});
   const active=rig.root.position.clone();
   assert.equal(placeGroundedBodyOnFloor(rig,transportPatient),0);
   assert.deepEqual(rig.root.position,active);
   const released={...carrier,transportContact:{kind:'release',elapsed:1,duration:1}};
   transportPatient=readTransportPatientPose({...patient,transportMode},[released]);
   pose(rig,{transportPatient,poseSolids,worldWeaponReleased:true});
   placeGroundedBodyOnFloor(rig,transportPatient);
   const end=rig.head.getWorldPosition(new Vector3());
   assert.ok(minBodyVertex(rig,true)>=.0599);
   pose(rig,{poseSolids,worldWeaponReleased:true});
   placeGroundedBodyOnFloor(rig);
   assert.ok(end.distanceTo(rig.head.getWorldPosition(new Vector3()))<.01);
  }
 }finally{rig.dispose();}
});


test('a backpack cannot prop up anatomy; elevated settled poses drop to floor contact',()=>{
 const rig=createOperatorRig('ground-packed','blue',true);
 try{
  pose(rig,{downPose:'back'});
  assert.ok(rig.pack.visible,'the equipped pack must be visible');
  assert.ok(minBodyVertex(rig,true)-minBodyVertex(rig)>4,
   'reproduce the visible prop-up on the default day pack');
  placeGroundedBodyOnFloor(rig);
  assert.ok(minBodyVertex(rig,true)>=.0599&&minBodyVertex(rig,true)<=.7101);
  // The correction comes from the sampled final rig rather than treating
  // the authored down offset as a trustworthy floor height.
  const supportedY=rig.root.position.y;
  rig.root.position.y+=3.7;
  assert.ok(placeGroundedBodyOnFloor(rig)<-3.69);
  assert.ok(Math.abs(rig.root.position.y-supportedY)<1e-5);
 }finally{rig.dispose();}
});
