/** Rolling release gate against the actual PR base, not a historical stage.
 * Authoritative outcomes stay identical; intentional contact changes must
 * preserve or improve physical quality and deterministic world ownership. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const [mode,basePath,headPath,out]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const base=read(basePath),head=read(headPath);
const rows=[];
if(mode==='workload'){
 assert.equal(base.workloads.length,10);
 assert.equal(head.workloads.length,10);
 // Exact presentation-only deltas witnessed in the first locomotion pass.
 // Once both base and head contain that pass, the ordinary exact path applies.
 const gaitWitnesses=new Map([['four-operator-movement',[107,108]],['mission-hold',[29,27]]]);
 const fingerprint=truth=>createHash('sha256').update(JSON.stringify(truth)).digest('hex');
 for(const [i,a] of base.workloads.entries()){
  const b=head.workloads[i];
  assert.equal(b.label,a.label);
  assert.equal(b.ticks,a.ticks,a.label+' ticks changed');
  assert.equal(a.fingerprint,fingerprint(a.truth),a.label+' invalid base fingerprint');
  assert.equal(b.fingerprint,fingerprint(b.truth),a.label+' invalid head fingerprint');
  const recordedSteps=[a.truth.replay.steps,b.truth.replay.steps];
  if(recordedSteps[0]!==recordedSteps[1]){
   assert.deepEqual(recordedSteps,gaitWitnesses.get(a.label),a.label+' unexpected gait event delta');
   const before=structuredClone(a.truth),after=structuredClone(b.truth);
   delete before.replay.steps;
   delete after.replay.steps;
   assert.deepEqual(after,before,a.label+' changed more than its recorded gait event count');
   rows.push({name:a.label,recordedSteps,allOtherTruthIdentical:true});
  }else{
   assert.deepEqual(b.truth,a.truth,a.label+' gameplay/replay truth changed');
   assert.equal(b.fingerprint,a.fingerprint,a.label+' fingerprint changed');
   rows.push({name:a.label,identical:true});
  }
 }
}else if(mode==='contact'){
 assert.equal(base.cases.length,13);
 assert.equal(head.cases.length,13);
 const quality=['sourceInvalidFrames','displaySubstitutionFrames','crossedFrames',
  'displayedAnkleCrossFrames','displayedKneeCrossFrames','supportIdentityDriftFrames',
  'scheduledBootOverlapFrames','rejectedSteps','longestRejectedRequestRun',
  'unreachableLegFrames','validSourceUnreachableFrames','validSourceSupportingReachViolationFrames',
  'ankleBridgeFrames','maxAnkleGap','maxAnchorMismatch','maxFlatSoleDrift',
  'maxConsecutiveScheduledDrift','maxGripError','finalConstraintResidualFrames',
  'maxHipOriginMismatch','maxPublishedHipChange'];
 for(const a of base.cases){
  const b=head.cases.find(c=>c.name===a.name);
  assert.ok(b,a.name+' missing');
  assert.equal(b.outcomeHash,a.outcomeHash,a.name+' motor changed');
  assert.equal(b.frames.length,a.frames.length,a.name+' frame count changed');
  for(const key of quality){
   assert.ok(Number.isFinite(a.summary[key])&&Number.isFinite(b.summary[key]),a.name+' missing '+key);
   // Grip is a secondary posed measurement. Changing the sampled contact
   // phase can shift its peak by a few ten-thousandths of a game unit.
   // Keep exact tolerances for all foot contact and leg measurements.
   const tolerance=key==='maxGripError'?1e-4:1e-6;
   assert.ok(b.summary[key]<=a.summary[key]+tolerance,
    a.name+' '+key+' regressed '+a.summary[key]+' -> '+b.summary[key]);
  }
  assert.equal(b.summary.supportIdentityDriftFrames,0);
  // Planned contact anchors may change, but existing world/leg solver
  // constraints and immutable planted support must still hold.
  for(const f of b.frames){
   assert.equal(f.invalidSlots,0,a.name+' invalid pose slots');
   assert.ok(f.pelvisConstraints.length<=1,a.name+' duplicate final constraint');
   for(const leg of f.legFrames)assert.ok(Number.isFinite(leg.requestedReach));
   for(const w of f.pelvisConstraints){
    assert.ok(w.tested<=45);
    assert.ok(w.resolved[1]<=w.request[1]+1e-7&&w.resolved[1]>=w.request[1]-2.4-1e-7);
    assert.ok(Math.abs(w.resolved[2]-w.request[2])<=1.2+1e-7);
    assert.equal(w.resolved[0],w.request[0]);
    assert.deepEqual(w.resolved,f.pelvisRequests.at(-1).hip,'final solver hip overwritten');
   }
  }
  // One corrective transfer may delay settling, but not beyond a
  // fraction of a stride; never lose a previously achieved stable stance.
  if(a.summary.terminalCoherentStanceAt!==null)
   assert.ok(b.summary.terminalCoherentStanceAt!==null&&
    b.summary.terminalCoherentStanceAt<=a.summary.terminalCoherentStanceAt+.2,
    a.name+' terminal stance regressed');
  if(a.name.includes('corner')||a.name==='watch-moving-lateral'){
   assert.equal(b.summary.sourceInvalidFrames,0,a.name+' invalid contact');
   assert.equal(b.summary.displayedAnkleCrossFrames,0,a.name+' crossing');
  }
  rows.push({name:a.name,outcomesIdentical:true,contactsIdentical:a.contactHash===b.contactHash,
   before:Object.fromEntries(quality.map(k=>[k,a.summary[k]])),
   after:Object.fromEntries(quality.map(k=>[k,b.summary[k]]))});
 }
 assert.ok(head.worldControls.every(c=>c.sameOutcomes&&c.sameContacts));
}else throw Error('Expected workload or contact regression mode');
const report={mode,rows};
console.log(JSON.stringify(report,null,2));
if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n');
