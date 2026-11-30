/** HA16 cumulative real-rig CPU + fixed-contact evidence. Not GPU FPS. */
import {performance} from 'node:perf_hooks';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import assert from 'node:assert/strict';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {captureAnimationQuality,compareAnimationFrames} from '../../src/breach-animation-quality.ts';
import {LabDistanceMotionCache,sampleLabTrack,sampleLabMovementImpulse,sampleLabMomentumChoreography,sampleLabPostureWeight} from '../../src/breach-lab-tracks.ts';
import {initialEquipmentLoadout,setEquipmentChoice,syncPrimaryWeapon} from '../../src/equipment-loadouts.ts';
import {initialWeaponConfiguration,selectWeaponFamilyPreset} from '../../src/equipment-weapon-assemblies.ts';
const args=process.argv.slice(2),quick=args.includes('--quick');
const out=args.includes('--out')?args[args.indexOf('--out')+1]:null;
const counts=quick?[2,8,16]:[2,8,16,32];
const tracks=['walk','run','stop','restart','posture-moving','reload-emergency','aim','idle-watch'];
const times=Array.from({length:quick?12:36},(_,i)=>.4+i/(quick?8:24));
const flags=Object.fromEntries(['Locomotion','LowerBody','Transition','Posture','Handling','Manipulation','Idle','Interaction','Trauma','Transport','EquipmentWeight'].map(k=>['authored'+k+'Preview',true]));
const configs=[['carbine','ar-m4a1'],['rifle','ak-akm'],['smg','hk-mp5a3'],['shotgun','r870-police-wood']].map(([weapon,preset])=>selectWeaponFamilyPreset(initialWeaponConfiguration(weapon),preset));
const light=setEquipmentChoice(setEquipmentChoice(initialEquipmentLoadout(),'armor','armor-none'),'backpack','backpack-none');
let heavy=setEquipmentChoice(light,'armor','armor-carrier');
heavy=setEquipmentChoice(heavy,'backpack','backpack-field');
heavy=setEquipmentChoice(heavy,'medical','medical-trauma');
const kits=configs.map(c=>[syncPrimaryWeapon(light,c.weapon),syncPrimaryWeapon(heavy,c.weapon)]);
const percentile=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.floor((v.length-1)*p)];
const nodes=rig=>{let n=0;rig.root.traverse(()=>n++);return n;};
const films=new Map(tracks.map(t=>[t,new LabDistanceMotionCache(t)]));
const input=(track,time,i,enabled)=>{
 const {motion:m,feet,state}=films.get(track).sample(time);
 const config=configs[i%configs.length];
 return {x:m.x,z:m.z,heading:m.heading,travelYaw:m.travelYaw,pelvisYaw:state.pelvisYaw,
  velocity:m.speed,seconds:time,stride:time*40,posture:m.posture,injury:m.injury,
  weapon:config.weapon,weaponConfiguration:config,equipment:kits[i%configs.length][i%2],
  reload:m.reload,reloadDuration:1.8,reloadMode:'emergency',lastThrowAt:m.throwAt,lastDoorAt:m.doorAt,
  down:m.down,surrender:false,aiming:m.aim>.3,firing:false,aimBlend:m.aim,turning:m.turning,
  deterministic:true,poseV3Preview:true,poseV4ReloadPreview:true,poseDiagnostics:false,
  replayFeet:feet,hybridSupport:true,gait:track==='run'?'run':'walk',
  acceleration:(m.speed-sampleLabTrack(track,Math.max(0,time-1/60)).speed)*60,
  motionImpulse:sampleLabMovementImpulse(track,time),momentumChoreography:sampleLabMomentumChoreography(track,time),
  authoredPostureWeight:sampleLabPostureWeight(track,time),precontact:track==='idle-watch'?'watch':undefined,
  ...(enabled?flags:{})};
};
const report={schema:1,revision:process.env.GITHUB_SHA??null,environment:{node:process.version,platform:process.platform,arch:process.arch},
 counts,tracks,framesPerTrack:times.length,measurements:[],seek:[],regressions:[],
 notes:['CPU timing excludes input generation and QA snapshots; observational only',
 'Heap delta is process-wide and GC-dependent, not per-frame allocation',
 'Node counts are scene graph objects, not draw submissions',
 'Deterministic rig fixtures use real recorded contacts, not a live mission or physical device']};
