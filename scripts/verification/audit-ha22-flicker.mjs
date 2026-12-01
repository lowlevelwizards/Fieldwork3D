/** Actual rig 120 Hz flicker audit: compare adjacent reversals rather
 * than averaging away one-frame pose excursions. Actual Lab HOLD uses
 * READY and a modular family build. No post-IK pose smoothing. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import * as THREE from 'three';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {LabDistanceMotionCache,sampleLabMovementImpulse,sampleLabMomentumChoreography,sampleLabPostureWeight} from '../../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../../src/equipment-weapon-assemblies.ts';
import {defaultCatalogReference} from '../../src/equipment-weapon-families.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
const report={schema:1,rateHz:120,comparison:'HA21 vs HA22 single-frame carry flicker',cases:[]};
const stats=v=>({max:Math.max(0,...v),rms:Math.sqrt(v.reduce((a,b)=>a+b*b,0)/Math.max(1,v.length))});
const midpoint=(a,b)=>a.clone().lerp(b,.5);
for(const track of ['walk','run','stop','turn-180','strafe-reverse']){
 const film=new LabDistanceMotionCache(track);
 for(const context of ['lab-hold','game-live']){
  for(const weapon of ['carbine','rifle','smg']){
   const configuration=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),defaultCatalogReference(weapon).id);
   const equipment=setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier'),result={track,context,weapon};
   for(const mode of ['ha21','ha22']){
    const r=createOperatorRig('ha22-audit','blue',true);
    const values={chestAngle:[],chestPosition:[],elbow:[],wrist:[],weapon:[],hip:[]},peak={};let prior=null,last=null,reach=0,ownerFrames=0,maxGrip=0;
    try{
     for(let i=0;i<=480;i++){
      const seconds=i/120,{motion:m,feet,state}=film.sample(seconds);
      const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon,reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:context==='lab-hold',replayFeet:feet,hybridSupport:true,gait:track==='run'?'run':'walk',handlingIntent:context==='lab-hold'?'hold':track==='run'?'run':'move',equipment,weaponConfiguration:configuration,poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,authoredTransitionPreview:true,authoredHandlingPreview:true,authoredPosturePreview:true,authoredPostureWeight:sampleLabPostureWeight(track,seconds),authoredIdlePreview:true,motionImpulse:sampleLabMovementImpulse(track,seconds),momentumChoreography:sampleLabMomentumChoreography(track,seconds),poseDiagnostics:false,consolidatedCarry:mode==='ha22'};
      r.root.position.set(m.x,0,m.z);poseOperator(r,p,context==='game-live'?1/120:0);
      const wrists=r.arms.map(a=>a.hand.position.clone()),elbows=r.arms.map((a,j)=>a.lower.position.clone().multiplyScalar(2).sub(wrists[j]));
      const cur={q:r.chest.quaternion.clone(),chest:r.chest.position.clone(),elbows,wrists,w:r.weapon.position.clone(),hip:r.hip.position.clone()};
      assert.ok([...cur.q.toArray(),...cur.chest.toArray(),...elbows.flatMap(v=>v.toArray())].every(Number.isFinite));
      if(r.root.userData.passiveCarryOwner==='chest-local')ownerFrames++;
      if(mode==='ha22'){assert.equal(r.root.userData.poseV3CoordinatedReport,null);assert.equal(r.root.userData.poseV3SupportGrip,null);assert.ok(Math.abs(cur.hip.z)<=.300001);}
      reach+=r.arms.filter(a=>a.outOfReach).length;maxGrip=Math.max(maxGrip,r.gripError);
      if(prior&&last){
       const samples={chestAngle:last.q.angleTo(prior.q.clone().slerp(cur.q,.5)),chestPosition:last.chest.distanceTo(midpoint(prior.chest,cur.chest)),elbow:Math.max(...last.elbows.map((v,j)=>v.distanceTo(midpoint(prior.elbows[j],cur.elbows[j])))),wrist:Math.max(...last.wrists.map((v,j)=>v.distanceTo(midpoint(prior.wrists[j],cur.wrists[j])))),weapon:last.w.distanceTo(midpoint(prior.w,cur.w)),hip:last.hip.distanceTo(midpoint(prior.hip,cur.hip))};
       for(const [k,v] of Object.entries(samples)){if(v>(peak[k]?.value??0))peak[k]={value:v,at:seconds-1/120};values[k].push(v);}
      }
      prior=last;last=cur;
     }
     if(mode==='ha22')assert.equal(ownerFrames,481,'passive owner must cover all ordinary frames');
     result[mode]={...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,stats(v)])),peak,reach,maxGrip,ownerFrames};
    }finally{r.dispose();}
   }
   report.cases.push(result);
  }
 }
}
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
