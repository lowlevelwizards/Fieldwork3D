/** Exact current-base comparison. Report detailed world changes before any
 * decision to approve a new fingerprint; this is intentionally not a waiver. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [base,candidate,out]=process.argv.slice(2);
const before=JSON.parse(readFileSync(base)),after=JSON.parse(readFileSync(candidate));
assert.equal(before.workloads.length,after.workloads.length);
const rows=[];
for(let i=0;i<before.workloads.length;i++){
 const a=before.workloads[i],b=after.workloads[i],x=a.truth,y=b.truth;
 assert.equal(a.label,b.label);
 assert.deepEqual([x.seed,x.mission,x.objective,x.extract],[y.seed,y.mission,y.objective,y.extract]);
 assert.deepEqual(x.ops.map(v=>v.slice(0,2)),y.ops.map(v=>v.slice(0,2)));
 const changed=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));
 const actors=x.ops.flatMap((v,j)=>JSON.stringify(v)===JSON.stringify(y.ops[j])?[]:[{id:v[0],side:v[1],before:v.slice(2),after:y.ops[j].slice(2)}]);
 rows.push({label:a.label,changed,actors,baseFingerprint:a.fingerprint,candidateFingerprint:b.fingerprint,ticks:[a.ticks,b.ticks],accepted:[x.accepted,y.accepted],phase:[x.phase,y.phase],mission:[x.status,y.status],shots:[x.shots,y.shots],doors:changed.includes('doors')?[x.doors,y.doors]:undefined,civilians:changed.includes('civilians')?[x.civilians,y.civilians]:undefined});
}
console.log('G-O exact-base delta '+JSON.stringify(rows));if(out)writeFileSync(out,JSON.stringify(rows,null,2));
