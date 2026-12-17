/** Shared G4/G5 checkpoint: one reviewed timing change per boundary. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [base,head]=process.argv.slice(2).map(path=>JSON.parse(readFileSync(path,'utf8')));
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
const label='four-operator-movement';
const g23='f1af1232381d50c8ba2a48134fa7e71dbea5ec80db0650630f0c9c32262b5517';
const g4='985ce48303107c9ee59f32d29599d5ba19f987598a800704f0d8556a0f3bff81';
const g5='1cf5c376d73d94934d938f9d2ad55a5ed6a0ecb088cde3d1279c9cec9e8c60c8';
// Same surrendered NPC, one fewer committed shot in G4. The G5 variant
// preserves G4's shot count and moves the final timing/guard pose only.
const expected=new Map([
 [g23+g4,{fewerShots:1,position:2.3,heading:0}],
 [g23+g5,{fewerShots:1,position:5.4,heading:.15}],
 [g4+g5,{fewerShots:0,position:4.5,heading:.15}]
]);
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
 assert.equal(a.label,label,'unreviewed workload');
 const review=expected.get(a.fingerprint+b.fingerprint);
 assert.ok(review,'unreviewed exact before/after truth');
 const old=a.truth,now=b.truth;
 const allowed=new Set(review.fewerShots?
  ['shots','objectRevision','events','ops','replay']:['events','ops']);
 for(const key of new Set([...Object.keys(old),...Object.keys(now)]))
  if(!allowed.has(key))assert.deepEqual(now[key],old[key],key);
 assert.equal(now.shots,old.shots-review.fewerShots);
 assert.equal(now.objectRevision,old.objectRevision-review.fewerShots);
 assert.equal(now.replay.complete,true);
 assert.equal(now.ops.length,old.ops.length);
 for(const [i,x] of old.ops.entries()){
  const y=now.ops[i];
  assert.deepEqual(y.slice(0,2),x.slice(0,2));
  assert.deepEqual(y.slice(4),x.slice(4),'health, orders and custody');
  assert.ok(Math.abs(y[3]-x[3])<=review.heading,'bounded secondary heading');
  assert.ok(Math.hypot(y[2].x-x[2].x,y[2].y-x[2].y)<review.position,'bounded secondary position');
  if(x[0]!=='guard')assert.deepEqual(y,x,'unchanged operator or bystander');
 }
 changed.push(a.label);
}
assert.deepEqual(changed,[label]);
console.log('G4/G5: nine exact workloads and one reviewed cadence change; no changed injuries, orders, custody or mission outcome.');
