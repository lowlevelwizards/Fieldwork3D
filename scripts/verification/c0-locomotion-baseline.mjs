/** C0 observation only: actual authored commands, 60 Hz game motor,
 * production MissionRecorder and real rig. No renderer/GPU FPS claim.
 * Keep full traces so a failure can be traced to the motor, contact
 * timeline or final rig, instead of tuning from an aggregate alone.
 */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {Vector3} from 'three';
import {captureAnatomy} from './c5-anatomy-witness.mjs';
const observeAnatomy=process.argv.includes('--c5-anatomy');
const verifyCrisp=process.argv.includes('--crisp');
import {withTemporarySiteGeometry,activeSite,WALLS,COVER} from '../../src/breach-core.ts';
import {sessionWorldGeometry} from '../../src/breach-world-context.ts';
import {footAnchorReachable} from '../../src/breach-navigation.ts';
import {newSession,team,planMove,planCivilianInteraction,planWatch,planWait,stepSession,toggling} from '../../src/breach-game.ts';
import {createCivilian} from '../../src/breach-civilian-types.ts';
import {MissionRecorder} from '../../src/breach-replay.ts';
import {observeFacingTicks} from '../../src/breach-facing-authority.ts';
import {createOperatorRig,poseOperator} from '../../src/breach-operator-rig.ts';
import {captureAnimationQuality} from '../../src/breach-animation-quality.ts';
import {gaitFootDiagnostic} from '../../src/breach-gait-geometry.ts';
import {LEG_ANKLE_HEIGHT} from '../../src/breach-leg-geometry.ts';
import {stage1Snapshot,stage1DoorSite} from '../../tests/fixtures/breach-stage1-contract-runner.mjs';

