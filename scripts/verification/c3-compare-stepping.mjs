import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [basePath,headPath,out]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const base=read(basePath),head=read(headPath);
assert.equal(base.cases.length,13);assert.equal(head.cases.length,13);
const keys=['acceptedSteps','rejectedSteps','longestRejectedRequestRun','sourceInvalidFrames','displaySubstitutionFrames','displayedAnkleCrossFrames','displayedKneeCrossFrames','supportIdentityDriftFrames','scheduledBootOverlapFrames','terminalCoherentStanceAt','maxAnchorMismatch','p95PoseCpuMs'];
const rows=[],failures=[];
for(const a of base.cases){
 const b=head.cases.find(c=>c.name===a.name);
 assert.ok(b,a.name+' missing');
 assert.equal(a.outcomeHash,b.outcomeHash,a.name+' authoritative outcomes changed');
 const before=Object.fromEntries(keys.map(k=>[k,a.summary[k]]));
 const after=Object.fromEntries(keys.map(k=>[k,b.summary[k]]));
 const unchanged=a.contactHash===b.contactHash;
 const support=a.summary.supportIdentityDriftFrames===0&&after.supportIdentityDriftFrames===0;
 const noOverlap=after.scheduledBootOverlapFrames<=before.scheduledBootOverlapFrames;
 const invalidNotWorse=after.sourceInvalidFrames<=before.sourceInvalidFrames;
 const inversionNotWorse=after.displayedAnkleCrossFrames<=before.displayedAnkleCrossFrames;
 const corner=a.name.includes('corner');
 const lateral=a.name==='watch-moving-lateral';
 const pivot=a.name==='watch-pivot-180-extended'||a.name==='watch-pivot-opposite';
 const targets={support,noOverlap,invalidNotWorse,inversionNotWorse};
 if(corner||lateral)Object.assign(targets,{noInvalid:after.sourceInvalidFrames===0,noInversion:after.displayedAnkleCrossFrames===0,noRejected:after.rejectedSteps===0});
 if(pivot)Object.assign(targets,{fewerSteps:after.acceptedSteps<before.acceptedSteps,fasterSettle:after.terminalCoherentStanceAt!==null&&after.terminalCoherentStanceAt<before.terminalCoherentStanceAt});
 for(const [name,ok] of Object.entries(targets))if(!ok)failures.push(a.name+': '+name);
 rows.push({name:a.name,unchangedContactHash:unchanged,before,after,targets});
}
// Diagnose actual source-invalid samples, not display substitutions or IK.
 // The production trace already owns these facts; no second gait advance.
const EPS=1e-6,windowSeconds=.25;
const round=n=>Number(n.toFixed(6));
function invalidContactWindows(c){
 const invalid=c.frames.filter(f=>f.feet.some(foot=>foot.validity!=='valid'));
 assert.equal(invalid.length,c.summary.sourceInvalidFrames,c.name+' inconsistent source-invalid count');
 const groups=[];
 for(const frame of invalid){
  const previous=groups.at(-1);
  if(previous&&frame.t-previous.at(-1).t<=1/60+EPS)previous.push(frame);
  else groups.push([frame]);
 }
 const supports=c.diagnostics.filter(e=>e.kind==='support');
 const decisions=c.diagnostics.filter(e=>e.kind==='decision');
 const launches=c.diagnostics.filter(e=>e.kind==='result');
 return groups.map(group=>{
  const start=group[0].t,end=group.at(-1).t;
  const events=c.diagnostics.filter(e=>e.time>=start-windowSeconds-EPS&&e.time<=end+windowSeconds+EPS);
  const samples=group.map(f=>{
   const support=supports.find(e=>Math.abs(e.time-f.t)<=EPS);
   const decision=decisions.find(e=>Math.abs(e.time-f.t)<=EPS);
   const launch=launches.findLast(e=>e.valid&&e.time<=f.t+EPS);
   return {t:f.t,root:f.root,velocity:f.velocity,motorHeading:f.motorHeading,travelYaw:f.travelYaw,pelvisYaw:f.pelvisYaw,
    decision:decision?.status??null,reach:support?.reach??null,mode:support?.mode??null,
    lastLaunch:launch?{t:round(launch.time),index:launch.index,reason:launch.reason,mode:launch.mode,age:round(f.t-launch.time)}:null,
    feet:f.feet.map((foot,index)=>({index,phase:foot.phase,contact:foot.contact,progress:foot.progress,reason:foot.reason,
     anchor:foot.anchor,yaw:foot.yaw,validity:foot.validity,eventIndex:foot.eventIndex,supportIndex:foot.supportIndex,
     centerDistance:round(Math.hypot(foot.anchor[0]-f.root[0],foot.anchor[2]-f.root[1]))}))};
  });
  return {start,end,samples,events};
 });
}
const invalidWindows=head.cases.flatMap(c=>{
 const windows=invalidContactWindows(c);
 return windows.length?[{name:c.name,windows}]:[];
});
const report={rows,failures,allPhysicalOutcomesIdentical:true,invalidWindows};
// Keep full candidate/decision evidence in the uploaded JSON, and print
// compact per-window facts in CI logs for remote triage without ZIP access.
console.log(JSON.stringify({rows,failures,allPhysicalOutcomesIdentical:true},null,2));
for(const {name,windows} of invalidWindows)for(const w of windows){
 console.log('C3 invalid contact window '+JSON.stringify({name,start:w.start,end:w.end,samples:w.samples,
  recentLaunches:w.events.filter(e=>e.kind==='request'||e.kind==='result').map(e=>({...e,time:round(e.time)}))}));
}
if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n');
assert.equal(failures.length,0,'C3 movement-quality targets not yet met: '+failures.join('; '));
