import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset,setWeaponAttachment}
 from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {initialSecondaryEquipment} from '../src/secondary-equipment.ts';
import {weaponLandmarks} from '../src/breach-weapon-presentation.ts';
import {weaponClearance} from '../src/breach-weapon-clearance.ts';
import {heldShotPose} from '../src/breach-shot-pose.ts';

const V=(x,y,z)=>new Vector3(x,y,z);
const builds=[['carbine','ar-m4a1'],['smg','hk-mp5k'],['rifle','ar-m16a4'],
 ['shotgun','r870-police-wood'],['carbine','glock-g26']];
const wall={a:{x:100,y:-100},b:{x:100,y:100}};
const world=walls=>({doors:[],world:{
 someWallNearPoint:(_p,_r,visit)=>walls.some(visit),someCoverNearPoint:()=>false
}});
const elbow=arm=>V(0,arm.upper.scale.y/2,0).applyQuaternion(arm.upper.quaternion).add(arm.upper.position);
const shoulder=arm=>V(0,-arm.upper.scale.y/2,0).applyQuaternion(arm.upper.quaternion).add(arm.upper.position);
function setup(weapon,id){
 const pistol=id.startsWith('glock-');
 let config=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),pistol?'ar-m4a1':id);
 if(id==='ar-m16a4')config=setWeaponAttachment(config,'muzzle','muzzle-suppressor');
 const equipment=pistol?{...initialEquipmentLoadout(null),secondary:initialSecondaryEquipment('fit',id)}:
  initialEquipmentLoadout(weapon);
 const rig=createOperatorRig('fit','blue',true);
 const base={x:0,z:0,heading:0,velocity:0,seconds:1,stride:0,
  posture:'stand',injury:0,weapon,weaponConfiguration:config,reload:0,reloadDuration:1.8,
  lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:true,aimBlend:.95,
  firing:false,turning:0,shotHeading:0,handlingIntent:'engage',equipment,poseSolids:world([]),
  poseContactAudit:true,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,
  authoredHandlingPreview:true,primaryGrounded:pistol,
  secondarySwitch:pistol?{active:'secondary',desired:'secondary',fraction:1}:undefined};
 const landmarks=pistol?weaponLandmarks(id):weaponLandmarks(weapon,config);
 const draw=(overrides={},dt=1/60)=>{
  const p={...base,...overrides};
  rig.root.position.x=p.x;rig.root.position.z=p.z;
  poseOperator(rig,p,dt);
  rig.root.updateMatrixWorld(true);
  let node=rig.weapon;
  if(pistol)rig.root.traverse(o=>{if(o.userData.secondaryWeaponVisual)node=o;});
  const art=pistol?landmarks.muzzleFromPivot:landmarks.muzzle;
  return {tip:node.localToWorld(V(art.x,art.y,art.z)),node,
   bore:V(1,0,0).applyQuaternion(node.getWorldQuaternion(new Quaternion())),
   wrists:rig.arms.map(a=>a.hand.position.clone()),elbows:rig.arms.map(elbow),
   stock:!pistol&&landmarks.shoulderContact?
    node.localToWorld(V(landmarks.stock.x,landmarks.stock.y,landmarks.stock.z))
     .distanceTo(rig.chest.localToWorld(shoulder(rig.arms[1]))):0,
   handGap:pistol?Math.max(...[landmarks.support,landmarks.primary].map((pt,i)=>
    node.localToWorld(V(pt.x-landmarks.pivot.x,pt.y-landmarks.pivot.y,pt.z-landmarks.pivot.z))
     .distanceTo(rig.arms[i].hand.getWorldPosition(V(0,0,0))))):
    Math.max(...Object.values(rig.root.userData.fieldworkGripWitness??{}).slice(1).filter(v=>v!==null),0)};
 };
 return {base,draw,rig,pistol};
}

test('representative live rigs keep both grips, bound stock drift and replay the same shot pose',()=>{
 for(const [weapon,id] of builds){
  const {base,draw,rig,pistol}=setup(weapon,id);
  try{
   for(const [posture,velocity] of [['stand',0],['stand',32],['crouch',0],['crouch',32]]){
    const p={posture,velocity,deterministic:true};
    const input={...base,...p,weaponYaw:0,aim:base.aimBlend,recoil:0,
     secondaryWeapon:pistol?id:undefined};
    const {muzzle}=weaponClearance(input,[],[],[],[]);
    const pitch=-.12;
    const evidence={start:{x:muzzle.x,y:muzzle.z},muzzleHeight:muzzle.y,
     shotYaw:0,rayPitch:pitch,age:0,secondaryWeapon:pistol?id:undefined};
    const firing={...p,firing:true,heldShotPose:heldShotPose(evidence,.095)};
    const before=draw({...firing,heldShotPose:undefined});
    const shot=draw(firing);
    const wants=V(Math.cos(pitch),Math.sin(pitch),0);
    const label=id+'/'+posture+'/'+velocity;
    assert.ok(shot.handGap<.16,label+' grip '+shot.handGap);
    assert.ok(shot.stock<=before.stock+1.15,label+' stock '+before.stock+' → '+shot.stock);
    assert.ok(shot.bore.angleTo(wants)<.10,label+' angle '+shot.bore.angleTo(wants));
    if(pistol)assert.ok(shot.tip.distanceTo(V(muzzle.x,muzzle.y,muzzle.z))<1,label+' tip');
    draw({deterministic:true,posture:posture==='stand'?'crouch':'stand',seconds:2});
    const replay=draw(firing);
    assert.ok(replay.tip.distanceTo(shot.tip)<1e-7,label+' seek');
   }
  }finally{rig.dispose();}
 }
});

