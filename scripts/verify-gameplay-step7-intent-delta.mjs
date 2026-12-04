/** Step 7 exact SD9 integration witness. Evidence: run 47254841369,
 * artifact 15803812726. Eight of ten workloads are unchanged. The two
 * reviewed changes remain pinned and their semantic differences bounded.
 * No arbitrary fingerprint or historical-baseline mismatch is accepted. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [basePath,headPath]=process.argv.slice(2);
const [base,head]=[basePath,headPath].map(p=>JSON.parse(readFileSync(p,'utf8')));
const reviewed={
 'four-operator-movement':{before:'d2fb99c5de637a0469fa794d17bd42e2782ef33c846ecfe0fc444542892541cb',after:'753148271dee379eefd915fbb8732e401d548b3595829f94daab3c7ecc81ed3f',actors:['guard']},
 'active-contact-firefight':{before:'a8bd55c4901bb7e20f50940e15babf46ee234d390be6ea59bbf4092f495720f7',after:'044273a9c4146f78f98423c5323d48afdd7d9365557091376fc33f714fac0e26',actors:['guard','guard3']}
};
const same=(a,b,msg)=>assert.deepEqual(a,b,msg);
const hash=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex');
for(const corpus of [base,head]){
 same(corpus.summary.version,1,'corpus version');
 same(corpus.workloads.length,10,'complete workload corpus');
 same(new Set(corpus.workloads.map(w=>w.label)).size,10,'unique workloads');
 same(corpus.summary.nonfinite,0,'finite physical states');
 for(const w of corpus.workloads)same(hash(w.truth),w.fingerprint,'actual truth digest');
}
const changed=[];
for(let i=0;i<10;i++){
 const a=base.workloads[i],b=head.workloads[i],label=a.label;
 for(const k of ['label','seed','mission','scale','requestedTicks','ticks','accepted','hostiles','civilianActors'])same(b[k],a[k],label+' '+k);
 if(a.fingerprint===b.fingerprint)continue;
 const pin=reviewed[label];assert.ok(pin,'unreviewed changed workload '+label);
 same(a.fingerprint,pin.before,label+' exact deployed SD9 base');
 same(b.fingerprint,pin.after,label+' reviewed Step 7 output');
 changed.push(label);
 const old=a.truth,now=b.truth;
 const move=label==='four-operator-movement';
 const allowed=new Set(move?['objectRevision','events','ops']:['seenGround','events','ops','replay']);
 for(const k of new Set([...Object.keys(old),...Object.keys(now)]))if(!allowed.has(k))same(now[k],old[k],label+' unchanged '+k);
 same(now.ops.length,old.ops.length,label+' actor count');
 const changedActors=[];
 for(let j=0;j<old.ops.length;j++){
  const x=old.ops[j],y=now.ops[j];
  same(y.slice(0,2),x.slice(0,2),label+' identity');
  same(y.slice(4),x.slice(4),label+' health, orders, alert and surrender');
  if(JSON.stringify(x)===JSON.stringify(y))continue;
  assert.ok(pin.actors.includes(x[0])&&x[1]==='red',label+' only reviewed hostile pose may change');
  changedActors.push(x[0]);
  assert.ok(Math.hypot(y[2].x-x[2].x,y[2].y-x[2].y)<1,label+' bounded pose displacement');
  assert.ok(Math.abs(y[3]-x[3])<=.101,label+' bounded heading change');
 }
 same(changedActors.sort(),[...pin.actors].sort(),label+' exact affected actors');
 same(now.events.length,old.events.length,label+' event count');
 same(now.events.map(e=>e[0]),old.events.map(e=>e[0]),label+' event identity sequence');
 const kinds=[...new Set(old.events.map(e=>e[1]))].sort();
 same([...new Set(now.events.map(e=>e[1]))].sort(),kinds,label+' event kinds');
 for(const kind of kinds){
  const x=old.events.filter(e=>e[1]===kind).map(e=>e[2]).sort((a,b)=>a-b);
  const y=now.events.filter(e=>e[1]===kind).map(e=>e[2]).sort((a,b)=>a-b);
  same(y.length,x.length,label+' '+kind+' count');
  for(let k=0;k<x.length;k++)assert.ok(Math.abs(y[k]-x[k])<=.0168,label+' '+kind+' at most one fixed tick');
 }
 if(move){
  same(now.objectRevision,old.objectRevision+1,'single observed object revision increment');
  same(now.events.map(e=>e[1]),old.events.map(e=>e[1]),'movement event kind order');
 }else{
  same(now.seenGround,old.seenGround+1,'one additional visible ground cell');
  same(now.replay,{...old.replay,steps:old.replay.steps-2},'two fewer motion steps, unchanged complete replay');
 }
 same(now.replay.complete,true,label+' complete replay');
}
same(changed.sort(),Object.keys(reviewed).sort(),'exact reviewed workload set');
console.log('STEP7 INTENT VERIFIED: eight exact workloads; two pinned, bounded timing and pose deltas; mission, health, orders and complete replay preserved.');
