/** NPC decision ownership release: only the exact reviewed withdrawal delta
 * against main 8c7f343 is accepted. A new baseline, result or workload needs
 * fresh investigation; these pins are not tolerance thresholds. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const [base,head]=process.argv.slice(2,4).map(p=>JSON.parse(readFileSync(p,'utf8')));
const reviewed={
 'active-contact-firefight':{
  before:'5b1aeb2730b20fb8ed2f111237c7001c89b714b10de2905106cb053f5a5b7db6',
  after:'792a5773fa1fadf72bfe6764deb10bbf6fd54ca270c10b5276128cf9c503aeaa',
  changedActors:['guard','guard2','guard3'],intelDelta:0,stepsDelta:-2
 },
 'mission-hold':{
  before:'0e17bca2aa4248aa4e9024a49d22b1145478b8b3e8e4fad01cf41dad2adc6199',
  after:'37f7d13a1577cfcb27d92dc548c2134774b7b3ddfc1a5c30d14c2d6d2a62f4db',
  changedActors:['guard3','moss'],intelDelta:1,stepsDelta:0
 }
};
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const noIntel=events=>events.filter(e=>e[1]!=='intel').map(e=>e.slice(1));
for(const corpus of [base,head]){
 assert.equal(corpus.summary.version,1);
 assert.equal(corpus.summary.nonfinite,0);
 assert.equal(corpus.workloads.length,10);
 assert.equal(new Set(corpus.workloads.map(w=>w.label)).size,10);
 for(const work of corpus.workloads)assert.equal(digest(work.truth),work.fingerprint);
}
assert.deepEqual(head.summary,base.summary);
const changed=[];
for(let i=0;i<base.workloads.length;i++){
 const a=base.workloads[i],b=head.workloads[i],label=a.label;
 for(const k of ['label','seed','mission','scale','requestedTicks','ticks','accepted','hostiles','civilianActors']){
  assert.deepEqual(b[k],a[k],label+' '+k);
 }
 if(a.fingerprint===b.fingerprint)continue;
 const p=reviewed[label];
 assert.ok(p,'unreviewed workload: '+label);
 assert.equal(a.fingerprint,p.before,label+' exact base');
 assert.equal(b.fingerprint,p.after,label+' exact candidate');
 changed.push(label);
 const old=a.truth,now=b.truth;
 for(const k of new Set([...Object.keys(old),...Object.keys(now)])){
  if(!['events','ops','replay'].includes(k))assert.deepEqual(now[k],old[k],label+' unchanged '+k);
 }
 assert.deepEqual(noIntel(now.events),noIntel(old.events),label+' non-intel event kind and time');
 assert.equal(now.events.length-old.events.length,p.intelDelta,label+' intel event count difference');
 assert.equal(now.ops.length,old.ops.length);
 const actors=[];
 for(let j=0;j<old.ops.length;j++){
  const x=old.ops[j],y=now.ops[j];
  assert.deepEqual([y[0],y[1],y[4],y[5],y[7],y[8]],[x[0],x[1],x[4],x[5],x[7],x[8]],label+' identity, injury, orders, surrender');
  if(x[1]==='blue')assert.deepEqual(y[2],x[2],label+' operator position');
  if(JSON.stringify(x)!==JSON.stringify(y))actors.push(x[0]);
 }
 assert.deepEqual(actors.sort(),p.changedActors,label+' exact actors');
 assert.deepEqual(now.replay,{...old.replay,events:old.replay.events+p.intelDelta,
  steps:old.replay.steps+p.stepsDelta},label+' replay difference');
 assert.equal(now.replay.complete,true);
}
assert.deepEqual(changed.sort(),Object.keys(reviewed).sort());
console.log('NPC DECISION INTENT VERIFIED: eight exact workloads; two pinned withdrawal deltas preserve mission, damage, door, order and non-intel event results.');