test('representative rigs sweep approaching a wall and returning from reload without clipping',()=>{
 for(const [weapon,id] of builds){
  const {base,draw,rig,pistol}=setup(weapon,id);
  try{
   let previous,peakWrist=0,peakElbow=0;
   const samples=[];
   for(let i=0;i<154;i++){
    const x=i<45?64+i*.53:87.32-(i-44)*.53;
    const p={x,seconds:1+i/60,velocity:32,aiming:false,aimBlend:0,handlingIntent:'move',
      reload:0,reloadDuration:1.05,poseSolids:world([wall])};
    if(!pistol&&i>=74){
     p.reload=Math.max(0,1.05-(i-74)/60);p.handlingIntent='reload';
    }
    const {obstruction,blocked,carryOverride,carryBlend,compression,retraction,shoulderPullback,shortFrom,shortRoute}=weaponClearance(
      {...base,...p,weaponYaw:0,aim:0,recoil:0,secondaryWeapon:pistol?id:undefined},[],[],[wall],[]);
    const frame=draw({...p,obstruction,clearanceBlocked:blocked,clearanceCarry:carryOverride,
     clearanceBlend:carryBlend,shortCompression:obstruction?compression:undefined,
     clearanceRetraction:retraction,shoulderPullback,shortRoute,clearanceShortFrom:shortFrom});
    if(!pistol&&i<74){
     // Measure actual published geometry after wall projection, including
     // the blend into and out of the tuck (not just the requested fit).
     const art=weaponLandmarks(weapon,base.weaponConfiguration);
     const local=x=>rig.chest.worldToLocal(frame.node.localToWorld(V(x,0,0)));
     const stock=local(art.stock.x),receiver=local(0);
     if(stock.x<1&&stock.y<8.5){
      const edge=stock.z+(receiver.z-stock.z)*(4-stock.x)/(receiver.x-stock.x);
      assert.ok(Math.min(stock.z,edge)>=7.2,id+' enters torso at frame '+i);
     }
    }
    if(previous){
     const w=Math.max(...frame.wrists.map((v,j)=>v.distanceTo(previous.wrists[j])));
     const e=Math.max(...frame.elbows.map((v,j)=>v.distanceTo(previous.elbows[j])));
     peakWrist=Math.max(peakWrist,w);peakElbow=Math.max(peakElbow,e);
     samples.push({i,w,e,carryOverride});
    }
    previous=frame;
    frame.node.traverseVisible(mesh=>{
     const attr=mesh.geometry?.getAttribute('position');
     if(!attr)return;
     const v=V(0,0,0);
     for(let j=0;j<attr.count;j++){
      v.fromBufferAttribute(attr,j).applyMatrix4(mesh.matrixWorld);
      assert.ok(v.x<wall.a.x,id+' visible mesh through wall: '+mesh.name+' @ '+i);
     }
    });
    assert.ok(frame.tip.x<=wall.a.x-4.4,id+' wall at sample '+i+' x '+frame.tip.x);
   }
   assert.ok(peakWrist<4,id+' wrist continuity '+JSON.stringify(samples.sort((a,b)=>b.w-a.w).slice(0,3)));
   assert.ok(peakElbow<8,id+' elbow continuity '+JSON.stringify(samples.sort((a,b)=>b.e-a.e).slice(0,3)));
  }finally{rig.dispose();}
 }
});

test('a full sidearm draw settles onto artwork grips without a final wrist jump',()=>{
 const {base,draw,rig}=setup('carbine','glock-g26');
 try{
  let previous;
  for(let i=0;i<=40;i++){
   const fraction=i/40;
   const frame=draw({seconds:1+i/60,secondarySwitch:{fraction,desired:'secondary',
    active:fraction===1?'secondary':'primary'},aimBlend:base.aimBlend});
   if(previous)assert.ok(frame.wrists.every((w,j)=>w.distanceTo(previous.wrists[j])<4),
    'sidearm draw wrist at '+fraction);
   previous=frame;
  }
  assert.ok(previous.handGap<.16);
 }finally{rig.dispose();}
});

test('G2 pilot rigs move through shared follow-through without taking a hand off its grip',()=>{
 for(const id of ['ar-m4a1','glock-g19-gen3']){
  const {draw,rig}=setup('carbine',id);
  try{
   const idle=draw({deterministic:true});
   const peak=draw({deterministic:true,heldRecoveryPitch:.045});
   assert.ok(peak.bore.angleTo(idle.bore)>.009,id+' visible recovery');
   assert.ok(peak.handGap<.16,id+' both grips '+peak.handGap);
   assert.ok(peak.stock<=idle.stock+1e-5,id+' stock stayed seated');
   const restored=draw({deterministic:true,seconds:1.3});
   assert.ok(restored.bore.angleTo(idle.bore)<1e-5,id+' ended at authored aim');
   const seek=draw({deterministic:true,seconds:1,heldRecoveryPitch:.045});
   assert.ok(seek.tip.distanceTo(peak.tip)<1e-6,id+' same recovery after seek');
  }finally{rig.root.clear();}
 }
});