const h=1/60,pt=(x,y)=>({x,y});
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const r=x=>Number(x.toFixed(6));
const xyz=v=>[r(v.x),r(v.y),r(v.z)];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const site={
 seed:1807,name:'C0 OPEN MOVEMENT',layout:'corridor',training:true,
 rooms:[],roomCount:0,doors:[],cover:[],walls:[],
 entrance:pt(120,120),spawn:[pt(120,120),pt(115,220),pt(135,240),pt(145,260)],
 enemies:[],windows:[],objective:pt(330,120),extract:pt(330,120),
 bounds:{minX:0,minY:0,maxX:400,maxY:320}
};
const cases=[
 {name:'forward-stop',setup:(s,a)=>{assert.ok(planMove(s,a.id,pt(205,120)));}},
 {name:'corner-reversal',setup:(s,a)=>{
  for(const p of [pt(185,120),pt(185,175),pt(120,175)])
   assert.ok(planMove(s,a.id,p));
 }},
 {name:'watch-moving-lateral',setup:(s,a)=>{
  assert.ok(planWatch(s,a.id,pt(120,35),undefined,'here'));
  assert.ok(planMove(s,a.id,pt(205,120)));
 }},
 {name:'watch-pivot-180',setup:(s,a)=>{
  assert.ok(planWatch(s,a.id,pt(40,120),undefined,'here'));
 }},
 {name:'watch-moving-reverse',setup:(s,a)=>{
  assert.ok(planWatch(s,a.id,pt(300,120),undefined,'here'));
  assert.ok(planMove(s,a.id,pt(55,120)));
 }},
 {name:'corner-reversal-extended',settle:6,ticks:720,setup:(s,a)=>{
  for(const p of [pt(185,120),pt(185,175),pt(120,175)])
   assert.ok(planMove(s,a.id,p));
 }},
 {name:'corner-reversal-mirrored',settle:6,ticks:720,setup:(s,a)=>{
  for(const p of [pt(185,120),pt(185,65),pt(120,65)])
   assert.ok(planMove(s,a.id,p));
 }},
 {name:'watch-pivot-180-extended',settle:6,ticks:540,setup:(s,a)=>{
  assert.ok(planWatch(s,a.id,pt(40,120),undefined,'here'));
 }},
 {name:'watch-pivot-opposite',settle:6,ticks:540,setup:(s,a)=>{
  a.heading=Math.PI;a.weaponYaw=Math.PI;
  assert.ok(planWatch(s,a.id,pt(300,120),undefined,'here'));
 }},
 {name:'hinged-threshold',site:stage1DoorSite(),settle:3,ticks:900,setup:(s,a)=>{
  assert.ok(planMove(s,a.id,pt(310,350)));
 }},
 {name:'corner-reversal-aligned-world',alignWorld:true,settle:6,ticks:720,setup:(s,a)=>{
  for(const p of [pt(185,120),pt(185,175),pt(120,175)])
   assert.ok(planMove(s,a.id,p));
 }},
 {name:'corner-mirrored-aligned-world',alignWorld:true,settle:6,ticks:720,setup:(s,a)=>{
  for(const p of [pt(185,120),pt(185,65),pt(120,65)])
   assert.ok(planMove(s,a.id,p));
 }},
 {name:'post-evacuation-watch',settle:4,setup:(s,a)=>{
  const person=createCivilian({id:'civ:movement-witness',role:'resident',persona:'steady',
   activity:'waiting',position:pt(120,137),heading:0,roomId:'open',appearanceSeed:5});
  person.state='compliant';s.civilians.push(person);
  assert.ok(planCivilianInteraction(s,a.id,person.id,'evacuate'));
  assert.ok(planWatch(s,a.id,pt(40,120),undefined,'here'));
  assert.ok(planMove(s,a.id,pt(185,120)));
 },check:(s,a)=>{
   assert.ok(s.civilians[0].directedMovement?.kind==='evacuate'||
     s.civilians[0].state==='evacuated','EVACUATE must execute before checking movement');
   assert.deepEqual(a.aimInstruction?.point,pt(40,120));
   assert.ok(a.p.x>175);
 }},
 {name:'hinged-threshold-aligned-world',alignWorld:true,site:stage1DoorSite(),settle:3,ticks:900,setup:(s,a)=>{
  assert.ok(planMove(s,a.id,pt(310,350)));
 }}
];
const makePose=(s,a,m)=>({
 x:a.p.x,z:a.p.y,heading:a.heading,velocity:a.velocity,seconds:s.seconds,
 stride:a.stride??0,posture:a.posture,injury:a.injuryStage,weapon:a.weapon,
 weaponConfiguration:a.weaponConfiguration,equipment:a.equipment,wardrobe:a.wardrobe,
 reload:a.reload,reloadDuration:1.8,lastDoorAt:a.lastDoorAt??-100,lastThrowAt:a.lastThrowAt??-100,
 down:a.health<=0,surrender:!!a.surrendered,aiming:a.aim>.2,aimBlend:a.aim,
 firing:false,turning:a.turning,shotHeading:a.weaponYaw,
 gait:a.squeeze?'squeeze':a.pace==='run'?'run':'walk',
 blocked:a.blockedTime>.14&&a.nav.length>0,
 contactTimeline:'historical',replayFeet:m.feet[a.id],travelYaw:m.travelYaw[a.id],pelvisYaw:m.pelvisYaw[a.id],
 acceleration:m.acceleration[a.id],motionImpulse:m.momentum[a.id],
 hybridSupport:true,poseV3Preview:true,poseV4ReloadPreview:true,
 poseDiagnostics:false,poseContactAudit:true,deterministic:true
});
/** Actual visible shell vertices, not an assumed box at the ankle.
 * Lowest world-space vertices provide a floor-height witness; their centroid
 * is not a persistent sole contact ID during roll, so report flat phases
 * separately and do not interpret a changed rolling centroid as sliding. */
