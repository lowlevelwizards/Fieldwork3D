/** HA21: absolute lateral travel and frame-to-frame pop in actual rig output.
 * Match Lab HOLD as well as live move/run intent; audit pure seek and live
 * sequential pose clocks. Compare exact HA20 to HA21. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {LabDistanceMotionCache,sampleLabMovementImpulse,sampleLabMomentumChoreography} from '../../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../../src/equipment-weapon-assemblies.ts';
import {defaultCatalogReference} from '../../src/equipment-weapon-families.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
const report={schema:1,rateHz:120,comparison:'HA20 vs HA21 actual hip travel across Lab HOLD and gameplay carry',cases:[]};
const stats=v=>({max:Math.max(0,...v),rms:Math.sqrt(v.reduce((a,b)=>a+b*b,0)/Math.max(1,v.length))});
for(const track of ['walk','run','stop','strafe-reverse']){
 const film=new LabDistanceMotionCache(track);
 for(const context of ['lab-hold','game-replay','game-live']){
  const weapon='carbine',equipment=setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier');
  const configuration=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),defaultCatalogReference(weapon).id);
  const result={track,context};
  for(const mode of ['ha20','ha21']){
   const r=createOperatorRig('ha21-audit','blue',true),side=[],delta=[],rattle=[],waist=[],chestAngles=[];
   let last=null,lastDelta=null,peakTime=0,peak=0,reach=0;
   try{
    for(let i=0;i<=480;i++){
     const seconds=i/120,{motion:m,feet,state}=film.sample(seconds);
     const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon,reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:context!=='game-live',replayFeet:feet,hybridSupport:true,gait:track==='run'?'run':'walk',handlingIntent:context==='lab-hold'?'hold':track==='run'?'run':'move',equipment,weaponConfiguration:configuration,poseV3Preview:true,poseV4ReloadPreview:true,authoredLocomotionPreview:true,authoredLowerBodyPreview:true,authoredTransitionPreview:true,authoredHandlingPreview:true,authoredPosturePreview:true,authoredIdlePreview:true,motionImpulse:sampleLabMovementImpulse(track,seconds),momentumChoreography:sampleLabMomentumChoreography(track,seconds),poseDiagnostics:false,consolidatedCarry:false,naturalPelvisMotion:mode==='ha21'};
     r.root.position.set(m.x,0,m.z);poseOperator(r,p,context==='game-live'?1/120:0);
     const z=r.hip.position.z;assert.ok(Number.isFinite(z));
     side.push(Math.abs(z));waist.push(Math.abs(z-r.chest.position.z));reach+=r.feet.filter(f=>f.outOfReach).length;
     if(last){const dz=z-last.z;delta.push(Math.abs(dz));chestAngles.push(r.chest.quaternion.angleTo(last.chest));if(Math.abs(dz)>peak){peak=Math.abs(dz);peakTime=seconds;}if(lastDelta!==null)rattle.push(Math.abs(dz-lastDelta));lastDelta=dz;}
     last={z,chest:r.chest.quaternion.clone()};
    }
    if(mode==='ha21'){assert.ok(stats(side).max<=.300001,'bounded hip '+track+' '+context);assert.ok(stats(waist).max<=.045001,'coupled waist '+track+' '+context);assert.ok(stats(delta).max<=.20,'no lateral pop '+track+' '+context+' max='+stats(delta).max+' t='+peakTime);}
    result[mode]={side:stats(side),delta:stats(delta),rattle:stats(rattle),waist:stats(waist),chestAngle:stats(chestAngles),peakTime,reach};
   }finally{r.dispose();}
  }
  report.cases.push(result);
 }
}
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
