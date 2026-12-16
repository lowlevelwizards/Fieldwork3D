import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [basePath,headPath,out]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const base=read(basePath),head=read(headPath);
assert.equal(base.cases.length,13);assert.equal(head.cases.length,13);
const rows=[],failures=[];
let beforeReach=0,afterReach=0;
for(const a of base.cases){
 const b=head.cases.find(c=>c.name===a.name);assert.ok(b);
 assert.equal(a.outcomeHash,b.outcomeHash,a.name+' motor changed');
 assert.equal(a.contactHash,b.contactHash,a.name+' authored contact changed');
 assert.equal(a.frames.length,b.frames.length);
 for(let i=0;i<a.frames.length;i++){
  const old=a.frames[i],now=b.frames[i];
  assert.equal(now.invalidSlots,0);
  assert.equal(now.pelvisConstraints.length<=1,true,'multiple final constraints');
  for(const key of ['root','motorHeading','weaponYaw','travelYaw','pelvisYaw','actualPelvisYaw','velocity'])
   assert.deepEqual(now[key],old[key],a.name+' changed '+key);
  for(let j=0;j<2;j++){
   for(const key of ['phase','contact','eventIndex','supportIndex','validity','displaySubstitution','anchor','yaw','pitch','actual','sole'])
    assert.deepEqual(now.feet[j][key],old.feet[j][key],a.name+' contact or sole changed '+key+' at '+i);
   assert.ok(Number.isFinite(now.legFrames[j].requestedReach));
  }
  for(const w of now.pelvisConstraints){
   assert.ok(w.tested<=45);
   assert.ok(w.resolved[1]<=w.request[1]+1e-7&&w.resolved[1]>=w.request[1]-2.4-1e-7);
   assert.ok(Math.abs(w.resolved[2]-w.request[2])<=1.2+1e-7);
   assert.equal(w.resolved[0],w.request[0]);
   assert.deepEqual(w.resolved,now.pelvisRequests.at(-1).hip,'final solver hip overwritten');
  }
 }
 const x=a.summary,y=b.summary;
 beforeReach+=x.validSourceUnreachableFrames;afterReach+=y.validSourceUnreachableFrames;
 const targets={
  validReachNotWorse:y.validSourceUnreachableFrames<=x.validSourceUnreachableFrames,
  supportReachNotWorse:y.validSourceSupportingReachViolationFrames<=x.validSourceSupportingReachViolationFrames,
  ankleGapNotWorse:y.maxAnkleGap<=x.maxAnkleGap+1e-5,
  gripNotWorse:y.maxGripError<=Math.max(...a.frames.map(f=>f.gripError))+1e-5,
  ankleBridgeNotWorse:y.ankleBridgeFrames<=x.ankleBridgeFrames,
  ankleInversionNotWorse:y.displayedAnkleCrossFrames<=x.displayedAnkleCrossFrames,
  kneeInversionNotWorse:y.displayedKneeCrossFrames<=x.displayedKneeCrossFrames,
  noSupportDrift:y.supportIdentityDriftFrames===0,
  noNewInvalidSource:y.sourceInvalidFrames===x.sourceInvalidFrames
 };
 for(const [k,v] of Object.entries(targets))if(!v)failures.push(a.name+': '+k);
 rows.push({name:a.name,before:{validReach:x.validSourceUnreachableFrames,supportReach:x.validSourceSupportingReachViolationFrames,ankleGap:x.maxAnkleGap,ankleBridgeFrames:x.ankleBridgeFrames,gripError:Math.max(...a.frames.map(f=>f.gripError))},after:{validReach:y.validSourceUnreachableFrames,supportReach:y.validSourceSupportingReachViolationFrames,ankleGap:y.maxAnkleGap,ankleBridgeFrames:y.ankleBridgeFrames,constraintFrames:y.finalConstraintFrames,corrections:y.finalConstraintCorrections,residual:y.finalConstraintResidualFrames,maxShift:y.maxFinalConstraintShift,gripError:y.maxGripError},targets});
}
if(!(afterReach<beforeReach))failures.push('aggregate source-valid reach must improve');
const report={allPhysicalAndContactFactsIdentical:true,beforeReach,afterReach,rows,failures};
console.log(JSON.stringify(report,null,2));if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n');
assert.equal(failures.length,0,'C4 quality gate: '+failures.join('; '));
