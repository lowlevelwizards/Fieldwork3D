/** Actual rendered upper-body 120 Hz temporal A/B, no root-distance contamination.
 * Chest-local arms reveal candidate switches; world-relative weapon shows
 * combined torso and rifle motion. Report peaks and p95, not FPS claims. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {LabDistanceMotionCache,sampleLabMomentumChoreography,sampleLabMovementImpulse,sampleLabPostureWeight} from '../../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration} from '../../src/equipment-weapon-assemblies.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
const report={schema:1,rateHz:120,comparison:'HA19 vs HA20: pelvis, turn, torso and arm temporal audit',units:'model units / radians per frame',cases:[]};
const p95=v=>[...v].sort((a,b)=>a-b)[Math.floor((v.length-1)*.95)]??0;
const stats=v=>({max:Math.max(0,...v),p95:p95(v),rms:Math.sqrt(v.reduce((s,x)=>s+x*x,0)/Math.max(1,v.length))});
for(const track of ['walk','run','turn-180','pivot-reverse','strafe-reverse','stop']){
 const film=new LabDistanceMotionCache(track);
 for(const weapon of ['carbine','rifle','smg']){
  const configuration=initialWeaponConfiguration(weapon);
  const equipment=setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier');
  const result={track,weapon};
  for(const mode of ['ha19','ha20']){
   const rig=createOperatorRig('ha18-audit','blue',true);
   const values={hipSide:[],hipRattle:[],hipYaw:[],chestAngle:[],chestTravel:[],weaponAngle:[],weaponWorldAngle:[],weaponTravel:[],wristTravel:[],elbowTravel:[],elbowRattle:[],wristRattle:[],weaponRattle:[]};
   const steadyValues=Object.fromEntries(Object.keys(values).map(k=>[k,[]]));
   let last=null,priorDelta=null,invalid=0,maxGripError=0,unreachable=0,peakElbowTime=0,peakElbow=0;
   const reachByArm=[0,0];
   try{
    for(let t=0;t<=480;t++){
     const seconds=t/120,{motion:m,feet,state}=film.sample(seconds);
     const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,
      velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:m.injury,weapon,
      reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,
      aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,
      hybridSupport:true,gait:track==='run'?'run':'walk',handlingIntent:track==='run'?'run':'move',
      equipment,weaponConfiguration:configuration,poseV3Preview:true,poseV4ReloadPreview:true,
      authoredLocomotionPreview:true,authoredLowerBodyPreview:true,authoredTransitionPreview:true,
      authoredPosturePreview:true,authoredPostureWeight:sampleLabPostureWeight(track,seconds),
      motionImpulse:sampleLabMovementImpulse(track,seconds),momentumChoreography:sampleLabMomentumChoreography(track,seconds),
      poseDiagnostics:false,consolidatedCarry:false,naturalPelvisMotion:false,naturalCarryMotion:mode==='ha20',cohesiveUpperBody:true,steadyUpperBody:true};
     rig.root.position.set(m.x,0,m.z);poseOperator(rig,p,0);rig.root.updateMatrixWorld(true);
     const wrists=rig.arms.map(a=>a.hand.position.clone());
     const elbows=rig.arms.map((a,i)=>a.lower.position.clone().multiplyScalar(2).sub(wrists[i]));
     const cur={hip:rig.hip.position.clone(),rootQ:rig.root.quaternion.clone(),chest:rig.chest.quaternion.clone(),chestPos:rig.chest.position.clone(),w:rig.weapon.position.clone(),q:rig.weapon.quaternion.clone(),world:rig.weapon.getWorldQuaternion(new THREE.Quaternion()),wrists,elbows};
     if([...cur.w.toArray(),...cur.q.toArray(),...wrists.flatMap(v=>v.toArray()),...elbows.flatMap(v=>v.toArray())].some(v=>!Number.isFinite(v)))invalid++;
     maxGripError=Math.max(maxGripError,rig.gripError);unreachable+=rig.arms.filter(a=>a.outOfReach).length;rig.arms.forEach((a,i)=>{if(a.outOfReach)reachByArm[i]++;});
     if(last){
      const dz=cur.hip.z-last.hip.z;
      values.hipSide.push(Math.abs(dz));values.hipYaw.push(cur.rootQ.angleTo(last.rootQ));
      const dw=cur.w.clone().sub(last.w),de=elbows.map((v,i)=>v.clone().sub(last.elbows[i])),dh=wrists.map((v,i)=>v.clone().sub(last.wrists[i]));
      const e=Math.max(...de.map(v=>v.length()));if(e>peakElbow){peakElbow=e;peakElbowTime=seconds;}
      values.chestAngle.push(cur.chest.angleTo(last.chest));values.chestTravel.push(cur.chestPos.distanceTo(last.chestPos));
      values.weaponAngle.push(cur.q.angleTo(last.q));values.weaponWorldAngle.push(cur.world.angleTo(last.world));
      values.weaponTravel.push(dw.length());values.elbowTravel.push(e);values.wristTravel.push(Math.max(...dh.map(v=>v.length())));
      if(priorDelta){values.hipRattle.push(Math.abs(dz-priorDelta.dz));values.weaponRattle.push(dw.distanceTo(priorDelta.dw));values.elbowRattle.push(Math.max(...de.map((v,i)=>v.distanceTo(priorDelta.de[i]))));values.wristRattle.push(Math.max(...dh.map((v,i)=>v.distanceTo(priorDelta.dh[i]))));}
      if(seconds>.35&&seconds<3.4&&m.speed>15&&(track==='walk'||track==='run'))for(const k of Object.keys(values))if(values[k].length)steadyValues[k].push(values[k].at(-1));
      priorDelta={dw,de,dh,dz};
     }
     last=cur;
    }
    assert.equal(invalid,0,track+' '+weapon+' '+mode);
    result[mode]={...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,stats(v)])),maxGripError,unreachable,reachByArm,peakElbowTime,steady:Object.fromEntries(Object.entries(steadyValues).map(([k,v])=>[k,stats(v)]))};
   }finally{rig.dispose();}
  }
  report.cases.push(result);
 }
}
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
