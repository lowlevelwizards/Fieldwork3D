import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [basePath,headPath,out]=process.argv.slice(2);
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const base=read(basePath),head=read(headPath);
assert.equal(base.cases.length,13);assert.equal(head.cases.length,13);
const rows=[];
for(const a of base.cases){
 const b=head.cases.find(c=>c.name===a.name);assert.ok(b);
 assert.equal(a.outcomeHash,b.outcomeHash,a.name+' motor changed');
 assert.equal(a.contactHash,b.contactHash,a.name+' contact timeline changed');
 assert.equal(a.frames.length,b.frames.length);
 for(let i=0;i<a.frames.length;i++){
  const old=structuredClone(a.frames[i]),actual=structuredClone(b.frames[i]);
  delete old.cpuMs;delete actual.cpuMs;
  const {legFrames,pelvisRequests}=actual;
  delete actual.legFrames;delete actual.pelvisRequests;
  assert.deepEqual(actual,old,a.name+' observational frame changed '+i);
  assert.equal(legFrames.length,2);
  assert.equal(pelvisRequests.at(-1).stage,'published');
  for(const w of legFrames){
   assert.ok([...w.hip,...w.ankle,...w.worldHip,...w.worldAnkle,w.requestedReach,w.residual].every(Number.isFinite));
   assert.ok(Math.abs(w.requestedReach-Math.hypot(...w.ankle.map((n,j)=>n-w.hip[j])))<1e-6);
  }
 }
 rows.push({name:a.name,frames:b.frames.length,unchangedOutcome:true,unchangedContacts:true,unchangedVisiblePose:true,
  validSourceUnreachableFrames:b.summary.validSourceUnreachableFrames,
  validSourceSupportingReachViolationFrames:b.summary.validSourceSupportingReachViolationFrames,
  maxHipOriginMismatch:b.summary.maxHipOriginMismatch,
  maxPublishedHipChange:b.summary.maxPublishedHipChange,
  maxAnkleGap:b.summary.maxAnkleGap});
}
const result={rows,allPhysicalContactAndVisiblePoseFactsIdentical:true};
console.log(JSON.stringify(result,null,2));if(out)writeFileSync(out,JSON.stringify(result,null,2)+'\n');