for(const count of counts){
 for(const enabled of [false,true]){
  const rigs=Array.from({length:count},(_,i)=>createOperatorRig('ha16-'+i,'blue',true));
  const samples=[];let poses=0;
  const heapBefore=process.memoryUsage().heapUsed;
  try{
   for(const track of tracks){
    for(const t of [.1,.2,.3])for(let i=0;i<count;i++)poseOperator(rigs[i],input(track,t,i,enabled),0);
    for(const t of times){
     const inputs=rigs.map((_,i)=>input(track,t,i,enabled));
     const before=JSON.stringify(inputs.map(p=>p.replayFeet));
     const start=performance.now();
     for(let i=0;i<count;i++)poseOperator(rigs[i],inputs[i],0);
     samples.push((performance.now()-start)/count);poses+=count;
     assert.equal(JSON.stringify(inputs.map(p=>p.replayFeet)),before,'mutated recorded feet');
    }
    for(const rig of rigs){const q=captureAnimationQuality(rig,times.at(-1));assert.equal(q.slotCount,30);assert.equal(q.invalidSlots,0);}
   }
   report.measurements.push({actors:count,mode:enabled?'authored':'procedural',poses,
    p50MsPerPose:percentile(samples,.5),p95MsPerPose:percentile(samples,.95),maxMsPerPose:Math.max(...samples),
    sceneNodes:rigs.reduce((n,r)=>n+nodes(r),0),heapDeltaBytes:process.memoryUsage().heapUsed-heapBefore});
  }finally{for(const r of rigs)r.dispose();}
 }
}
for(const track of tracks){
 const a=createOperatorRig('ha16-seek','blue',true),b=createOperatorRig('ha16-seek','blue',true);
 try{
  for(const seconds of [.55,1.1,2.25]){
   const p=input(track,seconds,1,true),base=input(track,seconds,1,false);
   poseOperator(a,base,0);poseOperator(b,p,0);
   const baseline=captureAnimationQuality(a,seconds),first=captureAnimationQuality(b,seconds);
   // HA3 explicitly authors airborne pitch without changing the ankle
   // location. Compare every shoe position, and all quaternion components
   // on grounded feet only (same accepted contract as HA3's rig test).
   const shoeDelta=Math.max(...[0,1].flatMap(i=>{
    const id='leg-'+i+'-shoe',n=p.replayFeet[i].contact?7:3;
    return first.slots[id].slice(0,n).map((v,k)=>Math.abs(v-baseline.slots[id][k]));
   }));
   const airborneRotationDelta=Math.max(0,...[0,1].filter(i=>!p.replayFeet[i].contact).flatMap(i=>{
    const id='leg-'+i+'-shoe';
    return first.slots[id].slice(3,7).map((v,k)=>Math.abs(v-baseline.slots[id][k+3]));
   }));
   poseOperator(b,p,0);const paused=compareAnimationFrames(first,captureAnimationQuality(b,seconds));
   poseOperator(b,input(track,3.4,1,true),1/30);
   poseOperator(b,p,-1);const rewind=compareAnimationFrames(first,captureAnimationQuality(b,seconds));
   const record={track,seconds,shoeDelta,airborneRotationDelta,paused,rewind,baselineAnkleGap:baseline.ankleGap,authoredAnkleGap:first.ankleGap,
    baselineUnreachable:baseline.unreachableLegs,authoredUnreachable:first.unreachableLegs};
   report.seek.push(record);
   if(paused.frozenDrift||rewind.frozenDrift||shoeDelta>1e-6||first.unreachableLegs>baseline.unreachableLegs||first.ankleGap>baseline.ankleGap+.10)
    report.regressions.push({track,seconds,shoeDelta,paused:paused.frozenDrift,rewind:rewind.frozenDrift,
     ankleDelta:first.ankleGap-baseline.ankleGap,unreachableDelta:first.unreachableLegs-baseline.unreachableLegs});
  }
 }finally{a.dispose();b.dispose();}
}
if(out){mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({measurements:report.measurements,regressions:report.regressions},null,2));
if(report.regressions.length)throw Error('HA16 cumulative contact or seek regressions: '+report.regressions.length);
