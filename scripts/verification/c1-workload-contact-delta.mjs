/** C1 diagnostic comparator, not a global waiver. Compare deployed base,
 * geometry-only checkpoint and final head. The only allowed difference is
 * the witnessed recording count for four-operator movement; exact equality
 * of all other truth fields and every other workload remains mandatory. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const [basePath,geometryPath,headPath]=process.argv.slice(2);
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const base=read(basePath),geometry=read(geometryPath),head=read(headPath);
assert.equal(base.summary.version,1);
assert.equal(geometry.summary.version,1);
assert.equal(head.summary.version,1);
assert.equal(base.workloads.length,10);
assert.equal(geometry.workloads.length,10);
assert.equal(head.workloads.length,10);
const rows=[];
for(let i=0;i<10;i++){
 const a=base.workloads[i],g=geometry.workloads[i],b=head.workloads[i];
 assert.equal(a.label,g.label);assert.equal(a.label,b.label);
 assert.equal(a.ticks,g.ticks);assert.equal(a.ticks,b.ticks);
 const at=structuredClone(a.truth),gt=structuredClone(g.truth),bt=structuredClone(b.truth);
 const counts=[at.replay.steps,gt.replay.steps,bt.replay.steps];
 if(a.label==='four-operator-movement'){
  assert.deepEqual(counts,[95,99,99],'recording delta must be isolated to geometry checkpoint');
  delete at.replay.steps;delete gt.replay.steps;delete bt.replay.steps;
 }else{
  assert.equal(g.fingerprint,a.fingerprint,a.label+' geometry fingerprint');
  assert.equal(b.fingerprint,a.fingerprint,a.label+' final fingerprint');
 }
 assert.deepEqual(gt,at,a.label+' geometry changed physical or other replay facts');
 assert.deepEqual(bt,at,a.label+' head changed physical or other replay facts');
 rows.push({label:a.label,counts,allOtherTruthIdentical:true});
}
console.log('C1 strict geometry attribution',JSON.stringify(rows));
