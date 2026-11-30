/** Dense real-rig temporal census. Compare fractional Lab sampling against
 * the previous 60 Hz hold-at-phase-boundary path, with identical authored
 * layers, gear, root time and fixed-step evidence. Observational peaks only. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {captureAnimationQuality} from '../../src/breach-animation-quality.ts';
import {LabDistanceMotionCache,recordedFeet,sampleLabMovementImpulse,sampleLabMomentumChoreography,sampleLabPostureWeight} from '../../src/breach-lab-tracks.ts';
const tracks=['walk','run','stop','restart','strafe-reverse','pivot-reverse','posture-moving','crouch-walk','squeeze'];
const report={schema:1,rateHz:120,units:'model units / radians per display frame',tracks:[],notes:['Only fractional Lab sampler differs between modes; not a total HA17 performance A/B','Peaks are observational, not arbitrary animation thresholds. Contact transitions and active actions may intentionally move quickly.','No real-device or GPU timing claim.']};
const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a[3]*b[3]+a[4]*b[4]+a[5]*b[5]+a[6]*b[6])));
const position=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const scratch=new THREE.Vector3();
for(const track of tracks){
 const film=new LabDistanceMotionCache(track),results={track};
 for(const mode of ['previous','continuous']){
  const rig=createOperatorRig('ha17-temporal','blue',true);
  const metric={maxFootFrameDelta:0,maxHipFrameDelta:0,maxTorsoFrameRotation:0,maxHeadFrameRotation:0,maxContactAnchorError:0,stationaryContactFrameCount:0,peakTorsoTime:0,peakFootTime:0,peakContactTime:0,contactSubstitutionFrames:0,invalidFrames:0};
  let prior=null;
  try{
   for(let tick=0;tick<=4*120;tick++){
    const seconds=tick/120,{motion:m,feet:current,state}=film.sample(seconds);
    const frame=Math.floor(seconds*60+1e-8),feet=mode==='previous'?recordedFeet(film.targets,seconds):current;
    const p={x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,
     pelvisYaw:mode==='previous'?film.frames[frame].pelvisYaw:state.pelvisYaw,
     velocity:m.speed,seconds,stride:seconds*40,posture:m.posture,injury:m.injury,weapon:'carbine',
     reload:0,reloadDuration:1.8,lastThrowAt:-100,lastDoorAt:-100,down:false,surrender:false,
     aiming:m.aim>.3,firing:false,aimBlend:m.aim,turning:m.turning,deterministic:true,replayFeet:feet,
     hybridSupport:true,gait:track==='run'?'run':track==='squeeze'?'squeeze':'walk',
     authoredLocomotionPreview:true,authoredLowerBodyPreview:true,authoredTransitionPreview:true,authoredPosturePreview:true,
     authoredPostureWeight:sampleLabPostureWeight(track,seconds),
     momentumChoreography:sampleLabMomentumChoreography(track,seconds),motionImpulse:sampleLabMovementImpulse(track,seconds),
     poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false};
    rig.root.position.set(m.x,0,m.z);poseOperator(rig,p,0);rig.root.updateMatrixWorld(true);
    const q=captureAnimationQuality(rig,seconds);
    if(q.invalidSlots||q.slotCount!==30)metric.invalidFrames++;
    if(prior){
     const torso=angle(prior.slots.chest,q.slots.chest);
     if(torso>metric.maxTorsoFrameRotation){metric.maxTorsoFrameRotation=torso;metric.peakTorsoTime=seconds;}
     metric.maxHeadFrameRotation=Math.max(metric.maxHeadFrameRotation,angle(prior.slots.head,q.slots.head));
     metric.maxHipFrameDelta=Math.max(metric.maxHipFrameDelta,position(prior.slots.pelvis,q.slots.pelvis));
     for(let i=0;i<2;i++){
      const f=feet[i],old=prior.feet[i],d=Math.hypot(f.position.x-old.position.x,f.position.y-old.position.y,f.height-old.height);
      if(d>metric.maxFootFrameDelta){metric.maxFootFrameDelta=d;metric.peakFootTime=seconds;}
      if(f.contact&&old.contact&&f.position.x===old.position.x&&f.position.y===old.position.y){
       metric.stationaryContactFrameCount++;
       const actual=rig.feet[i].shoe.getWorldPosition(scratch);
       const error=Math.hypot(actual.x-f.position.x,actual.z-f.position.y);
       if(error>metric.maxContactAnchorError){metric.maxContactAnchorError=error;metric.peakContactTime=seconds;}
       if(error>1e-4)metric.contactSubstitutionFrames++;
      }
     }
    }
    prior={slots:q.slots,feet};
   }
   assert.equal(metric.invalidFrames,0,track+' '+mode);
  }finally{rig.dispose();}
  results[mode]=metric;
 }
 report.tracks.push(results);
}
const out=process.argv[process.argv.indexOf('--out')+1];if(process.argv.includes('--out')&&out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
