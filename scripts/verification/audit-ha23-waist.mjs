import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {LabDistanceMotionCache} from '../../src/breach-lab-tracks.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../../src/equipment-weapon-assemblies.ts';
import {defaultCatalogReference} from '../../src/equipment-weapon-families.ts';
import {initialEquipmentLoadout,setEquipmentChoice} from '../../src/equipment-loadouts.ts';
import {WAIST_TO_CHEST} from '../../src/breach-waist-anchor.ts';
const report={schema:1,rateHz:120,comparison:'HA22 vs HA23 action waist displacement',cases:[]};
for(const track of ['door','reload-emergency','reload-retention','reload-interrupt','reload-shotgun']){
 const film=new LabDistanceMotionCache(track);
 for(const weapon of track==='reload-shotgun'?['shotgun']:['carbine','rifle','smg']){
  const result={track,weapon};
  for(const mode of ['ha22','ha23']){
   const r=createOperatorRig('ha23-audit','blue',true),configuration=selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),defaultCatalogReference(weapon).id),equipment=setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-carrier');
   let maxWaist=0,maxForward=0,maxJump=0,last=null,active=0,reach=0;
   try{for(let i=0;i<=480;i++){
    const seconds=i/120,{motion:m,feet,state}=film.sample(seconds);
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:0,weapon,reload:m.reload,reloadDuration:1.8,reloadMode:track==='reload-retention'?'retention':track==='reload-shotgun'?'shells':'emergency',lastThrowAt:-100,lastDoorAt:m.doorAt,doorPoint:track==='door'?{x:25.5,y:8}:undefined,doorMethod:'open',down:false,surrender:false,aiming:false,firing:false,aimBlend:0,turning:m.turning,deterministic:true,replayFeet:feet,gait:'walk',handlingIntent:'hold',equipment,weaponConfiguration:configuration,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,anchoredActionTorso:mode==='ha23'};
    poseOperator(r,p,0);
    const action=m.reload>0||track==='door'&&seconds-m.doorAt>=0&&seconds-m.doorAt<1.12;
    if(!action){last=null;continue;}
    active++;const waist=r.chest.position.clone().add(new THREE.Vector3(0,-WAIST_TO_CHEST,0).applyEuler(r.chest.rotation)).sub(r.hip.position);
    maxWaist=Math.max(maxWaist,waist.length());maxForward=Math.max(maxForward,Math.abs(waist.x));
    if(last)maxJump=Math.max(maxJump,waist.distanceTo(last));last=waist;reach+=r.arms.filter(a=>a.outOfReach).length;
   }
   if(mode==='ha23'){assert.ok(active>0);assert.ok(maxWaist<1e-6,track+' '+weapon+' waist '+maxWaist);}
   result[mode]={active,maxWaist,maxForward,maxJump,reach};
   }finally{r.dispose();}
  }
  report.cases.push(result);
 }
}
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}console.log(JSON.stringify(report,null,2));