function soleWitness(shoe){
 let min=Infinity,vertices=0;
 const low=new Vector3(),v=new Vector3();
 let count=0;
 shoe.traverseVisible(node=>{
  const position=node.geometry?.getAttribute('position');
  if(!position)return;
  for(let j=0;j<position.count;j++){
   v.fromBufferAttribute(position,j).applyMatrix4(node.matrixWorld);
   vertices++;
   if(v.y<min-1e-5){min=v.y;low.copy(v);count=1;}
   else if(Math.abs(v.y-min)<=1e-5){low.add(v);count++;}
  }
 });
 return count?{minY:r(min),lowestCentroid:xyz(low.multiplyScalar(1/count)),vertices}:null;
}
function capture(s,a,m,rig,previous,evidence){
 const pose=makePose(s,a,m),substitutions=[],legFrames=[],pelvisRequests=[],pelvisConstraints=[];
 pose.observeContactRecovery=w=>substitutions.push(w);
 pose.observeLegFrame=w=>legFrames.push(w);
 pose.observePelvisRequest=w=>pelvisRequests.push(w);
 pose.observePelvisConstraint=w=>pelvisConstraints.push(w);
 assert.ok(pose.replayFeet,'missing production foot evidence');
 rig.root.position.set(a.p.x,0,a.p.y);
 const start=performance.now();poseOperator(rig,pose,h);
 const cpuMs=performance.now()-start;
 rig.root.updateMatrixWorld(true);
 const quality=captureAnimationQuality(rig,s.seconds);
 assert.equal(legFrames.length,2,'final leg frame evidence missing');
 assert.equal(pelvisRequests.at(-1)?.stage,'published');
 const expected=pose.replayFeet;
 const actual=rig.feet.map(f=>xyz(f.shoe.getWorldPosition(new Vector3())));
 const soles=rig.feet.map(f=>soleWitness(f.shoe));
 const knees=rig.feet.map(f=>xyz(f.upper.localToWorld(new Vector3(0,.5,0))));
 const hips=rig.feet.map(f=>xyz(f.upper.localToWorld(new Vector3(0,-.5,0))));
 const feet=expected.map((f,i)=>({
  phase:f.phase,contact:f.contact,reason:f.reason??null,progress:r(f.progress??0),
  eventIndex:evidence[i].eventIndex,supportIndex:evidence[i].supportIndex,
  validity:evidence[i].validity,displaySubstitution:substitutions.find(w=>w.index===i)?.reason??null,
  anchor:[r(f.position.x),r(LEG_ANKLE_HEIGHT+f.height),r(f.position.y)],
  yaw:r(f.worldYaw),pitch:r(f.pitch??0),actual:actual[i],
  solverAnchor:xyz(rig.feet[i].anchor),
  knee:knees[i],hip:hips[i],ankleGap:r(rig.legGap[i]),sole:soles[i],
  flatSoleDrift:previous&&f.phase==='planted'&&previous.feet[i].phase==='planted'&&
    soles[i]&&previous.feet[i].sole?r(dist(soles[i].lowestCentroid,previous.feet[i].sole.lowestCentroid)):null,
  bridge:rig.feet[i].ankleLink.visible,
  anchorMismatch:r(dist(actual[i],[f.position.x,LEG_ANKLE_HEIGHT+f.height,f.position.y])),
  plantedDrift:previous&&f.contact&&previous.feet[i].contact?
    r(dist(actual[i],previous.feet[i].actual)):null,
  scheduledDrift:previous&&f.contact&&previous.feet[i].contact?
    r(dist([f.position.x,0,f.position.y],[previous.feet[i].anchor[0],0,previous.feet[i].anchor[2]])):null
 }));
 const gait=gaitFootDiagnostic(expected,-pose.pelvisYaw);
 // Measure the displayed chains as well as recorded contacts. A substituted
 // anchor may look anatomically crossed even if the recorded feet pass SAT.
 const lateralGapFor=points=>{
  const heading=-rig.legacyYaw;
  return (points[1][0]-points[0][0])*-Math.sin(heading)+
    (points[1][2]-points[0][2])*Math.cos(heading);
 };
 const row={t:r(s.seconds),root:[r(a.p.x),r(a.p.y)],velocity:r(a.velocity),
  motorHeading:r(a.heading),weaponYaw:r(a.weaponYaw),travelYaw:r(pose.travelYaw),
  pelvisYaw:r(pose.pelvisYaw),actualPelvisYaw:r(rig.legacyYaw),
  headingLag:r(Math.abs(delta(a.heading,-pose.pelvisYaw))),
  motorDelta:previous?r(delta(previous.motorHeading,a.heading)):0,
  turningError:r(a.turning),order:a.plan[0]?.kind??null,blocked:r(a.blockedTime),
  lateralGap:r(gait.lateralGap),bootClearance:r(gait.outlineClearance),
  displayedAnkleLateralGap:r(lateralGapFor(actual)),
  displayedKneeLateralGap:r(lateralGapFor(knees)),
  feet,legFrames,pelvisRequests,pelvisConstraints,gripError:r(quality.gripError),invalidSlots:quality.invalidSlots,
  unreachableLegs:quality.unreachableLegs,cpuMs:r(cpuMs)};
 if(observeAnatomy)row.anatomy=captureAnatomy(rig,pose,quality);
 assert.equal(row.invalidSlots,0,'nonfinite pose output '+s.seconds);
 return row;
}
function summarize(rows,diagnostics){
 const max=f=>Math.max(0,...rows.map(f));
 const flat=rows.flatMap(row=>row.feet);
 const times=rows.map(row=>row.cpuMs).sort((a,b)=>a-b);
 const counts=(events,key)=>Object.fromEntries([...new Set(events.map(e=>e[key]))].map(k=>[k,events.filter(e=>e[key]===k).length]));
 const results=diagnostics.filter(e=>e.kind==='result');
 const candidates=diagnostics.filter(e=>e.kind==='candidate');
 let longestRejected=0,run=0;
 for(const e of results){run=e.valid?0:run+1;longestRejected=Math.max(longestRejected,run);}
 const settled=rows.findLastIndex(row=>row.velocity>.05||row.headingLag>.12||row.feet.some(f=>f.phase!=='planted'||f.anchorMismatch>.01));
 const settleAt=settled+1<rows.length?rows[settled+1].t:null;
 const soleSamples=flat.filter(f=>f.sole);
 return {frames:rows.length,duration:rows.at(-1).t,
  distance:r(rows.slice(1).reduce((sum,row,i)=>sum+Math.hypot(row.root[0]-rows[i].root[0],row.root[1]-rows[i].root[1]),0)),
  maxHeadingLagRad:max(row=>row.headingLag),
  terminalCoherentStanceAt:settleAt,
  stepRequests:results.length,acceptedSteps:results.filter(e=>e.valid).length,
  rejectedSteps:results.filter(e=>!e.valid).length,longestRejectedRequestRun:longestRejected,
  candidateVetoes:counts(candidates,'veto'),
  noRequestReasons:counts(diagnostics.filter(e=>e.kind==='decision'),'status'),
  soleSamples:soleSamples.length,
  minVisibleFootwearY:soleSamples.length?Math.min(...soleSamples.map(f=>f.sole.minY)):null,
  maxFlatSoleDrift:Math.max(0,...flat.map(f=>f.flatSoleDrift??0)),
  crossedFrames:rows.filter(row=>row.lateralGap<0).length,
  displayedAnkleCrossFrames:rows.filter(row=>row.displayedAnkleLateralGap<0).length,
  displayedKneeCrossFrames:rows.filter(row=>row.displayedKneeLateralGap<0).length,
  anchorMismatchFrames:rows.filter(row=>row.feet.some(f=>f.anchorMismatch>.01)).length,
  sourceInvalidFrames:rows.filter(row=>row.feet.some(f=>f.validity!=='valid')).length,
  displaySubstitutionFrames:rows.filter(row=>row.feet.some(f=>f.displaySubstitution!==null)).length,
  supportIdentityDriftFrames:rows.slice(1).filter((row,j)=>row.feet.some((f,i)=>f.supportIndex!==null&&f.supportIndex===rows[j].feet[i].supportIndex&&f.scheduledDrift>.00001)).length,
  finalHeadingLagRad:rows.at(-1).headingLag,
  headingLagOver90Frames:rows.filter(row=>row.headingLag>Math.PI/2).length,
  scheduledBootOverlapFrames:rows.filter(row=>row.bootClearance<0).length,
  ankleBridgeFrames:rows.filter(row=>row.feet.some(f=>f.bridge)).length,
  unreachableLegFrames:rows.filter(row=>row.unreachableLegs>0).length,
  maxAnkleGap:Math.max(...flat.map(f=>f.ankleGap)),
  finalConstraintFrames:rows.filter(row=>row.pelvisConstraints.length>0).length,
  finalConstraintCorrections:rows.filter(row=>row.pelvisConstraints.some(w=>dist(w.request,w.resolved)>1e-6)).length,
  finalConstraintResidualFrames:rows.filter(row=>row.pelvisConstraints.some(w=>!w.feasible)).length,
  maxFinalConstraintShift:max(row=>Math.max(0,...row.pelvisConstraints.map(w=>dist(w.request,w.resolved)))),
  maxGripError:max(row=>row.gripError),
  validSourceUnreachableFrames:rows.filter(row=>row.feet.every(f=>f.validity==='valid')&&row.legFrames.some(f=>!f.reached)).length,
  validSourceSupportingReachViolationFrames:rows.filter(row=>row.legFrames.some((f,i)=>f.contact&&!f.reached&&row.feet[i].validity==='valid')).length,
  maxHipOriginMismatch:max(row=>Math.max(...row.legFrames.map(f=>Math.abs(f.visibleHip[0]-f.hip[0])))),
  maxPublishedHipChange:max(row=>dist(row.pelvisRequests.find(w=>w.stage==='pre-ik').hip,row.pelvisRequests.at(-1).hip)),
  maxAnchorMismatch:Math.max(...flat.map(f=>f.anchorMismatch)),
  maxConsecutiveContactDrift:Math.max(0,...flat.map(f=>f.plantedDrift??0)),
  maxConsecutiveScheduledDrift:Math.max(0,...flat.map(f=>f.scheduledDrift??0)),
  p50PoseCpuMs:times[Math.floor((times.length-1)*.5)],
  p95PoseCpuMs:times[Math.floor((times.length-1)*.95)]
 };
}
const reports=[];
for(const scenario of cases){
 if(scenario.name==='post-evacuation-watch'&&!verifyCrisp)continue;
 const result=withTemporarySiteGeometry(scenario.alignWorld?structuredClone(scenario.site??site):null,()=>{
  const s=newSession(0,undefined,'full-view','standard','hold',structuredClone(scenario.site??site));
  const a=team(s)[0];a.heading=0;a.weaponYaw=0;
  scenario.setup(s,a);assert.ok(planWait(s,a.id,scenario.settle??2));
  const recorder=new MissionRecorder(),rig=createOperatorRig(a.id,'blue',true);
  const frames=[],outcomes=[],diagnostics=[],facing=[];
  observeFacingTicks(a,frame=>facing.push({t:s.seconds,...frame}));
  // Read-only control: compare the existing global clearance decision with
  // the authoritative session geometry for the same candidate. Does not
  // change the existing planner result or rerun any gait step.
  const world=sessionWorldGeometry(s);
  const geometryContext={globalSite:activeSite()?.name??null,sessionSite:s.site?.name??null,
    globalWalls:WALLS.length,sessionWalls:world.walls.length,
    globalCover:COVER.length,sessionCover:world.cover.length};
  let globalRejectSessionAccept=0,globalAcceptSessionReject=0;
  recorder.motion.setGaitDiagnosticObserver(a.id,event=>{
   if(event.kind==='candidate'){
    const globalAllowed=footAnchorReachable(a.p,event.position,s.doors);
    const sessionAllowed=footAnchorReachable(a.p,event.position,s.doors,world);
    assert.equal(event.veto!=='geometry',sessionAllowed,'recorder uses session clearance');
    if(!globalAllowed&&sessionAllowed)globalRejectSessionAccept++;
    if(globalAllowed&&!sessionAllowed)globalAcceptSessionReject++;
    diagnostics.push({...event,sessionAllowed});
   }else diagnostics.push(event);
  });
  try{
   recorder.capture(s,true);
   const sample=()=>{
    const m=recorder.motion.presentation(s.seconds,[a.id],false,true,true);
    const evidence=recorder.motion.contactEvidence(a.id,s.seconds,a.p);
    assert.ok(evidence,'missing C2 support identity');
    assert.deepEqual(evidence.map(f=>f.target),m.feet[a.id]);
    frames.push(capture(s,a,m,rig,frames.at(-1),evidence));
    outcomes.push(stage1Snapshot(s));
   };
   sample();toggling(s);
   for(let tick=0;tick<(scenario.ticks??420)&&s.phase==='running';tick++){
    const before=s.seconds;stepSession(s,h);
    if(s.seconds===before)break;
    recorder.capture(s);sample();
    if(a.plan.length===0)break;
   }
   assert.ok(frames.length>10,'scenario did not execute: '+scenario.name);
   scenario.check?.(s,a);
   // A repeat/backward lookup must not alter recorded contact evidence.
   const end=frames.at(-1).t;
   const t=end*.5;
   const first=recorder.motion.presentation(t,[a.id],false);
   recorder.motion.presentation(end,[a.id],false);
   recorder.motion.presentation(0,[a.id],false);
   assert.deepEqual(recorder.motion.presentation(t,[a.id],false),first);
   const archive=recorder.motion.toArchive();
   const track=archive.actors.find(track=>track.id===a.id);
   return {name:scenario.name,summary:{...summarize(frames,diagnostics),globalRejectSessionAccept,globalAcceptSessionReject,geometryContext},
    outcomeHash:hash(outcomes),contactHash:hash(track),frames,diagnostics,facing};
  }finally{observeFacingTicks(a);rig.dispose();}
 });
 reports.push(result);
}
// Frozen hashes from the first C0 trace, before any instrumentation.
const frozen=[
 ['forward-stop','79e40f9a340d309fd310d4127e1e693361435bbceecfc159552283cb878da62a','b29485e8883b016d2b475c931740835a76b8d99b940fbb7f5f36399932fa3411'],
 ['corner-reversal','3a5e4d3486e158b0b59c5cc8ac57c93b237a36cf5742be20f6c6812373926316','a4491a11c4ace0eb72ef98cfd30fbe6fa9244bdaec42c8588e8ecb7cea003f09'],
 ['watch-moving-lateral','a1f5559165f7ba37cf53599ba06214d4972ed67a1ca4e4c661a90b064b0a2c14','7e65023d76c9f38d198db048735220ae8604a2d57e92a42cde82fa56600c36c1'],
 ['watch-pivot-180','bfa9f333005288cafc56c5ce227a22ed6f9181d16957120ef26817e8e4899323','5016566a073ed3255fa71a608faabfdd4bace347eeca365bc5b609c052852b7d'],
 ['watch-moving-reverse','fdf2ee7d83270b7054d4e59a86dcdc7784ba2978d84ae02fdd6747f728327194','226bf93b9d61be3a43a3c984f3c3af57ce41475e862cccfd0b360ab8051295f3']
];
const parity=frozen.map(([name,outcomeHash,contactHash])=>{
 const actual=reports.find(r=>r.name===name);
 return {name,outcomes:actual?.outcomeHash===outcomeHash,contacts:actual?.contactHash===contactHash};
});
const worldControls=[
 ['corner-reversal-extended','corner-reversal-aligned-world'],
 ['corner-reversal-mirrored','corner-mirrored-aligned-world'],
 ['hinged-threshold','hinged-threshold-aligned-world']
].map(([reference,control])=>{
 const a=reports.find(r=>r.name===reference),b=reports.find(r=>r.name===control);
 return {reference,control,sameOutcomes:a.outcomeHash===b.outcomeHash,
   sameContacts:a.contactHash===b.contactHash};
});
if(verifyCrisp){
 const scenario=name=>reports.find(r=>r.name===name);
 for(const name of ['forward-stop','watch-moving-lateral','watch-moving-reverse']){
   const {frames,summary}=scenario(name);
   const start=frames.find(f=>Math.hypot(f.root[0]-frames[0].root[0],f.root[1]-frames[0].root[1])>.02);
   const unload=frames.find(f=>f.feet.some(foot=>foot.phase==='unloading'));
   assert.ok(start&&unload&&unload.t-start.t<=.05,name+' initial weight transfer lag');
   assert.equal(summary.sourceInvalidFrames,0,name+' slipped out of reach');
 }
 for(const name of ['watch-pivot-180-extended','watch-pivot-opposite']){
   const {summary}=scenario(name);
   assert.ok(summary.terminalCoherentStanceAt!==null&&summary.terminalCoherentStanceAt<1.5,
     name+' slow turn settle');
   assert.ok(summary.acceptedSteps<=7,name+' excessive pivot steps');
 }
 for(const name of ['corner-reversal-extended','corner-reversal-mirrored','post-evacuation-watch']){
   const {summary}=scenario(name);
   assert.equal(summary.sourceInvalidFrames,0,name+' invalid support');
   assert.equal(summary.supportIdentityDriftFrames,0,name+' sliding planted support');
   assert.equal(summary.displayedAnkleCrossFrames+summary.displayedKneeCrossFrames,0,name+' legs crossed');
   assert.ok(summary.terminalCoherentStanceAt!==null,name+' never settled');
 }
}
const report={schema:1,stage:'C4.3',baseline:'1b531e5b87e1cebc4d4f4a48aed322f0b365c9ed',
 clock:'simulation 60Hz; deterministic rig at exact tick; no interpolated scene',
 environment:{node:process.version,platform:process.platform,arch:process.arch},
 limitations:['Real motor and recorder, minimal rig adapter; not full tactical renderer or mobile GPU.',
 'Visible lowest shell vertices measure footwear floor height; flat phase centroid drift is not a rolling sole contact ID.',
 'Consecutive contact can include a full phase transition; investigate trace before classifying drift.',
 'CPU timings are observational. Existing defects are reported, not hidden by new thresholds.',
 'Aligned-world controls intentionally activate matching legacy geometry; reference cases retain prior setup. Extra session clearance probes are diagnostic only.'],
 cases:reports.filter(c=>c.name!=='post-evacuation-watch'),parity,worldControls,
 ...(verifyCrisp?{firstPass:reports.filter(c=>c.name==='post-evacuation-watch')}:{})};
