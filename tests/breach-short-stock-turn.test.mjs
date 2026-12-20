import test from 'node:test';
import {Quaternion} from 'three';
import assert from 'node:assert/strict';
import {LabDistanceMotionCache,sampleLabMovementImpulse,sampleLabMomentumChoreography} from '../src/breach-lab-tracks.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../src/equipment-loadouts.ts';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {READY_ENDPOINT} from '../src/breach-weapon-pose.ts';
import {M4A1_AUTHORED_SHORT} from '../src/breach-authored-m4a1-short-stock.ts';
import {newRuntimePoseLibrary,withRuntimePosePreview} from '../src/breach-runtime-pose-library.ts';

const weaponConfiguration=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
const base={injury:0,weapon:'carbine',weaponConfiguration,equipment:initialEquipmentLoadout('carbine'),
 reloadDuration:1.8,lastThrowAt:-100,down:false,surrender:false,firing:false,aiming:false,aimBlend:0};
const elbow=a=>a.lower.position.clone().multiplyScalar(2).sub(a.hand.position);

function turn(track,placement){
 const rig=createOperatorRig('rook','blue'),film=new LabDistanceMotionCache(track);
 let previous;
 try{
  for(let i=0;i<=240;i++){
   const seconds=i/60,{motion:m,feet,state}=film.sample(seconds);
   rig.root.position.set(m.x,0,m.z);
   poseOperator(rig,{...base,x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
    pelvisYaw:state.pelvisYaw,seconds,stride:seconds*40,velocity:m.speed,posture:m.posture,
    turning:m.turning,reload:m.reload,lastDoorAt:m.doorAt,replayFeet:feet,hybridSupport:true,
    gait:'walk',poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,
    authoredLowerBodyPreview:true,authoredTransitionPreview:true,authoredHandlingPreview:true,
    authoredIdlePreview:true,authoredPosturePreview:true,motionImpulse:sampleLabMovementImpulse(track,seconds),
    momentumChoreography:sampleLabMomentumChoreography(track,seconds),
    handlingIntent:placement?'look':'squeeze',handlingDecision:placement,poseContactAudit:true,
    poseSolids:placement?{doors:[],world:{someWallNearPoint:()=>false,someCoverNearPoint:()=>false}}:undefined
   },1/60);
   assert.equal(rig.lastHandling,'short');
   const {supportGap,firingGap}=rig.root.userData.fieldworkGripWitness;
   for(const gap of [supportGap,firingGap])assert.ok(gap!=null&&gap<.1,
    track+' grip error '+gap+' at '+seconds);
   const elbows=rig.arms.map(elbow);
   for(const [j,arm] of rig.arms.entries()){
    assert.ok(!arm.outOfReach);
    if(previous)assert.ok(previous[j].distanceTo(elbows[j])<2,track+' elbow '+j+' at '+seconds);
   }
   previous=elbows;
   if(placement)assert.ok(rig.root.userData.fieldHandling.compactFit,track+' lost compact fit at '+seconds);
  }
 }finally{rig.dispose();}
}
test('M4A1 Workbench short-stock holds both grips through 90 and 180 degree pivots',()=>{
 const preview=newRuntimePoseLibrary();
 preview.poses['weapon:ar-m4a1']={short:{quality:'tuned',pose:M4A1_AUTHORED_SHORT}};
 withRuntimePosePreview(preview,()=>{for(const track of ['turn-90','turn-180'])turn(track);});
});
test('a clearance-selected underarm or over-shoulder fit survives a moving torso',()=>{
 for(const [x,route] of [[25,'under'],[31,'over']]){
  const decision=resolveHandlingDecision({...base,x:0,z:0,heading:0,weaponYaw:0,aim:0,
   velocity:0,recoil:0,posture:'stand',handlingIntent:'look'},[],[],
   [{a:{x,y:-60},b:{x,y:60}}],[],{view:'display'});
  assert.equal(decision.placement.shortRoute,route);
  turn('turn-180',decision);
 }
});
test('deep low sweeps the firing elbow rearward while retaining both grips',()=>{
 for(const equipment of [base.equipment,setEquipmentChoice(base.equipment,'armor','armor-carrier')]){
  const rig=createOperatorRig('rook','blue');
  try{
   let previous;
   for(let i=0;i<=40;i++){
    poseOperator(rig,{...base,equipment,x:0,z:0,heading:0,travelYaw:0,velocity:0,seconds:1,stride:0,
     posture:'stand',reload:0,lastDoorAt:-100,turning:0,deterministic:true,handlingOverride:'low',
     progressiveReady:true,clearanceFrom:'ready',clearanceBlend:READY_ENDPOINT+(1-READY_ENDPOINT)*i/40},0);
    const e=elbow(rig.arms[1]);
    if(previous)assert.ok(e.x<=previous.x+.01&&e.distanceTo(previous)<2,'elbow reversal at '+i);
    assert.ok(rig.gripError<.1,'grip error '+rig.gripError+' at '+i);
    previous=e;
   }
   assert.ok(previous.x<0);
  }finally{rig.dispose();}
 }
});

