import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout} from '../src/equipment-loadouts.ts';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';

test('mission carry completes both folds and crosses authored ready keys with continuous grips and elbows',()=>{
 const weaponConfiguration=selectWeaponFamilyPreset(initialWeaponConfiguration('carbine'),'ar-m4a1');
 const facts={injury:0,weapon:'carbine',weaponConfiguration,equipment:initialEquipmentLoadout('carbine'),
   reloadDuration:1.8,lastThrowAt:-100,down:false,surrender:false,firing:false,aiming:false,aimBlend:0,
   x:0,z:0,heading:0,weaponYaw:0,aim:0,velocity:0,recoil:0,posture:'stand',handlingIntent:'look'};
 // Feed actual clearance decisions into an unobstructed render world.
 // This isolates the live bridge from emergency solid projection.
 const world={someWallNearPoint:()=>false,someCoverNearPoint:()=>false};
 const make=x=>resolveHandlingDecision(facts,[],[],x?[{a:{x,y:-60},b:{x,y:60}}]:[],[],{view:'display'});
 const ready=make(),under=make(25),over=make(31);
 assert.equal(under.placement.shortRoute,'under');
 assert.equal(over.placement.shortRoute,'over');
 const tilt=(handling,carryBlend=1)=>({...ready,handling,placement:{...ready.placement,
   carryOverride:handling,carryFrom:'ready',progressiveReady:true,carryBlend}});
 const rig=createOperatorRig('mission-carry','blue');
 let previous,frame=0;
 try{
  for(const decision of [ready,under,over,ready,tilt('high'),tilt('low'),ready,under,tilt('high',.62),ready]){
   const visited=new Set();
   for(let i=0;i<60;i++){
    poseOperator(rig,{...facts,handlingDecision:decision,shotHeading:0,attentionHeading:0,
      travelYaw:0,pelvisYaw:0,seconds:1+frame++/60,stride:0,reload:0,lastDoorAt:-100,turning:0,
      poseContactAudit:true,poseSolids:{doors:[],world},posePeople:[]},1/60);
    const {fieldHandling,fieldworkGripWitness:g}=rig.root.userData;
    visited.add(fieldHandling.renderedCarry);
    for(const gap of [g.supportGap,g.firingGap])assert.ok(gap!=null&&gap<.1,'grip at '+frame);
    const elbows=rig.arms.map(a=>{
     assert.ok(!a.outOfReach);
     const elbow=a.lower.position.clone().multiplyScalar(2).sub(a.hand.position);
     for(const mid of [a.upper.position,a.lower.position])
       assert.ok(Math.abs(mid.distanceTo(elbow)-5)<.05,'bone length at '+frame);
     return elbow;
    });
    const current=[...elbows,rig.weapon.position.clone(),rig.weapon.quaternion.clone()];
    if(previous){
     for(let j=0;j<3;j++)assert.ok(current[j].distanceTo(previous[j])<2,'jump at '+frame+' joint '+j);
     assert.ok(current[3].angleTo(previous[3])<.13,'rotation at '+frame);
    }
    previous=current;
   }
   const report=rig.root.userData.fieldHandling;
   assert.equal(report.renderedCarry,decision.handling);
   assert.equal(report.transitionActive,false,'stalled '+decision.handling);
   if(decision.handling==='low'){
    assert.ok(visited.has('ready'));
    assert.ok(rig.weapon.rotation.z< -1.3);
   }
  }
 }finally{rig.dispose();}
});