const outArg=process.argv.indexOf('--out');
if(outArg>=0){const file=process.argv[outArg+1];assert.ok(file);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(reports.map(({name,summary,outcomeHash,contactHash})=>({name,summary,outcomeHash,contactHash})),null,2));

console.log('Frozen baseline parity',JSON.stringify(parity));
// C1 deliberately corrects wrong-world contact hashes; never rebaseline outcomes.
if(parity.some(p=>!p.outcomes))process.exitCode=1;

console.log('World-context controls',JSON.stringify(worldControls));
if(worldControls.some(p=>!p.sameOutcomes||!p.sameContacts))process.exitCode=1;
const alignedBaseline=[['corner-reversal-aligned-world','286b9cf20a38e69387963c4cf166b41241bf9ea57d3e18b5495c9d624171af36'],['corner-mirrored-aligned-world','14a9af008386dcecddea570e288452c294d0db6cdc378770dcf2a56082f06d1f'],['hinged-threshold-aligned-world','ef62bf61631039ad6a9c3bd0ebe0278e0d2163b2c72f06ac470b9a0d082c6bc7']];
const alignedParity=alignedBaseline.map(([name,hash])=>({name,contacts:reports.find(r=>r.name===name)?.contactHash===hash}));
console.log('C0 aligned contact parity',JSON.stringify(alignedParity));
// C3 intentionally changes authored contacts. The C2 worktree must still
// pass the original strict aligned gate; C3 has an independent comparison.
if(!process.argv.includes('--c3')&&alignedParity.some(p=>!p.contacts))process.exitCode=1;
console.log('Facing evidence',JSON.stringify(reports.map(({name,facing})=>({name,ticks:facing.length,commits:facing.reduce((s,f)=>s+f.commits,0),multipleCommits:facing.filter(f=>f.commits>1).length,maxActualRate:Math.max(0,...facing.map(f=>Math.abs(f.angularRate)))}))));
if(reports.some(r=>r.facing.some(f=>f.commits>1)))process.exitCode=1;
