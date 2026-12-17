/** G4 vs G2/G3: one reviewed timing change, not a general parity waiver. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [base,head]=process.argv.slice(2).map(path=>JSON.parse(readFileSync(path,'utf8')));
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
const expected={
 label:'four-operator-movement',
 before:'f1af1232381d50c8ba2a48134fa7e71dbea5ec80db0650630f0c9c32262b5517',
 after:'985ce48303107c9ee59f32d29599d5ba19f987598a800704f0d8556a0f3bff81'
};
for(const corpus of [base,head]){
 assert.equal(corpus.summary.version,1);
 assert.equal(corpus.summary.nonfinite,0);
 assert.equal(corpus.workloads.length,10);
 assert.equal(new Set(corpus.workloads.map(w=>w.label)).size,10);
 for(const w of corpus.workloads)assert.equal(hash(w.truth),w.fingerprint);
}
const changed=[];
for(const [index,a] of base.workloads.entries()){
 const b=head.workloads[index];
 for(const key of ['label','seed','mission','scale','ticks','requestedTicks','accepted','hostiles','civilianActors'])
  assert.deepEqual(b[key],a[key],a.label+' '+key);
 if(a.fingerprint===b.fingerprint)continue;
 assert.equal(a.label,expected.label,'unreviewed workload');
 assert.equal(a.fingerprint,expected.before);
 assert.equal(b.fingerprint,expected.after);
 const old=a.truth,now=b.truth;
 const allowed=new Set(['shots','objectRevision','events','ops','replay']);
 for(const key of new Set([...Object.keys(old),...Object.keys(now)]))
  if(!allowed.has(key))assert.deepEqual(now[key],old[key],key);
 assert.equal(now.shots,old.shots-1);
 assert.equal(now.objectRevision,old.objectRevision-1);
 assert.equal(now.replay.complete,true);
 assert.equal(now.ops.length,old.ops.length);
 for(const [i,x] of old.ops.entries()){
  const y=now.ops[i];
  assert.deepEqual(y.slice(0,2),x.slice(0,2));
  assert.deepEqual(y.slice(3),x.slice(3),'heading, health, orders and custody');
  assert.ok(Math.hypot(y[2].x-x[2].x,y[2].y-x[2].y)<2.3,'bounded secondary position');
 }
 changed.push(a.label);
}
assert.deepEqual(changed,[expected.label]);
console.log('G4: nine exact workloads, one fewer round before the same surrender; no changed injuries, orders or mission outcome.');
