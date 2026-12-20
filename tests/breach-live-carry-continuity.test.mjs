import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {nextOperatorVisualTime} from '../src/breach-operator-animation-frame.ts';
import {createOperatorRig,poseOperator} from '../src/breach-operator-rig.ts';
import {resolveHandlingDecision} from '../src/breach-handling-decision.ts';
import {compactElbowViolation,carryShoulders} from '../src/breach-carry-elbow.ts';
import {solveCarryFrame} from '../src/breach-unified-upper-body.ts';
import {fitWeaponPose} from '../src/breach-weapon-pose.ts';

test('the GO boundary does not rewind a carry bridge that advanced in planning',()=>{
 let clock=nextOperatorVisualTime(0,135,0,true);
 for(let i=0;i<48;i++)clock=nextOperatorVisualTime(clock,135,1/60,false);
 const resumed=nextOperatorVisualTime(clock,135.0167,1/60,false);
 assert.ok(Math.abs(resumed-clock-1/60)<1e-9);
 assert.equal(nextOperatorVisualTime(resumed,9,0,true),9);
});

test('folded live carry checks elbow anatomy even when the wrist is reachable and the elbow misses the chest',()=>{
 for(const [weapon,shortRoute,yaw,shortCompression] of [
  ['carbine','under',0,.55],['rifle','under',.45,.75],
  ['shotgun','under',0,.75],['smg','over',-.45,.55]
 ]){
  const fit=fitWeaponPose({weapon,shortRoute,handling:'short',shortFrom:'ready',
   shortCompression,yaw,recoil:0,aimBlend:0,shoulderOffset:0});
  const shoulders=carryShoulders(fit.support,fit.primary);
  const arms=solveCarryFrame(fit,shoulders,7.1,weapon);
  assert.ok(arms,weapon);
  for(let i=0;i<2;i++){
   assert.ok(compactElbowViolation(shoulders[i],arms[i].joint,i===0?-1:1)<.01,
    `${weapon} arm ${i} leaves the compact corridor`);
   assert.ok(arms[i].effector.distanceTo(i===0?fit.support:fit.primary)<.001);
  }
 }
});

test('the live WATCH pose near a jamb keeps its displayed grip through planning and GO',()=>{
 const base={x:0,z:0,heading:0,weaponYaw:-1,weapon:'rifle',aim:0,velocity:0,
  recoil:0,posture:'stand',handlingIntent:'look'};
 const walls=[{a:{x:16,y:-65},b:{x:16,y:-16}},{a:{x:16,y:16},b:{x:16,y:65}}];
 const handlingDecision=resolveHandlingDecision(base,[],[],walls,[],{view:'display'});
 const rig=createOperatorRig('live-watch-bridge','blue');
 let visual=135,old=null;
 try{
  for(let i=0;i<75;i++){
   const seconds=i<48?135:135+(i-47)/60;
   visual=nextOperatorVisualTime(visual,seconds,1/60,false);
   poseOperator(rig,{...base,handlingDecision,seconds,idleLifeSeconds:visual,stride:0,injury:0,
    lastDoorAt:-100,lastThrowAt:-100,reload:0,reloadDuration:2,aimBlend:0,
    shotHeading:-1,attentionHeading:-1,travelYaw:0,aiming:false,firing:false,
    down:false,surrender:false,turning:0,poseContactAudit:true,poseV3Preview:true,
    poseSolids:{doors:[],world:{someWallNearPoint:(_p,_r,visit)=>walls.some(visit),
     someCoverNearPoint:()=>false}}},1/60);
   rig.root.updateMatrixWorld(true);
   const joint=arm=>arm.lower.getWorldPosition(new Vector3());
   const wrists=rig.root.userData.fieldworkGripWitness;
   const elbows=rig.arms.map(joint);
   if(i>30){
    assert.ok(wrists.firingGap<.15);
    assert.ok(wrists.supportGap<.15);
    assert.ok(elbows.every((v,j)=>v.distanceTo(old[j])<2),`elbow snap at frame ${i}`);
   }
   old=elbows;
  }
 }finally{rig.dispose();}
});