test('a turning WATCH recovers ready on clearing either side of a finite wall',()=>{
 for(const direction of [-1,1]){
  const rig=createOperatorRig('corner','blue');
  const wall={a:{x:25,y:-28},b:{x:25,y:28}};
  const world={someWallNearPoint:(_p,_r,visit)=>visit(wall),someCoverNearPoint:()=>false};
  let previousShortRoute;
  try{
   for(let i=0;i<=120;i++){
    const heading=direction*Math.PI/2*Math.min(1,i/90);
    const facts={...base,x:0,z:0,heading,weaponYaw:heading,aim:0,velocity:0,
     recoil:0,posture:'stand',handlingIntent:'look'};
    const handlingDecision=resolveHandlingDecision(facts,[],[],[wall],[],{view:'display',previousShortRoute});
    previousShortRoute=handlingDecision.placement.shortRoute;
    poseOperator(rig,{...facts,handlingDecision,shotHeading:heading,attentionHeading:heading,
     travelYaw:heading,pelvisYaw:-heading,seconds:1+i/60,stride:0,reload:0,lastDoorAt:-100,
     turning:i<90?Math.PI/3:0,poseContactAudit:true,poseSolids:{doors:[],world}},1/60);
    if(!i)assert.equal(handlingDecision.handling,'short');
    if(i===120){
     assert.equal(handlingDecision.handling,'ready');
     assert.equal(rig.root.userData.fieldHandling.renderedCarry,'ready');
     assert.ok(handlingDecision.validFiringAngle);
    }
    const {supportGap,firingGap}=rig.root.userData.fieldworkGripWitness;
    assert.ok(firingGap!=null&&firingGap<.1,'firing grip '+i+' '+firingGap);
    assert.ok(supportGap!=null&&supportGap<.1,'support grip '+i+' '+supportGap);
   }
  }finally{rig.dispose();}
 }
});

test('live carry recovery at an open door blends the displayed gun and keeps its hands',()=>{
 const rifle={...base,weapon:'rifle',equipment:initialEquipmentLoadout('rifle'),
  weaponConfiguration:selectWeaponFamilyPreset(initialWeaponConfiguration('rifle'),'ak-akm')};
 const rig=createOperatorRig('corner','blue');
 const wall={a:{x:18,y:-50},b:{x:18,y:7}};
 const doors=[{id:'door',a:{x:18,y:7},b:{x:18,y:39},open:true,openedAt:0,
  openFraction:1,hinge:'b',swing:1}];
 const world={someWallNearPoint:(_p,_r,visit)=>visit(wall),someCoverNearPoint:()=>false};
 let route,previous;
 let blended=0,sawReady=false,peak=0;
 try{
  for(let i=0;i<=120;i++){
   // Walk the WATCH bearing out beside the jamb and reverse while the
   // live director is still accommodating the open leaf. No pose override.
   const curve=Math.sin(i*Math.PI/120),z=-17+38*curve,heading=.6*curve;
   const facts={...rifle,x:0,z,heading,weaponYaw:heading,aim:0,velocity:0,recoil:0,
    posture:'stand',handlingIntent:'look'};
   const handlingDecision=resolveHandlingDecision(facts,doors,[],[wall],[],
    {view:'display',previousShortRoute:route});
   route=handlingDecision.placement.shortRoute;
   rig.root.position.set(0,0,z);
   poseOperator(rig,{...facts,handlingDecision,shotHeading:heading,attentionHeading:heading,
    travelYaw:heading,pelvisYaw:-heading,seconds:1+i/60,stride:0,reload:0,lastDoorAt:-100,
    turning:heading,poseContactAudit:true,poseSolids:{doors,world}},1/60);
   const display=rig.root.userData.fieldHandling;
   const q=rig.weaponBody.getWorldQuaternion(new Quaternion());
   if(previous)peak=Math.max(peak,q.angleTo(previous)*180/Math.PI);
   previous=q;
   if(display.transitionActive&&display.presentationAccommodation)blended++;
   sawReady||=display.renderedCarry==='ready';
   const {supportGap,firingGap}=rig.root.userData.fieldworkGripWitness;
   assert.ok(supportGap!=null&&supportGap<.1,'support grip '+i+' '+supportGap);
   assert.ok(firingGap!=null&&firingGap<.1,'firing grip '+i+' '+firingGap);
  }
  assert.ok(peak<10,'largest displayed turn in one frame: '+peak+'°');
  assert.ok(blended>3,'alternate fits did not use the live bridge');
  assert.ok(sawReady,'the operator never recovered ready');
 }finally{rig.dispose();}
});
