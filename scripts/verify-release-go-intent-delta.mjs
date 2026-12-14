/** G–O reviewed exact-production delta, run 49385511304, job 151995383649.
 * Seven workloads remain exact. Three have sub-unit pose shifts with all
 * health, orders, shots, doors and mission facts preserved. Both complete
 * truth digests are pinned; no arbitrary future differences are accepted. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [basePath,headPath]=process.argv.slice(2);
const [base,head]=[basePath,headPath].map(p=>JSON.parse(readFileSync(p,'utf8')));
const reviewed={
 'four-operator-movement':{before:'e6b055d56d2697b6471169887b2a65f2e61cec7c16bb8ccc59b95b8470f685ca',after:'e22de4924829660b5536a69f808e74219d923dcf325b390364cd53c53caf8167',fields:['seenGround','events','ops','replay'],actors:['rook','guard','ash']},
 'active-contact-firefight':{before:'044273a9c4146f78f98423c5323d48afdd7d9365557091376fc33f714fac0e26',after:'f69405e6734204efd2db4b9b23968a8873aa3e32aedb41639a14d0814118fe96',fields:['seenGround','ops'],actors:['rook','moss','sentry','guard','ash','vale','guard2','guard3']},
 'mission-hold':{before:'1c17138bade91eb719fbca9478cd91bcb3d00fc36e63107f41fa760b310be3c2',after:'927e61d75c4a4165b5afb214101c054e1c69b734d6db8d5e5530305a1e99bd68',fields:['ops'],actors:['rook','guard']}
};
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
for(const corpus of [base,head]){
 assert.equal(corpus.summary.version,1);assert.equal(corpus.workloads.length,10);assert.equal(new Set(corpus.workloads.map(w=>w.label)).size,10);assert.equal(corpus.summary.nonfinite,0);
 for(const w of corpus.workloads)assert.equal(hash(w.truth),w.fingerprint);
}
const changed=[];
for(let i=0;i<10;i++){
 const a=base.workloads[i],b=head.workloads[i],label=a.label;
 for(const k of ['label','seed','mission','scale','requestedTicks','ticks','accepted','hostiles','civilianActors'])assert.deepEqual(b[k],a[k],label+' '+k);
 if(a.fingerprint===b.fingerprint)continue;
 const p=reviewed[label];assert.ok(p,'Unreviewed workload '+label);
 assert.equal(a.fingerprint,p.before,label+' exact production');assert.equal(b.fingerprint,p.after,label+' reviewed output');changed.push(label);
 const old=a.truth,now=b.truth;
 for(const key of new Set([...Object.keys(old),...Object.keys(now)]))if(!p.fields.includes(key))assert.deepEqual(now[key],old[key],label+' unchanged '+key);
 assert.equal(now.ops.length,old.ops.length);
 const affected=[];
 for(let j=0;j<old.ops.length;j++){
  const x=old.ops[j],y=now.ops[j];assert.deepEqual(y.slice(0,2),x.slice(0,2));assert.deepEqual(y.slice(4),x.slice(4),label+' health, orders, alert and surrender');
  if(JSON.stringify(x)===JSON.stringify(y))continue;
  affected.push(x[0]);assert.ok(Math.hypot(y[2].x-x[2].x,y[2].y-x[2].y)<1,label+' displacement');assert.ok(Math.abs(y[3]-x[3])<=.101,label+' heading');
 }
 assert.deepEqual(affected.sort(),[...p.actors].sort());assert.equal(now.replay.complete,true);
}
assert.deepEqual(changed.sort(),Object.keys(reviewed).sort());
console.log('G–O INTENT VERIFIED: seven exact workloads; three pinned sub-unit movement/heading changes; health, shot counts, orders, mission and custody unchanged.');
