/** Reviewed release from 97d4a89. Cadence/attention may move combat
 * event timestamps; no blanket exception to exact production parity. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [base,head]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')));
const reviewed={
 'four-operator-movement':[
  'bdaf6ebb47870a18ee43e540f0967804625c80f49bce628dfad6db95659b32d8',
  'f1af1232381d50c8ba2a48134fa7e71dbea5ec80db0650630f0c9c32262b5517',
  ['events','ops']],
 'active-contact-firefight':[
  'f69405e6734204efd2db4b9b23968a8873aa3e32aedb41639a14d0814118fe96',
  '729f7da2b94dc3dec093574a759a8f079f3d5b97cbac29a69b9c7ebcc75f2023',
  ['seenGround','events','ops','replay']],
 'mission-hold':[
  '927e61d75c4a4165b5afb214101c054e1c69b734d6db8d5e5530305a1e99bd68',
  '6ffef4859bb7f9bf51fe618cd019231ff2dc2e7ff46111a2923bd3ae90c954d0',
  ['events','ops']]
};
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
for(const corpus of [base,head]){
 assert.equal(corpus.summary.version,1);
 assert.equal(corpus.summary.nonfinite,0);
 assert.equal(corpus.workloads.length,10);
 assert.equal(new Set(corpus.workloads.map(w=>w.label)).size,10);
 for(const w of corpus.workloads)assert.equal(hash(w.truth),w.fingerprint);
}
const changed=[];
for(let i=0;i<10;i++){
 const a=base.workloads[i],b=head.workloads[i],label=a.label;
 for(const key of ['label','seed','mission','scale','requestedTicks','ticks','accepted','hostiles','civilianActors'])
  assert.deepEqual(b[key],a[key],label+' '+key);
 if(a.fingerprint===b.fingerprint)continue;
 const review=reviewed[label];
 assert.ok(review,'Unexpected simulation delta: '+label);
 assert.deepEqual([a.fingerprint,b.fingerprint],review.slice(0,2),label+' exact reviewed output');
 const old=a.truth,now=b.truth;
 for(const key of new Set([...Object.keys(old),...Object.keys(now)]))
  if(!review[2].includes(key))assert.deepEqual(now[key],old[key],label+' unchanged '+key);
 // Frozen truth digests also protect event ordering and replay content.
 assert.equal(now.replay.complete,true);
 assert.equal(now.ops.length,old.ops.length);
 for(let j=0;j<old.ops.length;j++){
  const x=old.ops[j],y=now.ops[j];
  assert.deepEqual(y.slice(0,2),x.slice(0,2));
  assert.deepEqual(y.slice(4),x.slice(4),label+' health, custody and orders');
  assert.ok(Math.hypot(y[2].x-x[2].x,y[2].y-x[2].y)<1.5,label+' displacement');
 }
 changed.push(label);
}
assert.deepEqual(changed.sort(),Object.keys(reviewed).sort());
console.log('G2/G3 release: seven exact workloads; three reviewed timing deltas preserve shot totals, health, orders, custody, door state and mission results.');
